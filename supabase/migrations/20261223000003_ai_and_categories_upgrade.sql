-- FOODBRIDGE Production Upgrade: Expanded food categories, AI inspection metadata, and Storage buckets/RLS

-- Expand food_category enum safely
ALTER TYPE food_category ADD VALUE IF NOT EXISTS 'Biryani';
ALTER TYPE food_category ADD VALUE IF NOT EXISTS 'Curries';
ALTER TYPE food_category ADD VALUE IF NOT EXISTS 'Snacks';

-- Add structured AI inspection columns to donations
ALTER TABLE public.donations
  ADD COLUMN IF NOT EXISTS ai_classification TEXT,
  ADD COLUMN IF NOT EXISTS ai_image_quality TEXT,
  ADD COLUMN IF NOT EXISTS ai_visible_observations JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Create Storage buckets for donation images and NGO verification documents
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('donation-images', 'donation-images', true),
  ('ngo-documents', 'ngo-documents', false)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS for donation-images
CREATE POLICY "Authenticated users can view donation images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'donation-images' AND auth.uid() IS NOT NULL);

CREATE POLICY "Donors can upload donation images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'donation-images'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Storage RLS for ngo-documents (private: only owning NGO or Admin)
CREATE POLICY "NGOs and Admins can view NGO documents"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'ngo-documents'
    AND (
      public.is_admin()
      OR (storage.foldername(name))[1] = auth.uid()::text
    )
  );

CREATE POLICY "NGOs can upload own documents"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'ngo-documents'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
