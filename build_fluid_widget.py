#!/usr/bin/env python3
"""Build the liquid-layers fluid widget: volumes as immiscible fluids.

Particle count per model is proportional to tokens/$1 (volume). Material
mass rises exponentially with intelligence, so smarter models sink and
DeepSeek floats. Solver: kotsoft/liquid-layers-wasm (MIT), compiled with
Emscripten SINGLE_FILE and inlined; see pvfs_single.js alongside this script.
"""
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = Path.home() / "workspace" / "ai-subscription-fluid" / "fluid_widget.html"
OUT.parent.mkdir(parents=True, exist_ok=True)
pvfs_js = (HERE / "pvfs_single.js").read_text()
# MantineProvider persists color scheme in localStorage; widgets forbid it,
# so route those calls to an in-memory shim defined before the bundle.
mantine_js = (HERE / "switch.bundle.js").read_text().replace(
    "localStorage", "__mantineLS")
mantine_css = (HERE / "mantine-switch.css").read_text()

fragment = """<div style="box-sizing:border-box;font-family:inherit;color:var(--hatch-widget-text);background:var(--hatch-widget-bg);padding:10px 12px;">
<div style="font-weight:700;font-size:15px;">Volumes as fluid</div>
<div style="font-size:12.5px;color:var(--hatch-widget-muted);margin:2px 0 6px;"><span id="mode">Density = intelligence, so smarter models sink and DeepSeek floats.</span> Drag to stir.</div>
<canvas id="c" width="760" height="500" style="width:100%;height:auto;display:block;border:2px solid var(--hatch-widget-border);border-radius:6px;touch-action:none;cursor:grab;"></canvas>
<div style="display:flex;gap:8px;align-items:center;font-size:12.5px;color:var(--hatch-widget-muted);margin-top:6px;flex-wrap:wrap;">
<span><span style="color:#3a6bc2;">■</span> Google</span><span><span style="color:#2e7d6b;">■</span> OpenAI</span><span><span style="color:#c25e3a;">■</span> Anthropic</span><span><span style="color:#7a4fa3;">■</span> compute.cheap</span>
<span style="margin-left:auto;"></span>
<style>__MANTINE_CSS__</style><span id="cream-switch"></span>
<button id="stir" style="background:var(--hatch-widget-surface);color:var(--hatch-widget-text);border:1px solid var(--hatch-widget-border);border-radius:6px;padding:3px 12px;cursor:pointer;">Stir</button>
<button id="reset" style="background:var(--hatch-widget-surface);color:var(--hatch-widget-text);border:1px solid var(--hatch-widget-border);border-radius:6px;padding:3px 12px;cursor:pointer;">Reset</button>
<button id="pause" style="background:var(--hatch-widget-surface);color:var(--hatch-widget-text);border:1px solid var(--hatch-widget-border);border-radius:6px;padding:3px 12px;cursor:pointer;">Pause</button>
</div>
<div style="font-size:11.5px;color:var(--hatch-widget-muted);margin-top:5px;">Solver: kotsoft/liquid-layers-wasm (pvfs2d, MIT), compiled to WebAssembly and inlined. Models: Hydrogen 15.8M·50, Terra 14.8M·47, Sonnet 11.1M·52, Neon 7.9M·59, Sol 7.4M·54, DeepSeek 6.1M·38, Opus 5.6M·55, Carbon 2.0M·55, Astra 1.9M·61, Fable 1.3M·62 (tokens/$1 · intelligence). <span id="fps"></span></div>
</div>
<script>var Module = {};</script>
<script>
__PVFS_JS__
</script>
<script>
(function () {
  var DATA = [
    ["Google","Hydrogen",15.8175,50,"#3a6bc2"],["Google","Neon",7.9087,59,"#3a6bc2"],
    ["Google","Carbon",1.9772,55,"#3a6bc2"],["OpenAI","Terra",14.8417,47,"#2e7d6b"],
    ["OpenAI","Sol",7.4208,54,"#2e7d6b"],["OpenAI","Astra",1.8552,61,"#2e7d6b"],
    ["Anthropic","Sonnet",11.1042,52,"#c25e3a"],["Anthropic","Opus",5.5521,55,"#c25e3a"],
    ["Anthropic","Fable",1.3366,62,"#c25e3a"],["compute.cheap","DeepSeek",6.0938,38,"#7a4fa3"]];
  var W = 760, H = 500, TOTAL = 22000;
  var SUM = DATA.reduce(function (s, d) { return s + d[2]; }, 0);
  var cv = document.getElementById("c"), ctx = cv.getContext("2d");
  var sim = null, running = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var frame = 0, pointer = null, substeps = 2, lastFrame = 0, creamRises = false;
  var fpsFrames = 0, fpsSince = 0, simMs = 0;
  // Precomputed ABGR pixels for ImageData rendering (little-endian).
  var PIXELS = DATA.map(function (d) {
    var n = parseInt(d[4].slice(1), 16);
    var alpha = Math.round(255 * (0.35 + 0.65 * (d[3] - 38) / 24));
    return ((alpha << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
  });
  var img = ctx.createImageData(W, H);
  var buf32 = new Uint32Array(img.data.buffer);
  var ink = getComputedStyle(document.documentElement).getPropertyValue("--hatch-widget-text") || "#1a1a1a";

  function mass(intel) {
    return 0.25 * Math.pow(6, (creamRises ? 62 - intel : intel - 38) / 24);
  }

  function init() {
    if (sim !== null && Module._pvfs_delete_sim) Module._pvfs_delete_sim(sim);
    sim = Module._pvfs_new_sim(26000, 10, 12000, 512);
    Module._pvfs_set_sim_size(sim, W, H, 0, 0, 1);
    DATA.forEach(function (d) {
      Module._pvfs_add_material(sim, mass(d[3]), 2.0, 0.25, 0.25);
    });
    Module._pvfs_set_parameters(sim, 8, 0, 0.1, 2,
      mass(DATA[0][3]), mass(DATA[1][3]), mass(DATA[2][3]), mass(DATA[3][3]));
    // Pour in density order: heaviest bands at the bottom.
    var order = DATA.map(function (d, i) { return i; })
      .sort(function (a, b) { return mass(DATA[b][3]) - mass(DATA[a][3]); });
    var fillH = 440, yBottom = H - 6;
    order.forEach(function (i) {
      var d = DATA[i], n = Math.round(TOTAL * d[2] / SUM);
      var bandH = fillH * d[2] / SUM;
      Module._pvfs_add_particles(sim, n, i, 8, yBottom - bandH, W - 8, yBottom);
      yBottom -= bandH;
    });
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    if (sim === null) {
      ctx.fillStyle = ink; ctx.font = "14px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("Loading fluid solver…", W / 2, H / 2);
      return;
    }
    if (running) {
      var t0 = performance.now();
      for (var s = 0; s < substeps; s++) {
        if (pointer) Module._pvfs_drag_particles(sim, pointer.x, pointer.y, 120, pointer.vx, pointer.vy);
        Module._pvfs_update_sim_before_collisions(sim, 1.0);
        Module._pvfs_update_sim_after_collisions(sim, 1.0);
      }
      if (pointer) { pointer.vx *= 0.6; pointer.vy *= 0.6; }
      simMs = simMs * 0.9 + (performance.now() - t0) * 0.1;
    }
    var count = Module._pvfs_get_particle_count(sim);
    var pos = new Float32Array(Module.HEAPF32.buffer,
      Module._pvfs_get_particle_positions(sim), count * 2);
    var ids = new Uint8Array(Module.HEAPU8.buffer,
      Module._pvfs_get_particle_material_ids(sim), count);
    buf32.fill(0);
    for (var i = 0; i < count; i++) {
      var px = PIXELS[ids[i]];
      var x = pos[i * 2] | 0, y = pos[i * 2 + 1] | 0;
      if (x > 1 && x < W - 2 && y > 1 && y < H - 2) {
        var o = y * W + x;
        buf32[o - W - 1] = px; buf32[o - W] = px; buf32[o - W + 1] = px;
        buf32[o - 1] = px; buf32[o] = px; buf32[o + 1] = px;
        buf32[o + W - 1] = px; buf32[o + W] = px; buf32[o + W + 1] = px;
      }
    }
    ctx.putImageData(img, 0, 0);
    frame++;
  }

  function loop(now) {
    if (lastFrame) {
      var dt = now - lastFrame;
      if (dt > 26 && substeps > 1) substeps = 1;
      else if (dt < 15 && substeps < 2) substeps = 2;
    }
    lastFrame = now;
    draw();
    fpsFrames++;
    if (!fpsSince) fpsSince = now;
    if (now - fpsSince >= 500) {
      var fps = Math.round(fpsFrames * 1000 / (now - fpsSince));
      document.getElementById("fps").textContent =
        fps + " fps · " + substeps + (substeps > 1 ? " steps" : " step") +
        "/frame · sim " + simMs.toFixed(1) + " ms.";
      fpsFrames = 0; fpsSince = now;
    }
    requestAnimationFrame(loop);
  }
  function toSim(e) {
    var r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height];
  }
  cv.addEventListener("pointerdown", function (e) {
    var p = toSim(e); pointer = { x: p[0], y: p[1], vx: 0, vy: 0 };
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener("pointermove", function (e) {
    if (!pointer) return;
    var p = toSim(e);
    pointer.vx = (p[0] - pointer.x) * 0.9;
    pointer.vy = (p[1] - pointer.y) * 0.9;
    pointer.x = p[0]; pointer.y = p[1];
  });
  cv.addEventListener("pointerup", function () { pointer = null; });
  document.addEventListener("cream-rises", function (e) {
    creamRises = e.detail;
    document.getElementById("mode").textContent = creamRises
      ? "Density inverted: smarter models are lighter, so the cream rises and DeepSeek sinks."
      : "Density = intelligence, so smarter models sink and DeepSeek floats.";
    if (sim !== null) init();
  });
  document.getElementById("stir").onclick = function () {
    if (sim !== null) Module._pvfs_vortex_sim(sim, W / 2, H - 170, 420, 2.2);
  };
  document.getElementById("reset").onclick = function () { if (sim !== null) init(); };
  var pauseBtn = document.getElementById("pause");
  pauseBtn.textContent = running ? "Pause" : "Play";
  pauseBtn.onclick = function () {
    running = !running; pauseBtn.textContent = running ? "Pause" : "Play";
  };

  function waitReady() {
    if (Module._pvfs_new_sim) { init(); loop(); }
    else setTimeout(waitReady, 30);
  }
  draw();
  waitReady();
})();
</script>
<script>
window.__mantineLS = (function () {
  var store = {};
  return {
    getItem: function (k) { return k in store ? store[k] : null; },
    setItem: function (k, v) { store[k] = String(v); },
    removeItem: function (k) { delete store[k]; }
  };
})();
__MANTINE_JS__
</script>
"""

OUT.write_text(fragment.replace("__PVFS_JS__", pvfs_js)
                       .replace("__MANTINE_CSS__", mantine_css)
                       .replace("__MANTINE_JS__", mantine_js))
print(OUT, OUT.stat().st_size, "bytes")
