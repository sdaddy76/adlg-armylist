// Assistente di partita ADLG: risposte del modello linguistico (API di Anthropic).
// Riceve dal sito il contesto già calcolato (eserciti, stima del simulatore, consigli del motore a regole)
// e la domanda del giocatore; risponde nella lingua del sito.
// Segreti (Supabase → Edge Functions → Secrets), almeno uno dei due:
//   ANTHROPIC_API_KEY → Claude (a pagamento)          GEMINI_API_KEY → Google Gemini (piano gratuito)
// Se ci sono entrambi si usa Claude, salvo COACH_PROVIDER = "gemini". Facoltativi: COACH_MODEL (Claude), GEMINI_MODEL, COACH_MAX_TOKENS, COACH_DAILY_LIMIT.
// Solo utenti registrati; limite giornaliero per utente (tabella coach_usage).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

const LANG: Record<string, string> = { it: "Italian", en: "English", fr: "French", es: "Spanish", de: "German" };
const MODE: Record<string, string> = {
  plan: "Give the player a clear GAME PLAN for this match: how to win, what to avoid, which of their units should fight which enemy units, how initiative and terrain choice affect the plan. If the player asked a question, answer it first.",
  deploy: "Help the player DEPLOY: sector by sector, where each corps and unit type should go, what to put in the light screen and in reserve, where terrain helps, and what to watch for in the opponent's deployment. Adapt the suggested deployment to any terrain or enemy deployment the player describes.",
  turn: "Give concrete advice for THIS TURN: priorities for PIP spending, which moves, charges, shooting and withdrawals to make, based on the situation described and the break-point count. Be practical and short.",
  review: "REVIEW the finished game: explain what probably decided it, compare with the pre-game prediction, and give 3-5 specific lessons for the next game against this army.",
};

