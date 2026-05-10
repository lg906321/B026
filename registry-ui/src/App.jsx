import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import HelmCharts from './pages/HelmCharts';
import Webhook from './pages/Webhook';
import Replication from './pages/Replication';
import ProxyCache from './pages/ProxyCache';
import Settings from './pages/Settings';

const App = () => {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route 
          path="/" 
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/helm" 
          element={
            <ProtectedRoute>
              <HelmCharts />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/webhook" 
          element={
            <ProtectedRoute>
              <Webhook />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/replication" 
          element={
            <ProtectedRoute>
              <Replication />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/proxy" 
          element={
            <ProtectedRoute>
              <ProxyCache />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/settings" 
          element={
            <ProtectedRoute>
              <Settings />
            </ProtectedRoute>
          } 
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
};

export default App;
