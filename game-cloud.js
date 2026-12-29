/* game-cloud.js — cloud saves for games that do not talk to Supabase themselves (Wing Hero).
 *
 * The game runs in the shell's iframe and calls window.parent.ToastyyCloud:
 *   user()                 null or { id, name }
 *   load(game, cb)         cb(json), cb("") = signed in but no save yet, cb(null) = error, offline or signed out
 *   store(game, json, cb)  cb(true) or cb(false)
 *   onChange(cb)           after a login, logout or account switch
 *   openLogin(view)                      view 'signup' opens the create account form, nothing opens the login
 * The game merges device and cloud saves itself. An answer never belongs to another account than the one that asked.
 */
(function () {
  const TABLES = { wing_hero: "wing_saves" };
  const auth = () => window.HomeAuth;
  const userId = () => (auth() && auth().client && auth().user ? auth().user.id : null);

  function answer(cb, value) {
    try { if (typeof cb === "function") cb(value); } catch (_) {}
  }

  // Runs work(uid) for the account that is logged in now. Gives fallback when there is none, it fails, or the account changes meanwhile.
  async function forAccount(asked, fallback, work) {
    try {
      if (auth()) await auth().bootDone; // a stored login may still be on its way
      const uid = userId();
      if (!uid || (asked && asked !== uid)) return fallback;
      const result = await work(uid);
      return userId() === uid ? result : fallback;
    } catch (err) {
      console.warn("[cloud] Game save:", err && err.message ? err.message : err);
      return fallback;
    }
  }

  // One request at a time, so an older save can never land on top of a newer one
  let queue = Promise.resolve();
  function enqueue(fallback, cb, work) {
    const asked = userId();
    queue = queue.then(() => forAccount(asked, fallback, work)).then((value) => answer(cb, value));
  }

  let listener = null;
  let lastUser = null;
  if (auth()) {
    auth().subscribe(() => {
      const now = userId();
      if (now === lastUser) return;
      lastUser = now;
      answer(listener);
    });
  }

  window.ToastyyCloud = {
    user() {
      const id = userId();
      return id ? { id, name: auth().username || "" } : null;
    },
    load(game, cb) {
      enqueue(null, cb, async (uid) => {
        const { data, error } = await auth().client.from(TABLES[game]).select("save_data").eq("user_id", uid).maybeSingle();
        if (error) throw error;
        return data ? JSON.stringify(data.save_data) : "";
      });
    },
    store(game, json, cb) {
      enqueue(false, cb, async (uid) => {
        const save = JSON.parse(json);
        const { error } = await auth().client.from(TABLES[game]).upsert({ user_id: uid, save_data: save }, { onConflict: "user_id" });
        if (error) throw error;
        return true;
      });
    },
    // The game page is thrown away on navigation, so only the newest listener matters
    onChange(cb) { listener = typeof cb === "function" ? cb : null; },
    openLogin(view) { window.dispatchEvent(new CustomEvent("toastyy-open-auth", { detail: { view } })); }
  };
})();
