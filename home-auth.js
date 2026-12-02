/* home-auth.js — Shared Supabase login & cross-game theme unlock sync for toastyy.art
 * Uses the same Supabase project as Fly Fishing (`fishing_saves`) and Pete's Pretzels (`player_saves`)
 * so one account syncs earned game themes to the homepage and automatically unlocks the secret
 * Northern Lights theme once every game theme across both games is earned.
 */
(function () {
  const SUPABASE_URL = "https://eefwqgonvdcvtghnaacr.supabase.co";
  const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVlZndxZ29udmRjdnRnaG5hYWNyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUzMTkyNzAsImV4cCI6MjExMDg5NTI3MH0.xgaJykpiB8oeGUi1Gg1Bs_qaIn_zVurfm_Yr5ycjYps";
  const SUPABASE_JS_SRC = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js";
  const AUTH_STORAGE_KEY = "toastyy_auth_v1";
  const LEGACY_AUTH_KEYS = [
    "toastyy_home_auth_v1",
    "petes_pretzels_cloud_auth_v1",
    "sb-eefwqgonvdcvtghnaacr-auth-token"
  ];
  const SYNC_CACHE_KEY = "toastyy_home_synced_themes_v1";

  function migrateSharedAuthStorage() {
    try {
      const existing = localStorage.getItem(AUTH_STORAGE_KEY);
      if (existing && existing.length > 20) return;
      for (const k of LEGACY_AUTH_KEYS) {
        const v = localStorage.getItem(k);
        if (v && v.length > 20) {
          localStorage.setItem(AUTH_STORAGE_KEY, v);
          break;
        }
      }
    } catch (_) {}
  }

  function clearAllAuthKeys() {
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      for (const k of LEGACY_AUTH_KEYS) localStorage.removeItem(k);
    } catch (_) {}
  }

  const FISHING_TOTAL_SPECIES = 25;
  const FISHING_TOTAL_ACHIEVEMENTS = 18;
  const PRETZELS_TOTAL_ACHIEVEMENTS = 28;

  const FISHING_THEME_RULES = {
    lantern:   { type: "zone",   zone: "lake",               label: "Misty Lake" },
    aurora:    { type: "zone",   zone: "river",              label: "Amber River" },
    biolum:    { type: "zone",   zone: "coast",              label: "Sunset Coast" },
    volcanic:  { type: "zone",   zone: "ocean",              label: "Deep Horizon" },
    firework:  { type: "trophy", trophy: "prestige",         label: "1+ Pearl" },
    opal:      { type: "trophy", trophy: "shinies_3",        label: "3 Shinies" },
    trippy:    { type: "trophy", trophy: "book_complete",    label: "100% Book" },
    starlight: { type: "trophy", trophy: "all_achievements", label: "All Achievements" }
  };

  const PRETZELS_THEME_RULES = {
    emerald:           { minContinent: 1, label: "South America" },
    indigo:            { minContinent: 2, label: "Europe" },
    sahara:            { minContinent: 3, label: "Africa" },
    cyber:             { minContinent: 4, label: "Asia" },
    coral:             { minContinent: 5, label: "Oceania" },
    glacial:           { minContinent: 6, label: "Antarctica" },
    "gold-solid":      { requiresGoldUi: true, minContinent: 7, label: "Final World" },
    "diamond-sparkly": { requiresSubHourWin: true,              label: "Win < 1h" },
    "rgb-rainbow":     { requiresAllAchievements: true,         label: "All Achievements" }
  };

  const ALL_FISHING_IDS = Object.keys(FISHING_THEME_RULES);
  const ALL_PRETZELS_IDS = Object.keys(PRETZELS_THEME_RULES);

  function computeFishingUnlockedIds(saveObj) {
    if (!saveObj || typeof saveObj !== "object") return [];
    const zones = new Set(["pier"]);
    for (const arr of [saveObj.unlockedZones, saveObj.discoveredZones]) {
      if (Array.isArray(arr)) {
        for (const z of arr) if (typeof z === "string") zones.add(z);
      }
    }
    const owned = Array.isArray(saveObj.ownedItems) ? saveObj.ownedItems : [];
    if (owned.includes("skiff_2")) zones.add("lake");
    if (owned.includes("river_cat_3")) { zones.add("lake"); zones.add("river"); }
    if (owned.includes("coastal_dory_4")) { zones.add("lake"); zones.add("river"); zones.add("coast"); }
    if (owned.includes("deep_trawler_5")) { zones.add("lake"); zones.add("river"); zones.add("coast"); zones.add("ocean"); }

    const pearls = Number(saveObj.pearls) || 0;
    let totalShinies = 0;
    let caughtSpecies = 0;
    if (saveObj.book && typeof saveObj.book === "object") {
      for (const entry of Object.values(saveObj.book)) {
        if (!entry || typeof entry !== "object") continue;
        if ((Number(entry.caughtCount) || 0) > 0) caughtSpecies += 1;
        totalShinies += Math.max(0, Number(entry.shinyCount) || 0);
      }
    }
    const achCount = Array.isArray(saveObj.achievements) ? saveObj.achievements.length : 0;

    const unlocked = [];
    for (const [id, rule] of Object.entries(FISHING_THEME_RULES)) {
      if (rule.type === "zone" && zones.has(rule.zone)) {
        unlocked.push(id);
      } else if (rule.trophy === "prestige" && pearls >= 1) {
        unlocked.push(id);
      } else if (rule.trophy === "shinies_3" && totalShinies >= 3) {
        unlocked.push(id);
      } else if (rule.trophy === "book_complete" && caughtSpecies >= FISHING_TOTAL_SPECIES) {
        unlocked.push(id);
      } else if (rule.trophy === "all_achievements" && achCount >= FISHING_TOTAL_ACHIEVEMENTS) {
        unlocked.push(id);
      }
    }
    return unlocked;
  }

  function computePretzelsUnlockedIds(saveObj) {
    if (!saveObj || typeof saveObj !== "object") return [];
    const currentIdx = Number(saveObj.continentIndex) || 0;
    const highestIdx = Number(saveObj.highestContinentReached) || 0;
    const highestTier = Math.max(currentIdx, highestIdx);
    const hasGoldUi = Boolean(saveObj.goldUiUnlocked);
    const bestSecs = Number(saveObj.bestRunSeconds) || 0;
    const hasSubHourWin = (Boolean(saveObj.completedFullRun) || hasGoldUi) && bestSecs > 0 && bestSecs <= 3600;
    const achCount = Array.isArray(saveObj.unlockedAchievements) ? saveObj.unlockedAchievements.length : 0;
    const hasAllAch = achCount >= PRETZELS_TOTAL_ACHIEVEMENTS;

    const unlocked = [];
    for (const [id, rule] of Object.entries(PRETZELS_THEME_RULES)) {
      if (rule.requiresAllAchievements) {
        if (hasAllAch) unlocked.push(id);
      } else if (rule.requiresSubHourWin) {
        if (hasSubHourWin) unlocked.push(id);
      } else if (rule.requiresGoldUi) {
        if (hasGoldUi || highestTier >= (rule.minContinent || 7)) unlocked.push(id);
      } else if (typeof rule.minContinent === "number" && highestTier >= rule.minContinent) {
        unlocked.push(id);
      }
    }
    return unlocked;
  }

  function hasPendingRecoveryInUrl() {
    try {
      const hash = String(location.hash || "");
      const search = String(location.search || "");
      return /type=recovery/i.test(hash) || /access_token=/i.test(hash) || /[?&]code=/.test(search);
    } catch (_) {
      return false;
    }
  }

  function hasStoredAuthSession() {
    migrateSharedAuthStorage();
    try {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      return Boolean(raw && raw.length > 20);
    } catch (_) {
      return false;
    }
  }

  const HomeAuth = {
    FISHING_THEME_RULES,
    PRETZELS_THEME_RULES,
    ALL_FISHING_IDS,
    ALL_PRETZELS_IDS,

    client: null,
    user: null,
    session: null,
    ready: false,
    syncing: false,
    inRecoveryMode: false,
    lastSyncedAt: 0,
    lastError: "",
    fishingUnlocked: new Set(),
    pretzelsUnlocked: new Set(),
    secretUnlocked: false,
    _initPromise: null,
    _listeners: new Set(),

    subscribe(fn) {
      if (typeof fn === "function") this._listeners.add(fn);
      return () => this._listeners.delete(fn);
    },

    _emit(reason = "update") {
      for (const fn of this._listeners) {
        try { fn(this, reason); } catch (_) {}
      }
    },

    getLockLabel(themeId) {
      if (FISHING_THEME_RULES[themeId]) return FISHING_THEME_RULES[themeId].label;
      if (PRETZELS_THEME_RULES[themeId]) return PRETZELS_THEME_RULES[themeId].label;
      return "Sign in & earn in-game";
    },

    isGameThemeUnlocked(themeId) {
      if (FISHING_THEME_RULES[themeId]) return this.fishingUnlocked.has(themeId);
      if (PRETZELS_THEME_RULES[themeId]) return this.pretzelsUnlocked.has(themeId);
      return false;
    },

    _applySecretStatus(isComplete) {
      this.secretUnlocked = Boolean(isComplete);
      if (window.ToastyyFX) {
        if (this.secretUnlocked && typeof window.ToastyyFX.unlockTheme === "function") {
          window.ToastyyFX.unlockTheme("northern-lights");
        } else if (!this.secretUnlocked && typeof window.ToastyyFX.lockTheme === "function") {
          window.ToastyyFX.lockTheme("northern-lights");
        }
      }
    },

    _loadCachedUnlocks(userId) {
      try {
        const raw = localStorage.getItem(SYNC_CACHE_KEY);
        if (!raw) return false;
        const parsed = JSON.parse(raw);
        if (!parsed || (userId && parsed.userId !== userId)) return false;
        this.fishingUnlocked = new Set(Array.isArray(parsed.fishing) ? parsed.fishing : []);
        this.pretzelsUnlocked = new Set(Array.isArray(parsed.pretzels) ? parsed.pretzels : []);
        this.lastSyncedAt = Number(parsed.at) || 0;
        const allEarned = ALL_FISHING_IDS.every((id) => this.fishingUnlocked.has(id)) &&
          ALL_PRETZELS_IDS.every((id) => this.pretzelsUnlocked.has(id));
        this._applySecretStatus(allEarned);
        return true;
      } catch (_) {
        return false;
      }
    },

    _saveCachedUnlocks(userId) {
      try {
        localStorage.setItem(SYNC_CACHE_KEY, JSON.stringify({
          userId,
          at: this.lastSyncedAt || Date.now(),
          fishing: Array.from(this.fishingUnlocked),
          pretzels: Array.from(this.pretzelsUnlocked)
        }));
      } catch (_) {}
    },

    _clearUnlocks() {
      this.fishingUnlocked = new Set();
      this.pretzelsUnlocked = new Set();
      this.lastSyncedAt = 0;
      this._applySecretStatus(false);
      try { localStorage.removeItem(SYNC_CACHE_KEY); } catch (_) {}
    },

    loadScript() {
      return new Promise((resolve, reject) => {
        if (window.supabase && typeof window.supabase.createClient === "function") {
          resolve();
          return;
        }
        const existing = document.querySelector(`script[src="${SUPABASE_JS_SRC}"]`);
        if (existing) {
          existing.addEventListener("load", () => resolve(), { once: true });
          existing.addEventListener("error", () => reject(new Error("Could not load login service.")), { once: true });
          return;
        }
        const s = document.createElement("script");
        s.src = SUPABASE_JS_SRC;
        s.async = true;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error("Could not load login service."));
        document.head.appendChild(s);
      });
    },

    async init() {
      if (this.ready && this.client) return true;
      if (this._initPromise) return this._initPromise;

      this._initPromise = (async () => {
        try {
          await this.loadScript();
          if (!(window.supabase && typeof window.supabase.createClient === "function")) {
            throw new Error("Login service unavailable.");
          }

          migrateSharedAuthStorage();
          this.client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
            auth: {
              persistSession: true,
              autoRefreshToken: true,
              detectSessionInUrl: true,
              storageKey: AUTH_STORAGE_KEY
            }
          });

          this.client.auth.onAuthStateChange((event, session) => {
            const prevUserId = this.user ? this.user.id : null;
            this.session = session || null;
            this.user = session && session.user ? session.user : null;

            if (event === "PASSWORD_RECOVERY") {
              this.inRecoveryMode = true;
              this._emit("recovery");
              return;
            }

            if (event === "SIGNED_OUT" || !this.user) {
              this.inRecoveryMode = false;
              this._clearUnlocks();
              this._emit("signed_out");
              return;
            }

            if (this.user && this.user.id !== prevUserId) {
              this._loadCachedUnlocks(this.user.id);
              this._emit("signed_in");
              this.syncThemes();
            }
          });

          const { data } = await this.client.auth.getSession();
          this.session = data && data.session ? data.session : null;
          this.user = this.session && this.session.user ? this.session.user : null;
          this.ready = true;

          if (this.user) {
            this._loadCachedUnlocks(this.user.id);
            this._emit("init");
            await this.syncThemes();
          } else {
            this._clearUnlocks();
            this._emit("init");
          }
          return true;
        } catch (err) {
          this.lastError = err && err.message ? err.message : "Could not connect to login service.";
          this._emit("error");
          return false;
        } finally {
          this._initPromise = null;
        }
      })();

      return this._initPromise;
    },

    bootIfNeeded() {
      // Restore cached unlock display immediately if a session exists, then verify in background
      if (hasStoredAuthSession()) {
        this._loadCachedUnlocks(null);
        this._emit("cached");
        this.init();
      } else if (hasPendingRecoveryInUrl()) {
        this.init();
      } else {
        // Not signed in: ensure secret theme is not left unlocked from an old test hook
        this._clearUnlocks();
        this._emit("guest");
      }
    },

    async signIn(email, password) {
      if (!(await this.init())) throw new Error("Login service is unavailable right now.");
      const { data, error } = await this.client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      this.session = data && data.session ? data.session : null;
      this.user = data && data.user ? data.user : null;
      this.inRecoveryMode = false;
      this._emit("signed_in");
      await this.syncThemes();
      return data;
    },

    async signUp(email, password) {
      if (!(await this.init())) throw new Error("Login service is unavailable right now.");
      const { data, error } = await this.client.auth.signUp({ email, password });
      if (error) throw error;
      this.session = data && data.session ? data.session : null;
      this.user = data && data.user ? data.user : null;
      this.inRecoveryMode = false;
      this._emit("signed_up");
      if (this.session && this.user) {
        await this.syncThemes();
      }
      return data;
    },

    async sendPasswordReset(email) {
      if (!(await this.init())) throw new Error("Login service is unavailable right now.");
      const redirectTo = window.location.origin + window.location.pathname;
      const { error } = await this.client.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) throw error;
      return true;
    },

    async updatePassword(newPassword) {
      if (!(await this.init())) throw new Error("Login service is unavailable right now.");
      const { data, error } = await this.client.auth.updateUser({ password: newPassword });
      if (error) throw error;
      this.inRecoveryMode = false;
      try {
        if (history.replaceState && (location.hash || location.search)) {
          history.replaceState(null, "", location.pathname);
        }
      } catch (_) {}
      this._emit("password_updated");
      if (this.user) await this.syncThemes();
      return data;
    },

    async refreshFromSession() {
      migrateSharedAuthStorage();
      if (!hasStoredAuthSession()) {
        if (this.user) {
          this.user = null;
          this.session = null;
          this.inRecoveryMode = false;
          this._clearUnlocks();
          this._emit("signed_out");
        }
        return false;
      }
      if (!(await this.init())) return false;
      try {
        const { data } = await this.client.auth.getSession();
        this.session = data && data.session ? data.session : null;
        this.user = this.session && this.session.user ? this.session.user : null;
        if (this.user) {
          this._loadCachedUnlocks(this.user.id);
          this._emit("signed_in");
          await this.syncThemes();
          return true;
        }
        this._clearUnlocks();
        this._emit("signed_out");
        return false;
      } catch (_) {
        return false;
      }
    },

    async signOut() {
      if (this.client) {
        try { await this.client.auth.signOut(); } catch (_) {}
      }
      clearAllAuthKeys();
      this.user = null;
      this.session = null;
      this.inRecoveryMode = false;
      this._clearUnlocks();
      this._emit("signed_out");
    },

    async syncThemes() {
      if (!this.user || !(await this.init())) return { ok: false };
      this.syncing = true;
      this.lastError = "";
      this._emit("sync_start");

      try {
        const [fishRes, pretzRes] = await Promise.all([
          this.client
            .from("fishing_saves")
            .select("save_data,updated_at")
            .eq("user_id", this.user.id)
            .maybeSingle(),
          this.client
            .from("player_saves")
            .select("save_data,updated_at")
            .eq("user_id", this.user.id)
            .maybeSingle()
        ]);

        const fishSave = !fishRes.error && fishRes.data ? fishRes.data.save_data : null;
        const pretzSave = !pretzRes.error && pretzRes.data ? pretzRes.data.save_data : null;

        this.fishingUnlocked = new Set(computeFishingUnlockedIds(fishSave));
        this.pretzelsUnlocked = new Set(computePretzelsUnlockedIds(pretzSave));
        this.lastSyncedAt = Date.now();

        const allEarned = ALL_FISHING_IDS.every((id) => this.fishingUnlocked.has(id)) &&
          ALL_PRETZELS_IDS.every((id) => this.pretzelsUnlocked.has(id));
        const wasSecret = this.secretUnlocked;
        this._applySecretStatus(allEarned);
        this._saveCachedUnlocks(this.user.id);

        this.syncing = false;
        this._emit(allEarned && !wasSecret ? "secret_unlocked" : "synced");
        return {
          ok: true,
          fishingCount: this.fishingUnlocked.size,
          pretzelsCount: this.pretzelsUnlocked.size,
          secretUnlocked: this.secretUnlocked
        };
      } catch (err) {
        this.syncing = false;
        this.lastError = err && err.message ? err.message : "Could not sync game saves.";
        this._emit("sync_error");
        return { ok: false, error: err };
      }
    }
  };

  window.HomeAuth = HomeAuth;
})();
