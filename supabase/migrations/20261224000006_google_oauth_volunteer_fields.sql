-- FOODBRIDGE Google OAuth Integration: Add address & service_area to volunteer_profiles
ALTER TABLE public.volunteer_profiles
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS service_area TEXT;
