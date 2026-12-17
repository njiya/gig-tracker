# My 2027 (planner)

Year planner (Wheel of Life + 12 Week Year) at `/gig-tracker/planner/`.

- Sign-in: Google through the Beres/Dompet Supabase project (`config.js`), allowlist `dompet_members`.
- Data: table `planner_docs` (run `supabase/planner-setup.sql` once). Rows are owned by `surat_owner()`,
  so all Google accounts listed in Mail → Settings → Shared sign-ins open the same plan.
- The public code only holds a blank template. Your own plan lives in Supabase.
- Supabase → Authentication → URL Configuration → Redirect URLs must include
  `https://njiya.github.io/gig-tracker/planner/`.
