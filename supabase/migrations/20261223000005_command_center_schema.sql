-- FOODBRIDGE COMMAND CENTER: Additive Schema Migration
-- Connects to the SAME Supabase project and reuses existing tables.
-- Adds: admin_profiles, admin_permissions, admin_audit_logs, admin_notifications, system_incidents
-- Extends: complaints (category, priority, assigned_to, escalation_level), volunteer_profiles (tracking_consent)

CREATE TYPE admin_staff_role AS ENUM (
  'SUPER_ADMIN',
  'OPERATIONS_MANAGER',
  'VERIFICATION_OFFICER',
  'SUPPORT_OFFICER',
  'ANALYTICS_OFFICER'
);

CREATE TYPE notification_priority AS ENUM ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW');

-- 1. admin_profiles
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  staff_role admin_staff_role NOT NULL DEFAULT 'OPERATIONS_MANAGER',
  department TEXT NOT NULL DEFAULT 'Operations',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. admin_permissions (Least-privilege granular flags)
CREATE TABLE IF NOT EXISTS public.admin_permissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  admin_user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  can_verify_ngos BOOLEAN NOT NULL DEFAULT FALSE,
  can_suspend_users BOOLEAN NOT NULL DEFAULT FALSE,
  can_intervene_donations BOOLEAN NOT NULL DEFAULT FALSE,
  can_resolve_complaints BOOLEAN NOT NULL DEFAULT FALSE,
  can_manage_staff BOOLEAN NOT NULL DEFAULT FALSE,
  can_export_reports BOOLEAN NOT NULL DEFAULT TRUE,
  can_view_precise_locations BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. admin_audit_logs (Tamper-resistant: SELECT + append-only via SECURITY DEFINER, no UPDATE/DELETE)
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  admin_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  admin_email TEXT NOT NULL,
  action TEXT NOT NULL,
  target_table TEXT NOT NULL,
  target_id TEXT NOT NULL,
  previous_values JSONB,
  new_values JSONB,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.admin_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_admin_id ON public.admin_audit_logs(admin_id);

-- 4. admin_notifications
CREATE TABLE IF NOT EXISTS public.admin_notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  priority notification_priority NOT NULL DEFAULT 'MEDIUM',
  category TEXT NOT NULL DEFAULT 'SYSTEM',
  related_entity_id TEXT,
  is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
  resolved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. system_incidents
CREATE TABLE IF NOT EXISTS public.system_incidents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  service_name TEXT NOT NULL,
  severity notification_priority NOT NULL DEFAULT 'MEDIUM',
  error_message TEXT NOT NULL,
  details JSONB,
  is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Extend complaints for Command Center incident management
ALTER TYPE complaint_status ADD VALUE IF NOT EXISTS 'UNDER_REVIEW';
ALTER TYPE complaint_status ADD VALUE IF NOT EXISTS 'REJECTED';

ALTER TABLE public.complaints
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Food quality',
  ADD COLUMN IF NOT EXISTS priority notification_priority NOT NULL DEFAULT 'MEDIUM',
  ADD COLUMN IF NOT EXISTS assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS escalation_level INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS evidence_urls JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Extend volunteer_profiles with explicit GPS tracking consent
ALTER TABLE public.volunteer_profiles
  ADD COLUMN IF NOT EXISTS tracking_consent BOOLEAN NOT NULL DEFAULT FALSE;

-- Enable RLS
ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_incidents ENABLE ROW LEVEL SECURITY;

-- Helper: Check Super Admin
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_profiles ap
    JOIN public.profiles p ON p.id = ap.user_id
    WHERE ap.user_id = auth.uid()
      AND ap.staff_role = 'SUPER_ADMIN'
      AND ap.is_active = TRUE
      AND p.role = 'ADMIN'
      AND p.is_suspended = FALSE
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- RLS Policies
CREATE POLICY "Admins can view admin_profiles"
  ON public.admin_profiles FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Only Super Admin can manage admin_profiles"
  ON public.admin_profiles FOR ALL
  USING (public.is_super_admin());

CREATE POLICY "Admins can view admin_permissions"
  ON public.admin_permissions FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Only Super Admin can manage admin_permissions"
  ON public.admin_permissions FOR ALL
  USING (public.is_super_admin());

-- Audit logs: SELECT only for admins; NO UPDATE or DELETE policies (tamper-resistant)
CREATE POLICY "Admins can view audit logs"
  ON public.admin_audit_logs FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Admins can view and resolve admin_notifications"
  ON public.admin_notifications FOR ALL
  USING (public.is_admin());

CREATE POLICY "Admins can view and manage system_incidents"
  ON public.system_incidents FOR ALL
  USING (public.is_admin());

-- Secure server-side audit logging RPC
CREATE OR REPLACE FUNCTION public.log_admin_action(
  p_action TEXT,
  p_target_table TEXT,
  p_target_id TEXT,
  p_previous_values JSONB DEFAULT NULL,
  p_new_values JSONB DEFAULT NULL,
  p_reason TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_email TEXT;
  v_id UUID;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: admin privileges required.';
  END IF;
  SELECT email INTO v_email FROM public.profiles WHERE id = auth.uid();
  INSERT INTO public.admin_audit_logs (
    admin_id, admin_email, action, target_table, target_id, previous_values, new_values, reason
  )
  VALUES (
    auth.uid(), COALESCE(v_email, 'unknown'), p_action, p_target_table, p_target_id, p_previous_values, p_new_values, p_reason
  )
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
