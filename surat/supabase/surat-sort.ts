// Supabase Edge Function "surat-sort": asks Gemini which category each email belongs in.
// Deploy: Supabase → Edge Functions → Deploy a new function → Via Editor,
// name it surat-sort, paste this file, Deploy.
// Needs the secret GEMINI_API_KEY (Edge Functions → Secrets). Optional GEMINI_MODEL.
// Only the sender, subject and the short preview line of each email are sent, never the full message.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const supa = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: ok } = await supa.rpc("is_tracker_member");
    if (!ok) return json({ error: "not allowed" }, 403);

    const body = await req.json();
    const key = Deno.env.get("GEMINI_API_KEY");
    if (body.ping) return json({ ok: true, hasKey: !!key });
    if (!key) return json({ error: "GEMINI_API_KEY secret is not set" }, 500);
    const cats: { id: string; name: string; hint?: string }[] = body.cats || [];
    const items: { i: number; from: string; subject: string; snippet: string; gmail?: string }[] = (body.items || []).slice(0, 60);
    if (!cats.length || !items.length) return json({ result: {} });

    const prompt = `You sort a person's incoming email into categories. The person lives in Indonesia, so email may be in Indonesian or English.
Categories (id: meaning):
${cats.map((c) => `- ${c.id}: ${c.name}${c.hint ? ` (${c.hint})` : ""}`).join("\n")}
For each email below, pick the single best category id. Use "other" only when nothing fits.
Answer with JSON only, shaped like {"0":"bills","1":"promo"} using each email's number.

Emails:
${items.map((m) => `#${m.i} | from: ${m.from} | subject: ${m.subject} | preview: ${String(m.snippet || "").slice(0, 160)}${m.gmail ? ` | gmail tab: ${m.gmail}` : ""}`).join("\n")}`;

    const models = (Deno.env.get("GEMINI_MODEL") || "gemini-3.6-flash,gemini-3.5-flash-lite")
      .split(",").map((m) => m.trim()).filter(Boolean);
    let j: any = null, lastErr = "";
    for (const model of models) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0 },
        }),
      });
      const rb = await r.json();
      if (r.ok) { j = rb; break; }
      lastErr = `${model}: ${rb?.error?.message || r.status}`;
      if (r.status === 400 && !/model/i.test(lastErr)) break;
      if (r.status === 401) break;
    }
    if (!j) return json({ error: lastErr || "Gemini error" }, 502);
    const text = (j?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
    const m = text.match(/\{[\s\S]*\}/);
    const raw = m ? JSON.parse(m[0]) : {};
    const ids = new Set(cats.map((c) => c.id));
    const result: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw)) if (ids.has(String(v))) result[k.replace("#", "")] = String(v);
    return json({ result });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
