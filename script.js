(function () {
  "use strict";

  const MESSAGES = [
    "Inhalt wird gesucht...",
    "Server wird wach...",
    "Pixel werden sortiert...",
    "Code wird gezaubert...",
    "Cookies werden gebacken...",
    "Daten werden geordnet...",
    "Staub wird gewischt...",
    "Schrift wird hübsch...",
    "Bugs werden gejagt..."
  ];

  const MIN_VISIBLE_MS = 1000;   // Mindestens 1 Sekunde sichtbar
  const FADE_DURATION_MS = 300;  // 0,1 Sekunden Fade-out
  const MESSAGE_INTERVAL_MS = 5000; // Alle 5 Sekunden neuer Spruch

  // =========================================================
  // 1. SCHUTZ: KEIN MARKIEREN, KEIN LONG-PRESS-SPEICHERN, KEIN ZOOM
  // =========================================================
  function injectGuardStyles() {
    if (document.getElementById("ak-guard-style")) return;

    const style = document.createElement("style");
    style.id = "ak-guard-style";
    style.textContent = `
      *, *::before, *::after {
        -webkit-tap-highlight-color: transparent;
        -webkit-touch-callout: none;
        -webkit-user-drag: none;
        user-select: none;
        -webkit-user-select: none;
      }

      html, body {
        touch-action: manipulation;
      }

      input.allow-select, textarea.allow-select {
        user-select: text;
        -webkit-user-select: text;
        -webkit-touch-callout: default;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function initGuards() {
    injectGuardStyles();

    // Rechtsklick / Kontextmenü blockieren
    document.addEventListener(
      "contextmenu",
      function (event) {
        event.preventDefault();
      },
      { passive: false }
    );

    // Drag & Drop von Bildern/Elementen blockieren
    document.addEventListener(
      "dragstart",
      function (event) {
        event.preventDefault();
      },
      { passive: false }
    );

    // Text-/Elementauswahl blockieren & ggf. leeren
    document.addEventListener("selectstart", function (event) {
      if (event.target && event.target.classList && event.target.classList.contains("allow-select")) {
        return;
      }
      event.preventDefault();
    });

    function clearSelection() {
      const sel = window.getSelection ? window.getSelection() : null;
      if (sel && sel.removeAllRanges) {
        sel.removeAllRanges();
      }
    }

    document.addEventListener("selectionchange", clearSelection);

    // Tastatur-Zoom (Strg/Cmd + '+', '-', '=', '0') & Strg/Cmd + A blockieren
    window.addEventListener(
      "keydown",
      function (event) {
        if (event.ctrlKey || event.metaKey) {
          const key = event.key.toLowerCase();
          if (key === "+" || key === "-" || key === "=" || key === "0" || key === "a") {
            event.preventDefault();
          }
        }
      },
      { passive: false }
    );

    // Strg/Cmd + Mausrad-Zoom blockieren
    window.addEventListener(
      "wheel",
      function (event) {
        if (event.ctrlKey || event.metaKey) {
          event.preventDefault();
        }
      },
      { passive: false }
    );

    // Safari / iPadOS Gesten-Zoom blockieren
    ["gesturestart", "gesturechange", "gestureend"].forEach(function (eventName) {
      document.addEventListener(
        eventName,
        function (event) {
          event.preventDefault();
        },
        { passive: false }
      );
    });

    // Multi-Touch-Pinch-Zoom & langes Drücken auf Bildern ("In Fotos speichern") abfangen
    let longPressTimer = null;

    document.addEventListener(
      "touchstart",
      function (event) {
        if (event.touches.length > 1) {
          event.preventDefault();
        }
        clearTimeout(longPressTimer);
        longPressTimer = setTimeout(clearSelection, 220);
      },
      { passive: false }
    );

    document.addEventListener(
      "touchmove",
      function (event) {
        if (event.touches.length > 1 || (typeof event.scale === "number" && event.scale !== 1)) {
          event.preventDefault();
        }
      },
      { passive: false }
    );

    document.addEventListener(
      "touchend",
      function () {
        clearTimeout(longPressTimer);
        clearSelection();
      },
      { passive: true }
    );

    document.addEventListener(
      "touchcancel",
      function () {
        clearTimeout(longPressTimer);
        clearSelection();
      },
      { passive: true }
    );
  }

  // =========================================================
  // 2. LADEBILDSCHIRM (SPINNER + SPRÜCHE + MIND. 1s + 0,1s FADE)
  // =========================================================
  function pickRandomMessage(excludeIndex) {
    if (MESSAGES.length === 0) return "Lädt...";
    if (MESSAGES.length === 1) return MESSAGES[0];

    let idx = Math.floor(Math.random() * MESSAGES.length);
    if (idx === excludeIndex) {
      idx = (idx + 1) % MESSAGES.length;
    }
    return MESSAGES[idx];
  }

  function createLoaderOverlay() {
    if (document.getElementById("ak-loading-screen")) {
      return document.getElementById("ak-loading-screen");
    }

    const style = document.createElement("style");
    style.id = "ak-loader-style";
    style.textContent = `
      #ak-loading-screen {
        position: fixed;
        inset: 0;
        width: 100vw;
        height: 100vh;
        min-height: 100dvh;
        z-index: 999999;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        padding-top: 34vh;
        background: radial-gradient(circle at center, #191919 0%, #000000 100%);
        opacity: 1;
        transition: opacity ${FADE_DURATION_MS}ms ease-out;
        pointer-events: all;
      }

      #ak-loading-screen.is-fading-out {
        opacity: 0;
        pointer-events: none;
      }

      #ak-loading-screen.is-hidden {
        display: none;
      }

      .loader {
        --color-1: #00BB26;
        --color-2: #ff3d00;
        --size: 3.8px;

        position: relative;
        transform: rotateZ(45deg);
        perspective: calc(1000 * var(--size));
        border-radius: 50%;
        width: calc(48 * var(--size));
        height: calc(48 * var(--size));
        color: var(--color-1);
        flex-shrink: 0;
      }

      .loader:before,
      .loader:after {
        content: '';
        display: block;
        position: absolute;
        top: 0;
        left: 0;
        width: inherit;
        height: inherit;
        border-radius: 50%;
        transform: rotateX(70deg);
        animation: 1s spin linear infinite;
      }

      .loader:after {
        color: var(--color-2);
        transform: rotateY(70deg);
        animation-delay: 0.4s;
      }

      @keyframes rotate {
        0% {
          transform: translate(-50%, -50%) rotateZ(0deg);
        }
        100% {
          transform: translate(-50%, -50%) rotateZ(360deg);
        }
      }

      @keyframes rotateccw {
        0% {
          transform: translate(-50%, -50%) rotate(0deg);
        }
        100% {
          transform: translate(-50%, -50%) rotate(-360deg);
        }
      }

      @keyframes spin {
        0%,
        100% {
          box-shadow: 0.2em 0 0 0 currentcolor;
        }
        12% {
          box-shadow: 0.2em 0.2em 0 0 currentcolor;
        }
        25% {
          box-shadow: 0 0.2em 0 0 currentcolor;
        }
        37% {
          box-shadow: -0.2em 0.2em 0 0 currentcolor;
        }
        50% {
          box-shadow: -0.2em 0 0 0 currentcolor;
        }
        62% {
          box-shadow: -0.2em -0.2em 0 0 currentcolor;
        }
        75% {
          box-shadow: 0 -0.2em 0 0 currentcolor;
        }
        87% {
          box-shadow: 0.2em -0.2em 0 0 currentcolor;
        }
      }

      #ak-loading-message {
        margin-top: 56px;
        max-width: min(88vw, 860px);
        padding: 0 20px;
        text-align: center;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: clamp(32px, 4.4vw, 46px);
        font-weight: 700;
        letter-spacing: 0.02em;
        line-height: 1.25;
        color: rgba(255, 255, 255, 0.94);
        text-shadow: 0 3px 14px rgba(0, 0, 0, 0.85);
      }
    `;
    (document.head || document.documentElement).appendChild(style);

    const overlay = document.createElement("div");
    overlay.id = "ak-loading-screen";
    overlay.setAttribute("role", "status");
    overlay.setAttribute("aria-live", "polite");

    const spinner = document.createElement("div");
    spinner.className = "loader";
    spinner.setAttribute("aria-hidden", "true");

    const messageEl = document.createElement("p");
    messageEl.id = "ak-loading-message";

    let currentMsgIndex = Math.floor(Math.random() * MESSAGES.length);
    messageEl.textContent = MESSAGES[currentMsgIndex] || "Lädt...";

    const intervalId = window.setInterval(function () {
      const nextMsg = pickRandomMessage(currentMsgIndex);
      currentMsgIndex = MESSAGES.indexOf(nextMsg);
      messageEl.textContent = nextMsg;
    }, MESSAGE_INTERVAL_MS);

    overlay.dataset.intervalId = String(intervalId);
    overlay.appendChild(spinner);
    overlay.appendChild(messageEl);

    function mountOverlay() {
      if (document.body && !overlay.parentElement) {
        document.body.prepend(overlay);
      }
    }

    if (document.body) {
      mountOverlay();
    } else {
      document.addEventListener("DOMContentLoaded", mountOverlay, { once: true });
    }

    return overlay;
  }

  // =========================================================
  // 3. ALLE BENÖTIGTEN DATEIEN DER SEITE ABWARTEN
  // =========================================================
  function waitForWindowLoad() {
    return new Promise(function (resolve) {
      if (document.readyState === "complete") {
        resolve();
      } else {
        window.addEventListener("load", resolve, { once: true });
      }
    });
  }

  function waitForDomImages() {
    const imgs = Array.from(document.querySelectorAll("img"));
    return Promise.all(
      imgs.map(function (img) {
        if (img.complete) {
          return img.decode ? img.decode().catch(function () {}) : Promise.resolve();
        }
        return new Promise(function (resolve) {
          const done = function () {
            img.removeEventListener("load", done);
            img.removeEventListener("error", done);
            if (img.decode) {
              img.decode().catch(function () {}).finally(resolve);
            } else {
              resolve();
            }
          };
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", done, { once: true });
        });
      })
    );
  }

  function preloadSingleAsset(url) {
    if (!url || typeof url !== "string") return Promise.resolve();
    const lower = url.toLowerCase();

    // Audio-Dateien
    if (/\.(mp3|wav|ogg|m4a|aac|webm)(\?|#|$)/.test(lower)) {
      return new Promise(function (resolve) {
        const audio = new Audio();
        audio.preload = "auto";
        const done = function () {
          audio.removeEventListener("canplaythrough", done);
          audio.removeEventListener("loadeddata", done);
          audio.removeEventListener("error", done);
          resolve();
        };
        audio.addEventListener("canplaythrough", done, { once: true });
        audio.addEventListener("loadeddata", done, { once: true });
        audio.addEventListener("error", done, { once: true });
        audio.src = url;
        audio.load();
      });
    }

    // Standardmäßig als Bild vorladen (inkl. PNG, JPG, JPEG, WEBP, GIF, SVG)
    return new Promise(function (resolve) {
      const img = new Image();
      const done = function () {
        img.removeEventListener("load", done);
        img.removeEventListener("error", done);
        if (img.decode) {
          img.decode().catch(function () {}).finally(resolve);
        } else {
          resolve();
        }
      };
      img.addEventListener("load", done, { once: true });
      img.addEventListener("error", done, { once: true });
      img.src = url;
    });
  }

  async function waitForAllPageAssets(extraAssets) {
    await waitForWindowLoad();

    if (document.fonts && document.fonts.ready) {
      try {
        await document.fonts.ready;
      } catch (_) {}
    }

    await waitForDomImages();

    const pageGlobalAssets = Array.isArray(window.PAGE_ASSETS) ? window.PAGE_ASSETS : [];
    const passedAssets = Array.isArray(extraAssets) ? extraAssets : [];
    const allAssets = Array.from(new Set(pageGlobalAssets.concat(passedAssets)));

    await Promise.all(allAssets.map(preloadSingleAsset));
  }

  // =========================================================
  // 4. START & AUSBLENDEN (MIND. 1s SICHTBAR, 0,1s FADE)
  // =========================================================
  function startLoadingLifecycle(extraAssets) {
    if (document.getElementById("akLoadingScreen")) return;

    const startTime = performance.now();
    const overlay = createLoaderOverlay();

    waitForAllPageAssets(extraAssets).then(function () {
      const elapsed = performance.now() - startTime;
      const remainingWait = Math.max(0, MIN_VISIBLE_MS - elapsed);

      window.setTimeout(function () {
        const intervalId = Number(overlay.dataset.intervalId);
        if (intervalId) {
          window.clearInterval(intervalId);
        }

        overlay.classList.add("is-fading-out");

        window.setTimeout(function () {
          overlay.classList.add("is-hidden");
          window.dispatchEvent(new CustomEvent("ak:loaded"));
        }, FADE_DURATION_MS);
      }, remainingWait);
    });
  }

  // Guards sofort aktivieren
  initGuards();

  // Ladebildschirm direkt starten
  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      function () {
        startLoadingLifecycle();
      },
      { once: true }
    );
  } else {
    startLoadingLifecycle();
  }

  // Optionales globales Objekt, falls du auf einer Seite extra Dateien angeben möchtest
  window.AllesKlausCore = {
    preload: function (assetList) {
      return startLoadingLifecycle(assetList);
    }
  };
})();