-- FOODBRIDGE Module 2 & 3 Migration: Intelligent Distribution & Food Safety Traceability

-- 1. Extend ngo_profiles with capacity, storage capability, and beneficiary metadata
ALTER TABLE public.ngo_profiles
  ADD COLUMN IF NOT EXISTS daily_meal_capacity INTEGER NOT NULL DEFAULT 100 CHECK (daily_meal_capacity > 0),
  ADD COLUMN IF NOT EXISTS current_active_meals INTEGER NOT NULL DEFAULT 0 CHECK (current_active_meals >= 0),
  ADD COLUMN IF NOT EXISTS beneficiary_count INTEGER NOT NULL DEFAULT 50 CHECK (beneficiary_count > 0),
  ADD COLUMN IF NOT EXISTS supported_storage_types JSONB NOT NULL DEFAULT '["Hot / Freshly Cooked", "Room Temperature", "Refrigerated (2-8°C)"]'::jsonb,
  ADD COLUMN IF NOT EXISTS dietary_preferences JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 2. Extend volunteer_profiles with transport & cold-chain capability
ALTER TABLE public.volunteer_profiles
  ADD COLUMN IF NOT EXISTS cold_chain_capable BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS max_capacity_kg NUMERIC(10, 2) NOT NULL DEFAULT 25.00;

-- 3. Create food_traceability_logs table for end-to-end chain-of-custody & temperature tracking
CREATE TYPE traceability_event_type AS ENUM (
  'PREPARED',
  'STORAGE_CHECK',
  'HUMAN_INSPECTION',
  'PICKED_UP',
  'IN_TRANSIT',
  'DELIVERED',
  'REJECTED'
);

CREATE TABLE IF NOT EXISTS public.food_traceability_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  donation_id UUID NOT NULL REFERENCES public.donations(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  event_type traceability_event_type NOT NULL,
  temperature_celsius NUMERIC(5, 2),
  sensor_source TEXT NOT NULL DEFAULT 'MANUAL' CHECK (sensor_source IN ('MANUAL', 'IOT_SENSOR')),
  inspection_passed BOOLEAN,
  rejection_reason TEXT,
  notes TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_traceability_donation_id ON public.food_traceability_logs(donation_id);
CREATE INDEX IF NOT EXISTS idx_traceability_recorded_at ON public.food_traceability_logs(recorded_at DESC);

-- 4. Enable RLS on food_traceability_logs
ALTER TABLE public.food_traceability_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Traceability logs visible to involved parties and admins"
  ON public.food_traceability_logs FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.donations d
      WHERE d.id = donation_id
        AND (
          d.donor_id = auth.uid()
          OR d.accepted_ngo_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.volunteer_tasks vt
            WHERE vt.donation_id = d.id AND vt.volunteer_id = auth.uid()
          )
        )
    )
  );

CREATE POLICY "Involved authenticated humans can record traceability events"
  ON public.food_traceability_logs FOR INSERT
  WITH CHECK (
    actor_id = auth.uid()
    AND (
      public.is_admin()
      OR EXISTS (
        SELECT 1 FROM public.donations d
        WHERE d.id = donation_id
          AND (
            d.donor_id = auth.uid()
            OR d.accepted_ngo_id = auth.uid()
            OR EXISTS (
              SELECT 1 FROM public.volunteer_tasks vt
              WHERE vt.donation_id = d.id AND vt.volunteer_id = auth.uid()
            )
          )
      )
    )
  );
