import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { DatabaseState, Profile, UserRole } from '../types';
import { getSafeOAuthRedirectUrl, isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  getLocalDbSnapshot,
  getStoredSessionUserId,
  loadDatabaseForUser,
  loginLocalWithEmail,
  registerLocalAccount,
  setStoredSessionUserId,
  subscribeDb,
  isValidPhoneNumber,
} from '../services/foodbridgeService';
import { validateRealAddress } from '../utils/geo';
import { EMPTY_DATABASE_STATE } from '../services/supabaseDb';

export interface PendingOAuthUser {
  id: string;
  email: string;
  fullName: string;
  emailVerified: boolean;
}

interface CompleteOAuthProfileInput {
  role: Exclude<UserRole, 'ADMIN'>;
  full_name: string;
  phone: string;
  organisationOrBusinessName?: string;
  organisationType?: string;
  registrationNumber?: string;
  address: string;
  serviceArea?: string;
  isAvailable?: boolean;
  vehicleType?: string;
  vehicleNumber?: string;
}

interface AuthContextValue {
  user: Profile | null;
  pendingOAuthUser: PendingOAuthUser | null;
  db: DatabaseState;
  loading: boolean;
  dbError: string | null;
  isLiveSupabase: boolean;
  refreshDb: () => Promise<void>;
  login: (email: string, password?: string) => Promise<Profile | null>;
  loginWithGoogle: (intendedRole?: Exclude<UserRole, 'ADMIN'>) => Promise<void>;
  completeOAuthProfile: (input: CompleteOAuthProfileInput) => Promise<Profile>;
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
  const [pendingOAuthUser, setPendingOAuthUser] = useState<PendingOAuthUser | null>(null);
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

