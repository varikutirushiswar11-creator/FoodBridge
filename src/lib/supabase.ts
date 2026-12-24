import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseAnonKey.includes('your-supabase-anon-key')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

const ALLOWED_REDIRECT_ORIGINS = new Set<string>([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'https://varikutirushiswar11-creator.github.io',
]);

export function getSafeOAuthRedirectUrl(path = '/auth/callback'): string {
  const origin = window.location.origin;
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  if (!ALLOWED_REDIRECT_ORIGINS.has(origin) && !import.meta.env.DEV) {
    throw new Error(`Disallowed OAuth redirect origin: ${origin}`);
  }
  const safePath = path.startsWith('/') ? path : '/auth/callback';
  return `${origin}${base}${safePath}`;
}
