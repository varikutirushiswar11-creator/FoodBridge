-- FOODBRIDGE Development Seed Data
-- Note: Run after initial migrations in a development Supabase project

INSERT INTO public.platform_settings (key, value, description)
VALUES
  ('food_categories', '["Cooked Meals", "Rice", "Vegetables", "Fruits", "Bakery", "Packaged Food", "Other"]'::jsonb, 'Supported food donation categories'),
  ('otp_expiry_minutes', '30'::jsonb, 'Minutes before a delivery OTP expires'),
  ('volunteer_reward_points_per_delivery', '50'::jsonb, 'Reward points awarded per completed delivery'),
  ('notifications_enabled', '{"email": true, "realtime": true, "expiry_warning_minutes": 60}'::jsonb, 'Global notification configuration')
ON CONFLICT (key) DO NOTHING;
