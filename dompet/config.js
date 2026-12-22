// Dompet settings. It uses the same Supabase project as Home, Mail and 2027.
// The anon/publishable key is meant to be public; your data is protected by the
// row-level security rules in setup.sql, so only allowed Google accounts can read it.
window.DOMPET_CONFIG = {
  supabaseUrl: 'https://fcbyowagogzdjdydpxlx.supabase.co',
  supabaseAnonKey: 'sb_publishable_Wb-2eFlOx1xKQnClmupiIQ_ksAaGSIy',
  // Receipt scanning (optional). Leave as null until you deploy the dompet-scan function.
  scanFunction: 'dompet-scan',      // e.g. 'dompet-scan'
  // Reminders (optional). Paste the public key from setup-keys.html, and deploy dompet-notify.
  vapidPublicKey: 'BEv72_Yt1qPcTlLweaPZC_KPEey3VJ7NHS-xY2SAwJ61nYyyKDUPXDye-w3bAYUExnWvYNKNQN-KE7MhoZqVjPA',    // e.g. 'BNx…'
  // Google Drive backups (optional). Your Google OAuth *Web client ID* — the same one you used for Supabase sign-in.
  googleClientId: null    // e.g. '1234-abc.apps.googleusercontent.com'
};
