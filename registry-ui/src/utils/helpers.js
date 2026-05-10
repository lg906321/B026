import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

export const formatBytes = (bytes, decimals = 2) => {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB'];
  
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
};

export const formatDate = (dateString) => {
  if (!dateString) return '-';
  return dayjs(dateString).format('YYYY-MM-DD HH:mm:ss');
};

export const formatTimeAgo = (dateString) => {
  if (!dateString) return '-';
  return dayjs(dateString).fromNow();
};

export const shortenDigest = (digest, length = 12) => {
  if (!digest) return '-';
  if (digest.length <= length + 2) return digest;
  
  const prefix = digest.startsWith('sha256:') ? 'sha256:' : '';
  const hash = digest.replace('sha256:', '');
  
  if (hash.length <= length) return digest;
  
  return `${prefix}${hash.substring(0, length / 2)}...${hash.substring(hash.length - length / 2)}`;
};

export const isAuthenticated = () => {
  const token = localStorage.getItem('token');
  return !!token;
};

export const getCurrentUser = () => {
  const user = localStorage.getItem('user');
  return user ? JSON.parse(user) : null;
};

export const logout = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
};
