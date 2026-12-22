# FOODBRIDGE — AI-Powered Food Surplus Redistribution Platform

FoodBridge connects food donors (restaurants, hotels, canteens, event organisers) with verified NGOs and volunteer couriers to redistribute surplus food safely before it goes to waste.

## Features
- **4 Dedicated Role Applications**: Donor, NGO, Volunteer, and Admin with strict route guards and Supabase Row Level Security (RLS).
- **AI Food Recognition**: Upload a food photo to get category, food name, and serving-size suggestions via the Python FastAPI service (`ai-service/`) or Supabase Edge Function (`supabase/functions/ai-food-classify`), with a clear food-safety disclaimer and manual override.
- **Transactional NGO Acceptance**: Prevents duplicate acceptance and blocks expired donations.
- **Interactive Maps & Navigation**: OpenStreetMap + Leaflet route visualization with browser Geolocation and external turn-by-turn directions.
- **Secure OTP Delivery Verification**: Time-limited 6-digit OTPs with attempt limits and single-use enforcement.
- **Admin Analytics & Verification**: Live Recharts analytics, NGO document verification queue, user suspension controls, complaint resolution, and platform settings.

## Quick Start (Frontend)
```bash
npm install
cp .env.example .env
npm run dev
```
> **Note**: Without `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` configured, FoodBridge runs in **Local Interactive Sandbox** mode backed by `localStorage` so you can test all 4 roles end-to-end immediately.

## Supabase Setup
1. Create a Supabase project.
2. Run the SQL migrations in order:
   - `supabase/migrations/20261222000001_initial_schema.sql`
   - `supabase/migrations/20261222000002_rls_and_rpc.sql`
   - `supabase/seed.sql`
3. Deploy the Edge Function: `supabase functions deploy ai-food-classify`.
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to `.env`.

## Optional Python AI Service
```bash
cd ai-service
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
