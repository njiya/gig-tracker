// Surat settings: it uses the Beres/Dompet Supabase project (its own sign-in, the dompet_members allowlist).
window.SURAT_CONFIG = {
  supabaseUrl: 'https://fcbyowagogzdjdydpxlx.supabase.co',
  supabaseAnonKey: 'sb_publishable_Wb-2eFlOx1xKQnClmupiIQ_ksAaGSIy',
  memberCheck: 'dompet_is_member',
  // Google Cloud → Google Auth Platform → Clients → your "Web application" client → Client ID.
  // Optional here: you can paste it in Surat under Settings instead.
  googleClientId: ''
};