  const resolveSupabaseUser = useCallback(
    async (authUser: {
      id: string;
      email?: string;
      email_confirmed_at?: string | null;
      user_metadata?: Record<string, unknown>;
    }) => {
      if (!supabase) return;
      const { data: prof, error: profErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();

      if (profErr) {
        throw new Error(`Failed to verify user profile: ${profErr.message}`);
      }

      if (prof) {
        const typed = prof as Profile;
        if (typed.is_suspended) {
          await supabase.auth.signOut();
          setUser(null);
          setPendingOAuthUser(null);
          throw new Error('This account has been suspended by an administrator.');
        }
        setUser(typed);
        setPendingOAuthUser(null);
      } else {
        // First-time OAuth user: require verified email before profile creation
        const emailVerified = Boolean(authUser.email_confirmed_at);
        if (!emailVerified) {
          await supabase.auth.signOut();
          throw new Error('Google email must be verified before creating a FoodBridge profile.');
        }
        setUser(null);
        setPendingOAuthUser({
          id: authUser.id,
          email: authUser.email || '',
          fullName: String(authUser.user_metadata?.full_name || authUser.user_metadata?.name || ''),
          emailVerified,
        });
      }
    },
    []
  );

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
      .on('postgres_changes', { event: '*', schema: 'public', table: 'volunteer_profiles' }, () => {
        void refreshDb();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'donor_profiles' }, () => {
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
    let subscription: { unsubscribe: () => void } | null = null;

    async function initAuth() {
      try {
        if (isSupabaseConfigured && supabase) {
          const { data, error } = await supabase.auth.getSession();
          if (error) {
        if (/rate limit|over_email_send_rate_limit/i.test(error.message)) {
          throw new Error(
            'Supabase free email limit reached (2 confirmation emails/hour). Please tap "Continue with Google" above for instant signup, or disable "Confirm email" / add Custom SMTP in Supabase Auth settings.'
          );
        }
        throw error;
      }
          if (data.session?.user) {
            await resolveSupabaseUser(data.session.user);
          }

          const { data: authListener } = supabase.auth.onAuthStateChange(
            async (event, session) => {
              if (event === 'SIGNED_OUT' || !session?.user) {
                setUser(null);
                setPendingOAuthUser(null);
                return;
              }
              if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
                try {
                  setDbError(null);
                  await resolveSupabaseUser(session.user);
                } catch (err) {
                  setDbError(err instanceof Error ? err.message : 'Authentication error.');
                }
              }
            }
          );
          subscription = authListener.subscription;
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

    return () => {
      subscription?.unsubscribe();
    };
  }, [resolveSupabaseUser]);

  const login = async (email: string, password?: string): Promise<Profile | null> => {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password: password || '',
      });
      if (error) {
        if (/rate limit|over_email_send_rate_limit/i.test(error.message)) {
          throw new Error(
            'Supabase free email limit reached (2 confirmation emails/hour). Please tap "Continue with Google" above for instant signup, or disable "Confirm email" / add Custom SMTP in Supabase Auth settings.'
          );
        }
        throw error;
      }
      const { data: prof, error: profErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .maybeSingle();
      if (profErr) throw new Error(profErr.message);
      if (!prof) {
        setPendingOAuthUser({
          id: data.user.id,
          email: data.user.email || email,
          fullName: String(data.user.user_metadata?.full_name || ''),
          emailVerified: Boolean(data.user.email_confirmed_at),
        });
        return null;
      }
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

  const loginWithGoogle = async (intendedRole?: Exclude<UserRole, 'ADMIN'>): Promise<void> => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error(
        'Google Sign-In requires Supabase configuration (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY).'
      );
    }
    if (intendedRole) {
      sessionStorage.setItem('foodbridge_oauth_intended_role', intendedRole);
    }
    const redirectTo = getSafeOAuthRedirectUrl('/auth/callback');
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

  const completeOAuthProfile = async (input: CompleteOAuthProfileInput): Promise<Profile> => {
    if (!isSupabaseConfigured || !supabase || !pendingOAuthUser) {
      throw new Error('No pending Google authentication session found.');
    }
    if ((input.role as string) === 'ADMIN') {
      throw new Error('Admin accounts cannot be created via public registration.');
    }
    if (!isValidPhoneNumber(input.phone)) {
      throw new Error('Please enter a valid 10-digit mobile number.');
    }
    const addrCheck = validateRealAddress(input.address);
    if (!addrCheck.valid) {
      throw new Error(addrCheck.reason || 'Please enter a valid physical address.');
    }

    // Prevent duplicate profile creation
    const { data: existing } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', pendingOAuthUser.id)
      .maybeSingle();
    if (existing) {
      const typed = existing as Profile;
      setUser(typed);
      setPendingOAuthUser(null);
      return typed;
    }

    const { data: prof, error: profErr } = await supabase
      .from('profiles')
      .insert({
        id: pendingOAuthUser.id,
        email: pendingOAuthUser.email,
        full_name: input.full_name.trim(),
        phone: input.phone.trim(),
        role: input.role,
      })
      .select()
      .single();
    if (profErr || !prof) {
      throw new Error(profErr?.message || 'Failed to create user profile.');
    }

    if (input.role === 'DONOR') {
      const { error: dErr } = await supabase.from('donor_profiles').insert({
        user_id: pendingOAuthUser.id,
        business_name: input.organisationOrBusinessName?.trim() || input.full_name.trim(),
        address: input.address.trim(),
      });
      if (dErr) throw new Error(dErr.message);
    } else if (input.role === 'NGO') {
      const { error: nErr } = await supabase.from('ngo_profiles').insert({
        user_id: pendingOAuthUser.id,
        organisation_name: input.organisationOrBusinessName?.trim() || input.full_name.trim(),
        organisation_type: input.organisationType || 'Orphanage',
        registration_number: input.registrationNumber?.trim() || '',
        contact_person: input.full_name.trim(),
        phone: input.phone.trim(),
        email: pendingOAuthUser.email,
        full_address: input.address.trim(),
        verification_status: 'PENDING',
      });
      if (nErr) throw new Error(nErr.message);
    } else if (input.role === 'VOLUNTEER') {
      const { error: vErr } = await supabase.from('volunteer_profiles').insert({
        user_id: pendingOAuthUser.id,
        address: input.address.trim(),
        service_area: input.serviceArea?.trim() || '',
        is_available: input.isAvailable ?? true,
        vehicle_type: input.vehicleType || 'Two-Wheeler',
        vehicle_number: input.vehicleNumber?.trim() || null,
      });
      if (vErr) throw new Error(vErr.message);
    }

    const typed = prof as Profile;
    setUser(typed);
    setPendingOAuthUser(null);
    return typed;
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
    if (!isValidPhoneNumber(input.phone)) {
      throw new Error('Please enter a valid 10-digit mobile number.');
    }
    const addrCheck = validateRealAddress(input.address);
    if (!addrCheck.valid) {
      throw new Error(addrCheck.reason || 'Please enter a valid physical address.');
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: input.email,
        password: input.password || '',
      });
      if (error) {
        if (/rate limit|over_email_send_rate_limit/i.test(error.message)) {
          throw new Error(
            'Supabase free email limit reached (2 confirmation emails/hour). Please tap "Continue with Google" above for instant signup, or disable "Confirm email" / add Custom SMTP in Supabase Auth settings.'
          );
        }
        if (/already registered|already exists/i.test(error.message)) {
          throw new Error('An account with this email already exists. Please sign in instead.');
        }
        throw new Error(error.message || 'Authentication signup failed.');
      }
      if (!data.user) throw new Error('Registration failed: no user record returned.');
      if (!data.session) {
        throw new Error(
          'Account created, but Supabase "Confirm email" is enabled so no active session was issued yet. Please check your email inbox to confirm before signing in, or tap "Continue with Google" for instant signup.'
        );
      }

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
      if (profErr) throw new Error(profErr.message || 'Failed to save user profile.');

      if (input.role === 'DONOR') {
        const { error: donorErr } = await supabase.from('donor_profiles').insert({
          user_id: data.user.id,
          business_name: input.organisationOrBusinessName || input.full_name,
          address: input.address || '',
        });
        if (donorErr) throw new Error(donorErr.message || 'Failed to save donor profile.');
      } else if (input.role === 'NGO') {
        const { error: ngoErr } = await supabase.from('ngo_profiles').insert({
          user_id: data.user.id,
          organisation_name: input.organisationOrBusinessName || input.full_name,
          organisation_type: input.organisationType || 'Trust',
          registration_number: input.registrationNumber || '',
          contact_person: input.full_name,
          phone: input.phone,
          email: input.email,
          full_address: input.address || '',
        });
        if (ngoErr) throw new Error(ngoErr.message || 'Failed to save NGO profile.');
      } else if (input.role === 'VOLUNTEER') {
        const { error: volErr } = await supabase.from('volunteer_profiles').insert({
          user_id: data.user.id,
          address: input.address?.trim() || '',
          vehicle_type: input.vehicleType || 'Two-Wheeler',
        });
        if (volErr) throw new Error(volErr.message || 'Failed to save volunteer profile.');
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
    sessionStorage.removeItem('foodbridge_oauth_intended_role');
    setStoredSessionUserId(null);
    setUser(null);
    setPendingOAuthUser(null);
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
        pendingOAuthUser,
        db,
        loading,
        dbError,
        isLiveSupabase: isSupabaseConfigured,
        refreshDb,
        login,
        loginWithGoogle,
        completeOAuthProfile,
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
