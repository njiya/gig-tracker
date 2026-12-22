# gig-tracker

**Home** — one page for tasks, habits, focus, mail and side gigs, at https://njiya.github.io/gig-tracker/

| Page | What it is | Where |
|---|---|---|
| Home, Tasks, Habits, Focus | The Beres tasks app, rebuilt in the Home look | `index.html` + `hub/` |
| Gigs | Side gigs from the tracker (same tables, edits show in both) | `hub/gigs.js` |
| Mail | Surat, restyled to match, with the Home menu | `surat/` (`surat/hub-theme.css`) |
| Studio, 2027 | Keep their own design, linked from the menu | `studio/`, `planner/` |
| Dompet | Money tracker with its own design. Its Supabase setup files are in the private beres-dompet repo | `dompet/` |
| Old tracker | The previous design, kept for now | `classic/` |

## How it fits together
- Tasks, habits and focus live in the Beres/Dompet Supabase project (`beres_items`), so Beres on Netlify and Home show the same data. Unpaid Dompet bills show in Tasks and can be ticked off there.
- Home, Mail, 2027, Studio and Dompet share one saved Google sign-in (`hub/session.js`, localStorage `surat-auth`). No page may delete that key except a real sign-out.
- Gigs, Studio counts and the old To-Dos come from the tracker's own Supabase project. Connect it once from the Gigs page.
- Settings → *Bring in tracker To-Dos* copies the old To-Do list into Tasks, with a list per area (Main job, Side job, Content, Personal).
- `?demo` opens Home with made-up data. Nothing is saved.

## Setup (once)
- Beres/Dompet Supabase → Authentication → URL Configuration → add `https://njiya.github.io/gig-tracker/**` to the redirect URLs.
- Reminders: open Settings → Notifications on each device to turn them on for Home (they're separate from the Beres app).

`hub/config.js` holds only public keys (Supabase anon/publishable keys and the push public key).

### Where things come from
- **Habits** are the ones in My 2027 (`planner/`, table `planner_docs`, docs `core` + `log`). Ticking one on Home writes to the same check-in log, so both pages agree. Add or change habits in My 2027.
- **Bills & subscriptions** come from Dompet (`dompet_docs`). They show in Today, Scheduled, the week board and their own list under Tasks. Auto-pay ones are listed too, marked Auto-pay.
- **Gigs and Studio** use the tracker's own account. Home connects it once in the background with the same Google account, so you don't sign in again when you switch pages. My 2027 and Mail share Home's sign-in.

### One sign-in for Gigs and Studio
Gigs, Studio and the old To-Dos live in Home's Supabase project (table `tracker_docs`, rows `gigs`, `cs`, `todos`, owned by `surat_owner()`).
Set up once with `hub/supabase/tracker-docs.sql` in the Beres/Dompet project. The first time Home opens after that, it copies the data from the tracker's old project (asking to connect the old account once if this device isn't signed in to it). Until the SQL is run, Home and Studio keep using the old project. The classic tracker (`classic/`) still reads the old project.
