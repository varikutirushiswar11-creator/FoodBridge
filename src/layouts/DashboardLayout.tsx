import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Languages,
  LogOut,
  type LucideIcon,
  Settings,
  User as UserIcon,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { FoodBridgeLogo } from '../components/common/FoodBridgeLogo';

const TELUGU_LABELS: Record<string, string> = {
  Dashboard: 'డాష్‌బోర్డ్',
  'Create Donation': 'దానం సృష్టించండి',
  'My Donations': 'నా దానాలు',
  'Available Food': 'అందుబాటులో ఉన్న ఆహారం',
  Accepted: 'ఆమోదించబడినవి',
  Verification: 'ధృవీకరణ',
  'Pickup Tasks': 'పికప్ పనులు',
  'History & Rewards': 'చరిత్ర & రివార్డులు',
  Analytics: 'విశ్లేషణలు',
  'NGO Verification': 'NGO ధృవీకరణ',
  Users: 'వినియోగదారులు',
  Monitoring: 'పర్యవేక్షణ',
  'AI Testing': 'AI పరీక్ష',
  'QA Dashboard': 'QA డాష్‌బోర్డ్',
  Notifications: 'నోటిఫికేషన్లు',
  'Profile & Settings': 'ప్రొఫైల్ & సెట్టింగ్స్',
  'Sign Out': 'సైన్ అవుట్',
};

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

interface DashboardLayoutProps {
  navItems: NavItem[];
  roleLabel: string;
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  navItems,
  roleLabel,
  children,
}) => {
  const { user, db, dbError, logout, isLiveSupabase } = useAuth();
  const navigate = useNavigate();
  const [lang, setLang] = useState<'en' | 'te'>(() => {
    try {
      return localStorage.getItem('foodbridge_lang') === 'te' ? 'te' : 'en';
    } catch {
      return 'en';
    }
  });
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const toggleLanguage = () => {
    const next = lang === 'en' ? 'te' : 'en';
    setLang(next);
    try {
      localStorage.setItem('foodbridge_lang', next);
    } catch {}
  };

  const tLabel = (label: string) => (lang === 'te' ? TELUGU_LABELS[label] || label : label);

  const unreadCount = db.notifications.filter(
    (n) => n.user_id === user?.id && !n.is_read
  ).length;

  const handleLogout = async () => {
    await logout();
    navigate('/welcome');
  };

  return (
    <div className="min-h-screen bg-[#F7FAF8] flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-[#E4EBE5] z-30">
        <div className="p-5 border-b border-[#E4EBE5] flex items-center justify-between">
          <FoodBridgeLogo size="sm" />
        </div>

        <div className="px-4 py-3">
          <div className="px-3 py-2 rounded-xl bg-[#E6F5E9] border border-[#CBE7D1] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#075C27]" />
            <span className="text-xs font-bold text-[#075C27] uppercase tracking-wider">
              {roleLabel} Portal
            </span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to.split('/').length <= 2}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#075C27] text-white shadow-xs'
                    : 'text-[#68746C] hover:bg-[#F7FAF8] hover:text-[#17231B]'
                }`
              }
            >
              <item.icon className="w-4 h-4 shrink-0" />
              <span>{tLabel(item.label)}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-[#E4EBE5] space-y-1">
          <NavLink
            to="/notifications"
            className={({ isActive }) =>
              `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                isActive ? 'bg-[#E6F5E9] text-[#075C27]' : 'text-[#68746C] hover:bg-[#F7FAF8]'
              }`
            }
          >
            <span className="flex items-center gap-3">
              <Bell className="w-4 h-4" />
              {tLabel('Notifications')}
            </span>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-[#DC4545] text-white">
                {unreadCount}
              </span>
            )}
          </NavLink>

          <NavLink
            to="/profile"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                isActive ? 'bg-[#E6F5E9] text-[#075C27]' : 'text-[#68746C] hover:bg-[#F7FAF8]'
              }`
            }
          >
            <UserIcon className="w-4 h-4" />
            <span>{tLabel('Profile & Settings')}</span>
          </NavLink>

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#DC4545] hover:bg-[#FDECEC] transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>{tLabel('Sign Out')}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-h-screen pb-20 md:pb-6">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-[#E4EBE5] px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3 md:hidden">
            <FoodBridgeLogo size="sm" />
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs text-[#68746C]">
            <span
              className={`w-2 h-2 rounded-full ${
                isLiveSupabase ? 'bg-[#168A36]' : 'bg-[#F5A623]'
              }`}
            />
            <span>
              {isLiveSupabase
                ? 'Connected to Supabase Live'
                : 'Local Interactive Sandbox (Set VITE_SUPABASE_URL in .env for live DB)'}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleLanguage}
              className="px-2.5 py-1.5 rounded-xl bg-[#F7FAF8] border border-[#E4EBE5] text-xs font-semibold text-[#075C27] hover:bg-[#E6F5E9] inline-flex items-center gap-1"
              aria-label="Toggle Telugu or English language"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{lang === 'te' ? 'EN' : 'తెలుగు'}</span>
            </button>
            <button
              onClick={() => navigate('/notifications')}
              className="relative p-2 rounded-xl bg-[#F7FAF8] border border-[#E4EBE5] text-[#17231B] hover:bg-[#E6F5E9]"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#DC4545] text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              onClick={() => navigate('/profile')}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#F7FAF8] border border-[#E4EBE5] hover:bg-[#E6F5E9]"
            >
              <div className="w-6 h-6 rounded-full bg-[#168A36] text-white text-xs font-bold flex items-center justify-center">
                {user?.full_name.charAt(0).toUpperCase()}
              </div>
              <span className="text-xs font-semibold text-[#17231B] hidden sm:inline">
                {user?.full_name}
              </span>
            </button>

            <button
              onClick={handleLogout}
              className="md:hidden p-2 rounded-xl text-[#DC4545] hover:bg-[#FDECEC]"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          {isOffline && (
            <div className="mb-4 p-3 rounded-xl bg-[#FFF5E5] border border-[#F5D6A7] text-[#B87300] text-xs font-medium flex items-center gap-2">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>
                You are currently offline. Cached data remains viewable; reconnect to submit updates.
              </span>
            </div>
          )}
          {dbError && (
            <div className="mb-4 p-3.5 rounded-xl bg-[#FDECEC] border border-[#F5C2C2] text-[#DC4545] text-xs font-medium">
              Database Error: {dbError}
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E4EBE5] px-2 py-1.5 flex items-center justify-around">
        {navItems.slice(0, 4).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to.split('/').length <= 2}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[11px] font-medium ${
                isActive ? 'text-[#075C27] bg-[#E6F5E9]' : 'text-[#68746C]'
              }`
            }
          >
            <item.icon className="w-4 h-4" />
            <span className="truncate max-w-[64px]">{item.label.split(' ')[0]}</span>
          </NavLink>
        ))}
        <NavLink
          to="/profile"
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[11px] font-medium ${
              isActive ? 'text-[#075C27] bg-[#E6F5E9]' : 'text-[#68746C]'
            }`
          }
        >
          <Settings className="w-4 h-4" />
          <span>Profile</span>
        </NavLink>
      </nav>
    </div>
  );
};
