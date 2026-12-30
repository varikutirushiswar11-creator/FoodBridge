# FOODBRIDGE — UX & Accessibility Improvement Report

## Identified UX & Accessibility Issues
1. **320px Mobile Horizontal Overflow (`A11Y-04`):** Small 320px screens exhibited horizontal scrolling. Fixed in [index.css](src/index.css) with `overflow-x: hidden; max-width: 100%` on `html, body`.
2. **Regional Language Readiness (`FIRST-10`, `A11Y-10`):** Users in rural Andhra Pradesh & Telangana lacked Telugu support. Added a persistent `EN | తెలుగు` toggle in [DashboardLayout.tsx](src/layouts/DashboardLayout.tsx) translating portal navigation, notifications, profile, and sign-out labels.
3. **Offline / Low-Network Visibility (`A11Y-02`):** Added live `online`/`offline` listeners in [DashboardLayout.tsx](src/layouts/DashboardLayout.tsx) displaying a clear non-blocking warning banner when disconnected.
4. **Category & Form Clarity (`NGO-05`, `DONOR-18`):** Unified all food categories across Donor and NGO screens and added `aria-label` attributes on filter `<select>` controls and `pattern` validation on phone inputs.
5. **Volunteer Task Recovery (`VOL-12`):** Added a `Release Task` button in [VolunteerTasksPage.tsx](src/pages/volunteer/VolunteerTasksPage.tsx) so volunteers can safely release an unavailable pickup without stranding the donation.
