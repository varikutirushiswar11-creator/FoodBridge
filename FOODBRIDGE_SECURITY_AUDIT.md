# FOODBRIDGE — Security Audit Report

## Scope
Audited authentication ([AuthContext.tsx](src/contexts/AuthContext.tsx)), role-based routing ([ProtectedRoute.tsx](src/routes/ProtectedRoute.tsx), [App.tsx](src/App.tsx)), database RLS ([20261222000002_rls_and_rpc.sql](supabase/migrations/20261222000002_rls_and_rpc.sql)), service-layer authorization ([foodbridgeService.ts](src/services/foodbridgeService.ts)), and AI food safety validation ([aiService.ts](src/services/aiService.ts), [pwaFoodAi.ts](src/services/pwaFoodAi.ts)).

## Verified Controls
- **Role-Based Route Isolation:** Verified via Playwright (`DONOR-19`, `NGO-19`, `VOL-20`, `ADV-01`, `ADV-02`, `ADV-04`):
  - Unauthenticated requests to `/donor` redirect to `/welcome`.
  - `DONOR` and `VOLUNTEER` are blocked from `/admin` and `/admin/users`.
  - `NGO` is blocked from `/donor`.
  - `ADMIN` role is excluded from `/register` and blocked by `trg_prevent_admin_escalation` in PostgreSQL.
- **No Secret/Password Exposure:** Automated unit test (`tests/foodbridge_unit.test.mjs`) and `ADMIN-15` confirmed zero `service_role`, `sb_secret_`, or plaintext password literals in `src/` or rendered Admin tables.
- **Duplicate Phone & Admin Suspension Hardening:** `registerLocalAccount()` blocks duplicate canonical mobile numbers and `adminToggleUserSuspension()` throws if targeting an `ADMIN` account.
- **Food Safety & AI Guardrails:** AI classification (`aiService.ts` / `pwaFoodAi.ts`) sets `requires_manual_review: true` and never bypasses `available_until > prepared_at`, future expiry, or donor safety declaration checks.

## Remaining Recommendations (Not Modified Without Approval)
- In [20261222000002_rls_and_rpc.sql](supabase/migrations/20261222000002_rls_and_rpc.sql), the `profiles` SELECT policy (`role IN ('DONOR', 'NGO')`) allows authenticated users to read donor/NGO contact fields for coordination; consider narrowing to active/accepted donation relationships in a future Supabase SQL migration.
