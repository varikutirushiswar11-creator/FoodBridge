import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getSafeAdminOAuthRedirectUrl, isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  AdminPermissions,
  AdminProfile,
  CommandCenterState,
  PermissionKey,
  Profile,
} from '../types';
import {
  DEFAULT_ROLE_PERMISSIONS,
  EMPTY_COMMAND_CENTER_STATE,
  fetchCommandCenterState,
} from '../services/commandCenterService';

interface AdminAuthContextValue {
  user: Profile | null;
  adminProfile: AdminProfile | null;
  permissions: AdminPermissions | null;
  state: CommandCenterState;
  loading: boolean;
  dbError: string | null;
  isLiveSupabase: boolean;
  hasPermission: (key: PermissionKey) => boolean;
  loginAdmin: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshState: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | undefined>(undefined);

export const AdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<Profile | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [permissions, setPermissions] = useState<AdminPermissions | null>(null);
  const [state, setState] = useState<CommandCenterState>(() =>
    structuredClone(EMPTY_COMMAND_CENTER_STATE)
  );
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);

  const loadAdminContext = useCallback(async (uid: string): Promise<boolean> => {
    if (!supabase) return false;
    const { data: prof, error: profErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .single();

    if (profErr || !prof) {
      await supabase.auth.signOut();
      throw new Error(
        'Access Denied: Your Google account is not authorized to access the FOODBRIDGE Command Center. Contact your system administrator.'
      );
    }
    const typedProf = prof as Profile;
    if (typedProf.role !== 'ADMIN' || typedProf.is_suspended || !typedProf.is_active) {
      await supabase.auth.signOut();
      throw new Error(
        'Access Denied: Your Google account is not authorized to access the FOODBRIDGE Command Center. Contact your system administrator.'
      );
    }

    const [{ data: admProf }, { data: admPerm }] = await Promise.all([
      supabase.from('admin_profiles').select('*').eq('user_id', uid).maybeSingle(),
      supabase.from('admin_permissions').select('*').eq('admin_user_id', uid).maybeSingle(),
    ]);

    const resolvedAdminProfile: AdminProfile = (admProf as AdminProfile | null) || {
      id: 'default',
      user_id: uid,
      staff_role: 'SUPER_ADMIN',
      department: 'Executive',
      is_active: true,
      created_at: typedProf.created_at,
    };

    if (!resolvedAdminProfile.is_active) {
      await supabase.auth.signOut();
      throw new Error('This administrative staff account is deactivated.');
    }

    const resolvedPerms: AdminPermissions = (admPerm as AdminPermissions | null) || {
      admin_user_id: uid,
      ...DEFAULT_ROLE_PERMISSIONS[resolvedAdminProfile.staff_role],
    };

    setUser(typedProf);
    setAdminProfile(resolvedAdminProfile);
    setPermissions(resolvedPerms);
    return true;
  }, []);

  const refreshState = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase || !user) return;
    try {
      setDbError(null);
      const next = await fetchCommandCenterState();
      setState(next);
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'Failed to load Command Center data.');
    }
  }, [user]);

  useEffect(() => {
    let sub: { unsubscribe: () => void } | null = null;
    async function init() {
      try {
        if (isSupabaseConfigured && supabase) {
          const { data } = await supabase.auth.getSession();
          if (data.session?.user) {
            await loadAdminContext(data.session.user.id);
          }

          const { data: authListener } = supabase.auth.onAuthStateChange(
            async (event, session) => {
              if (event === 'SIGNED_OUT' || !session?.user) {
                setUser(null);
                setAdminProfile(null);
                setPermissions(null);
                return;
              }
              if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
                try {
                  setDbError(null);
                  await loadAdminContext(session.user.id);
                } catch (err) {
                  setDbError(err instanceof Error ? err.message : 'Authorization failed.');
                }
              }
            }
          );
          sub = authListener.subscription;
        }
      } catch (err) {
        setDbError(err instanceof Error ? err.message : 'Authentication check failed.');
      } finally {
        setLoading(false);
      }
    }
    void init();
    return () => {
      sub?.unsubscribe();
    };
  }, [loadAdminContext]);

  useEffect(() => {
    if (!user || !isSupabaseConfigured || !supabase) return;
    void refreshState();

    const channel = supabase
      .channel('command-center-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'donations' }, () => {
        void refreshState();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ngo_profiles' }, () => {
        void refreshState();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'volunteer_tasks' }, () => {
        void refreshState();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'complaints' }, () => {
        void refreshState();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'admin_notifications' }, () => {
        void refreshState();
      })
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [user, refreshState]);

  const loginAdmin = async (email: string, password: string) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error(
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to command-center/.env.'
      );
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      throw new Error(error?.message || 'Invalid credentials.');
    }
    await loadAdminContext(data.user.id);
  };

  const loginWithGoogle = async () => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error(
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to command-center/.env.'
      );
    }
    const redirectTo = getSafeAdminOAuthRedirectUrl();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });
    if (error) {
      throw new Error(error.message || 'Failed to initiate Google Sign-In.');
    }
  };

  const logout = async () => {
    if (supabase) await supabase.auth.signOut();
    setUser(null);
    setAdminProfile(null);
    setPermissions(null);
    setState(structuredClone(EMPTY_COMMAND_CENTER_STATE));
  };

  const hasPermission = useCallback(
    (key: PermissionKey): boolean => {
      if (!adminProfile || !permissions) return false;
      if (adminProfile.staff_role === 'SUPER_ADMIN') return true;
      return Boolean(permissions[key]);
    },
    [adminProfile, permissions]
  );

  return (
    <AdminAuthContext.Provider
      value={{
        user,
        adminProfile,
        permissions,
        state,
        loading,
        dbError,
        isLiveSupabase: isSupabaseConfigured,
        hasPermission,
        loginAdmin,
        loginWithGoogle,
        logout,
        refreshState,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used within AdminAuthProvider');
  return ctx;
}
