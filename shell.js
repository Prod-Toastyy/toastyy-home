/* shell.js — Persistent Continuous Shell for toastyy.art
 *
 * Hosts Home (`/`), the Shop (`/store/`), Fly Fishing (`/fly-fishing/`), and Pete's Pretzels (`/petes-pretzels/`)
 * under one continuous page lifecycle so:
 * - Music (`#toast-audio` + Web Audio FX/XY graph in `music-deck.js`) NEVER stops or hiccups on navigation
 * - Active UI theme, FX mode, and dev unlock stay synchronized across all 3 views
 * - One shared Supabase login (`toastyy_auth_v1`) stays signed in across Home and both games
 * - Browser URLs, Back/Forward history, tab title, and favicon update seamlessly
 */
(function () {
  const DEFAULT_FAVICON =
    "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'><text y='14' font-size='14'>🍞</text></svg>";

  const ROUTES = {
    home: {
      id: "home",
      path: "/",
      title: "Toastyy — toastyy.art",
      favicon: DEFAULT_FAVICON
    },
    store: {
      id: "store",
      path: "/store/",
      title: "Shop — toastyy.art",
      favicon: DEFAULT_FAVICON
    },
    fishing: {
      id: "fishing",
      path: "/fly-fishing/",
      frameSrc: "/fly-fishing/game.html",
      title: "Fly Fishing — Cozy Idle & Cast",
      favicon: "/fly-fishing/favicon.svg"
    },
    pretzels: {
      id: "pretzels",
      path: "/petes-pretzels/",
      frameSrc: "/petes-pretzels/game.html",
      title: "Pete's Pretzels",
      favicon: "/petes-pretzels/icon-192.png"
    },
    // Wing Hero has its own music, so the site's player stays away. Its login and cloud save run out here (game-cloud.js).
    wings: {
      id: "wings",
      path: "/wing-hero/",
      frameSrc: "/wing-hero/game.html",
      title: "Wing Hero",
      favicon: "/wing-hero/index.icon.png",
      noMusic: true,
      shellLogin: true,
      viewport: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"
    }
  };

  function detectRouteFromLocation() {
    try {
      const params = new URLSearchParams(location.search || "");
      const go = (params.get("go") || "").toLowerCase();
      if (go === "fishing" || go === "fly-fishing") return "fishing";
      if (go === "pretzels" || go === "petes-pretzels") return "pretzels";
      if (go === "wings" || go === "wing-hero") return "wings";
      if (go === "store" || go === "shop") return "store";
    } catch (_) {}
    const p = (location.pathname || "/").toLowerCase();
    if (/^\/fly-fishing(\/|$)/.test(p)) return "fishing";
    if (/^\/wing-hero(\/|$)/.test(p)) return "wings";
    if (/^\/petes-pretzels(\/|$)/.test(p)) return "pretzels";
    if (/^\/store(\/|$)/.test(p)) return "store";
    return "home";
  }

  const initialRoute = detectRouteFromLocation();
  const quietStart = initialRoute === "home" || Boolean(ROUTES[initialRoute].noMusic);

  // Configure the single persistent Music Deck BEFORE ToastyyFX mounts #toastyy-bar
  window.TOASTYY_MUSIC_CONFIG = {
    modes: ["ambient", "beats"],
    defaultMode: quietStart ? "beats" : "ambient",
    prefsKey: "toastyy_music_deck_v2",
    legacyVolKey: "toastyy_music_vol_v1",
    defaultVolume: 65,
    defaultUserPaused: quietStart,
    autoPlayOnFirstGesture: !quietStart,
    ambientTracks: [
      { src: "/music/painted_sky.mp3", label: "Painted Sky — Home Pier", zoneId: "pier", zoneName: "Home Pier" },
      { src: "/music/chill.mp3", label: "Chill — Home Pier", zoneId: "pier", zoneName: "Home Pier" },
      { src: "/music/luminous_canopy.mp3", label: "Luminous Canopy — Misty Lake", zoneId: "lake", zoneName: "Misty Lake" },
      { src: "/music/midnight_pines.mp3", label: "Midnight Pines — Misty Lake", zoneId: "lake", zoneName: "Misty Lake" },
      { src: "/music/patterns_on_the_pane.mp3", label: "Patterns On The Pane — Amber River", zoneId: "river", zoneName: "Amber River" },
      { src: "/music/jazzy.mp3", label: "Jazzy — Amber River", zoneId: "river", zoneName: "Amber River" },
      { src: "/music/vibes.mp3", label: "Vibes — Sunset Coast", zoneId: "coast", zoneName: "Sunset Coast" },
      { src: "/music/the_only_creed.mp3", label: "The Only Creed — Sunset Coast", zoneId: "coast", zoneName: "Sunset Coast" },
      { src: "/music/binaural-deep-space.mp3", label: "Binaural Deep Space — Deep Horizon", zoneId: "ocean", zoneName: "Deep Horizon" },
      { src: "/music/crafting_music.mp3", label: "Crafting Music — Deep Horizon", zoneId: "ocean", zoneName: "Deep Horizon" }
    ]
  };

  let currentRoute = initialRoute;
  let loadedGameRoute = null;
  let frameEl = null;
  let faviconEl = null;
  let booted = false;
  const defaultViewport = "width=device-width, initial-scale=1.0, viewport-fit=cover";

  function setFavicon(href) {
    if (!faviconEl) {
      faviconEl = document.querySelector('link[rel="icon"]');
      if (!faviconEl) {
        faviconEl = document.createElement("link");
        faviconEl.rel = "icon";
        document.head.appendChild(faviconEl);
      }
    }
    if (faviconEl.getAttribute("href") !== href) {
      faviconEl.setAttribute("href", href);
    }
  }

  function flushActiveGame() {
    if (!frameEl || !loadedGameRoute) return;
    try {
      const cw = frameEl.contentWindow;
      if (!cw) return;
      if (typeof cw.saveGameOnExit === "function") cw.saveGameOnExit();
      if (cw.FishingLeaderboard && typeof cw.FishingLeaderboard.flushOnExit === "function") {
        cw.FishingLeaderboard.flushOnExit();
      }
      if (cw.PretzelsLeaderboard && typeof cw.PretzelsLeaderboard.flushOnExit === "function") {
        cw.PretzelsLeaderboard.flushOnExit();
      }
      if (cw.GameState && typeof cw.GameState.saveOnExit === "function") {
        cw.GameState.saveOnExit();
      }
      if (cw.FishingMultiplayer && typeof cw.FishingMultiplayer.leaveRoom === "function" &&
          typeof cw.FishingMultiplayer.isInRoom === "function" && cw.FishingMultiplayer.isInRoom()) {
        cw.FishingMultiplayer.leaveRoom({ silent: true });
      }
    } catch (_) {}
  }

  function pushPulseToActiveTarget(sample) {
    const pageCfg = ROUTES[currentRoute];
    if (!pageCfg || !pageCfg.frameSrc) {
      if (window.ToastyyFX && typeof window.ToastyyFX.setAudioPulse === "function") {
        window.ToastyyFX.setAudioPulse(sample);
      }
      return;
    }
    if (frameEl && frameEl.contentWindow) {
      try {
        const fx = frameEl.contentWindow.ToastyyFX;
        if (fx && typeof fx.setAudioPulse === "function") {
          fx.setAudioPulse(sample);
        }
      } catch (_) {}
    }
  }

  function applyRouteView(route, { pushHistory = true, replaceHistory = false } = {}) {
    const target = ROUTES[route] ? route : "home";
    const cfg = ROUTES[target];
    const isGame = Boolean(cfg.frameSrc);

    // If navigating away from a running game, flush its save cleanly
    if (loadedGameRoute && loadedGameRoute !== target) {
      flushActiveGame();
    }

    currentRoute = target;
    document.documentElement.classList.toggle("shell-mode-game", isGame);
    document.documentElement.classList.toggle("shell-mode-store", target === "store");
    document.documentElement.classList.toggle("shell-no-music", Boolean(cfg.noMusic));
    const viewport = document.querySelector('meta[name="viewport"]');
    if (viewport) viewport.setAttribute("content", cfg.viewport || defaultViewport);

    if (window.ToastyyFX) {
      if (typeof window.ToastyyFX.setCurrentRoute === "function") {
        window.ToastyyFX.setCurrentRoute(target);
      }
      if (typeof window.ToastyyFX.setPaused === "function") {
        window.ToastyyFX.setPaused(isGame);
      }
      if (typeof window.ToastyyFX.applyBarThemeOverride === "function") {
        window.ToastyyFX.applyBarThemeOverride(null);
      }
      if (typeof window.ToastyyFX.closeBarMenus === "function") {
        window.ToastyyFX.closeBarMenus();
      }
    }

    if (window.ToastyyMusicDeck) {
      if (typeof window.ToastyyMusicDeck.setSuspended === "function") {
        window.ToastyyMusicDeck.setSuspended(Boolean(cfg.noMusic));
      }
      if (typeof window.ToastyyMusicDeck.setBarVisible === "function") {
        window.ToastyyMusicDeck.setBarVisible(isGame && !cfg.noMusic);
      }
      if (typeof window.ToastyyMusicDeck.closeAllDropdowns === "function") {
        window.ToastyyMusicDeck.closeAllDropdowns();
      }
      if (typeof window.ToastyyMusicDeck.refreshThemeColors === "function") {
        setTimeout(() => window.ToastyyMusicDeck.refreshThemeColors(), 0);
      }
    }

    // Update URL cleanly via History API
    if (location.protocol !== "file:") {
      const curPath = location.pathname.replace(/\/+$/, "") || "/";
      const desiredPath = cfg.path.replace(/\/+$/, "") || "/";
      const shouldUpdateUrl = curPath !== desiredPath || /[?&]go=/.test(location.search || "");
      if (shouldUpdateUrl) {
        try {
          if (replaceHistory && history.replaceState) {
            history.replaceState({ route: target }, "", cfg.path);
          } else if (pushHistory && history.pushState) {
            history.pushState({ route: target }, "", cfg.path);
          }
        } catch (_) {}
      }
    }

    document.title = cfg.title;
    setFavicon(cfg.favicon);

    if (isGame) {
      if (frameEl && loadedGameRoute !== target) {
        loadedGameRoute = target;
        frameEl.src = cfg.frameSrc;
      }
    } else {
      if (frameEl && loadedGameRoute) {
        loadedGameRoute = null;
        frameEl.src = "about:blank";
      }
      if (window.ToastyyHomeUI && typeof window.ToastyyHomeUI.onShow === "function") {
        window.ToastyyHomeUI.onShow();
      }
    }

    window.dispatchEvent(new CustomEvent("toastyy-route-change", { detail: { route: target } }));
  }

  const Shell = {
    ROUTES,

    getRoute() {
      return currentRoute;
    },

    isHomeActive() {
      const cfg = ROUTES[currentRoute];
      return !cfg || !cfg.frameSrc;
    },

    navigate(route, opts = {}) {
      const target = ROUTES[route] ? route : "home";
      if (target === currentRoute && (!ROUTES[target].frameSrc || loadedGameRoute === target)) {
        this.closeBarMenus();
        return;
      }
      applyRouteView(target, {
        pushHistory: !opts.replace,
        replaceHistory: Boolean(opts.replace)
      });
    },

    setTitle(nextTitle) {
      if (currentRoute !== "home" && typeof nextTitle === "string" && nextTitle) {
        document.title = nextTitle;
      }
    },

    closeBarMenus() {
      if (window.ToastyyFX && typeof window.ToastyyFX.closeBarMenus === "function") {
        window.ToastyyFX.closeBarMenus();
      }
      if (window.ToastyyMusicDeck && typeof window.ToastyyMusicDeck.closeAllDropdowns === "function") {
        window.ToastyyMusicDeck.closeAllDropdowns();
      }
    },

    onFrameThemeChange(themeId, opts = {}) {
      if (!window.ToastyyFX) return;
      if (opts && opts.nativeVars) {
        if (typeof window.ToastyyFX.applyBarThemeOverride === "function") {
          window.ToastyyFX.applyBarThemeOverride(opts.nativeVars);
        }
      } else if (typeof window.ToastyyFX.applyBarThemeOverride === "function") {
        window.ToastyyFX.applyBarThemeOverride(null);
      }
      if (themeId && typeof window.ToastyyFX.setTheme === "function") {
        window.ToastyyFX.setTheme(themeId, { persist: false, syncShell: false });
      }
      if (window.ToastyyHomeUI && typeof window.ToastyyHomeUI.syncThemeFromShell === "function") {
        window.ToastyyHomeUI.syncThemeFromShell(themeId);
      }
      if (window.ToastyyMusicDeck && typeof window.ToastyyMusicDeck.refreshThemeColors === "function") {
        setTimeout(() => window.ToastyyMusicDeck.refreshThemeColors(), 0);
      }
    },

    onFrameFxChange(mode) {
      try { localStorage.setItem("toastyy_home_fx_v1", mode); } catch (_) {}
      if (window.ToastyyFX && typeof window.ToastyyFX.setFx === "function") {
        window.ToastyyFX.setFx(mode, { persist: false, syncShell: false });
      }
    },

    onFrameDevUnlock(unlocked) {
      window.dispatchEvent(new CustomEvent("toastyy-dev-unlock", { detail: { unlocked: Boolean(unlocked) } }));
    },

    notifyAuthChange(reason) {
      if (window.HomeAuth && typeof window.HomeAuth.refreshFromSession === "function") {
        window.HomeAuth.refreshFromSession();
      }
      window.dispatchEvent(new CustomEvent("toastyy-auth-change", { detail: { reason } }));
    },

    // Logging in or out from the top bar while Pete's or Fly Fishing runs. Both games share the login, so an open game would
    // see the new account at once and upload whatever it has over that account's save. So save it, close it, change the
    // login, then open it again: on start each game compares both saves and keeps the one that is further.
    async withGameClosed(change) {
      const route = loadedGameRoute;
      if (!frameEl || !route || ROUTES[route].shellLogin) return change();
      flushActiveGame();
      await new Promise((resolve) => {
        const done = () => { frameEl.removeEventListener("load", done); resolve(); };
        frameEl.addEventListener("load", done);
        setTimeout(done, 2000);
        frameEl.src = "about:blank";
      });
      try {
        return await change();
      } finally {
        if (currentRoute === route) frameEl.src = ROUTES[route].frameSrc;
      }
    },

    openUsernamePrompt(opts = {}) {
      if (window.ToastyyHomeUI && typeof window.ToastyyHomeUI.openUsernameModal === "function") {
        window.ToastyyHomeUI.openUsernameModal(opts);
        return true;
      }
      return false;
    },

    notifyUsernameChange(username) {
      if (frameEl && frameEl.contentWindow) {
        try {
          const cw = frameEl.contentWindow;
          if (cw.CloudSave && typeof cw.CloudSave.syncUsernameFromCache === "function") {
            cw.CloudSave.syncUsernameFromCache(username);
          }
          if (typeof cw.refreshCloudMenuUI === "function") {
            cw.refreshCloudMenuUI();
          }
        } catch (_) {}
      }
      window.dispatchEvent(new CustomEvent("toastyy-username-change", { detail: { username } }));
    },

    boot() {
      if (booted) return;
      booted = true;

      frameEl = document.getElementById("shell-game-frame");
      if (frameEl) {
        frameEl.addEventListener("load", () => {
          if (!ROUTES[currentRoute] || !ROUTES[currentRoute].frameSrc) return;
          try {
            if (!document.querySelector(".toast-modal-backdrop.open")) frameEl.contentWindow.focus();
          } catch (_) {}
          if (window.ToastyyMusicDeck && typeof window.ToastyyMusicDeck.refreshThemeColors === "function") {
            setTimeout(() => window.ToastyyMusicDeck.refreshThemeColors(), 40);
          }
        });
      }

      if (window.ToastyyMusicDeck && typeof window.ToastyyMusicDeck.setPulseTarget === "function") {
        window.ToastyyMusicDeck.setPulseTarget(pushPulseToActiveTarget);
      }

      // Close open shell top-bar popovers when focus moves into the game iframe
      window.addEventListener("blur", () => {
        if (currentRoute !== "home") this.closeBarMenus();
      });

      // Flush active game on browser tab close / reload
      window.addEventListener("pagehide", () => flushActiveGame());
      window.addEventListener("beforeunload", () => flushActiveGame());

      // Browser Back / Forward navigation
      window.addEventListener("popstate", (e) => {
        const route = (e.state && e.state.route) || detectRouteFromLocation();
        applyRouteView(route, { pushHistory: false, replaceHistory: false });
      });

      // Sync auth or username if another tab signs in/out or picks a username
      window.addEventListener("storage", (e) => {
        if (!e) return;
        if (e.key === "toastyy_auth_v1") {
          if (window.HomeAuth && typeof window.HomeAuth.refreshFromSession === "function") {
            window.HomeAuth.refreshFromSession();
          }
        } else if (e.key === "toastyy_profile_v1") {
          if (window.HomeAuth && typeof window.HomeAuth.fetchProfile === "function") {
            window.HomeAuth.fetchProfile();
          }
        }
      });

      // Intercept homepage navigation links with data-toastyy-route
      document.addEventListener("click", (e) => {
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        const a = e.target && e.target.closest ? e.target.closest("a[data-toastyy-route]") : null;
        if (!a) return;
        // #toastyy-bar handles its own route clicks in toastyy-fx.js
        if (a.closest("#toastyy-bar")) return;
        const route = a.dataset.toastyyRoute;
        if (route && ROUTES[route]) {
          e.preventDefault();
          this.navigate(route);
        }
      });

      // Apply initial route immediately (replaceState normalizes ?go= or trailing slash)
      applyRouteView(initialRoute, { pushHistory: false, replaceHistory: true });
    }
  };

  window.ToastyyShell = Shell;
})();
