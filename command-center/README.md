# FoodBridge Command Center

Independent Enterprise Administrative Monitoring Application for the **FoodBridge** ecosystem.

## Architecture
- Runs as a standalone React + TypeScript + Vite application (`command-center/`) separate from the main FoodBridge community app.
- Connects to the **same Supabase project** (`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`) — sharing `profiles`, `donations`, `ngo_profiles`, `donor_profiles`, `volunteer_profiles`, `volunteer_tasks`, `complaints`, `ngo_documents`, and `platform_settings`, plus Command Center tables (`admin_profiles`, `admin_permissions`, `admin_audit_logs`, `admin_notifications`, `system_incidents`).

## Setup
```bash
cd command-center
npm install
cp .env.example .env
# Add your shared FoodBridge Supabase URL & Anon Key to .env
npm run dev
```

## Database Migration
Apply `supabase/migrations/20261223000005_command_center_schema.sql` to your shared FoodBridge Supabase project before running the Command Center.
