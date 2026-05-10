const { exec } = require('child_process');
const { v4: uuidv4 } = require('uuid');

const scanJobs = new Map();

const SCAN_STATUS = {
  PENDING: 'pending',
  RUNNING: 'running',
  COMPLETED: 'completed',
  FAILED: 'failed'
};

const SEVERITY_ORDER = {
  'CRITICAL': 0,
  'HIGH': 1,
  'MEDIUM': 2,
  'LOW': 3,
  'UNKNOWN': 4
};

const getRegistryHost = () => {
  const registryUrl = process.env.REGISTRY_URL || 'http://localhost:5000';
  const url = new URL(registryUrl);
  return `${url.hostname}:${url.port || (url.protocol === 'https:' ? 443 : 80)}`;
};

const runTrivyScan = async (image, scanId) => {
  return new Promise((resolve, reject) => {
    const registryHost = getRegistryHost();
    const fullImage = `${registryHost}/${image}`;
    
    const dockerSocket = process.env.DOCKER_SOCKET || '/var/run/docker.sock';
    
    let command;
    if (process.env.USE_TRAEFIK_DOCKER_SOCKET === 'true' || process.env.DOCKER_IN_DOCKER === 'true') {
      command = `docker run --rm \
        -v /var/run/docker.sock:/var/run/docker.sock \
        -v trivy-cache:/root/.cache/trivy \
        aquasec/trivy:latest image \
        --format json \
        --severity CRITICAL,HIGH,MEDIUM,LOW \
        --vuln-type os,library \
        --no-progress \
        ${fullImage}`;
    } else {
      command = `docker run --rm \
        -v ${dockerSocket}:/var/run/docker.sock \
        -v trivy-cache:/root/.cache/trivy \
        --network=host \
        aquasec/trivy:latest image \
        --format json \
        --severity CRITICAL,HIGH,MEDIUM,LOW \
        --vuln-type os,library \
        --no-progress \
        ${fullImage}`;
    }

    const options = { 
      timeout: 300000,
      maxBuffer: 50 * 1024 * 1024
    };

    exec(command, options, (error, stdout, stderr) => {
      if (error) {
        console.error(`Trivy scan error for ${image}:`, stderr || error.message);
        reject(new Error(stderr || error.message));
        return;
      }

      try {
        const scanResult = JSON.parse(stdout);
        resolve(scanResult);
      } catch (parseError) {
        console.error(`Failed to parse Trivy output for ${image}:`, parseError.message);
        reject(new Error('Failed to parse scan results'));
      }
    });
  });
};

const parseScanResult = (rawResult, repository, tag) => {
  const vulnerabilities = [];
  const summary = {
    CRITICAL: 0,
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
    UNKNOWN: 0
  };

  if (rawResult.Results) {
    rawResult.Results.forEach(result => {
      if (result.Vulnerabilities) {
        result.Vulnerabilities.forEach(vuln => {
          const severity = vuln.Severity?.toUpperCase() || 'UNKNOWN';
          
          if (summary[severity] !== undefined) {
            summary[severity]++;
          } else {
            summary.UNKNOWN++;
          }

          vulnerabilities.push({
            vulnerabilityId: vuln.VulnerabilityID,
            severity,
            title: vuln.Title,
            description: vuln.Description,
            packageName: vuln.PkgName,
            installedVersion: vuln.InstalledVersion,
            fixedVersion: vuln.FixedVersion || '-',
            references: vuln.References || [],
            target: result.Target,
            class: result.Class
          });
        });
      }
    });
  }

  vulnerabilities.sort((a, b) => {
    return (SEVERITY_ORDER[a.severity] || 999) - (SEVERITY_ORDER[b.severity] || 999);
  });

  const totalVulnerabilities = Object.values(summary).reduce((a, b) => a + b, 0);
  const maxSeverity = totalVulnerabilities === 0 
    ? 'NONE' 
    : (summary.CRITICAL > 0 ? 'CRITICAL' :
       summary.HIGH > 0 ? 'HIGH' :
       summary.MEDIUM > 0 ? 'MEDIUM' :
       summary.LOW > 0 ? 'LOW' : 'UNKNOWN');

  return {
    repository,
    tag,
    scanTime: new Date().toISOString(),
    summary,
    totalVulnerabilities,
    maxSeverity,
    vulnerabilities
  };
};

const createScanJob = async (repository, tag) => {
  const scanId = uuidv4();
  const image = `${repository}:${tag}`;

  scanJobs.set(scanId, {
    id: scanId,
    repository,
    tag,
    image,
    status: SCAN_STATUS.PENDING,
    createdAt: new Date().toISOString(),
    result: null,
    error: null
  });

  (async () => {
    const job = scanJobs.get(scanId);
    if (!job) return;

    job.status = SCAN_STATUS.RUNNING;
    job.startedAt = new Date().toISOString();

    try {
      const rawResult = await runTrivyScan(image, scanId);
      job.result = parseScanResult(rawResult, repository, tag);
      job.status = SCAN_STATUS.COMPLETED;
      job.completedAt = new Date().toISOString();
    } catch (error) {
      job.status = SCAN_STATUS.FAILED;
      job.error = error.message;
      job.completedAt = new Date().toISOString();
    }
  })();

  return scanId;
};

const getScanJob = (scanId) => {
  const job = scanJobs.get(scanId);
  if (!job) {
    return null;
  }

  return {
    id: job.id,
    repository: job.repository,
    tag: job.tag,
    status: job.status,
    createdAt: job.createdAt,
    startedAt: job.startedAt,
    completedAt: job.completedAt,
    result: job.result,
    error: job.error
  };
};

const cleanupOldJobs = () => {
  const now = Date.now();
  const maxAge = 24 * 60 * 60 * 1000;

  for (const [scanId, job] of scanJobs) {
    if (job.completedAt) {
      const completedTime = new Date(job.completedAt).getTime();
      if (now - completedTime > maxAge) {
        scanJobs.delete(scanId);
      }
    }
  }
};

setInterval(cleanupOldJobs, 60 * 60 * 1000);

module.exports = {
  createScanJob,
  getScanJob,
  SCAN_STATUS
};
