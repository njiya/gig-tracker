// Supabase Edge Function "surat-google": keeps Mail connected to Gmail without the hourly Reconnect.
// Deploy: Supabase → Edge Functions → Deploy a new function → Via Editor,
// name it exactly surat-google, paste this file, Deploy. Then turn OFF "Verify JWT with legacy secret".
// Needs the secret GOOGLE_CLIENT_SECRET (Edge Functions → Secrets), from Google Cloud → Credentials → your Web client.
// Optional secret GOOGLE_CLIENT_ID (otherwise the client ID saved in Mail's Settings is used).
// Each account's Google renewal key (refresh token) is kept in table surat_tokens, which only this function can read.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function google(params: Record<string, string>) {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
  });
  return { ok: r.ok, j: await r.json().catch(() => ({})) };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: ok } = await user.rpc("dompet_is_member");
    if (!ok) return json({ error: "not allowed" }, 403);
    const { data: owner } = await user.rpc("surat_owner");
    if (!owner) return json({ error: "not signed in" }, 401);
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const body = await req.json();
    const secret = Deno.env.get("GOOGLE_CLIENT_SECRET");
    if (body.action === "ping") return json({ ok: true, hasSecret: !!secret });
    if (!secret) return json({ error: "GOOGLE_CLIENT_SECRET secret is not set" });
    const clientId = Deno.env.get("GOOGLE_CLIENT_ID") || body.client_id || "";

    if (body.action === "exchange") {
      const { ok, j } = await google({
        code: body.code, client_id: clientId, client_secret: secret,
        redirect_uri: "postmessage", grant_type: "authorization_code",
      });
      if (!ok) return json({ error: j.error_description || j.error || "Google said no" });
      if (!String(j.scope || "").includes("gmail.modify")) return json({ error: "Gmail access wasn’t allowed. Try again and tick the Gmail box on Google’s screen." });
      const prof = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
        headers: { Authorization: "Bearer " + j.access_token },
      }).then((r) => r.json());
      const email = String(prof.emailAddress || "").toLowerCase();
      if (!email) return json({ error: "Couldn’t read the Gmail address" });
      const info = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: "Bearer " + j.access_token },
      }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
      let kept = false;
      if (j.refresh_token) {
        const { error } = await admin.from("surat_tokens").upsert({
          owner, email, refresh_token: j.refresh_token, client_id: clientId, updated_at: new Date().toISOString(),
        });
        if (error) return json({ error: "Couldn’t save: " + error.message + " (run the surat_tokens part of surat-setup.sql)" });
        kept = true;
      } else {
        const { data } = await admin.from("surat_tokens").select("email").eq("owner", owner).eq("email", email).maybeSingle();
        kept = !!data;
      }
      return json({ email, access_token: j.access_token, expires_in: j.expires_in, kept, pic: info.picture || "", name: info.name || "" });
    }

    if (body.action === "token") {
      const email = String(body.email || "").toLowerCase();
      const { data: row } = await admin.from("surat_tokens").select("refresh_token, client_id").eq("owner", owner).eq("email", email).maybeSingle();
      if (!row) return json({ error: "reconnect" });
      const { ok, j } = await google({
        refresh_token: row.refresh_token, client_id: row.client_id || clientId, client_secret: secret, grant_type: "refresh_token",
      });
      if (!ok) {
        if (j.error === "invalid_grant") {
          await admin.from("surat_tokens").delete().eq("owner", owner).eq("email", email);
          return json({ error: "reconnect" });
        }
        return json({ error: j.error_description || j.error || "Google said no" });
      }
      return json({ access_token: j.access_token, expires_in: j.expires_in });
    }

    if (body.action === "forget") {
      const email = String(body.email || "").toLowerCase();
      const { data: row } = await admin.from("surat_tokens").select("refresh_token").eq("owner", owner).eq("email", email).maybeSingle();
      if (row) {
        await fetch("https://oauth2.googleapis.com/revoke?token=" + encodeURIComponent(row.refresh_token), { method: "POST" }).catch(() => {});
        await admin.from("surat_tokens").delete().eq("owner", owner).eq("email", email);
      }
      return json({ ok: true });
    }
    return json({ error: "unknown action" }, 400);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
