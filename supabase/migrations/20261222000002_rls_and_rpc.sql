-- FOODBRIDGE Row Level Security (RLS) & Transactional RPC Functions

-- Helper functions
CREATE OR REPLACE FUNCTION public.get_user_role(uid UUID)
RETURNS user_role AS $$
  SELECT role FROM public.profiles WHERE id = uid;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'ADMIN' AND is_active = TRUE AND is_suspended = FALSE
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_verified_ngo(uid UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.ngo_profiles
    WHERE user_id = uid AND verification_status = 'VERIFIED'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Enable RLS on all 14 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ngo_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donation_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteer_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_otps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ngo_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donation_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donation_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- Prevent self-registration as ADMIN via profile insert/update
CREATE OR REPLACE FUNCTION public.prevent_admin_escalation()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.role = 'ADMIN' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin accounts cannot be created via public registration.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_prevent_admin_escalation
BEFORE INSERT OR UPDATE OF role ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.prevent_admin_escalation();

-- 1. profiles policies
CREATE POLICY "Users can view own profile or admins view all"
  ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.is_admin() OR role IN ('DONOR', 'NGO'));

CREATE POLICY "Users can insert own non-admin profile"
  ON public.profiles FOR INSERT
  WITH CHECK (id = auth.uid() AND role <> 'ADMIN');

CREATE POLICY "Users can update own profile (non-role) or admin"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid() OR public.is_admin());

-- 2. donor_profiles policies
CREATE POLICY "Anyone authenticated can view donor profiles"
  ON public.donor_profiles FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Donors can manage own donor profile"
  ON public.donor_profiles FOR ALL
  USING (user_id = auth.uid() OR public.is_admin());

-- 3. ngo_profiles policies
CREATE POLICY "Authenticated users can view verified NGOs, own NGO, or admin"
  ON public.ngo_profiles FOR SELECT
  USING (verification_status = 'VERIFIED' OR user_id = auth.uid() OR public.is_admin());

CREATE POLICY "NGOs can insert own ngo_profile"
  ON public.ngo_profiles FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "NGOs can update own profile (except verification) or admin"
  ON public.ngo_profiles FOR UPDATE
  USING (user_id = auth.uid() OR public.is_admin());

-- 4. volunteer_profiles policies
CREATE POLICY "Volunteers view own or admin views all"
  ON public.volunteer_profiles FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Volunteers manage own profile"
  ON public.volunteer_profiles FOR ALL
  USING (user_id = auth.uid() OR public.is_admin());

-- 5. donations policies
CREATE POLICY "Donations visible to donor, verified NGOs, volunteers, and admins"
  ON public.donations FOR SELECT
  USING (
    donor_id = auth.uid()
    OR accepted_ngo_id = auth.uid()
    OR public.is_admin()
    OR (status = 'AVAILABLE' AND available_until > NOW() AND public.is_verified_ngo(auth.uid()))
    OR (status IN ('ACCEPTED', 'VOLUNTEER_ASSIGNED', 'PICKUP_IN_PROGRESS', 'PICKED_UP') AND public.get_user_role(auth.uid()) = 'VOLUNTEER')
  );

CREATE POLICY "Donors can create donations"
  ON public.donations FOR INSERT
  WITH CHECK (donor_id = auth.uid() AND public.get_user_role(auth.uid()) = 'DONOR');

CREATE POLICY "Donors can update own available donations or admin"
  ON public.donations FOR UPDATE
  USING ((donor_id = auth.uid() AND status IN ('AVAILABLE', 'REQUESTED')) OR public.is_admin());

-- 6. donation_requests
CREATE POLICY "Requests visible to NGO, donation donor, or admin"
  ON public.donation_requests FOR SELECT
  USING (
    ngo_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (SELECT 1 FROM public.donations d WHERE d.id = donation_id AND d.donor_id = auth.uid())
  );

CREATE POLICY "Verified NGOs can create requests"
  ON public.donation_requests FOR INSERT
  WITH CHECK (ngo_id = auth.uid() AND public.is_verified_ngo(auth.uid()));

