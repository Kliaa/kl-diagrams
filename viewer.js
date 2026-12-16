(function () {
  const svgUrl = document.body.dataset.svg;
  if (!svgUrl) return;

  const viewport = document.getElementById("viewport");
  const stage = document.getElementById("stage");
  const zoomLabel = document.getElementById("zoom-label");
  const btnIn = document.getElementById("btn-zoom-in");
  const btnOut = document.getElementById("btn-zoom-out");
  const btnFit = document.getElementById("btn-fit");
  const btnAnim = document.getElementById("btn-anim");
  const btnTheme = document.getElementById("btn-theme");
  const inspector = document.getElementById("inspector");
  const insTitle = document.getElementById("ins-title");
  const insSub = document.getElementById("ins-sub");
  const insCtx = document.getElementById("ins-ctx");
  const insLinks = document.getElementById("ins-links");
  const insClose = document.getElementById("ins-close");

  let svgEl = null;
  let natW = 1000;
  let natH = 800;
  let scale = 1;
  let tx = 0;
  let ty = 0;
  let dragging = false;
  let startX = 0;
  let startY = 0;
  let animOn = true;

  function applyTransform() {
    stage.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    zoomLabel.textContent = `${Math.round(scale * 100)}%`;
  }

  function fitToViewport() {
    const rect = viewport.getBoundingClientRect();
    const pad = 40;
    const sx = (rect.width - pad * 2) / natW;
    const sy = (rect.height - pad * 2) / natH;
    scale = Math.max(0.25, Math.min(1.6, Math.min(sx, sy)));
    tx = (rect.width - natW * scale) / 2;
    ty = (rect.height - natH * scale) / 2;
    applyTransform();
  }

  function zoomAt(factor, cx, cy) {
    const next = Math.max(0.2, Math.min(4, scale * factor));
    const ratio = next / scale;
    tx = cx - (cx - tx) * ratio;
    ty = cy - (cy - ty) * ratio;
    scale = next;
    applyTransform();
  }

  function clearFocus() {
    if (!svgEl) return;
    svgEl.classList.remove("has-focus");
    svgEl.querySelectorAll(".is-focused, .is-primary").forEach((el) => {
      el.classList.remove("is-focused", "is-primary");
    });
    inspector.classList.add("hidden");
  }

  function focusNode(nodeEl) {
    clearFocus();
    const id = nodeEl.getAttribute("data-node-id");
    svgEl.classList.add("has-focus");
    nodeEl.classList.add("is-focused", "is-primary");

    const neighbors = new Set([id]);
    const incoming = [];
    const outgoing = [];

    svgEl.querySelectorAll("[data-edge-from][data-edge-to]").forEach((edgeEl) => {
      const from = edgeEl.getAttribute("data-edge-from");
      const to = edgeEl.getAttribute("data-edge-to");
      const label = edgeEl.getAttribute("data-edge-label") || "";
      if (from === id || to === id) {
        edgeEl.classList.add("is-focused");
        const parentCross = edgeEl.closest('[data-graph-role="automatic-crossover"]');
        if (parentCross) parentCross.classList.add("is-focused");
        if (from === id && to) {
          neighbors.add(to);
          if (edgeEl.tagName.toLowerCase() === "path") outgoing.push({ target: to, label });
        }
        if (to === id && from) {
          neighbors.add(from);
          if (edgeEl.tagName.toLowerCase() === "path") incoming.push({ source: from, label });
        }
      }
    });

    neighbors.forEach((nid) => {
      const el = svgEl.querySelector(`[data-node-id="${nid}"]`);
      if (el) el.classList.add("is-focused");
    });

    const getName = (nid) => {
      const el = svgEl.querySelector(`[data-node-id="${nid}"]`);
      return el ? el.getAttribute("data-node-label") || nid : nid;
    };

    insTitle.textContent = nodeEl.getAttribute("data-node-label") || id;
    const tag = nodeEl.getAttribute("data-node-tag");
    const sub = nodeEl.getAttribute("data-node-sublabel") || "";
    insSub.textContent = tag ? `${sub} · [${tag}]` : sub;
    insCtx.textContent = nodeEl.getAttribute("data-node-context") || "";

    insLinks.innerHTML = "";
    incoming.forEach((item) => {
      const row = document.createElement("div");
      row.innerHTML = `<span>← 来自:</span> ${getName(item.source)}${item.label ? ` (${item.label})` : ""}`;
      insLinks.appendChild(row);
    });
    outgoing.forEach((item) => {
      const row = document.createElement("div");
      row.innerHTML = `<span>→ 流向:</span> ${getName(item.target)}${item.label ? ` (${item.label})` : ""}`;
      insLinks.appendChild(row);
    });
    inspector.classList.remove("hidden");
  }

  fetch(svgUrl)
    .then((res) => res.text())
    .then((text) => {
      stage.innerHTML = text;
      svgEl = stage.querySelector("svg");
      if (!svgEl) return;
      const vb = (svgEl.getAttribute("viewBox") || "0 0 1000 800").split(/\s+/).map(Number);
      natW = vb[2] || Number(svgEl.getAttribute("width")) || 1000;
      natH = vb[3] || Number(svgEl.getAttribute("height")) || 800;
      svgEl.setAttribute("data-theme", document.documentElement.getAttribute("data-theme") || "dark");
      fitToViewport();

      svgEl.querySelectorAll("[data-node-id]").forEach((nodeEl) => {
        nodeEl.addEventListener("click", (e) => {
          e.stopPropagation();
          focusNode(nodeEl);
        });
      });
    });

  viewport.addEventListener("wheel", (e) => {
    e.preventDefault();
    const rect = viewport.getBoundingClientRect();
    zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - rect.left, e.clientY - rect.top);
  }, { passive: false });

  viewport.addEventListener("mousedown", (e) => {
    if (e.target.closest("[data-node-id]")) return;
    dragging = true;
    startX = e.clientX - tx;
    startY = e.clientY - ty;
    viewport.classList.add("dragging");
  });

  window.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    tx = e.clientX - startX;
    ty = e.clientY - startY;
    applyTransform();
  });

  window.addEventListener("mouseup", () => {
    dragging = false;
    viewport.classList.remove("dragging");
  });

  viewport.addEventListener("click", (e) => {
    if (!e.target.closest("[data-node-id]")) clearFocus();
  });

  viewport.addEventListener("dblclick", fitToViewport);
  insClose.addEventListener("click", clearFocus);
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") clearFocus();
  });

  btnIn.addEventListener("click", () => {
    const r = viewport.getBoundingClientRect();
    zoomAt(1.2, r.width / 2, r.height / 2);
  });
  btnOut.addEventListener("click", () => {
    const r = viewport.getBoundingClientRect();
    zoomAt(1 / 1.2, r.width / 2, r.height / 2);
  });
  btnFit.addEventListener("click", fitToViewport);

  btnAnim.addEventListener("click", () => {
    animOn = !animOn;
    btnAnim.textContent = animOn ? "动效: 开" : "动效: 关";
    btnAnim.classList.toggle("active", animOn);
    if (svgEl) svgEl.classList.toggle("anim-paused", !animOn);
  });

  btnTheme.addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme") || "dark";
    const next = cur === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    if (svgEl) svgEl.setAttribute("data-theme", next);
    btnTheme.textContent = next === "dark" ? "浅色" : "深色";
  });

  window.addEventListener("resize", fitToViewport);
})();
