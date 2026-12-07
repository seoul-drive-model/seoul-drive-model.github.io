/* Seoul Drive Model - the living map behind the whole page.
   A made-up road layout with made-up traffic (world-data.js: not a real place, not real map data), drawn top-down on a fixed canvas.
   The camera follows the ego car (green) on its drive around the block; the drive loops. No dependencies.
   The page's column covers the middle of the window, so the ego car is kept in the free margin at the right. */
(function () {
  "use strict";
  var W = window.SDM_WORLD, cv = document.getElementById("world");
  if (!W || !cv || !cv.getContext) return;
  var ctx = cv.getContext("2d");
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var SPEED = 1.25, T = (W.n - 1) * W.dt;                      // playback speed; length of the drive (s)
  var vw = 0, vh = 0, dpr = 1, scale = 3;                      // viewport (css px), device pixel ratio, px per metre
  var cam = null, t = 6, last = 0, running = false;
  var side = 0, sheet = document.querySelector(".sheet");      // width of the free margin beside the page's column (css px)

  function path(list, close) {                                 // polylines in 0.1 m -> Path2D in metres, y up -> y down
    var p = new Path2D();
    list.forEach(function (a) {
      p.moveTo(a[0] / 10, -a[1] / 10);
      for (var i = 2; i < a.length; i += 2) p.lineTo(a[i] / 10, -a[i + 1] / 10);
      if (close) p.closePath();
    });
    return p;
  }
  var P = { lanes: path(W.lanes), cross: path(W.cross, true), route: path([W.route]) };
  Object.keys(W.lines).forEach(function (k) { P[k] = path(W.lines[k]); });
  /* lane markings: [colour, width (m), dash (m) or null] */
  var MARK = { rb: ["#cfd6de", 0.25, null], st: ["#b3bcc8", 0.5, null], ws: ["#c2cad4", 0.2, null], wd: ["#c2cad4", 0.2, [3, 5]],
               ys: ["#f1c232", 0.24, null], yd: ["#f1c232", 0.22, [3, 3]], bs: ["#5b9bff", 0.26, null], bd: ["#5b9bff", 0.24, [3, 3]] };
  var CAR = ["#4b5563", "#64748b", "#94a3b8", "#334155", "#f8fafc", "#7c8798", "#475569", "#cbd5e1"];

  function resize() {
    vw = window.innerWidth; vh = window.innerHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    scale = Math.max(2.2, Math.min(3.4, vw / 430));
    side = sheet ? (vw - sheet.getBoundingClientRect().width) / 2 : 0;
    if (!running) draw();
  }

  function lerpAngle(a, b, u) { var d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * u; }

  function ego(f) {                                            // ego pose at key-frame position f (float)
    var i = Math.min(W.n - 2, Math.floor(f)), u = f - i, e = W.ego, a = i * 3, b = a + 3;
    return [(e[a] + (e[b] - e[a]) * u) / 10, (e[a + 1] + (e[b + 1] - e[a + 1]) * u) / 10, lerpAngle(e[a + 2] / 100, e[b + 2] / 100, u)];
  }

  function box(x, y, yaw, len, wid, fill, alpha, stroke) {     // one vehicle, top-down
    ctx.save(); ctx.translate(x, -y); ctx.rotate(-yaw); ctx.globalAlpha = alpha;
    var r = Math.min(wid * 0.38, 0.8);
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-len / 2, -wid / 2, len, wid, r); else ctx.rect(-len / 2, -wid / 2, len, wid);
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.lineWidth = Math.max(0.18, 1 / scale); ctx.strokeStyle = stroke; ctx.stroke(); }
    ctx.fillStyle = "rgba(255,255,255,0.55)";                  // windscreen: shows the heading
    ctx.fillRect(len * 0.14, -wid * 0.36, len * 0.16, wid * 0.72);
    ctx.restore();
  }

  function draw() {
    var f = Math.min(W.n - 1.001, t / W.dt), e = ego(f);
    var ax = 0.5, ay = 0.8;                                     // where the ego car sits in the window: narrow windows, low in the middle
    if (side >= 110) { ax = 1 - side / 2 / vw; ay = 0.56; }     // wide windows: in the middle of the margin at the right of the column
    var tx = e[0] + (0.5 - ax) * vw / scale, ty = e[1] - (0.5 - ay) * vh / scale;   // world point at the window centre
    if (!cam) cam = [tx, ty];
    cam[0] += (tx - cam[0]) * 0.07; cam[1] += (ty - cam[1]) * 0.07;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#eef1f5"; ctx.fillRect(0, 0, cv.width, cv.height);
    var s = scale * dpr;
    ctx.setTransform(s, 0, 0, s, cv.width / 2 - cam[0] * s, cv.height / 2 + cam[1] * s);
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.strokeStyle = "#dde2e9"; ctx.lineWidth = 5.4; ctx.stroke(P.lanes);          // road edge
    ctx.strokeStyle = "#fbfcfd"; ctx.lineWidth = 4.3; ctx.stroke(P.lanes);          // road surface
    ctx.fillStyle = "#e4e8ee"; ctx.fill(P.cross);
    ctx.lineCap = "butt";
    Object.keys(MARK).forEach(function (k) {
      if (!P[k]) return;
      var m = MARK[k]; ctx.strokeStyle = m[0]; ctx.lineWidth = Math.max(m[1], 1 / scale); ctx.setLineDash(m[2] || []); ctx.stroke(P[k]);
    });
    ctx.setLineDash([]); ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(3,199,90,0.26)"; ctx.lineWidth = 1.7; ctx.stroke(P.route);          // the drive: once around the block
    var fade = Math.max(0, Math.min(1, t / 1.2, (T - t) / 1.2));                    // the loop restarts behind a short fade
    var i = Math.floor(f), u = f - i;
    ctx.fillStyle = "#8a94a3";
    W.ped.forEach(function (p) {
      var j = i - p[0], m = (p.length - 1) / 2;
      if (j < 0 || j >= m) return;
      var a = 1 + j * 2, b = j + 1 < m ? a + 2 : a;
      ctx.globalAlpha = fade * 0.9; ctx.beginPath();
      ctx.arc((p[a] + (p[b] - p[a]) * u) / 10, -(p[a + 1] + (p[b + 1] - p[a + 1]) * u) / 10, 0.5, 0, 6.2832); ctx.fill();
    });
    ctx.globalAlpha = 1;
    W.veh.forEach(function (v, n) {
      var j = i - v[3], m = (v.length - 4) / 3;
      if (j < 0 || j >= m) return;
      var a = 4 + j * 3, b = j + 1 < m ? a + 3 : a;
      var edge = Math.min(1, (j + u) / 1.5, (m - 1 - j - u) / 1.5 + 0.02);          // tracks fade in and out at their ends
      var col = v[0] === 2 ? "#3b82f6" : v[0] === 1 ? "#8b95a5" : CAR[n % CAR.length];
      box((v[a] + (v[b] - v[a]) * u) / 10, (v[a + 1] + (v[b + 1] - v[a + 1]) * u) / 10, lerpAngle(v[a + 2] / 100, v[b + 2] / 100, u),
          Math.max(v[1] / 10, 4.2), Math.max(v[2] / 10, 1.9), col, fade * Math.max(0, edge), col === "#f8fafc" || col === "#cbd5e1" ? "#9aa5b4" : null);
    });
    var pulse = (t * 0.8) % 1;                                                      // the ego car: green, with a ring that spreads
    ctx.globalAlpha = (1 - pulse) * 0.5; ctx.strokeStyle = "#03c75a"; ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.arc(e[0], -e[1], 3 + pulse * 9, 0, 6.2832); ctx.stroke();
    ctx.globalAlpha = 1;
    box(e[0], e[1], e[2], 4.8, 2.05, "#03c75a", 1, "#ffffff");
  }

  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    if (now - last < 30) return;                                // about 30 frames per second
    var dt = Math.min(0.1, (now - last) / 1000); last = now;
    t += dt * SPEED; if (t >= T) t = 0;
    draw();
  }
  function start() { if (!running && !reduce && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  function stop() { running = false; }

  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); else start(); });
  resize(); draw(); start();
})();
