/* One saved Google sign-in for every page on this site: Home, Mail, 2027, Studio and Dompet.
   They all read and write the same localStorage key, so no page may delete it except a real sign-out. */
window.EnjiSession = (() => {
  const REF = 'fcbyowagogzdjdydpxlx', KEY = 'surat-auth', OLD_MAIL = KEY + '-' + REF;
  const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const drop = k => { try { localStorage.removeItem(k); localStorage.removeItem(k + '-code-verifier'); } catch (e) {} };
  // a sign-in that belongs to another Supabase project can't be used here
  const ours = s => { try { return JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).iss.includes(REF); } catch (e) { return false; } };

  // Mail used to keep a separate sign-in. Use it for every page when it's the only one left, but only for
  // the account Home was last opened with: tasks belong to one Google account.
  const cur = read(KEY); if (cur && !ours(cur)) drop(KEY);
  const old = read(OLD_MAIL);
  if (old) {
    const last = read('beres.lastUser');
    if (!read(KEY) && ours(old) && (!last || !last.uid || last.uid === old.user?.id)) { try { localStorage.setItem(KEY, JSON.stringify(old)); } catch (e) {} }
    drop(OLD_MAIL);
  }

  return {
    KEY,
    /** {session} when signed in, {saved:true} when a sign-in is kept here but couldn't be renewed yet
     *  (bad connection), {} when a sign-in is really needed. */
    async get(sb) {
      let session = null;
      try { ({ data: { session } } = await sb.auth.getSession()); } catch (e) {}
      return session ? { session } : read(KEY)?.refresh_token ? { saved: true } : {};
    }
  };
})();
