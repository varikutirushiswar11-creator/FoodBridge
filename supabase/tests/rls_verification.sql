-- Automated PostgreSQL RLS Security Verification Script
-- Run in Supabase SQL Editor or via psql against a test database

BEGIN;

-- 1. Verify RLS is enabled on all 14 public tables
DO $$
DECLARE
  v_missing_rls INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_missing_rls
  FROM pg_tables
  WHERE schemaname = 'public'
    AND tablename IN (
      'profiles','donor_profiles','ngo_profiles','volunteer_profiles',
      'donations','donation_requests','volunteer_tasks','delivery_otps',
      'notifications','ngo_documents','donation_images','donation_history',
      'complaints','platform_settings'
    )
    AND rowsecurity = FALSE;

  IF v_missing_rls > 0 THEN
    RAISE EXCEPTION 'RLS Security Test Failed: % tables do not have rowsecurity enabled.', v_missing_rls;
  END IF;
END $$;

-- 2. Verify prevent_admin_escalation trigger exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_prevent_admin_escalation'
  ) THEN
    RAISE EXCEPTION 'RLS Security Test Failed: trg_prevent_admin_escalation trigger is missing.';
  END IF;
END $$;

-- 3. Verify transactional RPC functions exist with SECURITY DEFINER
DO $$
DECLARE
  v_fn_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_fn_count
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname IN (
      'accept_donation_transactional',
      'assign_volunteer_task',
      'generate_delivery_otp',
      'verify_delivery_otp',
      'admin_verify_ngo'
    )
    AND p.prosecdef = TRUE;

  IF v_fn_count <> 5 THEN
    RAISE EXCEPTION 'RLS Security Test Failed: Expected 5 SECURITY DEFINER RPCs, found %.', v_fn_count;
  END IF;
END $$;

ROLLBACK;
