// Configurazione pubblica (chiavi pubblicabili: la sicurezza dei dati è garantita dalle regole RLS del database)
window.ADLG_CONFIG = {
  supabaseUrl: "https://zqhyoxayjeffffbxesww.supabase.co",
  supabaseKey: "sb_publishable__VCI0mNcmlnxIMPg2Q3khw_ODhjpmPQ",
  // Cloudflare Turnstile (captcha): chiave pubblica del sito. Vuota = captcha disattivato.
  // Va attivato insieme in Supabase: Authentication → Attack Protection → Enable Captcha protection.
  turnstileSiteKey: "",
};
