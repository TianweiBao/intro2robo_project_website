/* Small SVG charts for the project page, from assets/data/results.json. No dependencies. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const COLORS = { success: "var(--s1)", poured: "var(--s2)", spill: "var(--s3)" };
  const NAMES = { success: "success", poured: "water poured", spill: "water spilled" };
  const SERIES = ["success", "poured", "spill"];

  function el(tag, attrs, parent) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function txt(parent, x, y, s, attrs) {
    const t = el("text", Object.assign({ x, y }, attrs || {}), parent);
    t.textContent = s;
    return t;
  }
  const pct = (v, d = 0) => (v * 100).toFixed(d) + "%";

  /* ---------------------------------------------------------------- tooltip */
  function makeTip(fig) {
    const tip = document.createElement("div");
    tip.className = "tip";
    tip.setAttribute("role", "presentation");
    fig.appendChild(tip);
    return {
      show(header, rows, px, py) {
        tip.replaceChildren();
        const h = document.createElement("div");
        h.className = "t-h";
        h.textContent = header;
        tip.appendChild(h);
        for (const r of rows) {
          const row = document.createElement("div");
          row.className = "t-r";
          if (r.color) {
            const i = document.createElement("i");
            i.style.setProperty("--c", r.color);
            row.appendChild(i);
          }
          const b = document.createElement("b");
          b.textContent = r.value;
          const s = document.createElement("span");
          s.textContent = r.label;
          row.append(b, s);
          tip.appendChild(row);
        }
        tip.classList.add("show");
        const fw = fig.clientWidth, tw = tip.offsetWidth;
        let left = px + 14;
        if (left + tw > fw - 4) left = px - tw - 14;
        tip.style.left = Math.max(4, left) + "px";
        tip.style.top = Math.max(4, py - 10) + "px";
      },
      hide() { tip.classList.remove("show"); },
    };
  }

  /* svg point -> figure pixel */
  function toFig(svg, fig, x, y) {
    const r = svg.getBoundingClientRect(), f = fig.getBoundingClientRect();
    const vb = svg.viewBox.baseVal;
    return [r.left - f.left + (x / vb.width) * r.width, r.top - f.top + (y / vb.height) * r.height];
  }

  /* ---------------------------------------------------------------- line chart (small multiple) */
  function lineChart(fig, o) {
    const W = 290, H = 200, m = { l: 34, r: 10, t: 10, b: 34 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const xs = o.x, x0 = o.xDomain ? o.xDomain[0] : xs[0], x1 = o.xDomain ? o.xDomain[1] : xs[xs.length - 1];
    const X = (v) => m.l + ((v - x0) / (x1 - x0)) * iw;
    const Y = (v) => m.t + (1 - v) * ih;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", tabindex: "0", "aria-label": o.aria }, null);
    fig.appendChild(svg);

    for (const g of [0, 0.25, 0.5, 0.75, 1]) {
      el("line", { x1: m.l, x2: W - m.r, y1: Y(g), y2: Y(g), class: g === 0 ? "c-axis" : "c-grid" }, svg);
      txt(svg, m.l - 6, Y(g) + 3.5, g * 100 + (g === 1 ? "%" : ""), { "text-anchor": "end" });
    }
    for (const t of o.xTicks) txt(svg, X(t), H - m.b + 15, o.xFmt ? o.xFmt(t) : t, { "text-anchor": "middle" });
    txt(svg, m.l + iw / 2, H - 4, o.xLabel, { "text-anchor": "middle" });
    for (const v of o.vlines || []) el("line", { x1: X(v), x2: X(v), y1: m.t, y2: m.t + ih, class: "c-vline" }, svg);

    for (const k of SERIES) {
      const d = xs.map((x, i) => (i ? "L" : "M") + X(x).toFixed(1) + " " + Y(o.y[k][i]).toFixed(1)).join("");
      el("path", { d, class: "c-line", stroke: COLORS[k] }, svg);
    }
    for (const k of SERIES)
      xs.forEach((x, i) => el("circle", { cx: X(x) + 1.2, cy: Y(o.y[k][i]) + 1.2, r: 3.6, class: "c-shadow" }, svg));
    for (const k of SERIES)
      xs.forEach((x, i) => el("circle", { cx: X(x), cy: Y(o.y[k][i]), r: 3.6, class: "c-dot", fill: COLORS[k] }, svg));

    const cross = el("line", { x1: 0, x2: 0, y1: m.t, y2: m.t + ih, class: "c-cross", visibility: "hidden" }, svg);
    const hit = el("rect", { x: m.l - 10, y: 0, width: iw + 20, height: H, class: "c-hit" }, svg);
    const tip = makeTip(fig);
    let cur = -1;

    function show(i) {
      cur = i;
      const cx = X(xs[i]);
      cross.setAttribute("x1", cx); cross.setAttribute("x2", cx); cross.setAttribute("visibility", "visible");
      const [px, py] = toFig(svg, fig, cx, m.t + 10);
      const extra = o.extraRow ? o.extraRow(i) : null;
      const rows = SERIES.map((k) => ({ color: COLORS[k], value: pct(o.y[k][i]), label: NAMES[k] }));
      if (extra) rows.push(extra);
      tip.show(o.tipHeader(i), rows, px, py);
    }
    function hide() { cur = -1; cross.setAttribute("visibility", "hidden"); tip.hide(); }
    function nearest(evt) {
      const r = svg.getBoundingClientRect();
      const sx = ((evt.clientX - r.left) / r.width) * W;
      let best = 0;
      xs.forEach((x, i) => { if (Math.abs(X(x) - sx) < Math.abs(X(xs[best]) - sx)) best = i; });
      return best;
    }
    hit.addEventListener("pointermove", (e) => show(nearest(e)));
    hit.addEventListener("pointerleave", hide);
    svg.addEventListener("focus", () => show(xs.length - 1));
    svg.addEventListener("blur", hide);
    svg.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        show(Math.min(xs.length - 1, Math.max(0, (cur < 0 ? xs.length - 1 : cur) + (e.key === "ArrowRight" ? 1 : -1))));
      } else if (e.key === "Escape") hide();
    });
  }

  /* ---------------------------------------------------------------- horizontal dot + interval rows */
  function dotRows(fig, o) {
    const rowH = 46, W = 440, m = { l: 168, r: 54, t: 6, b: 34 };
    const H = m.t + rowH * o.rows.length + m.b, iw = W - m.l - m.r;
    const [d0, d1] = o.domain;
    const X = (v) => m.l + ((v - d0) / (d1 - d0)) * iw;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": o.aria }, null);
    fig.appendChild(svg);
    const yb = m.t + rowH * o.rows.length;
    for (let g = d0; g <= d1 + 1e-9; g += 0.2) {
      el("line", { x1: X(g), x2: X(g), y1: m.t, y2: yb, class: "c-grid" }, svg);
      txt(svg, X(g), yb + 15, Math.round(g * 100) + "%", { "text-anchor": "middle" });
    }
    txt(svg, m.l + iw / 2, H - 4, "success rate, 95% interval", { "text-anchor": "middle" });
    const tip = makeTip(fig);
    o.rows.forEach((r, i) => {
      const cy = m.t + rowH * i + rowH / 2, p = r.k / r.n;
      const g = el("g", { class: "c-row", tabindex: "0", role: "img", "aria-label": `${r.label}: ${r.k} of ${r.n}` }, svg);
      el("rect", { x: 0, y: cy - rowH / 2, width: W, height: rowH, class: "c-rowbg" }, g);
      txt(g, 8, cy - 2, r.label, { class: "c-label", "text-anchor": "start" });
      if (r.sub) txt(g, 8, cy + 13, r.sub, { "text-anchor": "start" });
      const a = X(r.ci[0]), b = X(r.ci[1]);
      el("path", { d: `M${a} ${cy - 4}V${cy + 4}M${a} ${cy}H${b}M${b} ${cy - 4}V${cy + 4}`, class: "c-whisker" }, g);
      el("circle", { cx: X(p) + 1.8, cy: cy + 1.8, r: 5.5, class: "c-shadow" }, g);
      el("circle", { cx: X(p), cy, r: 5.5, class: "c-dot", fill: "var(--s1)" }, g);
      txt(g, W - m.r + 10, cy + 4, `${r.k}/${r.n}`, { class: "c-label", "text-anchor": "start" });
      const showTip = () => {
        const [px, py] = toFig(svg, fig, X(p), cy - 14);
        tip.show(r.label, [
          { color: "var(--s1)", value: `${r.k}/${r.n}`, label: "success" },
          { value: `${pct(r.ci[0])}–${pct(r.ci[1])}`, label: "95% interval" },
          { color: "var(--s2)", value: pct(r.poured, 1), label: "water poured" },
          { color: "var(--s3)", value: pct(r.spill, 1), label: "water spilled" },
        ], px, py);
      };
      g.addEventListener("pointerenter", showTip);
      g.addEventListener("pointerleave", () => tip.hide());
      g.addEventListener("focus", showTip);
      g.addEventListener("blur", () => tip.hide());
    });
  }

  /* ---------------------------------------------------------------- vertical points with intervals */
  function pointLine(fig, o) {
    const W = 440, H = 250, m = { l: 40, r: 20, t: 22, b: 40 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b, n = o.points.length;
    const [d0, d1] = o.domain;
    const X = (i) => m.l + ((i + 0.5) / n) * iw;
    const Y = (v) => m.t + (1 - (v - d0) / (d1 - d0)) * ih;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": o.aria }, null);
    fig.appendChild(svg);
    for (let g = d0; g <= d1 + 1e-9; g += 0.2) {
      el("line", { x1: m.l, x2: W - m.r, y1: Y(g), y2: Y(g), class: Math.abs(g - d0) < 1e-9 ? "c-axis" : "c-grid" }, svg);
      txt(svg, m.l - 6, Y(g) + 3.5, Math.round(g * 100) + (g > d1 - 1e-9 ? "%" : ""), { "text-anchor": "end" });
    }
    txt(svg, m.l + iw / 2, H - 4, o.xLabel, { "text-anchor": "middle" });
    const d = o.points.map((p, i) => (i ? "L" : "M") + X(i) + " " + Y(p.k / p.n)).join("");
    el("path", { d, class: "c-line", stroke: "var(--s1)" }, svg);
    const tip = makeTip(fig);
    o.points.forEach((p, i) => {
      const v = p.k / p.n, cx = X(i);
      txt(svg, cx, H - m.b + 16, p.label, { "text-anchor": "middle", class: p.train ? "c-label" : "" });
      const lo = Y(p.ci[0]), hi = Y(p.ci[1]);
      el("path", { d: `M${cx - 4} ${lo}H${cx + 4}M${cx} ${lo}V${hi}M${cx - 4} ${hi}H${cx + 4}`, class: "c-whisker" }, svg);
      el("circle", { cx: cx + 1.8, cy: Y(v) + 1.8, r: 5.5, class: "c-shadow" }, svg);
      el("circle", { cx, cy: Y(v), r: 5.5, class: "c-dot", fill: "var(--s1)" }, svg);
      txt(svg, cx + 9, Y(v) - 8, `${p.k}/${p.n}`, { class: "c-label", "text-anchor": "start" });
      const g = el("g", { class: "c-row", tabindex: "0", role: "img", "aria-label": `${p.label} mount error: ${p.k} of ${p.n}` }, svg);
      el("rect", { x: cx - iw / n / 2, y: m.t, width: iw / n, height: ih, class: "c-hit" }, g);
      const showTip = () => {
        const [px, py] = toFig(svg, fig, cx, Y(v));
        tip.show(`${p.label} training mount range${p.train ? " (training)" : ""}`, [
          { color: "var(--s1)", value: `${p.k}/${p.n}`, label: "success" },
          { value: `${pct(p.ci[0])}–${pct(p.ci[1])}`, label: "95% interval" },
          { color: "var(--s2)", value: pct(p.poured, 1), label: "water poured" },
          { color: "var(--s3)", value: pct(p.spill, 1), label: "water spilled" },
        ], px, py);
      };
      g.addEventListener("pointerenter", showTip);
      g.addEventListener("pointerleave", () => tip.hide());
      g.addEventListener("focus", showTip);
      g.addEventListener("blur", () => tip.hide());
    });
  }

  /* ---------------------------------------------------------------- tables (the non-hover view of every chart) */
  function table(container, head, rows) {
    const t = document.createElement("table");
    t.className = "tbl";
    const thead = t.createTHead().insertRow();
    for (const h of head) { const th = document.createElement("th"); th.textContent = h; thead.appendChild(th); }
    const tb = t.createTBody();
    for (const r of rows) {
      const tr = tb.insertRow();
      for (const c of r) {
        const td = tr.insertCell();
        td.textContent = c;
        if (c && typeof c === "object") { td.textContent = c.text; td.colSpan = c.span; tr.className = "grp"; }
      }
    }
    container.appendChild(t);
  }

  /* ---------------------------------------------------------------- build */
  function build(d) {
    const col = (arr, k) => arr.map((r) => r[k]);
    const ys = (arr) => ({ success: col(arr, "success"), poured: col(arr, "poured"), spill: col(arr, "spill") });
    const nVal = d.validation_episodes;

    lineChart(document.getElementById("ch-teacher"), {
      x: col(d.teacher, "step"), y: ys(d.teacher), xDomain: [0, 150000], xTicks: [0, 50000, 100000, 150000],
      xFmt: (t) => (t ? t / 1000 + "k" : "0"), xLabel: "environment steps",
      tipHeader: (i) => `${(d.teacher[i].step / 1000).toFixed(0)}k steps · ${Math.round(d.teacher[i].success * nVal)}/${nVal}`,
      aria: "Teacher validation success rises from 83% to 100% between 49k and 147k environment steps; spill falls to 0.1%.",
    });
    lineChart(document.getElementById("ch-dagger"), {
      x: col(d.dagger, "round"), y: ys(d.dagger), xDomain: [1, 10], xTicks: [1, 4, 7, 10], xLabel: "DAgger round",
      vlines: d.encoder_refresh_rounds,
      tipHeader: (i) => `round ${d.dagger[i].round} · ${Math.round(d.dagger[i].success * nVal)}/${nVal}` +
        (d.encoder_refresh_rounds.includes(d.dagger[i].round) ? " · encoder refresh" : ""),
      extraRow: (i) => ({ value: d.dagger[i].beta.toFixed(2), label: "teacher-action prob. β" }),
      aria: "Student validation success climbs from 21% with behavior cloning in round 1 to 92% in round 10.",
    });
    lineChart(document.getElementById("ch-ppo"), {
      x: col(d.ppo, "update"), y: ys(d.ppo), xDomain: [0, 32], xTicks: [0, 8, 16, 24, 32], xLabel: "PPO update",
      tipHeader: (i) => `update ${d.ppo[i].update} · ${Math.round(d.ppo[i].success * nVal)}/${nVal}`,
      aria: "During PPO fine-tuning, validation success stays at 92% except one dip to 83%; poured falls from 91% to 87%.",
    });

    const e = d.evals;
    const row = (key, label, sub) => Object.assign({ label, sub }, e[key]);
    dotRows(document.getElementById("ch-depth"), {
      domain: [0.2, 1.0],
      rows: [
        row("student_dr", "Sensor model", "as in training"),
        row("depth_ideal", "Perfect depth", "no noise, no holes"),
        row("depth_tube_all", "No depth on tube", "every tube and water pixel invalid"),
        row("depth_none", "No depth at all", "RGB and joints only"),
      ],
      aria: "Success by depth input: sensor model 58 of 60, perfect depth 57, no depth on tube 59, no depth at all 49.",
    });
    pointLine(document.getElementById("ch-mount"), {
      domain: [0.2, 1.0], xLabel: "camera-mount and field-of-view error, × training range",
      points: [
        Object.assign({ label: "0×" }, e.mount_x0),
        Object.assign({ label: "1×", train: true }, e.student_dr),
        Object.assign({ label: "2×" }, e.mount_x2),
        Object.assign({ label: "3×" }, e.mount_x3),
      ],
      aria: "Success by mount error: 60 of 60 with none, 58 at the training range, 43 at twice, 24 at three times.",
    });

    const p1 = (v) => pct(v, 1);
    const trRows = [];
    trRows.push([{ text: "Stage 1 · teacher (PPO)", span: 5 }]);
    for (const r of d.teacher) trRows.push([`${r.step.toLocaleString()} steps`, `${Math.round(r.success * nVal)}/${nVal}`, p1(r.poured), p1(r.spill), ""]);
    trRows.push([{ text: "Stage 2 · student (DAgger)", span: 5 }]);
    for (const r of d.dagger) trRows.push([`round ${r.round}` + (d.encoder_refresh_rounds.includes(r.round) ? " (encoder refresh)" : ""),
      `${Math.round(r.success * nVal)}/${nVal}`, p1(r.poured), p1(r.spill), r.beta.toFixed(2)]);
    trRows.push([{ text: "Stage 3 · PPO with teacher's critic", span: 5 }]);
    for (const r of d.ppo) trRows.push([`update ${r.update}`, `${Math.round(r.success * nVal)}/${nVal}`, p1(r.poured), p1(r.spill), ""]);
    table(document.getElementById("tbl-training"), ["Checkpoint", "Validation success", "Poured", "Spilled", "β"], trRows);

    const st = (key, label) => [label, `${e[key].k}/${e[key].n}`, `${pct(e[key].ci[0])}–${pct(e[key].ci[1])}`, p1(e[key].poured), p1(e[key].spill)];
    table(document.getElementById("tbl-stress"), ["Condition (randomized suite)", "Success", "95% interval", "Poured", "Spilled"], [
      st("student_dr", "Training condition"),
      st("depth_ideal", "Perfect depth"),
      st("depth_tube_all", "No depth on tube and water"),
      st("depth_none", "No depth at all"),
      st("mount_x0", "No mount error"),
      st("mount_x2", "Mount error 2× training range"),
      st("mount_x3", "Mount error 3× training range"),
    ]);
  }

  fetch("assets/data/results.json")
    .then((r) => r.json())
    .then(build)
    .catch((err) => {
      for (const id of ["ch-teacher", "ch-dagger", "ch-ppo", "ch-depth", "ch-mount"]) {
        const p = document.createElement("p");
        p.className = "caption";
        p.textContent = "Chart data could not be loaded.";
        document.getElementById(id).appendChild(p);
      }
      console.error(err);
    });
})();
