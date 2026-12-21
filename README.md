# gig-tracker

**Home** — one page for tasks, habits, focus, mail and side gigs, at https://njiya.github.io/gig-tracker/

| Page | What it is | Where |
|---|---|---|
| Home, Tasks, Habits, Focus | The Beres tasks app, rebuilt in the Home look | `index.html` + `hub/` |
| Gigs | Side gigs from the tracker (same tables, edits show in both) | `hub/gigs.js` |
| Mail | Surat, restyled to match, with the Home menu | `surat/` (`surat/hub-theme.css`) |
| Studio, 2027 | Keep their own design, linked from the menu | `studio/`, `planner/` |
| Dompet | Its own app on Netlify, linked from the menu | — |
| Old tracker | The previous design, kept for now | `classic/` |

## How it fits together
- Tasks, habits and focus live in the Beres/Dompet Supabase project (`beres_items`), so Beres on Netlify and Home show the same data. Unpaid Dompet bills show in Tasks and can be ticked off there.
- Sign-in on Home is the same Google sign-in as Mail (they share the session on this site).
- Gigs, Studio counts and the old To-Dos come from the tracker's own Supabase project. Connect it once from the Gigs page.
- Settings → *Bring in tracker To-Dos* copies the old To-Do list into Tasks, with a list per area (Main job, Side job, Content, Personal).
- `?demo` opens Home with made-up data. Nothing is saved.

## Setup (once)
- Beres/Dompet Supabase → Authentication → URL Configuration → add `https://njiya.github.io/gig-tracker/**` to the redirect URLs.
- Reminders: open Settings → Notifications on each device to turn them on for Home (they're separate from the Beres app).

`hub/config.js` holds only public keys (Supabase anon/publishable keys and the push public key).
