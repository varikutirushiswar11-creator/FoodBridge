import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { DatabaseState, Profile, UserRole } from '../types';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  getLocalDbSnapshot,
  getStoredSessionUserId,
  loadDatabaseForUser,
  loginLocalWithEmail,
  registerLocalAccount,
  setStoredSessionUserId,
  subscribeDb,
} from '../services/foodbridgeService';
import { EMPTY_DATABASE_STATE } from '../services/supabaseDb';

interface AuthContextValue {
  user: Profile | null;
  db: DatabaseState;
  loading: boolean;
  dbError: string | null;
  isLiveSupabase: boolean;
  refreshDb: () => Promise<void>;
  login: (email: string, password?: string) => Promise<Profile>;
  register: (input: {
    email: string;
    password?: string;
    full_name: string;
    phone: string;
    role: Exclude<UserRole, 'ADMIN'>;
    organisationOrBusinessName?: string;
    address?: string;
    registrationNumber?: string;
    organisationType?: string;
    vehicleType?: string;
  }) => Promise<Profile>;
  logout: () => Promise<void>;
  quickSwitchDemoRole: (email: string) => Profile;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<DatabaseState>(() => structuredClone(EMPTY_DATABASE_STATE));
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);

  const refreshDb = useCallback(async () => {
    try {
      setDbError(null);
      const nextState = await loadDatabaseForUser(user);
      setDb(nextState);
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'Database connection error.');
    }
  }, [user]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      const unsub = subscribeDb(() => {
        setDb(getLocalDbSnapshot());
      });
      return unsub;
    }

    if (!supabase || !user) return;
    const channel = supabase
      .channel('foodbridge-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'donations' }, () => {
        void refreshDb();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => {
        void refreshDb();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'volunteer_tasks' }, () => {
        void refreshDb();
      })
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [user, refreshDb]);

  useEffect(() => {
    if (user) {
      void refreshDb();
    } else {
      setDb(structuredClone(EMPTY_DATABASE_STATE));
    }
  }, [user, refreshDb]);

  useEffect(() => {
    async function initAuth() {
      try {
        if (isSupabaseConfigured && supabase) {
          const { data, error } = await supabase.auth.getSession();
          if (error) throw error;
          if (data.session?.user) {
            const { data: prof, error: profErr } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', data.session.user.id)
              .single();
            if (profErr) throw profErr;
            if (prof) setUser(prof as Profile);
          }
        } else {
          const storedId = getStoredSessionUserId();
          if (storedId) {
            const snap = getLocalDbSnapshot();
            const found = snap.profiles.find((p) => p.id === storedId && !p.is_suspended) || null;
            setUser(found);
          }
        }
      } catch (err) {
        setDbError(err instanceof Error ? err.message : 'Authentication initialization failed.');
      } finally {
        setLoading(false);
      }
    }
    void initAuth();
  }, []);

  const login = async (email: string, password?: string): Promise<Profile> => {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password: password || '',
      });
      if (error) throw error;
      const { data: prof, error: profErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single();
      if (profErr || !prof) throw new Error('User profile not found in database.');
      if ((prof as Profile).is_suspended) {
        await supabase.auth.signOut();
        throw new Error('This account has been suspended by an administrator.');
      }
      setUser(prof as Profile);
      return prof as Profile;
    }

    const prof = loginLocalWithEmail(email);
    setUser(prof);
    return prof;
  };

  const register = async (input: {
    email: string;
    password?: string;
    full_name: string;
    phone: string;
    role: Exclude<UserRole, 'ADMIN'>;
    organisationOrBusinessName?: string;
    address?: string;
    registrationNumber?: string;
    organisationType?: string;
    vehicleType?: string;
  }): Promise<Profile> => {
    if ((input.role as string) === 'ADMIN') {
      throw new Error('Admin accounts cannot be created via public registration.');
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: input.email,
        password: input.password || '',
      });
      if (error) throw error;
      if (!data.user) throw new Error('Registration failed.');

      const { data: prof, error: profErr } = await supabase
        .from('profiles')
        .insert({
          id: data.user.id,
          email: input.email,
          full_name: input.full_name,
          phone: input.phone,
          role: input.role,
        })
        .select()
        .single();
      if (profErr) throw profErr;

      if (input.role === 'DONOR') {
        await supabase.from('donor_profiles').insert({
          user_id: data.user.id,
          business_name: input.organisationOrBusinessName || input.full_name,
          address: input.address || '',
        });
      } else if (input.role === 'NGO') {
        await supabase.from('ngo_profiles').insert({
          user_id: data.user.id,
          organisation_name: input.organisationOrBusinessName || input.full_name,
          organisation_type: input.organisationType || 'Trust',
          registration_number: input.registrationNumber || '',
          contact_person: input.full_name,
          phone: input.phone,
          email: input.email,
          full_address: input.address || '',
        });
      } else if (input.role === 'VOLUNTEER') {
        await supabase.from('volunteer_profiles').insert({
          user_id: data.user.id,
          vehicle_type: input.vehicleType || 'Two-Wheeler',
        });
      }

      setUser(prof as Profile);
      return prof as Profile;
    }

    const prof = registerLocalAccount(input);
    setUser(prof);
    return prof;
  };

  const logout = async (): Promise<void> => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    setStoredSessionUserId(null);
    setUser(null);
    setDb(structuredClone(EMPTY_DATABASE_STATE));
  };

  const quickSwitchDemoRole = (email: string): Profile => {
    const prof = loginLocalWithEmail(email);
    setUser(prof);
    return prof;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        db,
        loading,
        dbError,
        isLiveSupabase: isSupabaseConfigured,
        refreshDb,
        login,
        register,
        logout,
        quickSwitchDemoRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
