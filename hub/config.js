// Hub settings. Only public keys live here; the data itself is protected by Supabase sign-in rules.
window.HUB_CONFIG = {
  // Tasks, habits, focus, Dompet bills, Mail and 2027: the Beres/Dompet Supabase project.
  // storageKey matches Mail (surat/) so one Google sign-in covers both pages.
  beres: {
    supabaseUrl: 'https://fcbyowagogzdjdydpxlx.supabase.co',
    supabaseAnonKey: 'sb_publishable_Wb-2eFlOx1xKQnClmupiIQ_ksAaGSIy',
    vapidPublicKey: 'BEv72_Yt1qPcTlLweaPZC_KPEey3VJ7NHS-xY2SAwJ61nYyyKDUPXDye-w3bAYUExnWvYNKNQN-KE7MhoZqVjPA',
    storageKey: 'surat-auth'
  },
  // Side Gigs, old To-Do and Studio data: the tracker's Supabase project (same sign-in as Studio).
  tracker: {
    supabaseUrl: 'https://mjfsihoqcuwhgnchgsgz.supabase.co',
    supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1qZnNpaG9xY3V3aGduY2hnc2d6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU0MDE2ODMsImV4cCI6MjEwMDk3NzY4M30.ozsM0dWNB62u6QDqsByKioHmAu5dvH5-zfwM3Oisqfg'
  },
  links: {
    mail: 'surat/',
    studio: 'studio/',
    planner: 'planner/',
    dompet: 'https://dompet-enji.netlify.app/'
  }
};
