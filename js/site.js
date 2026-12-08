/* Page behavior: hero readout, episode viewer, gallery autoplay, part tabs, nav highlight. */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const PHASES = ["Grasp", "Lift", "Transfer", "Pour"];
  const pct = (v) => Math.round(v * 100) + "%";

  const clipsReady = fetch("assets/data/clips.json").then((r) => r.json());

  /* ---------------------------------------------------------------- hero video + readout */
  (function hero() {
    const video = $("#hero-video"), btn = $("#hero-toggle"), ro = $("#hero-readout");
    if (!video) return;
    const steps = $$(".phase-steps li", ro), dots = $$(".slot-dots i", ro);
    const poured = $('[data-k="poured"]', ro), spill = $('[data-k="spill"]', ro);
    let meta = null, last = -1;

    function setPaused(p) {
      btn.classList.toggle("paused", p);
      btn.setAttribute("aria-label", p ? "Play video" : "Pause video");
    }
    function update() {
      if (!meta) return;
      const i = Math.min(meta.frames.length - 1, Math.max(0, Math.floor(video.currentTime * meta.fps)));
      if (i === last) return;
      last = i;
      const [stage, p, s, , slot] = meta.frames[i];
      steps.forEach((li, k) => { li.classList.toggle("on", k === stage); li.classList.toggle("done", k < stage); });
      dots.forEach((d, k) => d.classList.toggle("on", k === slot));
      poured.textContent = pct(p);
      spill.textContent = pct(s);
    }
    function loop() { update(); if (!video.paused) requestAnimationFrame(loop); }

    clipsReady.then((c) => { meta = c.hero; update(); });
    video.addEventListener("play", () => { setPaused(false); requestAnimationFrame(loop); });
    video.addEventListener("pause", () => { setPaused(true); update(); });
    video.addEventListener("seeked", update);
    btn.addEventListener("click", () => (video.paused ? video.play() : video.pause()));

    if (reduceMotion) setPaused(true);
    else video.play().catch(() => setPaused(true));
  })();

  /* ---------------------------------------------------------------- episode viewer */
  (function viewer() {
    const root = $("#viewer");
    if (!root) return;
    const ext = $("#v-ext"), rgb = $("#v-rgb"), depth = $("#v-depth"), slider = $("#v-slider");
    const play = $("#v-play"), tl = $("#v-timeline"), note = $("#v-note");
    const tTime = $("#v-time"), tPoured = $("#v-poured"), tSpill = $("#v-spill");
    const bSensor = $("#v-depth-sensor"), bIdeal = $("#v-depth-ideal");
    const base = "assets/scrub/slot2/";
    let d = null, idx = 0, timer = null, depthMode = "depth", segs = [];

    function noteFor(i) {
      const st = d.stage[i], last = d.n - 1;
      if (i === last) return `Done after ${(last / 10).toFixed(1)} s: ${(d.poured[i] * 100).toFixed(1)}% of the water is in the dish, ${pct(d.spill[i])} spilled.`;
      if (i < 4) return "Start. From the ready pose the wrist camera sees both the dish (left) and the rack (right). Press play, or drag the slider.";
      if (st === 0) return "Grasp. In sensor depth the tube is mostly speckle and holes. The policy finds it from color and from the depth around it. Try Perfect depth.";
      if (st === 1) return "Lift. The dish is now out of the wrist camera's view. The GRU memory keeps an estimate of where it is.";
      if (st === 2) return "Transfer. The dish stays out of view for most of the carry, so the policy steers toward the position it remembers.";
      return "Pour. The dish is back in view and the wrist rolls until the stream lands in it. In sensor depth the water stream is as broken up as the tube.";
    }

    function show(i) {
      idx = i;
      slider.value = i;
      ext.src = `${base}ext_${String(i).padStart(2, "0")}.webp`;
      const y = d.n > 1 ? (i / (d.n - 1)) * 100 : 0;
      rgb.style.backgroundPosition = `0 ${y}%`;
      depth.style.backgroundPosition = `0 ${y}%`;
      tTime.textContent = (i / 10).toFixed(1) + " s";
      tPoured.textContent = pct(d.poured[i]);
      tSpill.textContent = pct(d.spill[i]);
      segs.forEach((s) => s.btn.classList.toggle("on", i >= s.start && i <= s.end));
      note.textContent = noteFor(i);
    }

    function setDepth(mode) {
      depthMode = mode;
      depth.style.backgroundImage = `url(${base}${mode}.webp)`;
      bSensor.setAttribute("aria-pressed", String(mode === "depth"));
      bIdeal.setAttribute("aria-pressed", String(mode === "ideal"));
    }

    function stop() { clearInterval(timer); timer = null; play.classList.remove("playing"); play.setAttribute("aria-label", "Play"); }
    function start() {
      if (idx >= d.n - 1) show(0);
      play.classList.add("playing");
      play.setAttribute("aria-label", "Pause");
      timer = setInterval(() => { if (idx >= d.n - 1) stop(); else show(idx + 1); }, 100);  // real time: 10 Hz policy steps
    }

    function init(meta) {
      d = meta;
      slider.max = d.n - 1;
      rgb.style.backgroundImage = `url(${base}rgb.webp)`;
      rgb.style.backgroundSize = `100% ${d.n * 100}%`;
      depth.style.backgroundSize = `100% ${d.n * 100}%`;
      setDepth("depth");
      // phase timeline from the per-step phase labels
      let s0 = 0;
      for (let i = 1; i <= d.n; i++) {
        if (i === d.n || d.stage[i] !== d.stage[s0]) { segs.push({ phase: d.stage[s0], start: s0, end: i - 1 }); s0 = i; }
      }
      for (const s of segs) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = PHASES[s.phase];
        b.title = `${PHASES[s.phase]}: ${(s.start / 10).toFixed(1)}–${(s.end / 10).toFixed(1)} s`;
        b.style.flex = String(s.end - s.start + 1);
        b.addEventListener("click", () => { stop(); show(s.start); });
        tl.appendChild(b);
        s.btn = b;
      }
      // warm the cache so scrubbing doesn't flicker
      for (let i = 0; i < d.n; i++) new Image().src = `${base}ext_${String(i).padStart(2, "0")}.webp`;
      new Image().src = `${base}ideal.webp`;
      show(0);
    }

    slider.addEventListener("input", () => { stop(); show(+slider.value); });
    play.addEventListener("click", () => (timer ? stop() : start()));
    bSensor.addEventListener("click", () => setDepth("depth"));
    bIdeal.addEventListener("click", () => setDepth("ideal"));
    clipsReady.then((c) => init(c.scrub.slot2)).catch((e) => { note.textContent = "Viewer data could not be loaded."; console.error(e); });
  })();

  /* ---------------------------------------------------------------- gallery: play clips while visible */
  (function gallery() {
    const vids = $$(".gallery video");
    if (!vids.length || reduceMotion || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) e.target.play().catch(() => {});
        else e.target.pause();
      }
    }, { threshold: 0.5 });
    vids.forEach((v) => io.observe(v));
  })();

  /* ---------------------------------------------------------------- printable parts: tabs (3D view in stl-viewer.js) */
  (function parts() {
    const PARTS = {
      rack: { name: "Tube rack", url: "assets/stl/tube_rack_65mm.stl", img: "assets/img/setup_rack.webp", color: 0xfc9a32,
        dims: "210 × 78 × 62.5 mm (180 × 48 mm body + 15 mm tape flange)",
        desc: "Three slots at 65 mm pitch for 50 mL conical tubes, with 3.5 mm of radial clearance. A lower deck catches the conical bottom." },
      dish: { name: "Dish", url: "assets/stl/pour_dish_70mm.stl", img: "assets/img/setup_dish.webp", color: 0xfc9a32,
        dims: "Ø70 mm body (Ø100 mm tape flange), 45 mm tall",
        desc: "The pouring target. Water that lands inside it counts as poured; anything else counts as spilled." },
      mount: { name: "Camera mount", url: "assets/stl/gemini305_wrist_mount.stl", img: "assets/img/setup_gripper.webp", color: 0x3a3a3a,
        dims: "64 × 80 × 48 mm",
        desc: "Holds the Orbbec Gemini 305 on top of the PiPER-X gripper, tilted 18° toward the fingertips. The policy only works if the printed bracket puts the camera within about ±8 mm and ±2° of this pose." },
    };
    const tabs = $$(".parts-tabs [role=tab]");
    if (!tabs.length) return;
    const fallback = $("#stl-fallback");
    function select(key, focus) {
      const p = PARTS[key];
      tabs.forEach((t) => {
        const on = t.dataset.part === key;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        if (on && focus) t.focus();
      });
      $("#part-name").textContent = p.name;
      $("#part-desc").textContent = p.desc;
      $("#part-dims").textContent = p.dims;
      const dl = $("#part-dl");
      dl.href = p.url;
      dl.setAttribute("download", p.url.split("/").pop());
      fallback.src = p.img;
      fallback.alt = `Rendered ${p.name.toLowerCase()}`;
      document.dispatchEvent(new CustomEvent("partchange", { detail: Object.assign({ key }, p) }));
    }
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => select(t.dataset.part));
      t.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        const j = (i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
        select(tabs[j].dataset.part, true);
      });
    });
    window.__parts = { PARTS, current: () => (tabs.find((t) => t.getAttribute("aria-selected") === "true") || tabs[0]).dataset.part };
    // if the 3D module can't load (offline, old browser), say so and keep the rendered image
    setTimeout(() => {
      if (!window.__stlReady) $("#stl-status").textContent = "3D viewer unavailable here; showing a rendered view.";
    }, 8000);
  })();

  /* ---------------------------------------------------------------- nav: highlight the section in view */
  (function nav() {
    const links = $$(".topbar nav a");
    const map = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const a = map.get(e.target.id);
        if (a && e.isIntersecting) { links.forEach((l) => l.classList.remove("active")); a.classList.add("active"); }
      }
    }, { rootMargin: "-45% 0px -50% 0px" });
    map.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  })();
})();
