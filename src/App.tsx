import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Building2,
  ClipboardCheck,
  ClipboardList,
  FlaskConical,
  LayoutDashboard,
  Package,
  PlusCircle,
  Search,
  ShieldAlert,
  Truck,
  Users,
} from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { DashboardLayout, type NavItem } from './layouts/DashboardLayout';
import { InstallPwaBanner } from './components/common/InstallPwaBanner';

// Auth & Shared
import { WelcomePage } from './pages/auth/WelcomePage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { AuthCallbackPage } from './pages/auth/AuthCallbackPage';
import { CompleteProfilePage } from './pages/auth/CompleteProfilePage';
import { NotificationsPage } from './pages/shared/NotificationsPage';
import { ProfilePage } from './pages/shared/ProfilePage';

// Donor
import { DonorDashboardPage } from './pages/donor/DonorDashboardPage';
import { CreateDonationPage } from './pages/donor/CreateDonationPage';
import { DonorDonationsPage } from './pages/donor/DonorDonationsPage';

// NGO
import { NgoDashboardPage } from './pages/ngo/NgoDashboardPage';
import { NgoBrowseDonationsPage } from './pages/ngo/NgoBrowseDonationsPage';
import { NgoAcceptedDonationsPage } from './pages/ngo/NgoAcceptedDonationsPage';
import { NgoVerificationPage } from './pages/ngo/NgoVerificationPage';

// Volunteer
import { VolunteerDashboardPage } from './pages/volunteer/VolunteerDashboardPage';
import { VolunteerTasksPage } from './pages/volunteer/VolunteerTasksPage';
import { VolunteerHistoryPage } from './pages/volunteer/VolunteerHistoryPage';

// Admin
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminNgoVerificationPage } from './pages/admin/AdminNgoVerificationPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminMonitoringPage } from './pages/admin/AdminMonitoringPage';
import { AdminAiTestingPage } from './pages/admin/AdminAiTestingPage';
import { AdminQaDashboardPage } from './pages/admin/AdminQaDashboardPage';

const donorNav: NavItem[] = [
  { to: '/donor', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/donor/create', label: 'Create Donation', icon: PlusCircle },
  { to: '/donor/donations', label: 'My Donations', icon: Package },
];

const ngoNav: NavItem[] = [
  { to: '/ngo', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/ngo/browse', label: 'Available Food', icon: Search },
  { to: '/ngo/accepted', label: 'Accepted', icon: Package },
  { to: '/ngo/verification', label: 'Verification', icon: Building2 },
];

const volunteerNav: NavItem[] = [
  { to: '/volunteer', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/volunteer/tasks', label: 'Pickup Tasks', icon: Truck },
  { to: '/volunteer/history', label: 'History & Rewards', icon: Award },
];

const adminNav: NavItem[] = [
  { to: '/admin', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/ngos', label: 'NGO Verification', icon: ClipboardCheck },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/monitoring', label: 'Monitoring', icon: ShieldAlert },
  { to: '/admin/ai-testing', label: 'AI Testing', icon: FlaskConical },
  { to: '/admin/qa-dashboard', label: 'QA Dashboard', icon: ClipboardList },
];

const SharedLayoutWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const navMap = {
    DONOR: donorNav,
    NGO: ngoNav,
    VOLUNTEER: volunteerNav,
    ADMIN: adminNav,
  };
  const role = user?.role || 'DONOR';
  return (
    <DashboardLayout navItems={navMap[role]} roleLabel={role}>
      {children}
    </DashboardLayout>
  );
};

const RootRedirect: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/welcome" replace />;
  const home = {
    DONOR: '/donor',
    NGO: '/ngo',
    VOLUNTEER: '/volunteer',
    ADMIN: '/admin',
  }[user.role];
  return <Navigate to={home} replace />;
};

export function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/welcome" element={<WelcomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="/complete-profile" element={<CompleteProfilePage />} />

          {/* Shared Protected Routes */}
          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <SharedLayoutWrapper>
                  <NotificationsPage />
                </SharedLayoutWrapper>
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <SharedLayoutWrapper>
                  <ProfilePage />
                </SharedLayoutWrapper>
              </ProtectedRoute>
            }
          />

          {/* Donor Routes */}
          <Route
            path="/donor"
            element={
              <ProtectedRoute allowedRoles={['DONOR']}>
                <DashboardLayout navItems={donorNav} roleLabel="Donor">
                  <DonorDashboardPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/donor/create"
            element={
              <ProtectedRoute allowedRoles={['DONOR']}>
                <DashboardLayout navItems={donorNav} roleLabel="Donor">
                  <CreateDonationPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/donor/donations"
            element={
              <ProtectedRoute allowedRoles={['DONOR']}>
                <DashboardLayout navItems={donorNav} roleLabel="Donor">
                  <DonorDonationsPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />

          {/* NGO Routes */}
          <Route
            path="/ngo"
            element={
              <ProtectedRoute allowedRoles={['NGO']}>
                <DashboardLayout navItems={ngoNav} roleLabel="NGO">
                  <NgoDashboardPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/ngo/browse"
            element={
              <ProtectedRoute allowedRoles={['NGO']}>
                <DashboardLayout navItems={ngoNav} roleLabel="NGO">
                  <NgoBrowseDonationsPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/ngo/accepted"
            element={
              <ProtectedRoute allowedRoles={['NGO']}>
                <DashboardLayout navItems={ngoNav} roleLabel="NGO">
                  <NgoAcceptedDonationsPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/ngo/verification"
            element={
              <ProtectedRoute allowedRoles={['NGO']}>
                <DashboardLayout navItems={ngoNav} roleLabel="NGO">
                  <NgoVerificationPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />

          {/* Volunteer Routes */}
          <Route
            path="/volunteer"
            element={
              <ProtectedRoute allowedRoles={['VOLUNTEER']}>
                <DashboardLayout navItems={volunteerNav} roleLabel="Volunteer">
                  <VolunteerDashboardPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/volunteer/tasks"
            element={
              <ProtectedRoute allowedRoles={['VOLUNTEER']}>
                <DashboardLayout navItems={volunteerNav} roleLabel="Volunteer">
                  <VolunteerTasksPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/volunteer/history"
            element={
              <ProtectedRoute allowedRoles={['VOLUNTEER']}>
                <DashboardLayout navItems={volunteerNav} roleLabel="Volunteer">
                  <VolunteerHistoryPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />

          {/* Admin Routes */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <DashboardLayout navItems={adminNav} roleLabel="Admin">
                  <AdminDashboardPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/ngos"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <DashboardLayout navItems={adminNav} roleLabel="Admin">
                  <AdminNgoVerificationPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <DashboardLayout navItems={adminNav} roleLabel="Admin">
                  <AdminUsersPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/monitoring"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <DashboardLayout navItems={adminNav} roleLabel="Admin">
                  <AdminMonitoringPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/ai-testing"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <DashboardLayout navItems={adminNav} roleLabel="Admin">
                  <AdminAiTestingPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/qa-dashboard"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <DashboardLayout navItems={adminNav} roleLabel="Admin">
                  <AdminQaDashboardPage />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <InstallPwaBanner />
      </BrowserRouter>
    </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
