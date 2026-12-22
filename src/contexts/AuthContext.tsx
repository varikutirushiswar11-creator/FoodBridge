import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Profile, UserRole } from '../types';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  getDbSnapshot,
  getStoredSessionUserId,
  loginWithEmail,
  registerAccount,
  setStoredSessionUserId,
  subscribeDb,
} from '../services/foodbridgeService';
import type { LocalDbState } from '../services/seedData';

interface AuthContextValue {
  user: Profile | null;
  db: LocalDbState;
  loading: boolean;
  isLiveSupabase: boolean;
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
  quickSwitchDemoRole: (email: string) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<LocalDbState>(() => getDbSnapshot());
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = subscribeDb(() => {
      const nextDb = getDbSnapshot();
      setDb(nextDb);
      const currentId = getStoredSessionUserId();
      if (currentId) {
        const updatedUser = nextDb.profiles.find((p) => p.id === currentId) || null;
        setUser(updatedUser);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    async function initAuth() {
      if (isSupabaseConfigured && supabase) {
        const { data } = await supabase.auth.getSession();
        if (data.session?.user) {
          const { data: prof } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', data.session.user.id)
            .single();
          if (prof) setUser(prof as Profile);
        }
      } else {
        const storedId = getStoredSessionUserId();
        if (storedId) {
          const snap = getDbSnapshot();
          const found = snap.profiles.find((p) => p.id === storedId && !p.is_suspended) || null;
          setUser(found);
        }
      }
      setLoading(false);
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
      if (profErr || !prof) throw new Error('Profile not found.');
      setUser(prof as Profile);
      return prof as Profile;
    }

    const prof = loginWithEmail(email);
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
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: input.email,
        password: input.password || 'TempPass123!',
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
      setUser(prof as Profile);
      return prof as Profile;
    }

    const prof = registerAccount(input);
    setUser(prof);
    return prof;
  };

  const logout = async (): Promise<void> => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    setStoredSessionUserId(null);
    setUser(null);
  };

  const quickSwitchDemoRole = (email: string) => {
    const prof = loginWithEmail(email);
    setUser(prof);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        db,
        loading,
        isLiveSupabase: isSupabaseConfigured,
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
