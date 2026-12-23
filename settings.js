(function () {
  "use strict";

  const STORAGE_KEYS = {
    musicVolume: "ak_music_volume",
    sfxVolume: "ak_sfx_volume"
  };

  const DEFAULTS = {
    music: 0.6, // 60%
    sfx: 0.9    // 90%
  };

  const BOX_NATIVE_WIDTH = 1160;
  const BOX_NATIVE_HEIGHT = 750;
  const INNER_NATIVE_WIDTH = 850;
  const INNER_NATIVE_HEIGHT = 480;

  const STEP_PERCENT = 5;

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function roundToStep(percent, step) {
    const snapped = Math.round(percent / step) * step;
    return clamp(snapped, 0, 100);
  }

  function loadVolume(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      const parsed = parseFloat(raw);
      if (Number.isNaN(parsed)) return fallback;
      const percent = roundToStep(clamp(parsed, 0, 1) * 100, STEP_PERCENT);
      return percent / 100;
    } catch (_) {
      return fallback;
    }
  }

  function saveVolume(key, normalizedValue) {
    try {
      localStorage.setItem(key, normalizedValue.toFixed(2));
    } catch (_) {}
  }

  let state = {
    musicVolume: loadVolume(STORAGE_KEYS.musicVolume, DEFAULTS.music),
    sfxVolume: loadVolume(STORAGE_KEYS.sfxVolume, DEFAULTS.sfx)
  };

  // Falls noch nicht im localStorage vorhanden, Standardwerte direkt sichern
  saveVolume(STORAGE_KEYS.musicVolume, state.musicVolume);
  saveVolume(STORAGE_KEYS.sfxVolume, state.sfxVolume);

  function emitSettingsChange() {
    window.dispatchEvent(
      new CustomEvent("ak:settingsChanged", {
        detail: {
          musicVolume: state.musicVolume,
          sfxVolume: state.sfxVolume,
          musicPercent: Math.round(state.musicVolume * 100),
          sfxPercent: Math.round(state.sfxVolume * 100)
        }
      })
    );
  }

  function buildFallbackBoxDataUrl() {
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="${BOX_NATIVE_WIDTH}" height="${BOX_NATIVE_HEIGHT}" viewBox="0 0 ${BOX_NATIVE_WIDTH} ${BOX_NATIVE_HEIGHT}">
        <defs>
          <linearGradient id="boxBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1b3146"/>
            <stop offset="100%" stop-color="#101c28"/>
          </linearGradient>
        </defs>
        <rect x="18" y="18" width="${BOX_NATIVE_WIDTH - 36}" height="${BOX_NATIVE_HEIGHT - 36}" rx="42" fill="url(#boxBg)" stroke="#ffd166" stroke-width="10"/>
        <rect x="${(BOX_NATIVE_WIDTH - INNER_NATIVE_WIDTH) / 2}" y="${(BOX_NATIVE_HEIGHT - INNER_NATIVE_HEIGHT) / 2}" width="${INNER_NATIVE_WIDTH}" height="${INNER_NATIVE_HEIGHT}" rx="22" fill="#0b131c88" stroke="#ffffff33" stroke-width="3" stroke-dasharray="14 10"/>
      </svg>
    `;
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg.trim());
  }

  function injectStyles() {
    if (document.getElementById("ak-settings-style")) return;

    const innerWidthPct = (INNER_NATIVE_WIDTH / BOX_NATIVE_WIDTH) * 100;
    const innerHeightPct = (INNER_NATIVE_HEIGHT / BOX_NATIVE_HEIGHT) * 100;

    const style = document.createElement("style");
    style.id = "ak-settings-style";
    style.textContent = `
      #ak-settings-backdrop {
        --ak-blur: 0px;
        position: fixed;
        inset: 0;
        width: 100vw;
        height: 100vh;
        min-height: 100dvh;
        z-index: 99990;
        display: none;
        align-items: center;
        justify-content: center;
        background: rgba(0, 0, 0, 0.65);
        backdrop-filter: blur(var(--ak-blur));
        -webkit-backdrop-filter: blur(var(--ak-blur));
        opacity: 0;
        pointer-events: none;
        transition: opacity 90ms ease-out, --ak-blur 90ms ease-out;
        touch-action: manipulation;
      }

      #ak-settings-backdrop.is-visible {
        display: flex;
      }

      #ak-settings-backdrop.is-open {
        --ak-blur: 8px;
        opacity: 1;
        pointer-events: all;
        transition: opacity 90ms ease-out 200ms, --ak-blur 90ms ease-out 200ms;
      }

      /* Box skaliert proportional im 1160:750-Verhältnis und passt auf jedes iPad */
      #ak-settings-box-frame {
        position: relative;
        width: min(84vw, calc(78dvh * (${BOX_NATIVE_WIDTH} / ${BOX_NATIVE_HEIGHT})), 980px);
        aspect-ratio: ${BOX_NATIVE_WIDTH} / ${BOX_NATIVE_HEIGHT};
        display: flex;
        align-items: center;
        justify-content: center;
        container-type: inline-size;
        transform: scale(0.96);
        transition: transform 90ms ease-out;
      }

      #ak-settings-backdrop.is-open #ak-settings-box-frame {
        transform: scale(1);
        transition: transform 90ms ease-out 200ms;
      }

      #ak-settings-box-img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: fill;
        pointer-events: none;
        display: block;
        filter: drop-shadow(0 16px 36px rgba(0, 0, 0, 0.65));
      }

      /* Nutzbarer Bereich exakt wie 850x480 in 1160x750 auf X- und Y-Achse zentriert */
      #ak-settings-inner {
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        width: ${innerWidthPct.toFixed(4)}%;
        height: ${innerHeightPct.toFixed(4)}%;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 3% 4%;
        color: #ffffff;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }

      #ak-settings-title {
        margin: 0 0 3% 0;
        text-align: center;
        font-size: clamp(20px, 3.8cqw, 38px);
        font-weight: 800;
        letter-spacing: 0.02em;
        color: #fff5d6;
        text-shadow: 0 3px 10px rgba(0, 0, 0, 0.65);
      }

      .ak-settings-list {
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: clamp(10px, 2.1cqw, 20px);
        flex: 1;
      }

      .ak-setting-row {
        display: grid;
        grid-template-columns: minmax(100px, 38%) 1fr auto;
        align-items: center;
        gap: clamp(10px, 2.2cqw, 22px);
      }

      .ak-setting-label {
        font-size: clamp(15px, 2.3cqw, 24px);
        font-weight: 700;
        color: #ffffff;
        text-shadow: 0 2px 6px rgba(0, 0, 0, 0.55);
      }

      /* Touch-Slider in 5%-Schritten (Tap + Drag, kein :hover) */
      .ak-slider-track {
        position: relative;
        height: clamp(32px, 4.5cqw, 44px);
        display: flex;
        align-items: center;
        touch-action: none;
        cursor: pointer;
      }

      .ak-slider-rail {
        position: relative;
        width: 100%;
        height: clamp(9px, 1.25cqw, 14px);
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.2);
        box-shadow: inset 0 2px 5px rgba(0, 0, 0, 0.5);
        overflow: visible;
      }

      .ak-slider-fill {
        position: absolute;
        left: 0;
        top: 0;
        bottom: 0;
        width: 0%;
        border-radius: 999px;
        background: linear-gradient(90deg, #2ec46d, #ffd166);
        pointer-events: none;
      }

      .ak-slider-thumb {
        position: absolute;
        top: 50%;
        left: 0%;
        width: clamp(26px, 3.4cqw, 36px);
        height: clamp(26px, 3.4cqw, 36px);
        border-radius: 50%;
        background: #ffffff;
        border: 4px solid #ff4d4d;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.55);
        transform: translate(-50%, -50%) scale(1);
        transition: transform 80ms ease;
        pointer-events: none;
      }

      .ak-slider-track.is-dragging .ak-slider-thumb {
        transform: translate(-50%, -50%) scale(1.14);
        border-color: #ffd166;
      }

      .ak-setting-value {
        min-width: clamp(52px, 5.2cqw, 58px);
        text-align: right;
        font-size: clamp(15px, 2.2cqw, 24px);
        font-weight: 800;
        color: #ffd875;
        text-shadow: 0 2px 6px rgba(0, 0, 0, 0.55);
        font-variant-numeric: tabular-nums;
      }

      .ak-settings-actions {
        display: flex;
        justify-content: center;
        align-items: center;
        margin-top: clamp(10px, 2cqw, 18px);
      }

      #ak-reload-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: clamp(42px, 6.2cqw, 58px);
        padding: 0 clamp(22px, 4cqw, 38px);
        border: 2.5px solid #ffb3b3;
        border-radius: 16px;
        background: linear-gradient(180deg, #e53935 0%, #b71c1c 100%);
        color: #ffffff;
        font-family: inherit;
        font-size: clamp(15px, 2.5cqw, 24px);
        font-weight: 900;
        letter-spacing: 0.02em;
        line-height: 1;
        cursor: pointer;
        touch-action: manipulation;
        box-shadow:
          0 6px 16px rgba(0, 0, 0, 0.45),
          inset 0 1px 0 rgba(255, 255, 255, 0.25);
        transition: transform 85ms ease, filter 85ms ease;
      }

      #ak-reload-btn:active,
      #ak-reload-btn.is-pressed {
        transform: translateY(2px) scale(0.96);
        filter: brightness(0.9);
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function createSliderControl({ idPrefix, labelText, initialValue, onChange }) {
    const row = document.createElement("div");
    row.className = "ak-setting-row";

    const label = document.createElement("div");
    label.className = "ak-setting-label";
    label.id = `${idPrefix}-label`;
    label.textContent = labelText;

    const track = document.createElement("div");
    track.className = "ak-slider-track";
    track.id = `${idPrefix}-track`;
    track.setAttribute("role", "slider");
    track.setAttribute("aria-labelledby", `${idPrefix}-label`);
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", "100");
    track.setAttribute("aria-disabled", "false");

    const rail = document.createElement("div");
    rail.className = "ak-slider-rail";

    const fill = document.createElement("div");
    fill.className = "ak-slider-fill";

    const thumb = document.createElement("div");
    thumb.className = "ak-slider-thumb";

    rail.appendChild(fill);
    rail.appendChild(thumb);
    track.appendChild(rail);

    const valueLabel = document.createElement("div");
    valueLabel.className = "ak-setting-value";
    valueLabel.id = `${idPrefix}-value`;

    let currentPercent = roundToStep(clamp(initialValue, 0, 1) * 100, STEP_PERCENT);

    function renderPercent(percent, notify) {
      currentPercent = roundToStep(percent, STEP_PERCENT);
      fill.style.width = `${currentPercent}%`;
      thumb.style.left = `${currentPercent}%`;
      valueLabel.textContent = `${currentPercent}%`;
      track.setAttribute("aria-valuenow", String(currentPercent));

      if (notify && typeof onChange === "function") {
        onChange(currentPercent / 100);
      }
    }

    function updateFromClientX(clientX, notify) {
      const rect = rail.getBoundingClientRect();
      if (!rect.width) return;
      const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
      renderPercent(ratio * 100, notify);
    }

    let activePointerId = null;

    track.addEventListener("pointerdown", function (event) {
      event.stopPropagation();
      activePointerId = event.pointerId;
      track.classList.add("is-dragging");
      if (track.setPointerCapture) {
        try {
          track.setPointerCapture(event.pointerId);
        } catch (_) {}
      }
      updateFromClientX(event.clientX, true);
    });

    track.addEventListener("pointermove", function (event) {
      if (activePointerId !== event.pointerId) return;
      updateFromClientX(event.clientX, true);
    });

    function finishPointer(event) {
      if (activePointerId !== event.pointerId) return;
      activePointerId = null;
      track.classList.remove("is-dragging");
      if (track.releasePointerCapture) {
        try {
          track.releasePointerCapture(event.pointerId);
        } catch (_) {}
      }
      updateFromClientX(event.clientX, true);
    }

    track.addEventListener("pointerup", finishPointer);
    track.addEventListener("pointercancel", finishPointer);

    renderPercent(currentPercent, false);

    row.appendChild(label);
    row.appendChild(track);
    row.appendChild(valueLabel);

    return {
      element: row,
      setValue: function (normalizedValue) {
        renderPercent(clamp(normalizedValue, 0, 1) * 100, false);
      }
    };
  }

  function reloadCurrentPage() {
    playClickSfx();
    window.setTimeout(function () {
      try {
        window.location.replace(window.location.href);
      } catch (_) {
        window.location.reload();
      }
    }, 90);
  }

  let backdropEl = null;
  let musicSliderApi = null;
  let sfxSliderApi = null;

  function ensureSettingsDom() {
    if (backdropEl) return backdropEl;

    injectStyles();

    backdropEl = document.createElement("div");
    backdropEl.id = "ak-settings-backdrop";
    backdropEl.setAttribute("role", "dialog");
    backdropEl.setAttribute("aria-modal", "true");
    backdropEl.setAttribute("aria-labelledby", "ak-settings-title");

    const frame = document.createElement("div");
    frame.id = "ak-settings-box-frame";

    const boxImg = document.createElement("img");
    boxImg.id = "ak-settings-box-img";
    boxImg.src = window.SETTINGS_BOX_IMAGE || "assets/settings-box.png";
    boxImg.alt = "";
    boxImg.addEventListener("error", function handleBoxImgError() {
      if (boxImg.dataset.fallbackApplied) return;
      boxImg.dataset.fallbackApplied = "true";
      boxImg.src = buildFallbackBoxDataUrl();
    });

    const inner = document.createElement("div");
    inner.id = "ak-settings-inner";

    const title = document.createElement("h2");
    title.id = "ak-settings-title";
    title.textContent = "Einstellungen";

    const list = document.createElement("div");
    list.className = "ak-settings-list";

    musicSliderApi = createSliderControl({
      idPrefix: "ak-music-vol",
      labelText: "Musik Lautstärke",
      initialValue: state.musicVolume,
      onChange: function (newVol) {
        state.musicVolume = newVol;
        saveVolume(STORAGE_KEYS.musicVolume, newVol);
        emitSettingsChange();
      }
    });

    sfxSliderApi = createSliderControl({
      idPrefix: "ak-sfx-vol",
      labelText: "Effekt Lautstärke",
      initialValue: state.sfxVolume,
      onChange: function (newVol) {
        state.sfxVolume = newVol;
        saveVolume(STORAGE_KEYS.sfxVolume, newVol);
        emitSettingsChange();
      }
    });

    list.appendChild(musicSliderApi.element);
    list.appendChild(sfxSliderApi.element);

    const actions = document.createElement("div");
    actions.className = "ak-settings-actions";

    const reloadBtn = document.createElement("button");
    reloadBtn.type = "button";
    reloadBtn.id = "ak-reload-btn";
    reloadBtn.textContent = "↻ Reload";
    reloadBtn.setAttribute("aria-label", "Seite neu laden");

    let pressTimer = null;
    reloadBtn.addEventListener("pointerdown", function (event) {
      event.stopPropagation();
      window.clearTimeout(pressTimer);
      reloadBtn.classList.add("is-pressed");
    });

    function clearPress() {
      window.clearTimeout(pressTimer);
      pressTimer = window.setTimeout(function () {
        reloadBtn.classList.remove("is-pressed");
      }, 110);
    }

    reloadBtn.addEventListener("pointerup", clearPress);
    reloadBtn.addEventListener("pointercancel", clearPress);
    reloadBtn.addEventListener("pointerleave", clearPress);
    reloadBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      reloadCurrentPage();
    });

    actions.appendChild(reloadBtn);

    inner.appendChild(title);
    inner.appendChild(list);
    inner.appendChild(actions);

    frame.appendChild(boxImg);
    frame.appendChild(inner);
    backdropEl.appendChild(frame);

    // Klick/Tipp auf den dunklen blurigen Hintergrund schließt das Menü
    backdropEl.addEventListener("pointerdown", function (event) {
      if (event.target === backdropEl) {
        playClickSfx();
        closeSettings();
      }
    });

    // Klick innerhalb der Box darf nicht zum Backdrop durchgereicht werden
    frame.addEventListener("pointerdown", function (event) {
      event.stopPropagation();
    });

    function mount() {
      if (document.body && !backdropEl.parentElement) {
        document.body.appendChild(backdropEl);
      }
    }

    if (document.body) {
      mount();
    } else {
      document.addEventListener("DOMContentLoaded", mount, { once: true });
    }

    return backdropEl;
  }

  let closeHideTimer = null;

  function openSettings() {
    const el = ensureSettingsDom();
    window.clearTimeout(closeHideTimer);

    if (musicSliderApi) musicSliderApi.setValue(state.musicVolume);
    if (sfxSliderApi) sfxSliderApi.setValue(state.sfxVolume);

    el.classList.add("is-visible");
    // Ein Frame abwarten, damit der Browser den Startzustand (opacity 0 / blur 0px) sauber anlegt
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        el.classList.add("is-open");
      });
    });
  }

  function closeSettings() {
    if (!backdropEl) return;
    window.clearTimeout(closeHideTimer);
    backdropEl.classList.remove("is-open");

    closeHideTimer = window.setTimeout(function () {
      if (!backdropEl.classList.contains("is-open")) {
        backdropEl.classList.remove("is-visible");
      }
    }, 95);
  }

  function toggleSettings() {
    const el = ensureSettingsDom();
    if (el.classList.contains("is-open")) {
      closeSettings();
    } else {
      openSettings();
    }
  }

  // Globale API für deine Buttons & Spiele
  window.AllesKlausSettings = {
    open: openSettings,
    close: closeSettings,
    toggle: toggleSettings,
    getMusicVolume: function () {
      return state.musicVolume;
    },
    getSfxVolume: function () {
      return state.sfxVolume;
    }
  };

  const SFX_NORMAL_CLICK_SRC = "assets/sfx-button-click.mp3";
  const sfxNormalClickTemplate = new Audio(SFX_NORMAL_CLICK_SRC);
  sfxNormalClickTemplate.preload = "auto";
  function getCurrentSfxVolume() {
    return window.AllesKlausSettings ? window.AllesKlausSettings.getSfxVolume() : 0.9;
  }

  function playSfx(templateAudio) {
    const vol = getCurrentSfxVolume();
    if (vol <= 0) return;
    const sound = templateAudio.cloneNode();
    sound.volume = vol;
    sound.currentTime = 0;
    sound.play().catch(function () {});
  }
  function playClickSfx() {
    playSfx(sfxNormalClickTemplate);
  }
})();
