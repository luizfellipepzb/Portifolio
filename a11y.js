/*
  PAINEL DE ACESSIBILIDADE
  - A primeira parte aplica as preferências salvas assim que o arquivo carrega (evita "piscar" a página).
  - A segunda parte monta o botão e o painel quando o HTML termina de carregar.
*/
(() => {
  "use strict";

  const KEY = "a11y-prefs-v1";
  const root = document.documentElement;

  const SIZES = [87.5, 100, 112.5, 125, 150, 175];        // % do tamanho base da fonte
  const STEPS = {
    lh: ["", "1.8", "2", "2.2"],                          // altura da linha
    ws: ["", "0.1em", "0.2em", "0.3em"],                  // espaço entre palavras
    ls: ["", "0.04em", "0.08em", "0.12em"],               // espaço entre letras
  };

  const reduceOS = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const DEFAULTS = {
    size: 1, contrast: "default", lh: 0, ws: 0, ls: 0, font: "default",
    links: false, guide: "off", cursor: "off", pause: reduceOS,
  };

  let prefs = { ...DEFAULTS };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { /* sem storage */ }

  let ready = false;
  let lastPaused = prefs.pause;

  /* ---------- Aplicação das preferências ---------- */
  function cursorValue(kind) {
    const fill = kind === "orange" ? "#ff5a00" : "#000";
    const stroke = kind === "orange" ? "#000" : "#fff";
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'>` +
      `<path d='M6 3v34l9-8 6 13 7-3-6-13h12z' fill='${fill}' stroke='${stroke}' stroke-width='3' stroke-linejoin='round'/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 6 3, auto`;
  }

  function applyRoot() {
    root.style.fontSize = prefs.size === 1 ? "" : SIZES[prefs.size] + "%";

    if (prefs.contrast === "default") root.removeAttribute("data-contrast");
    else root.setAttribute("data-contrast", prefs.contrast);

    ["lh", "ws", "ls"].forEach((k) => {
      const on = prefs[k] > 0;
      root.classList.toggle("a11y-" + k, on);
      if (on) root.style.setProperty("--a11y-" + k, STEPS[k][prefs[k]]);
      else root.style.removeProperty("--a11y-" + k);
    });

    if (prefs.font === "default") root.removeAttribute("data-font");
    else root.setAttribute("data-font", prefs.font);

    root.classList.toggle("a11y-links", !!prefs.links);

    if (prefs.cursor === "off") {
      root.removeAttribute("data-cursor");
      root.style.removeProperty("--a11y-cursor");
    } else {
      root.setAttribute("data-cursor", prefs.cursor);
      root.style.setProperty("--a11y-cursor", cursorValue(prefs.cursor));
    }

    root.classList.toggle("a11y-pause", !!prefs.pause);
  }

  /* vídeos e GIFs não são controlados só por CSS, então tratamos aqui */
  function applyMedia() {
    const freeze = !!prefs.pause;

    document.querySelectorAll("video").forEach((v) => {
      if (freeze) {
        if (v.autoplay) { v.dataset.a11yAuto = "1"; v.autoplay = false; }
        if (!v.paused) { v.dataset.a11yPlaying = "1"; v.pause(); }
      } else {
        const resume = v.dataset.a11yAuto || v.dataset.a11yPlaying;
        if (v.dataset.a11yAuto) v.autoplay = true;
        delete v.dataset.a11yAuto;
        delete v.dataset.a11yPlaying;
        if (resume) v.play().catch(() => {});
      }
    });

    document.querySelectorAll("img").forEach((img) => {
      if (freeze) {
        const src = img.currentSrc || img.src;
        if (!/\.gif(\?|#|$)/i.test(src) || img.dataset.a11yGif || !img.naturalWidth) return;
        try {
          const c = document.createElement("canvas");
          c.width = img.naturalWidth;
          c.height = img.naturalHeight;
          c.getContext("2d").drawImage(img, 0, 0);
          img.dataset.a11yGif = src;
          img.src = c.toDataURL("image/png"); // primeiro quadro do GIF
        } catch (e) { /* imagem de outro domínio: não dá para congelar */ }
      } else if (img.dataset.a11yGif) {
        img.src = img.dataset.a11yGif;
        delete img.dataset.a11yGif;
      }
    });
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) { /* sem storage */ }
  }

  applyRoot(); // roda já no <head>

  /* ---------- Interface ---------- */
  function init() {
    ready = true;

    const stepper = (key, label, ariaName) => `
      <div class="a11y-row">
        <span class="a11y-label" id="a11y-l-${key}">${label}</span>
        <div class="a11y-step" role="group" aria-labelledby="a11y-l-${key}">
          <button type="button" class="a11y-btn" data-step="${key}" data-d="-1" aria-label="Diminuir ${ariaName}">&minus;</button>
          <output class="a11y-out" data-out="${key}" aria-live="polite"></output>
          <button type="button" class="a11y-btn" data-step="${key}" data-d="1" aria-label="Aumentar ${ariaName}">+</button>
        </div>
      </div>`;

    const seg = (key, label, opts) => `
      <div class="a11y-row a11y-row--col">
        <span class="a11y-label" id="a11y-l-${key}">${label}</span>
        <div class="a11y-seg" role="group" aria-labelledby="a11y-l-${key}">
          ${opts.map(([v, t]) => `<button type="button" class="a11y-btn" data-seg="${key}" data-v="${v}">${t}</button>`).join("")}
        </div>
      </div>`;

    const toggleBtn = (key, label) =>
      `<div class="a11y-row a11y-row--col"><button type="button" class="a11y-btn a11y-switch" data-toggle="${key}">${label}</button></div>`;

    const wrap = document.createElement("div");
    wrap.className = "a11y-root";
    wrap.innerHTML = `
      <button type="button" class="a11y-toggle" id="a11y-toggle" aria-expanded="false" aria-controls="a11y-panel"
              aria-label="Abrir menu de acessibilidade (Alt + 0)" title="Acessibilidade (Alt + 0)">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="4.2" r="2.2" fill="currentColor"/>
          <path d="M4 8.5h16M12 8.5V15m0 0l-4 6m4-6l4 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/>
        </svg>
      </button>

      <aside class="a11y-panel" id="a11y-panel" role="dialog" aria-labelledby="a11y-title" hidden>
        <div class="a11y-head">
          <h2 class="a11y-title" id="a11y-title">Acessibilidade</h2>
          <button type="button" class="a11y-btn" id="a11y-close">Fechar</button>
        </div>

        <section class="a11y-group" aria-labelledby="a11y-g1">
          <h3 id="a11y-g1">Ajustes visuais e de leitura</h3>
          <p>Para baixa visão, daltonismo, dislexia ou sensibilidade à luz.</p>

          <div class="a11y-row">
            <span class="a11y-label" id="a11y-l-size">Tamanho da fonte</span>
            <div class="a11y-step" role="group" aria-labelledby="a11y-l-size">
              <button type="button" class="a11y-btn" data-step="size" data-d="-1" aria-label="Diminuir fonte">A&minus;</button>
              <output class="a11y-out" data-out="size" aria-live="polite"></output>
              <button type="button" class="a11y-btn" data-step="size" data-d="1" aria-label="Aumentar fonte">A+</button>
            </div>
          </div>

          ${seg("contrast", "Contraste", [["default", "Padrão"], ["dark", "Escuro"], ["light", "Claro"], ["gray", "Cinza"]])}

          ${stepper("lh", "Espaço entre linhas", "espaço entre linhas")}
          ${stepper("ws", "Espaço entre palavras", "espaço entre palavras")}
          ${stepper("ls", "Espaço entre letras", "espaço entre letras")}

          ${seg("font", "Fonte legível", [["default", "Padrão"], ["sans", "Sem serifa"], ["dislexia", "Dislexia"]])}

          ${toggleBtn("links", "Destacar links e botões")}
        </section>

        <section class="a11y-group" aria-labelledby="a11y-g2">
          <h3 id="a11y-g2">Navegação e controle motor</h3>
          <p>Para quem usa teclado ou comandos adaptados.</p>

          ${seg("guide", "Guia de leitura", [["off", "Desligado"], ["line", "Linha"], ["mask", "Máscara"]])}
          ${seg("cursor", "Cursor ampliado", [["off", "Normal"], ["black", "Grande preto"], ["orange", "Grande laranja"]])}
          ${toggleBtn("pause", "Pausar animações")}

          <div class="a11y-row a11y-row--col">
            <span class="a11y-label" id="a11y-l-keys">Atalhos de teclado</span>
            <dl class="a11y-keys" aria-labelledby="a11y-l-keys">
              <dt><kbd>Alt</kbd> + <kbd>0</kbd></dt><dd>Abrir ou fechar este painel</dd>
              <dt><kbd>Alt</kbd> + <kbd>1</kbd></dt><dd>Ir para o menu</dd>
              <dt><kbd>Alt</kbd> + <kbd>2</kbd></dt><dd>Ir para o conteúdo principal</dd>
              <dt><kbd>Alt</kbd> + <kbd>3</kbd></dt><dd>Ir para o rodapé</dd>
              <dt><kbd>Esc</kbd></dt><dd>Fechar este painel</dd>
              <dt><kbd>Tab</kbd></dt><dd>Avançar entre links e botões (com <kbd>Shift</kbd>, volta)</dd>
              <dt><kbd>&larr;</kbd> <kbd>&rarr;</kbd></dt><dd>Trocar o modelo do carrossel 3D</dd>
            </dl>
            <p class="a11y-note">Se o seu navegador usar essas combinações para outra coisa, use os botões abaixo.</p>
            <div class="a11y-jumps">
              <button type="button" class="a11y-btn" data-jump=".nav__links a">Ir para o menu</button>
              <button type="button" class="a11y-btn" data-jump="#conteudo">Ir para o conteúdo</button>
              <button type="button" class="a11y-btn" data-jump="#rodape">Ir para o rodapé</button>
            </div>
          </div>
        </section>

        <button type="button" class="a11y-btn a11y-reset" id="a11y-reset">Restaurar padrões</button>
      </aside>

      <div class="a11y-guide" id="a11y-guide" aria-hidden="true" hidden></div>`;
    document.body.appendChild(wrap);

    const panel = wrap.querySelector("#a11y-panel");
    const toggle = wrap.querySelector("#a11y-toggle");
    const closeBtn = wrap.querySelector("#a11y-close");
    const guide = wrap.querySelector("#a11y-guide");

    /* abrir e fechar */
    function openPanel() {
      panel.hidden = false;
      toggle.setAttribute("aria-expanded", "true");
      closeBtn.focus();
    }
    function closePanel(returnFocus = true) {
      if (panel.hidden) return;
      panel.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
      if (returnFocus) toggle.focus();
    }
    toggle.addEventListener("click", () => (panel.hidden ? openPanel() : closePanel()));

    /* ir direto para uma parte da página */
    function jump(selector) {
      const target = document.querySelector(selector);
      if (!target) return;
      closePanel(false);
      target.scrollIntoView({ behavior: prefs.pause ? "auto" : "smooth", block: selector === "#rodape" ? "end" : "start" });
      target.focus({ preventScroll: true });
    }

    /* guia de leitura */
    let gy = window.innerHeight / 2;
    let raf = 0;
    function placeGuide() {
      raf = 0;
      const y = prefs.guide === "mask" ? gy - 40 : gy + 16;
      guide.style.transform = `translate3d(0, ${y}px, 0)`;
    }
    function updateGuide() {
      guide.hidden = prefs.guide === "off";
      guide.className = "a11y-guide" + (prefs.guide === "off" ? "" : " is-" + prefs.guide);
      if (prefs.guide !== "off") placeGuide();
    }
    window.addEventListener("pointermove", (e) => {
      gy = e.clientY;
      if (prefs.guide !== "off" && !raf) raf = requestAnimationFrame(placeGuide);
    }, { passive: true });
    document.addEventListener("focusin", (e) => { // quem usa teclado: a guia segue o foco
      if (prefs.guide === "off" || panel.contains(e.target) || !e.target.getBoundingClientRect) return;
      const r = e.target.getBoundingClientRect();
      gy = r.top + r.height / 2;
      placeGuide();
    });

    /* painel: estado visual dos controles */
    function render() {
      panel.querySelectorAll("[data-seg]").forEach((b) =>
        b.setAttribute("aria-pressed", String(String(prefs[b.dataset.seg]) === b.dataset.v)));
      panel.querySelectorAll("[data-toggle]").forEach((b) =>
        b.setAttribute("aria-pressed", String(!!prefs[b.dataset.toggle])));

      panel.querySelector('[data-out="size"]').textContent = SIZES[prefs.size] + "%";
      ["lh", "ws", "ls"].forEach((k) => {
        panel.querySelector(`[data-out="${k}"]`).textContent = prefs[k] === 0 ? "Normal" : "Nível " + prefs[k];
      });

      panel.querySelectorAll("[data-step]").forEach((b) => {
        const k = b.dataset.step;
        const max = k === "size" ? SIZES.length - 1 : 3;
        const next = prefs[k] + Number(b.dataset.d);
        b.setAttribute("aria-disabled", String(next < 0 || next > max));
      });
    }

    function commit() {
      applyRoot();
      applyMedia();
      updateGuide();
      render();
      save();
      if (prefs.pause !== lastPaused) {
        lastPaused = prefs.pause;
        document.dispatchEvent(new CustomEvent("a11y:pause", { detail: { paused: prefs.pause } }));
      }
    }

    panel.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b || b.getAttribute("aria-disabled") === "true") return;

      if (b.dataset.step) {
        const k = b.dataset.step;
        const max = k === "size" ? SIZES.length - 1 : 3;
        prefs[k] = Math.min(max, Math.max(0, prefs[k] + Number(b.dataset.d)));
      } else if (b.dataset.seg) {
        prefs[b.dataset.seg] = b.dataset.v;
      } else if (b.dataset.toggle) {
        prefs[b.dataset.toggle] = !prefs[b.dataset.toggle];
      } else if (b.dataset.jump) {
        jump(b.dataset.jump);
        return;
      } else if (b.id === "a11y-close") {
        closePanel();
        return;
      } else if (b.id === "a11y-reset") {
        prefs = { ...DEFAULTS };
        try { localStorage.removeItem(KEY); } catch (err) { /* sem storage */ }
      }
      commit();
    });

    /* atalhos de teclado */
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !panel.hidden) { closePanel(); return; }
      if (!e.altKey || e.ctrlKey || e.metaKey) return;

      const actions = {
        Digit0: () => (panel.hidden ? openPanel() : closePanel()),
        Digit1: () => jump(".nav__links a"),
        Digit2: () => jump("#conteudo"),
        Digit3: () => jump("#rodape"),
      };
      const run = actions[e.code];
      if (run) { e.preventDefault(); run(); }
    });

    window.addEventListener("load", applyMedia); // pega imagens e vídeos que carregaram depois

    applyMedia();
    updateGuide();
    render();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();