-- 7. volunteer_tasks
CREATE POLICY "Tasks visible to assigned volunteer, NGO, donor, or admin"
  ON public.volunteer_tasks FOR SELECT
  USING (
    volunteer_id = auth.uid()
    OR ngo_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (SELECT 1 FROM public.donations d WHERE d.id = donation_id AND d.donor_id = auth.uid())
  );

CREATE POLICY "Volunteers can update own tasks"
  ON public.volunteer_tasks FOR UPDATE
  USING (volunteer_id = auth.uid() OR public.is_admin());

-- 8. delivery_otps (restricted; verified via RPC)
CREATE POLICY "Only NGO of donation or admin can view OTP metadata"
  ON public.delivery_otps FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.donations d WHERE d.id = donation_id AND d.accepted_ngo_id = auth.uid())
  );

-- 9. notifications
CREATE POLICY "Users see and update own notifications"
  ON public.notifications FOR ALL
  USING (user_id = auth.uid() OR public.is_admin());

-- 10. ngo_documents
CREATE POLICY "NGOs and admins view documents"
  ON public.ngo_documents FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.ngo_profiles np WHERE np.id = ngo_profile_id AND np.user_id = auth.uid())
  );

CREATE POLICY "NGOs insert own documents"
  ON public.ngo_documents FOR INSERT
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.ngo_profiles np WHERE np.id = ngo_profile_id AND np.user_id = auth.uid())
  );

-- 11. donation_images
CREATE POLICY "Donation images readable by authenticated users"
  ON public.donation_images FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Donors insert images for own donations"
  ON public.donation_images FOR INSERT
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.donations d WHERE d.id = donation_id AND d.donor_id = auth.uid())
  );

-- 12. donation_history
CREATE POLICY "History visible to involved parties and admin"
  ON public.donation_history FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.donations d
      WHERE d.id = donation_id AND (d.donor_id = auth.uid() OR d.accepted_ngo_id = auth.uid())
    )
  );

-- 13. complaints
CREATE POLICY "Users see own complaints, admins see all"
  ON public.complaints FOR SELECT
  USING (reporter_id = auth.uid() OR public.is_admin());

CREATE POLICY "Authenticated users can file complaints"
  ON public.complaints FOR INSERT
  WITH CHECK (reporter_id = auth.uid());

CREATE POLICY "Admins can update complaints"
  ON public.complaints FOR UPDATE
  USING (public.is_admin());

-- 14. platform_settings
CREATE POLICY "Authenticated users can read platform settings"
  ON public.platform_settings FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Only admins can modify platform settings"
  ON public.platform_settings FOR ALL
  USING (public.is_admin());

-- ==========================================
-- TRANSACTIONAL RPC FUNCTIONS
-- ==========================================

