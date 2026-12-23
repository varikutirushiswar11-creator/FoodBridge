import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  ClipboardCheck,
  Cpu,
  FileSearch,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  Package,
  Settings,
  Shield,
  Truck,
  UserCog,
  Utensils,
  X,
} from 'lucide-react';
import { useAdminAuth } from '../contexts/AdminAuthContext';

const SIDEBAR_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/live-operations', label: 'Live Operations', icon: Activity },
  { to: '/live-map', label: 'Live Map', icon: MapIcon },
  { to: '/donations', label: 'Donations', icon: Package },
  { to: '/ngos', label: 'NGOs', icon: Building2 },
  { to: '/donors', label: 'Donors', icon: Utensils },
  { to: '/volunteers', label: 'Volunteers', icon: Truck },
  { to: '/verification', label: 'Verification Center', icon: ClipboardCheck },
  { to: '/complaints', label: 'Complaints', icon: AlertTriangle },
  { to: '/ai-intelligence', label: 'AI Intelligence', icon: Cpu },
  { to: '/impact-analytics', label: 'Impact Analytics', icon: BarChart3 },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/staff', label: 'Staff Management', icon: UserCog },
  { to: '/audit-logs', label: 'Audit Logs', icon: FileSearch },
  { to: '/system-health', label: 'System Health', icon: HeartPulse },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const CommandCenterLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, adminProfile, state, dbError, isLiveSupabase, logout } = useAdminAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const unresolvedAlerts = state.adminNotifications.filter((n) => !n.is_resolved).length;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-[#E2EAE4] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#075C27] text-white flex items-center justify-center shadow-xs">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-extrabold tracking-tight text-[#17231B]">
              Food<span className="text-[#168A36]">Bridge</span>
            </p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#5E6B62]">
              Command Center
            </p>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[#5E6B62]"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-3 py-2.5 border-b border-[#E2EAE4] bg-[#F6FAF7]">
        <p className="text-xs font-bold text-[#17231B] truncate">{user?.full_name}</p>
        <p className="text-[11px] font-semibold text-[#075C27]">
          {adminProfile?.staff_role.replace(/_/g, ' ')}
        </p>
      </div>

      <nav className="flex-1 p-2.5 space-y-0.5 overflow-y-auto">
        {SIDEBAR_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-[#075C27] text-white'
                  : 'text-[#5E6B62] hover:bg-[#E6F5E9] hover:text-[#075C27]'
              }`
            }
          >
            <span className="flex items-center gap-2.5">
              <item.icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </span>
            {item.to === '/notifications' && unresolvedAlerts > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#DC4545] text-white">
                {unresolvedAlerts}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-[#E2EAE4]">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-[#DC4545] hover:bg-[#FDECEC]"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6FAF7] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-[#E2EAE4] z-30">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 bg-white h-full z-10 shadow-xl">{navContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-[#E2EAE4] px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#E2EAE4] text-[#17231B]"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs">
              <span
                className={`w-2 h-2 rounded-full ${
                  isLiveSupabase ? 'bg-[#168A36]' : 'bg-[#DC4545]'
                }`}
              />
              <span className="font-medium text-[#5E6B62]">
                {isLiveSupabase
                  ? 'Connected to Shared FoodBridge Supabase'
                  : 'Supabase Disconnected — Configure .env'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => navigate('/notifications')}
              className="relative p-2 rounded-lg bg-[#F6FAF7] border border-[#E2EAE4] text-[#17231B] hover:bg-[#E6F5E9]"
              aria-label="Admin Notifications"
            >
              <Bell className="w-4 h-4" />
              {unresolvedAlerts > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#DC4545] text-white text-[10px] font-bold flex items-center justify-center">
                  {unresolvedAlerts}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {dbError && (
            <div className="mb-4 p-3 rounded-xl bg-[#FDECEC] border border-[#F5C2C2] text-[#DC4545] text-xs font-medium">
              Database Error: {dbError}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
};