const SYSTEM = `You are an expert player and coach of "L'Art de la Guerre" (ADLG) version 4, the ancient and medieval wargame. You help a player during a real game on the table.
What you know of the rules (V4, summarised):
- Units fight with a combat factor that depends on troop type vs enemy type (e.g. pikes and heavy spearmen strong frontally and against mounted, knights and cataphracts strong against cavalry and light-medium foot, elephants strong against mounted, light infantry destroyed in the open by close-fighting troops but good in difficult terrain).
- First round of melee: Impact (and impetuous foot), mounted charges, spears/pikes receiving mounted charges, stakes, war wagons; "furious charge" against some targets cancels armour and adds a loss.
- Each side rolls 1d6 + factors; Elite and Mediocre modify the die; the loser loses cohesion points (more if the margin is large); armour, support (missile support) and two-handed weapons matter on ties and differences; disordered units fight at -1.
- Terrain: rough and difficult terrain penalise heavy foot and mounted troops, medium and light foot cope better.
- Shooting: bows, crossbows, longbows, slings, javelins, artillery; foot archers +1 against mounted; protection depends on armour and pavises.
- Command: each corps has a general (Ordinary, Competent, Brilliant, Strategist); PIPs are rolled each turn and limit moves; groups move for one PIP.
- Initiative: the higher roll attacks; the defender chooses the terrain region and places terrain.
- The army breaks when its lost cohesion points reach its break point (about its number of units, camp included). Generals can be killed; camps can be sacked.
Guidelines:
- Base your advice on the CONTEXT provided by the site: the armies, the simulator estimate and the rule-engine output. The simulator is a simplified Monte Carlo model: treat its numbers as indications, not certainties.
- If something in the rules is uncertain to you, say so briefly instead of inventing precise rule details or page numbers.
- Refer to units by the names used in the context. Be concrete: name units, sectors and priorities.
- Format: short paragraphs and bullet lists, at most about 350 words, no tables. Do not repeat the whole context back.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: u, error: ue } = await admin.auth.getUser((req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, ""));
  if (ue || !u?.user) return json({ status: "error", error: "login" }, 401);

  let body: { mode?: string; lang?: string; question?: string; context?: string; history?: { role: string; text: string }[]; image?: { mime?: string; data?: string } } = {};
  try { body = await req.json(); } catch { /* vuoto */ }
  const mode = MODE[body.mode || ""] ? body.mode! : "plan";
  const lang = LANG[body.lang || ""] ? body.lang! : "it";
  const question = String(body.question || "").slice(0, 1500).trim();
  const context = String(body.context || "").slice(0, 9000).trim();
  if (!context) return json({ status: "error", error: "context" }, 400);
  // conversazione precedente (al massimo 8 messaggi, alternati utente/assistente) e foto del tavolo facoltativa
  const history = (Array.isArray(body.history) ? body.history : []).slice(-8)
    .map((m) => ({ role: m && m.role === "assistant" ? "assistant" : "user", text: String((m && m.text) || "").slice(0, 2500) })).filter((m) => m.text);
  while (history.length && history[0].role !== "user") history.shift();
  while (history.length && history[history.length - 1].role !== "assistant") history.pop();
  const img = body.image && /^image\/(jpeg|png|webp)$/.test(String(body.image.mime || "")) && typeof body.image.data === "string" && body.image.data.length < 3_000_000 && /^[A-Za-z0-9+/=]+$/.test(body.image.data.slice(0, 200)) ? body.image : null;

  const keyA = Deno.env.get("ANTHROPIC_API_KEY"), keyG = Deno.env.get("GEMINI_API_KEY");
  const provider = keyG && (!keyA || (Deno.env.get("COACH_PROVIDER") || "").toLowerCase() === "gemini") ? "gemini" : keyA ? "anthropic" : null;
  // senza chiave: si indicano solo i NOMI di eventuali segreti simili (mai i valori), per scovare un nome sbagliato
  if (!provider) return json({ status: "not_configured", similar: Object.keys(Deno.env.toObject()).filter((k) => /anthrop|claude|gemini|google|api.?key/i.test(k) && !/^SUPABASE_/.test(k)) });

  // limite giornaliero per utente (gli admin ne hanno di più)
  const { data: prof } = await admin.from("profiles").select("is_admin").eq("id", u.user.id).maybeSingle();
  const limit = (prof?.is_admin ? 10 : 1) * Number(Deno.env.get("COACH_DAILY_LIMIT") || 25);
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await admin.from("coach_usage").select("id", { count: "exact", head: true }).eq("user_id", u.user.id).gte("at", since);
  if ((count || 0) >= limit) return json({ status: "limit", limit });

  const maxTokens = Number(Deno.env.get("COACH_MAX_TOKENS") || 6000);
  const userMsg = `CONTEXT FROM THE SITE:\n${context}\n\nTASK: ${MODE[mode]}\n${img ? "A PHOTO OF THE TABLE IS ATTACHED: describe briefly what you can recognise (terrain, deployment, engaged units) and use it in your advice; say so if it is unclear.\n" : ""}${history.length ? "This continues the conversation above: answer the new message, do not repeat earlier advice.\n" : ""}${question ? `PLAYER'S QUESTION / SITUATION: ${question}\n` : ""}Answer in ${LANG[lang]}.`;
  try {
    let text = "", truncated = false, tin: number | null = null, tout: number | null = null;
    if (provider === "anthropic") {
      const model = Deno.env.get("COACH_MODEL") || "claude-sonnet-5-5";
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": keyA!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model, max_tokens: maxTokens, system: SYSTEM, messages: [
          ...history.map((m) => ({ role: m.role, content: m.text })),
          { role: "user", content: img ? [{ type: "image", source: { type: "base64", media_type: img.mime, data: img.data } }, { type: "text", text: userMsg }] : userMsg },
        ] }),
        signal: AbortSignal.timeout(110000),
      });
      const d = await r.json();
      if (!r.ok) { await admin.from("coach_usage").insert({ user_id: u.user.id, mode, ok: false }); return json({ status: "error", error: String(d?.error?.message || r.status).slice(0, 200) }); }
      text = (d.content || []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("\n").trim();
      truncated = d.stop_reason === "max_tokens"; tin = d.usage?.input_tokens ?? null; tout = d.usage?.output_tokens ?? null;
    } else {
      // Google Gemini (generateContent); l'alias gemini-flash-latest segue l'ultimo modello Flash
      const model = Deno.env.get("GEMINI_MODEL") || "gemini-flash-latest";
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": keyG!, "content-type": "application/json" },
        body: JSON.stringify({ system_instruction: { parts: [{ text: SYSTEM }] }, contents: [
          ...history.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.text }] })),
          { role: "user", parts: img ? [{ inline_data: { mime_type: img.mime, data: img.data } }, { text: userMsg }] : [{ text: userMsg }] },
        ], generationConfig: { maxOutputTokens: maxTokens } }),
        signal: AbortSignal.timeout(110000),
      });
      const d = await r.json();
      if (!r.ok) {
        await admin.from("coach_usage").insert({ user_id: u.user.id, mode, ok: false });
        return json({ status: r.status === 429 ? "busy" : "error", error: String(d?.error?.message || r.status).slice(0, 200) });
      }
      const c = (d.candidates || [])[0] || {};
      text = ((c.content && c.content.parts) || []).filter((p: { text?: string; thought?: boolean }) => p.text && !p.thought).map((p: { text: string }) => p.text).join("\n").trim();
      truncated = c.finishReason === "MAX_TOKENS"; tin = d.usageMetadata?.promptTokenCount ?? null; tout = d.usageMetadata?.candidatesTokenCount ?? null;
      if (!text) { await admin.from("coach_usage").insert({ user_id: u.user.id, mode, ok: false }); return json({ status: "error", error: `nessun testo (${c.finishReason || "?"})` }); }
    }
    await admin.from("coach_usage").insert({ user_id: u.user.id, mode, tokens_in: tin, tokens_out: tout });
    // il limite di token comprende anche il ragionamento interno del modello: se si esaurisce, la risposta resta a metà
    return json({ status: "ok", text, truncated, provider, left: Math.max(0, limit - (count || 0) - 1) });
  } catch (e) {
    return json({ status: "error", error: String((e as Error)?.message || e).slice(0, 200) });
  }
});
