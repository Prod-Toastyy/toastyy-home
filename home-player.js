/* home-player.js — Homepage Pocket MP3 Player UI + 12-Bar LCD EQ + 808-Reactive ASCII Logo
 *
 * Binds directly to the single persistent `window.ToastyyMusicDeck` engine mounted in the
 * shell so switching between Home (`/`), Fly Fishing (`/fly-fishing/`), and Pete's Pretzels
 * (`/petes-pretzels/`) keeps the current song, XY speed, and FX knobs playing continuously
 * without any interruption or duplicate Web Audio graphs.
 */
(() => {
  const deck = window.ToastyyMusicDeck;
  if (!deck) return;

  function isHomeVisible() {
    if (document.hidden) return false;
    if (window.ToastyyShell && typeof window.ToastyyShell.isHomeActive === "function") {
      return window.ToastyyShell.isHomeActive();
    }
    return !document.documentElement.classList.contains("shell-mode-game");
  }

  function isMobileHome() {
    return Boolean(
      (window.ToastyyFX && typeof window.ToastyyFX.isMobile === "function" && window.ToastyyFX.isMobile()) ||
      window.innerWidth <= 768
    );
  }

  function fmtTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  // ---------- 12-Bar LCD Equalizer (8 FPS, pauses when Home is hidden) ----------
  (() => {
    const eqCanvas = document.getElementById("home-eq-canvas");
    if (!eqCanvas) return;
    const eqCtx = eqCanvas.getContext("2d");
    const barCount = 12;
    const heights = new Array(barCount).fill(0.12);
    let lastEqTime = 0;
    let cachedAccent = "#9be0ff";
    let cachedFg = "#ffffff";

    function refreshEqColors() {
      const rootStyle = getComputedStyle(document.documentElement);
      cachedAccent = rootStyle.getPropertyValue("--accent").trim() || "#9be0ff";
      cachedFg = rootStyle.getPropertyValue("--fg").trim() || "#ffffff";
    }
    refreshEqColors();
    document.getElementById("theme-select")?.addEventListener("change", () => setTimeout(refreshEqColors, 0));
    window.addEventListener("toastyy-home-shown", () => setTimeout(refreshEqColors, 0));
    window.addEventListener("toastyy-fx-change", () => setTimeout(refreshEqColors, 0));

    function renderEq(now) {
      requestAnimationFrame(renderEq);
      if (!isHomeVisible()) return;
      if (now - lastEqTime < 1000 / 8) return;
      lastEqTime = now;

      const st = deck.getState ? deck.getState() : null;
      const playing = Boolean(st && st.playing);
      const vol = st && !st.muted ? (st.volume / 100) : 0;
      if (!playing && heights.every((v) => v <= 0.13)) return;

      const w = eqCanvas.width;
      const h = eqCanvas.height;
      eqCtx.clearRect(0, 0, w, h);

      const m = deck.getMeter ? deck.getMeter() : null;
      const hasFreq = Boolean(
        playing && vol > 0.001 && m && m.analyser && m.freqData && m.actx && m.actx.state === "running"
      );
      if (hasFreq) {
        m.analyser.getByteFrequencyData(m.freqData);
      }
      const usableBins = hasFreq ? Math.max(barCount, Math.floor(m.freqData.length * 0.55)) : 0;

      for (let i = 0; i < barCount; i++) {
        let target = 0.12;
        if (playing && vol > 0.001) {
          if (hasFreq) {
            const startBin = Math.floor((i / barCount) * usableBins);
            const endBin = Math.max(startBin + 1, Math.floor(((i + 1) / barCount) * usableBins));
            let sum = 0;
            for (let b = startBin; b < endBin; b++) sum += m.freqData[b];
            const avg = (sum / (endBin - startBin)) / 255;
            const boost = i < 3 ? (m.punchEnv || 0) * 0.45 : 0;
            target = Math.max(0.15, Math.min(1, avg * 1.15 + boost));
          } else {
            const wave = 0.5 + 0.5 * Math.sin(now * 0.009 + i * 0.55);
            target = Math.max(0.18, Math.min(0.9, 0.22 + wave * 0.55));
          }
        }
        heights[i] = heights[i] * 0.35 + target * 0.65;
      }

      const gap = 2;
      const barW = Math.max(2, (w - gap * (barCount - 1)) / barCount);

      for (let i = 0; i < barCount; i++) {
        const bh = Math.max(2, Math.round(heights[i] * (h - 3)));
        const x = Math.round(i * (barW + gap));
        const y = h - bh - 1;
        eqCtx.fillStyle = heights[i] > 0.72 ? cachedFg : cachedAccent;
        eqCtx.fillRect(x, y, Math.round(barW), bh);
      }
    }

    requestAnimationFrame(renderEq);
  })();

  // ---------- Homepage-Only 808-Peak Reactive ASCII Logo ----------
  (() => {
    const logoEl = document.getElementById("toast-ascii-logo");
    const wrapEl = document.getElementById("toast-music-wrap");
    if (!logoEl) return;

    const originalText = logoEl.textContent;
    const glyphs = [":", "+", "#", "*", ".", "/", "\\", "?", "~", "%", "@"];
    const nonSpaceIndices = [];
    for (let i = 0; i < originalText.length; i++) {
      const ch = originalText[i];
      if (ch !== " " && ch !== "\n" && ch !== "\r") nonSpaceIndices.push(i);
    }

    let lastSparkTime = 0;
    let lastHitSparkTime = 0;
    let restoreTimeout = null;

    function triggerGlyphSpark(extraCount = 0) {
      const chars = originalText.split("");
      const count = 1 + Math.floor(Math.random() * 2) + Math.min(5, extraCount);
      const picked = new Set();
      while (picked.size < count && picked.size < nonSpaceIndices.length) {
        picked.add(nonSpaceIndices[Math.floor(Math.random() * nonSpaceIndices.length)]);
      }

      const frag = document.createDocumentFragment();
      let lastIdx = 0;
      const sorted = Array.from(picked).sort((a, b) => a - b);

      for (const idx of sorted) {
        if (idx > lastIdx) frag.appendChild(document.createTextNode(chars.slice(lastIdx, idx).join("")));
        const span = document.createElement("span");
        span.className = "ascii-glitch-spark";
        span.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
        frag.appendChild(span);
        lastIdx = idx + 1;
      }
      if (lastIdx < chars.length) frag.appendChild(document.createTextNode(chars.slice(lastIdx).join("")));
      logoEl.replaceChildren(frag);

      if (restoreTimeout) clearTimeout(restoreTimeout);
      restoreTimeout = setTimeout(() => {
        logoEl.textContent = originalText;
      }, 70);
    }

    let lastLogoTick = 0;
    let bounceY = 0;
    let bounceVel = 0;
    let scalePop = 0;
    let shakeAmp = 0;
    let shakePhase = 0;
    let glowImpulse = 0;
    let smoothLoudness = 0;
    let smoothMid = 0;
    let smoothHigh = 0;
    let highImpulse = 0;
    let wasPlaying = false;

    function resetLogoRest() {
      wasPlaying = false;
      bounceY = 0;
      bounceVel = 0;
      scalePop = 0;
      shakeAmp = 0;
      glowImpulse = 0;
      smoothLoudness = 0;
      smoothMid = 0;
      smoothHigh = 0;
      highImpulse = 0;
      logoEl.style.setProperty("--fx-shine", "38%");
      logoEl.classList.remove("is-audio-active");
      if (wrapEl) {
        wrapEl.style.setProperty("--pill-glow-a", "6px");
        wrapEl.style.setProperty("--pill-glow-b", "10px");
      }
    }

    function tickLogo(now) {
      requestAnimationFrame(tickLogo);
      if (!isHomeVisible()) {
        if (wasPlaying) resetLogoRest();
        return;
      }
      const mobile = isMobileHome();
      if (mobile && now - lastLogoTick < 50) return;
      const dt = lastLogoTick ? Math.min(0.05, Math.max(0.008, (now - lastLogoTick) / 1000)) : 0.016;
      lastLogoTick = now;

      const sample = deck.readHomeMeter ? deck.readHomeMeter(now) : { beatSpike: 0, bassHit: 0, loudness: 0, mid: 0, high: 0, highHit: 0, playing: false };
      const { beatSpike, bassHit, loudness, mid, high, highHit, playing } = sample;

      if (!playing) {
        if (wasPlaying) {
          resetLogoRest();
          if (window.ToastyyFX && typeof window.ToastyyFX.setAudioPulse === "function") {
            window.ToastyyFX.setAudioPulse({ playing: false });
          }
        }
        if (!mobile && document.documentElement.dataset.fx !== "off" && now - lastSparkTime >= 520) {
          lastSparkTime = now;
          triggerGlyphSpark(0);
        }
        return;
      }

      wasPlaying = true;
      logoEl.classList.add("is-audio-active");

      if (window.ToastyyFX && typeof window.ToastyyFX.setAudioPulse === "function") {
        if (document.documentElement.dataset.fx === "full") {
          window.ToastyyFX.setAudioPulse({
            playing: true,
            kick: beatSpike,
            bass: bassHit,
            mid,
            high: Math.max(high * 0.65, highHit),
            loudness
          });
        } else {
          window.ToastyyFX.setAudioPulse({ playing: false });
        }
      }

      if (beatSpike > 0) {
        bounceVel = Math.min(bounceVel, -(175 + beatSpike * 255));
        scalePop = Math.max(scalePop, 0.022 + beatSpike * 0.062);
        glowImpulse = Math.max(glowImpulse, beatSpike);

        if (beatSpike > 0.52) {
          shakeAmp = Math.max(shakeAmp, (beatSpike - 0.44) * 9.5);
          shakePhase = 0;
          if (!mobile && now - lastHitSparkTime >= 110) {
            lastHitSparkTime = now;
            lastSparkTime = now;
            triggerGlyphSpark(2 + Math.floor(beatSpike * 5));
          }
        } else if (!mobile && now - lastHitSparkTime >= 110) {
          lastHitSparkTime = now;
          lastSparkTime = now;
          triggerGlyphSpark(1);
        }
      }

      if (!mobile && document.documentElement.dataset.fx !== "off") {
        const sparkGap = 420 / (1 + glowImpulse * 5 + smoothMid * 0.6);
        if (now - lastSparkTime >= sparkGap) {
          lastSparkTime = now;
          triggerGlyphSpark(Math.round(glowImpulse * 3));
        }
      }

      const springForce = -270 * bounceY - 21 * bounceVel;
      bounceVel += springForce * dt;
      bounceY += bounceVel * dt;
      if (Math.abs(bounceY) < 0.04 && Math.abs(bounceVel) < 0.5) {
        bounceY = 0;
        bounceVel = 0;
      }

      scalePop *= Math.exp(-11.5 * dt);
      if (scalePop < 0.0005) scalePop = 0;

      if (shakeAmp > 0.05) {
        shakePhase += dt * 78;
        shakeAmp *= Math.exp(-26 * dt);
      } else {
        shakeAmp = 0;
      }

      glowImpulse *= Math.exp(-7.5 * dt);
      if (glowImpulse < 0.005) glowImpulse = 0;
      smoothLoudness = smoothLoudness * 0.88 + loudness * 0.12;
      smoothMid = smoothMid * 0.55 + mid * 0.45;
      smoothHigh = smoothHigh * 0.50 + high * 0.50;
      if (highHit > highImpulse) highImpulse = highHit;
      highImpulse *= Math.exp(-9 * dt);
      if (highImpulse < 0.005) highImpulse = 0;

      const dx = (Math.sin(shakePhase) * shakeAmp).toFixed(2);
      const dy = Math.max(-18, Math.min(6, bounceY)).toFixed(2);
      const sx = (1 + scalePop).toFixed(3);
      const sy = (1 + scalePop * 0.65).toFixed(3);
      const rot = (Math.sin(shakePhase * 0.7) * shakeAmp * 0.16).toFixed(2);

      logoEl.style.setProperty("--fx-x", dx + "px");
      logoEl.style.setProperty("--fx-y", dy + "px");
      logoEl.style.setProperty("--fx-scale-x", sx);
      logoEl.style.setProperty("--fx-scale-y", sy);
      logoEl.style.setProperty("--fx-rot", rot + "deg");

      if (!mobile) {
        const logoGlow = (6 + smoothLoudness * 3 + smoothMid * 11 + glowImpulse * 20).toFixed(1);
        const logoSpread = (10 + smoothLoudness * 4 + smoothHigh * 16 + highImpulse * 14 + glowImpulse * 30).toFixed(1);
        const logoBloom = (smoothLoudness * 1 + smoothMid * 2.5 + highImpulse * 5 + glowImpulse * 9).toFixed(1);
        const logoShine = Math.min(90, 34 + smoothHigh * 30 + highImpulse * 26).toFixed(0);

        logoEl.style.setProperty("--fx-glow", logoGlow + "px");
        logoEl.style.setProperty("--fx-spread", logoSpread + "px");
        logoEl.style.setProperty("--fx-bloom", logoBloom + "px");
        logoEl.style.setProperty("--fx-shine", logoShine + "%");

        if (wrapEl) {
          const pillGlowA = (6 + smoothLoudness * 2 + smoothMid * 8 + glowImpulse * 12).toFixed(1);
          const pillGlowB = (10 + smoothLoudness * 3 + smoothHigh * 12 + highImpulse * 9 + glowImpulse * 18).toFixed(1);
          wrapEl.style.setProperty("--pill-glow-a", pillGlowA + "px");
          wrapEl.style.setProperty("--pill-glow-b", pillGlowB + "px");
        }
      }
    }

    requestAnimationFrame(tickLogo);
  })();

  // ---------- Classic 2000s Pocket MP3 Player Controller (Bound to Shared Deck) ----------
  (() => {
    const playBtn = document.getElementById("home-play-toggle");
    const prevBtn = document.getElementById("home-prev-btn");
    const nextBtn = document.getElementById("home-next-btn");
    const xyBtn = document.getElementById("home-xy-btn");
    const fxBtn = document.getElementById("home-fx-btn");
    const listBtn = document.getElementById("home-list-btn");
    const xyDrawer = document.getElementById("home-xy-drawer");
    const fxDrawer = document.getElementById("home-fx-drawer");
    const listDrawer = document.getElementById("home-music-drawer");
    const listHeading = document.getElementById("home-list-heading");
    const listEl = document.getElementById("home-track-list");
    const nowPlayingBox = document.getElementById("home-now-playing-box");
    const nowPlaying = document.getElementById("home-now-playing");
    const timeReadout = document.getElementById("home-time-readout");
    const seek = document.getElementById("home-seek");
    const volSlider = document.getElementById("home-volume");

    const xyPad = document.getElementById("home-xy-pad");
    const xyPuck = document.getElementById("home-xy-puck");
    const xyResetBtn = document.getElementById("home-xy-reset-btn");
    const xySpeedReadout = document.getElementById("home-xy-speed-readout");
    const xyToneReadout = document.getElementById("home-xy-tone-readout");
    const lcdScreenEl = document.querySelector("#toast-music-wrap .ipod-lcd-screen");

    if (!playBtn || !nowPlaying || !nowPlayingBox) return;

    const knobConfigs = [
      {
        id: "hpf", el: document.getElementById("home-knob-hpf"), valEl: document.getElementById("home-val-hpf"),
        format: (v) => {
          const hz = Math.round(20 * Math.pow(2500 / 20, v));
          return hz >= 1000 ? `${(hz / 1000).toFixed(1)}k` : `${hz}Hz`;
        }
      },
      {
        id: "lpf", el: document.getElementById("home-knob-lpf"), valEl: document.getElementById("home-val-lpf"),
        format: (v) => {
          const hz = Math.round(200 * Math.pow(20000 / 200, v));
          return hz >= 1000 ? `${(hz / 1000).toFixed(1)}k` : `${hz}Hz`;
        }
      },
      {
        id: "reverb", el: document.getElementById("home-knob-reverb"), valEl: document.getElementById("home-val-reverb"),
        format: (v) => `${Math.round(v * 100)}%`
      },
      {
        id: "bass", el: document.getElementById("home-knob-bass"), valEl: document.getElementById("home-val-bass"),
        format: (v) => `+${(v * 14).toFixed(1)}dB`
      },
      {
        id: "bitcrush", el: document.getElementById("home-knob-bitcrush"), valEl: document.getElementById("home-val-bitcrush"),
        format: (v) => `${Math.round(v * 100)}%`
      }
    ];

    // 8 FPS marquee
    let pillScrollOffset = 0;
    let pillPauseTicks = 0;
    let pillShouldScroll = false;
    let hoveredRow = null;
    let hoveredInner = null;
    let rowScrollOffset = 0;
    let rowPauseTicks = 0;
    let rowShouldScroll = false;

    function updatePillMarquee() {
      nowPlaying.style.transform = "translate3d(0px, 0, 0)";
      pillScrollOffset = 0;
      pillPauseTicks = 8;
      pillShouldScroll = nowPlaying.scrollWidth > nowPlayingBox.clientWidth + 1;
    }

    function clearHoveredMarquee() {
      if (hoveredInner) hoveredInner.style.transform = "translate3d(0px, 0, 0)";
      hoveredRow = null;
      hoveredInner = null;
      rowScrollOffset = 0;
      rowPauseTicks = 0;
      rowShouldScroll = false;
    }

    function startHoveredMarquee(rowEl, innerEl) {
      clearHoveredMarquee();
      hoveredRow = rowEl;
      hoveredInner = innerEl;
      rowScrollOffset = 0;
      rowPauseTicks = 6;
      requestAnimationFrame(() => {
        if (!hoveredRow || hoveredRow !== rowEl || !hoveredInner) return;
        const innerWidth = hoveredInner.scrollWidth;
        const availWidth = hoveredRow.clientWidth - 14;
        rowShouldScroll = innerWidth > availWidth + 1;
      });
    }

    setInterval(() => {
      if (!isHomeVisible()) return;
      if (pillShouldScroll) {
        if (pillPauseTicks > 0) {
          pillPauseTicks--;
        } else {
          const maxTravel = nowPlaying.scrollWidth - nowPlayingBox.clientWidth;
          if (maxTravel <= 0) {
            pillShouldScroll = false;
          } else {
            pillScrollOffset += 4;
            if (pillScrollOffset >= maxTravel + 14) {
              pillScrollOffset = 0;
              pillPauseTicks = 10;
            }
            nowPlaying.style.transform = `translate3d(${-pillScrollOffset}px, 0, 0)`;
          }
        }
      }
      if (rowShouldScroll && hoveredRow && hoveredInner && hoveredRow.isConnected) {
        if (rowPauseTicks > 0) {
          rowPauseTicks--;
        } else {
          const availWidth = hoveredRow.clientWidth - 14;
          const maxRowTravel = hoveredInner.scrollWidth - availWidth;
          if (maxRowTravel <= 0) {
            rowShouldScroll = false;
          } else {
            rowScrollOffset += 4;
            if (rowScrollOffset >= maxRowTravel + 14) {
              rowScrollOffset = 0;
              rowPauseTicks = 8;
            }
            hoveredInner.style.transform = `translate3d(${-rowScrollOffset}px, 0, 0)`;
          }
        }
      }
    }, 125);

    window.addEventListener("resize", () => {
      if (!isHomeVisible()) return;
      updatePillMarquee();
      if (hoveredRow && hoveredInner) startHoveredMarquee(hoveredRow, hoveredInner);
    });

    function renderList() {
      const st = deck.getState ? deck.getState() : null;
      if (!st || !listEl) return;
      clearHoveredMarquee();
      const beats = Array.isArray(st.beatsBank) ? st.beatsBank : [];
      if (listHeading) {
        listHeading.textContent = st.mode === "ambient" ? "TOASTYY BEATS (SWITCH)" : "TRACKS";
      }
      const fragment = document.createDocumentFragment();
      beats.forEach((track, i) => {
        const isActive = st.mode === "beats" && i === st.beatsIndex;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "toast-track-item" + (isActive ? " active" : "");
        const displayName = track.filename || track.label;
        btn.title = displayName;

        const inner = document.createElement("span");
        inner.className = "toast-track-item-inner";
        inner.textContent = `${i + 1}. ${displayName}`;
        btn.appendChild(inner);

        btn.addEventListener("mouseenter", () => startHoveredMarquee(btn, inner));
        btn.addEventListener("focus", () => startHoveredMarquee(btn, inner));
        btn.addEventListener("mouseleave", () => { if (hoveredRow === btn) clearHoveredMarquee(); });
        btn.addEventListener("blur", () => { if (hoveredRow === btn) clearHoveredMarquee(); });
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          deck.selectBeatIndex(i, true);
        });
        fragment.appendChild(btn);
      });
      listEl.replaceChildren(fragment);
    }

    let lastRenderedLabel = "";
    function syncPocketUI(event) {
      const st = deck.getState ? deck.getState() : null;
      if (!st) return;

      playBtn.textContent = st.playing ? "Pause" : "Play";

      const label = st.track ? (st.track.filename || st.track.label) : "Loading...";
      if (label !== lastRenderedLabel) {
        lastRenderedLabel = label;
        nowPlaying.textContent = label;
        nowPlayingBox.title = label;
        if (isHomeVisible()) requestAnimationFrame(updatePillMarquee);
      }

      if (volSlider) {
        const volVal = st.muted ? 0 : st.volume;
        if (Number(volSlider.value) !== volVal) volSlider.value = String(volVal);
        volSlider.title = `Volume: ${Math.round(volVal)}%`;
      }

      if (seek && st.duration > 0) {
        seek.value = (st.currentTime / st.duration) * 100;
      } else if (seek && event === "track") {
        seek.value = 0;
      }

      if (timeReadout) {
        timeReadout.textContent = st.duration > 0
          ? `${fmtTime(st.currentTime)} / ${fmtTime(st.duration)}`
          : "0:00 / 0:00";
      }

      // XY visuals
      if (xyPuck) {
        xyPuck.style.left = `${(st.xyNormX * 0.5 + 0.5) * 100}%`;
        xyPuck.style.top = `${(-st.xyNormY * 0.5 + 0.5) * 100}%`;
      }
      if (xySpeedReadout) xySpeedReadout.textContent = `SPD ${st.rate.toFixed(2)}x`;
      if (xyToneReadout) {
        const tonePct = Math.round(st.xyNormY * 100);
        xyToneReadout.textContent = `TONE ${tonePct >= 0 ? "+" : ""}${tonePct}%`;
      }
      if (lcdScreenEl && (!draggingXY || !isMobileHome())) {
        const brightness = (1 + st.xyNormY * 0.1).toFixed(2);
        const contrast = (1 + Math.abs(st.xyNormY) * 0.06).toFixed(2);
        lcdScreenEl.style.filter = `brightness(${brightness}) contrast(${contrast})`;
      }

      // FX knobs
      if (st.fxParams) {
        for (const cfg of knobConfigs) {
          const v = st.fxParams[cfg.id];
          if (typeof v !== "number") continue;
          const deg = -135 + v * 270;
          if (cfg.el) {
            cfg.el.style.setProperty("--angle", `${deg.toFixed(1)}deg`);
            cfg.el.setAttribute("aria-valuenow", String(Math.round(v * 100)));
          }
          if (cfg.valEl) cfg.valEl.textContent = cfg.format(v);
        }
      }

      if (listDrawer && listDrawer.classList.contains("open") &&
          (event === "track" || event === "mode" || event === "bank" || event === "ready")) {
        renderList();
      }
    }

    // XY Pad input
    let draggingXY = false;
    let xyRect = null;
    let lastNx = 0;
    let lastNy = 0;

    function updateXYFromClient(clientX, clientY) {
      if (!xyPad) return;
      const rect = xyRect || xyPad.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      lastNx = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width) * 2 - 1));
      lastNy = Math.max(-1, Math.min(1, 1 - ((clientY - rect.top) / rect.height) * 2));
      deck.setXY(lastNx, lastNy, { immediate: false });
    }

    function endXYDrag(e) {
      if (!draggingXY) return;
      draggingXY = false;
      xyRect = null;
      if (e && xyPad && typeof xyPad.releasePointerCapture === "function") {
        try { xyPad.releasePointerCapture(e.pointerId); } catch (_) {}
      }
      deck.setXY(lastNx, lastNy, { immediate: true });
    }

    if (xyPad) {
      xyPad.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        draggingXY = true;
        xyRect = xyPad.getBoundingClientRect();
        try { xyPad.setPointerCapture(e.pointerId); } catch (_) {}
        updateXYFromClient(e.clientX, e.clientY);
      });
      xyPad.addEventListener("pointermove", (e) => {
        if (!draggingXY) return;
        e.preventDefault();
        updateXYFromClient(e.clientX, e.clientY);
      });
      xyPad.addEventListener("pointerup", endXYDrag);
      xyPad.addEventListener("pointercancel", endXYDrag);
      xyPad.addEventListener("lostpointercapture", endXYDrag);
      xyPad.addEventListener("dblclick", () => deck.setXY(0, 0, { immediate: true }));
    }

    if (xyResetBtn) {
      xyResetBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        deck.setXY(0, 0, { immediate: true });
      });
    }

    // 5 FX Knobs input
    knobConfigs.forEach((cfg) => {
      if (!cfg.el) return;
      let dragStartY = 0;
      let dragStartVal = 0;
      cfg.el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const st = deck.getState ? deck.getState() : null;
        dragStartY = e.clientY;
        dragStartVal = st && st.fxParams && typeof st.fxParams[cfg.id] === "number"
          ? st.fxParams[cfg.id]
          : (cfg.id === "lpf" ? 1 : 0);
        cfg.el.classList.add("is-dragging");
        try { cfg.el.setPointerCapture(e.pointerId); } catch (_) {}
      });
      cfg.el.addEventListener("pointermove", (e) => {
        if (!cfg.el.classList.contains("is-dragging")) return;
        deck.setFxKnob(cfg.id, dragStartVal + (dragStartY - e.clientY) / 85, true);
      });
      const endDrag = () => cfg.el.classList.remove("is-dragging");
      cfg.el.addEventListener("pointerup", endDrag);
      cfg.el.addEventListener("pointercancel", endDrag);
      cfg.el.addEventListener("dblclick", (e) => {
        e.stopPropagation();
        deck.setFxKnob(cfg.id, cfg.id === "lpf" ? 1 : 0, true);
      });
      cfg.el.addEventListener("keydown", (e) => {
        const st = deck.getState ? deck.getState() : null;
        const cur = st && st.fxParams ? st.fxParams[cfg.id] : 0;
        if (e.key === "ArrowUp" || e.key === "ArrowRight") {
          e.preventDefault();
          deck.setFxKnob(cfg.id, cur + 0.05, true);
        } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
          e.preventDefault();
          deck.setFxKnob(cfg.id, cur - 0.05, true);
        }
      });
    });

    document.getElementById("home-fx-reset-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      deck.resetFx(true);
    });

    // Slide-out drawers
    function setDrawer(target) {
      const showXy = target === "xy" && xyDrawer && !xyDrawer.classList.contains("open");
      const showFx = target === "fx" && fxDrawer && !fxDrawer.classList.contains("open");
      const showList = target === "list" && listDrawer && !listDrawer.classList.contains("open");

      if (xyDrawer) xyDrawer.classList.toggle("open", showXy);
      if (fxDrawer) fxDrawer.classList.toggle("open", showFx);
      if (listDrawer) listDrawer.classList.toggle("open", showList);

      if (xyBtn) xyBtn.setAttribute("aria-expanded", String(showXy));
      if (fxBtn) fxBtn.setAttribute("aria-expanded", String(showFx));
      if (listBtn) listBtn.setAttribute("aria-expanded", String(showList));

      if (showList) renderList();
      else clearHoveredMarquee();
    }

    xyBtn?.addEventListener("click", (e) => { e.stopPropagation(); setDrawer("xy"); });
    fxBtn?.addEventListener("click", (e) => { e.stopPropagation(); setDrawer("fx"); });
    listBtn?.addEventListener("click", (e) => { e.stopPropagation(); setDrawer("list"); });

    // Transport & volume
    playBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      draggingXY = false;
      xyRect = null;
      deck.togglePlay();
    });
    prevBtn?.addEventListener("click", () => deck.prevTrack());
    nextBtn?.addEventListener("click", () => deck.nextTrack());
    volSlider?.addEventListener("input", (e) => deck.setVolume(e.target.value));
    seek?.addEventListener("input", () => deck.seekToPct(seek.value));

    deck.subscribe(syncPocketUI);
    window.addEventListener("toastyy-home-shown", () => {
      syncPocketUI("show");
      requestAnimationFrame(updatePillMarquee);
    });
    syncPocketUI("init");
  })();

  // Boot the persistent shell router once DOM + Home UI + Music Deck are wired
  if (window.ToastyyShell && typeof window.ToastyyShell.boot === "function") {
    window.ToastyyShell.boot();
  }
})();
