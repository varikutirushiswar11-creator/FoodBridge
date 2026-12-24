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

const ALLOWED_ADMIN_ORIGINS = new Set<string>([
  'http://localhost:5174',
  'http://127.0.0.1:5174',
  'https://varikutirushiswar11-creator.github.io',
]);

export function getSafeAdminOAuthRedirectUrl(): string {
  const origin = window.location.origin;
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  if (!ALLOWED_ADMIN_ORIGINS.has(origin) && !import.meta.env.DEV) {
    throw new Error(`Disallowed Admin OAuth redirect origin: ${origin}`);
  }
  return `${origin}${base}/login`;
}
