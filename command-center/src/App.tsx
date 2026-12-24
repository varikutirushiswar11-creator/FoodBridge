import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminAuthProvider, useAdminAuth } from './contexts/AdminAuthContext';
import { CommandCenterLayout } from './layouts/CommandCenterLayout';

import { AdminLoginPage } from './pages/AdminLoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { LiveOperationsPage } from './pages/LiveOperationsPage';
import { LiveMapPage } from './pages/LiveMapPage';
import { DonationsPage } from './pages/DonationsPage';
import { DonorsPage, NgosPage, VolunteersPage } from './pages/UserManagementPages';
import { VerificationCenterPage } from './pages/VerificationCenterPage';
import { ComplaintsPage } from './pages/ComplaintsPage';
import { AiIntelligencePage } from './pages/AiIntelligencePage';
import { ImpactAnalyticsPage } from './pages/ImpactAnalyticsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { StaffManagementPage } from './pages/StaffManagementPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { SystemHealthPage } from './pages/SystemHealthPage';
import { SettingsPage } from './pages/SettingsPage';

const RequireAdmin: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAdminAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F6FAF7] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-[#E6F5E9] border-t-[#075C27] rounded-full animate-spin" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <CommandCenterLayout>{children}</CommandCenterLayout>;
};

export function App() {
  return (
    <AdminAuthProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route path="/login" element={<AdminLoginPage />} />
          <Route path="/" element={<RequireAdmin><OverviewPage /></RequireAdmin>} />
          <Route path="/live-operations" element={<RequireAdmin><LiveOperationsPage /></RequireAdmin>} />
          <Route path="/live-map" element={<RequireAdmin><LiveMapPage /></RequireAdmin>} />
          <Route path="/donations" element={<RequireAdmin><DonationsPage /></RequireAdmin>} />
          <Route path="/ngos" element={<RequireAdmin><NgosPage /></RequireAdmin>} />
          <Route path="/donors" element={<RequireAdmin><DonorsPage /></RequireAdmin>} />
          <Route path="/volunteers" element={<RequireAdmin><VolunteersPage /></RequireAdmin>} />
          <Route path="/verification" element={<RequireAdmin><VerificationCenterPage /></RequireAdmin>} />
          <Route path="/complaints" element={<RequireAdmin><ComplaintsPage /></RequireAdmin>} />
          <Route path="/ai-intelligence" element={<RequireAdmin><AiIntelligencePage /></RequireAdmin>} />
          <Route path="/impact-analytics" element={<RequireAdmin><ImpactAnalyticsPage /></RequireAdmin>} />
          <Route path="/notifications" element={<RequireAdmin><NotificationsPage /></RequireAdmin>} />
          <Route path="/staff" element={<RequireAdmin><StaffManagementPage /></RequireAdmin>} />
          <Route path="/audit-logs" element={<RequireAdmin><AuditLogsPage /></RequireAdmin>} />
          <Route path="/system-health" element={<RequireAdmin><SystemHealthPage /></RequireAdmin>} />
          <Route path="/settings" element={<RequireAdmin><SettingsPage /></RequireAdmin>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AdminAuthProvider>
  );
}

export default App;
