# Surat — all your Gmail in one place

Surat means "letter". It lives inside the tracker at `/surat/` (the **Mail** button in the sidebar) but uses the **Beres/Dompet** Supabase project (`fcbyowagogzdjdydpxlx`): its Google sign-in, its `dompet_members` allowlist and its Gemini key. You sign in once on the Mail page.

## What it does

- **One inbox for every Gmail account.** Link as many Gmail addresses as you like. Surat shows their inboxes together, newest first, with a colour per account.
- **Sorts your mail into categories:** Bills, Banking, Orders, Travel, Work, Personal, Security, Newsletters, Promotions, Social and Other. Rename them, change the emoji, add your own, or delete them in Settings.
- **Groups it four ways:** by category, by sender (great for spotting who floods you), by account, or just newest first. Each group has **Mark read** and **Archive all**.
- **Puts labels back in Gmail.** Every sorted email gets a `Surat/Bills`-style label in its own Gmail account, so the Gmail app on your phone shows the same groups. You can turn this off.
- **Learns from you.** Press **Move** on an email, pick a category, keep "Always put mail from … here" ticked, and Surat makes a rule. Rules are listed in Settings, where you can also add rules by address, domain or subject words.
- **Optional AI sorting** with a Gemini key, for mail no rule covers. Only the sender, subject and the short preview line go to Gemini, through your own Supabase function. It's off until you switch it on.
- **Read mail right there.** Remote pictures are hidden until you press "Show pictures", so senders can't track that you opened it. Mailing lists get an **Unsubscribe** link. **Gmail ↗** opens the same conversation in Gmail.
- **One calendar for every account.** The **Calendar** switch at the top shows all linked accounts' Google calendars together (month, week or list), with a colour per account. An invite that reached two accounts shows once. You can add, edit and delete events there too, with repeats, guests and a Meet link.
- **Desktop keys:** `J`/`K` next and previous, `E` archive, `U` mark unread, `M` move, `R` refresh, `/` search, `Esc` close.

Rules are checked in this order: a Surat label already in Gmail, your own Move, your rules, AI, then Surat's built-in guess (which knows Indonesian banks, shops, airlines and words like *tagihan* and *pesanan*).

Try it without any setup: open the site with `?demo` at the end of the address. It uses pretend mail for three pretend accounts.

## How Gmail access works

Each Gmail account is linked with Google's own pop-up, asking for permission to read and label your mail (`gmail.modify`) and to see your profile picture.

**Stay connected (recommended, step 5):** the `surat-google` function keeps each account's Google renewal key in table `surat_tokens`, which only that function can read. Mail asks it for a fresh 1-hour pass whenever the old one runs out, so there's no hourly Reconnect. Removing an account in Settings deletes its key and cancels it at Google.
Without step 5, the pass Google gives the browser lasts about an hour, and Mail shows a **Reconnect** button after that.

Nothing from your mail is stored in Supabase: only your settings, categories, rules, the list of linked addresses and (with step 5) the renewal keys.
Surat sorts and labels new mail when you open it (and every few minutes while it's open), not in the background.

The calendar uses `calendar.events` (see and change events) and `calendar.calendarlist.readonly` (the list of your calendars). They're asked for in the same pop-up, and an account can leave them unticked and still use Mail. Events are kept only in your browser.

## Setup (about 15 minutes)

### 1. Create the settings table
Supabase (the Beres/Dompet project) → **SQL Editor** → New query → paste **`supabase/surat-setup.sql`** → Run.

### 2. Turn on the Gmail API in Google Cloud
Use the same Google Cloud project as the Beres/Dompet Google sign-in.
1. **APIs & Services → Library** → search **Gmail API** → **Enable**.
2. **Google Auth Platform → Data access** → **Add or remove scopes** → tick `.../auth/gmail.modify` → Update → Save.
3. **Google Auth Platform → Audience**: leave the app in **Testing**, and under **Test users** add **every Gmail address** you want to link. Google only lets listed test users link a Gmail account to an app it hasn't reviewed.
4. **Clients** → open your **Web application** client → under **Authorized JavaScript origins** add `https://njiya.github.io`. Copy the **Client ID**, and paste it in Surat under **Settings → Google client ID**.

When you link an account Google will say the app isn't verified. That's expected for your own app: press **Continue**.

### 3. Allow sign-in on the Surat page
Supabase → **Authentication → URL Configuration → Redirect URLs** → add `https://njiya.github.io/gig-tracker/surat/**` (skip if a wider `https://njiya.github.io/**` is already there).

### 4. AI sorting (optional)
The Beres/Dompet project already has the `GEMINI_API_KEY` secret from Dompet's receipt scanner.
**Edge Functions → Deploy a new function → Via Editor** → name it `surat-sort` → paste **`supabase/surat-sort.ts`** → Deploy. Then switch on **Settings → Sort with AI**.

### 5. Stay connected (no hourly Reconnect)
1. Run **`supabase/surat-setup.sql`** again (it adds the `surat_tokens` table; the rest is safe to re-run).
2. Google Cloud → **Clients** → your **Web application** client → copy the **Client secret** (or add a new one).
3. Supabase → **Edge Functions → Secrets** → add `GOOGLE_CLIENT_SECRET` with that value.
4. **Edge Functions → Deploy a new function → Via Editor** → name it exactly `surat-google` → paste **`supabase/surat-google.ts`** → Deploy. In its **Details**, turn **Verify JWT with legacy secret** off.
5. Google Cloud → **Google Auth Platform → Audience** → **Publish app**. While the app is in Testing, Google cancels renewal keys after 7 days; once published they last until you remove them. Google keeps showing the "unverified app" screen at linking time, which is fine for your own use.
6. In Mail, press **Reconnect** (or remove and add) once per account. Settings → Gmail accounts then says **Stays connected**.

If an account still says "connected for 1 hour", Google didn't hand out a renewal key because it had already given one before: open myaccount.google.com/permissions for that account, remove the app, and add the account in Mail again.

### 6. Calendar
1. Google Cloud → **APIs & Services → Library** → **Google Calendar API** → **Enable**.
2. **Google Auth Platform → Data access** → **Add or remove scopes** → tick `.../auth/calendar.events` and `.../auth/calendar.calendarlist.readonly` → Update → Save.
3. In Mail, open **Calendar** and press each account's button once, then allow the calendar on Google's screen. Accounts linked before this step need it too.

GitHub Pages publishes the page itself on every push to `main`; nothing to do there.