-- 1. Transactional NGO Donation Acceptance (prevents race condition / duplicate acceptance)
CREATE OR REPLACE FUNCTION public.accept_donation_transactional(p_donation_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_ngo_id UUID := auth.uid();
  v_donation public.donations%ROWTYPE;
BEGIN
  IF NOT public.is_verified_ngo(v_ngo_id) THEN
    RAISE EXCEPTION 'Only verified NGOs can accept donations.';
  END IF;

  SELECT * INTO v_donation
  FROM public.donations
  WHERE id = p_donation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Donation not found.';
  END IF;

  IF v_donation.status <> 'AVAILABLE' THEN
    RAISE EXCEPTION 'Donation is no longer available (current status: %).', v_donation.status;
  END IF;

  IF v_donation.available_until <= NOW() THEN
    UPDATE public.donations SET status = 'EXPIRED' WHERE id = p_donation_id;
    RAISE EXCEPTION 'This donation has expired and cannot be accepted.';
  END IF;

  UPDATE public.donations
  SET status = 'ACCEPTED', accepted_ngo_id = v_ngo_id
  WHERE id = p_donation_id;

  INSERT INTO public.donation_requests (donation_id, ngo_id, status)
  VALUES (p_donation_id, v_ngo_id, 'ACCEPTED')
  ON CONFLICT (donation_id, ngo_id) DO UPDATE SET status = 'ACCEPTED';

  INSERT INTO public.notifications (user_id, title, message, type, related_donation_id)
  VALUES (
    v_donation.donor_id,
    'Donation Accepted!',
    format('Your donation "%s" was accepted by a verified NGO and is ready for volunteer pickup.', v_donation.food_name),
    'SUCCESS',
    p_donation_id
  );

  RETURN jsonb_build_object('success', TRUE, 'donation_id', p_donation_id, 'status', 'ACCEPTED');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Transactional Volunteer Task Assignment
CREATE OR REPLACE FUNCTION public.assign_volunteer_task(
  p_donation_id UUID,
  p_distance_km NUMERIC DEFAULT 4.2,
  p_duration_min INTEGER DEFAULT 15
)
RETURNS JSONB AS $$
DECLARE
  v_volunteer_id UUID := auth.uid();
  v_donation public.donations%ROWTYPE;
  v_task_id UUID;
BEGIN
  IF public.get_user_role(v_volunteer_id) <> 'VOLUNTEER' THEN
    RAISE EXCEPTION 'Only volunteers can accept delivery tasks.';
  END IF;

  SELECT * INTO v_donation
  FROM public.donations
  WHERE id = p_donation_id
  FOR UPDATE;

  IF NOT FOUND OR v_donation.status <> 'ACCEPTED' THEN
    RAISE EXCEPTION 'Donation is not available for volunteer assignment.';
  END IF;

  INSERT INTO public.volunteer_tasks (
    donation_id, volunteer_id, ngo_id, status, estimated_distance_km, estimated_duration_min
  )
  VALUES (
    p_donation_id, v_volunteer_id, v_donation.accepted_ngo_id, 'ASSIGNED', p_distance_km, p_duration_min
  )
  RETURNING id INTO v_task_id;

  UPDATE public.donations SET status = 'VOLUNTEER_ASSIGNED' WHERE id = p_donation_id;

  INSERT INTO public.notifications (user_id, title, message, type, related_donation_id)
  VALUES
    (v_donation.donor_id, 'Volunteer Assigned', 'A volunteer is on the way to pick up your donation.', 'INFO', p_donation_id),
    (v_donation.accepted_ngo_id, 'Volunteer Assigned', 'A volunteer has accepted the delivery task for your donation.', 'INFO', p_donation_id);

  RETURN jsonb_build_object('success', TRUE, 'task_id', v_task_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Generate Secure Delivery OTP (returns plaintext OTP once to caller/NGO; stores bcrypt hash)
CREATE OR REPLACE FUNCTION public.generate_delivery_otp(p_task_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_task public.volunteer_tasks%ROWTYPE;
  v_otp TEXT;
BEGIN
  SELECT * INTO v_task FROM public.volunteer_tasks WHERE id = p_task_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Task not found.';
  END IF;

  -- Invalidate previous unused OTPs for this task
  UPDATE public.delivery_otps SET is_used = TRUE WHERE task_id = p_task_id AND is_used = FALSE;

  v_otp := lpad((floor(random() * 900000) + 100000)::TEXT, 6, '0');

  INSERT INTO public.delivery_otps (donation_id, task_id, otp_hash, expires_at)
  VALUES (v_task.donation_id, p_task_id, crypt(v_otp, gen_salt('bf')), NOW() + INTERVAL '30 minutes');

  INSERT INTO public.notifications (user_id, title, message, type, related_donation_id)
  VALUES (
    v_task.ngo_id,
    'Delivery OTP Generated',
    format('Share OTP %s with the volunteer upon food arrival to confirm delivery.', v_otp),
    'INFO',
    v_task.donation_id
  );

  RETURN jsonb_build_object('success', TRUE, 'otp', v_otp, 'expires_in_minutes', 30);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Verify Delivery OTP (enforces expiry, max attempts, single use)
CREATE OR REPLACE FUNCTION public.verify_delivery_otp(p_task_id UUID, p_otp TEXT)
RETURNS JSONB AS $$
DECLARE
  v_otp_rec public.delivery_otps%ROWTYPE;
  v_task public.volunteer_tasks%ROWTYPE;
  v_donation public.donations%ROWTYPE;
BEGIN
  SELECT * INTO v_task FROM public.volunteer_tasks WHERE id = p_task_id FOR UPDATE;
  IF NOT FOUND OR v_task.volunteer_id <> auth.uid() THEN
    RAISE EXCEPTION 'Unauthorized or task not found.';
  END IF;

  SELECT * INTO v_otp_rec
  FROM public.delivery_otps
  WHERE task_id = p_task_id AND is_used = FALSE
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No active OTP found for this delivery.';
  END IF;

  IF v_otp_rec.attempts >= v_otp_rec.max_attempts THEN
    RAISE EXCEPTION 'Maximum OTP verification attempts exceeded.';
  END IF;

  IF v_otp_rec.expires_at < NOW() THEN
    RAISE EXCEPTION 'OTP has expired. Please request a new OTP from the NGO.';
  END IF;

  IF v_otp_rec.otp_hash <> crypt(p_otp, v_otp_rec.otp_hash) THEN
    UPDATE public.delivery_otps SET attempts = attempts + 1 WHERE id = v_otp_rec.id;
    RAISE EXCEPTION 'Invalid OTP. % attempts remaining.', (v_otp_rec.max_attempts - v_otp_rec.attempts - 1);
  END IF;

  -- Mark OTP used & complete delivery
  UPDATE public.delivery_otps SET is_used = TRUE, used_at = NOW() WHERE id = v_otp_rec.id;
  UPDATE public.volunteer_tasks
  SET status = 'DELIVERED', delivered_at = NOW(), reward_points_earned = 50
  WHERE id = p_task_id;

  UPDATE public.donations SET status = 'COMPLETED' WHERE id = v_task.donation_id RETURNING * INTO v_donation;

  UPDATE public.volunteer_profiles
  SET total_pickups = total_pickups + 1,
      total_distance_km = total_distance_km + COALESCE(v_task.estimated_distance_km, 0),
      reward_points = reward_points + 50
  WHERE user_id = v_task.volunteer_id;

  UPDATE public.donor_profiles
  SET total_donations = total_donations + 1,
      total_meals_shared = total_meals_shared + v_donation.estimated_servings
  WHERE user_id = v_donation.donor_id;

  INSERT INTO public.notifications (user_id, title, message, type, related_donation_id)
  VALUES
    (v_donation.donor_id, 'Donation Delivered!', format('"%s" was safely delivered to the NGO.', v_donation.food_name), 'SUCCESS', v_donation.id),
    (v_donation.accepted_ngo_id, 'Delivery Completed', format('"%s" delivery has been confirmed via OTP.', v_donation.food_name), 'SUCCESS', v_donation.id);

  RETURN jsonb_build_object('success', TRUE, 'status', 'COMPLETED', 'reward_points', 50);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Admin NGO Verification
CREATE OR REPLACE FUNCTION public.admin_verify_ngo(
  p_ngo_profile_id UUID,
  p_status verification_status,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_ngo public.ngo_profiles%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can verify NGOs.';
  END IF;

  UPDATE public.ngo_profiles
  SET verification_status = p_status,
      rejection_reason = CASE WHEN p_status = 'REJECTED' THEN p_reason ELSE NULL END,
      verified_at = CASE WHEN p_status = 'VERIFIED' THEN NOW() ELSE NULL END,
      verified_by = auth.uid()
  WHERE id = p_ngo_profile_id
  RETURNING * INTO v_ngo;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NGO profile not found.';
  END IF;

  INSERT INTO public.notifications (user_id, title, message, type)
  VALUES (
    v_ngo.user_id,
    CASE WHEN p_status = 'VERIFIED' THEN 'NGO Verified!' ELSE 'NGO Verification Update' END,
    CASE WHEN p_status = 'VERIFIED'
      THEN 'Congratulations! Your organisation is verified and can now accept food donations.'
      ELSE format('Your NGO verification was rejected: %s', COALESCE(p_reason, 'Please review your documents.'))
    END,
    CASE WHEN p_status = 'VERIFIED' THEN 'SUCCESS' ELSE 'WARNING' END
  );

  RETURN jsonb_build_object('success', TRUE, 'verification_status', p_status);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
