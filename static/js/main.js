/* Seoul Drive Model - project page. No dependencies.
   - videos play on their own while they are on screen (no controls)
   - galleries: one sample visible at a time, chosen with the thumbnail tabs
   - variant switch: two videos of one sample (with / without client agents), kept at the same time point
   - contents list: marks the section in view; related-projects menu */
(function () {
  "use strict";
  document.documentElement.classList.add("js");
  /* 11-24: a fresh load or a reload always opens at the demo (top), not where the browser last was */
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  if (location.hash) {                       // a reload keeps e.g. #traffic from a nav click: drop it, always start at the demo
    try { history.replaceState(null, "", location.pathname + location.search); } catch (err) {}
  }
  var moved = false;                         // 12-08: the viewer scrolled / pressed a key: never pull the page back up
  ["wheel", "touchstart", "keydown", "mousedown"].forEach(function (ev) { window.addEventListener(ev, function () { moved = true; }, { passive: true, once: true }); });
  function toTop() { if (!moved) window.scrollTo(0, 0); }
  toTop();
  document.addEventListener("DOMContentLoaded", toTop);
  window.addEventListener("load", function () { toTop(); setTimeout(toTop, 50); setTimeout(toTop, 300); });
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var onScreen = new WeakMap();

  function shown(v) { return !v.closest("[hidden]"); }   // video is in the visible sample and is the chosen variant
  function update(v) {                      // every video plays by itself while it is on screen, and stops when it is not
    if (!v.hasAttribute("data-loop")) return;
    if (onScreen.get(v) && shown(v) && !reduce) {
      var p = v.play();
      if (p && p.catch) p.catch(function () {});
    } else if (!v.paused) {
      v.pause();
    }
  }

  var loops = Array.prototype.slice.call(document.querySelectorAll("video[data-loop]"));
  var RATE = 1.5;                            // 11-24: every video starts at 1.5x (the controls can still change it)
  Array.prototype.forEach.call(document.querySelectorAll("video:not([data-rate1])"), function (v) {   // the overview film (#demo) keeps 1x
    v.defaultPlaybackRate = RATE; v.playbackRate = RATE;
    v.addEventListener("loadedmetadata", function () { if (v.playbackRate === 1) v.playbackRate = RATE; });
  });
  loops.forEach(function (v) { v.muted = true; v.loop = true; v.playsInline = true; });
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { onScreen.set(e.target, e.isIntersecting && e.intersectionRatio >= 0.2); update(e.target); });
    }, { threshold: [0, 0.2, 0.5] });
    loops.forEach(function (v) { io.observe(v); });
  }

  /* ---- galleries */
  Array.prototype.forEach.call(document.querySelectorAll("[data-gallery]"), function (g) {
    var tabs = Array.prototype.slice.call(g.querySelectorAll('[role="tab"]'));
    var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute("aria-controls")); });
    function select(i, focus, user) {
      tabs.forEach(function (t, k) {
        var on = k === i;
        t.setAttribute("aria-selected", on ? "true" : "false"); t.tabIndex = on ? 0 : -1;
        panels[k].hidden = !on;
        Array.prototype.forEach.call(panels[k].querySelectorAll("video"), function (v) {
          if (on) { try { v.currentTime = 0; } catch (err) {} }
          update(v);
        });
      });
      if (focus) tabs[i].focus();
      if (user && tabs[i].scrollIntoView) tabs[i].scrollIntoView({ block: "nearest", inline: "nearest" });   // 11-24: never on load (it scrolled the page down)
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { select(i, false, true); });
      t.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight") { e.preventDefault(); select((i + 1) % tabs.length, true, true); }
        if (e.key === "ArrowLeft") { e.preventDefault(); select((i + tabs.length - 1) % tabs.length, true, true); }
      });
    });
    select(0, false);
  });

  /* ---- variant switch */
  Array.prototype.forEach.call(document.querySelectorAll("[data-variants]"), function (box) {
    var scope = box.closest(".sample");
    var buttons = Array.prototype.slice.call(box.querySelectorAll("button"));
    function pick(name) {
      var cur = scope.querySelector(".frame[data-variant]:not([hidden]) video");
      var t = cur ? cur.currentTime : 0;
      buttons.forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-variant") === name ? "true" : "false"); });
      Array.prototype.forEach.call(scope.querySelectorAll("[data-variant]:not(button)"), function (el) {
        el.hidden = el.getAttribute("data-variant") !== name;
      });
      Array.prototype.forEach.call(scope.querySelectorAll(".frame[data-variant] video"), function (v) {
        if (shown(v)) { try { v.currentTime = t; } catch (err) {} }
        update(v);
      });
    }
    buttons.forEach(function (b) { b.addEventListener("click", function () { pick(b.getAttribute("data-variant")); }); });
  });

  /* ---- contents list (.toc): at the left of the page on wide windows, a bar at the top on narrow ones (style.css).
     The item of the section in view is marked. */
  var toc = document.querySelector(".toc");
  var links = Array.prototype.slice.call(toc.querySelectorAll("a"));
  var targets = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
  var tops = [], vh = 0, tb = 0, queued = false, cur = -1;
  function scrollPos() { return window.pageYOffset || document.documentElement.scrollTop || 0; }
  function paint() {
    queued = false;
    var y = scrollPos(), on = 0;
    tops.forEach(function (t, i) { if (t - tb <= y + vh * 0.4) on = i; });
    if (on === cur) return;
    cur = on;
    links.forEach(function (a, i) {
      a.classList.toggle("on", i === on);
      if (i === on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
    var a = links[on];
    if (tb) {                                                     // the bar: keep the current item in sight
      var x = a.offsetLeft - (toc.clientWidth - a.offsetWidth) / 2;
      if (toc.scrollTo) toc.scrollTo({ left: x, behavior: reduce ? "auto" : "smooth" }); else toc.scrollLeft = x;
    } else {                                                      // the list at the left: the glow on its line moves to the current item
      toc.style.setProperty("--at", (a.offsetTop + a.offsetHeight / 2 - 36) + "px");
      toc.style.setProperty("--glow", "1");
    }
  }
  function layout() {
    vh = window.innerHeight;
    tb = getComputedStyle(toc).position === "sticky" ? toc.offsetHeight : 0;   // height of the bar; 0 when the list is at the left
    var y = scrollPos();
    tops = targets.map(function (t, i) { return !t || i === 0 ? 0 : t.getBoundingClientRect().top + y; });
    cur = -1; paint();
  }
  window.addEventListener("scroll", function () { if (!queued) { queued = true; requestAnimationFrame(paint); } }, { passive: true });
  window.addEventListener("resize", layout);
  window.addEventListener("load", layout);
  if ("ResizeObserver" in window) {                               // a gallery tab changes the height of its section
    var rz = new ResizeObserver(layout);
    Array.prototype.forEach.call(document.querySelectorAll("main > header, main > section, .sheet > section"), function (el) { rz.observe(el); });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  layout();

  /* links inside the page: the section goes to the top of the window (below the bar, if there is one) */
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute("href").slice(1), el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    var y = id === "top" ? 0 : el.getBoundingClientRect().top + scrollPos() - tb;
    window.scrollTo({ top: Math.max(0, y), behavior: reduce ? "auto" : "smooth" });
  });

  /* ---- a click on a video enlarges it by 50%, where it is (the frame is scaled about its own centre; it stays in the page, so nothing
     else moves and the video keeps playing). A click anywhere, Escape, any scrolling or resizing puts it back. */
  var ZOOM = 1.5;
  var dim = document.createElement("div"), zoomed = null, zoomY = 0;
  dim.className = "zoomdim"; document.body.appendChild(dim);
  function unzoom() {
    if (!zoomed) return;
    var f = zoomed; zoomed = null;
    f.classList.remove("zoomed"); f.classList.add("unzooming"); f.style.transform = "";
    dim.classList.remove("on");
    setTimeout(function () { f.classList.remove("unzooming"); }, reduce ? 0 : 300);   // stays on top until it is back in place
  }
  function zoom(f) {
    var r = f.getBoundingClientRect(), W = document.documentElement.clientWidth, H = window.innerHeight;
    var k = Math.min(ZOOM, (W - 16) / r.width, (H - 16) / r.height);   // never wider or taller than the window
    if (k < 1.04) return;                                         // no room to grow (a phone)
    var cx = r.left + r.width / 2, half = r.width * k / 2, cy = r.top + r.height / 2, halfY = r.height * k / 2;
    var dx = Math.max(8 + half - cx, Math.min(0, W - 8 - half - cx));     // moved only as far as needed to stay inside the window
    var dy = Math.max(8 + halfY - cy, Math.min(0, H - 8 - halfY - cy));
    zoomed = f; zoomY = scrollPos();
    f.classList.remove("unzooming"); f.classList.add("zoomed");
    f.style.transform = "translate(" + dx.toFixed(1) + "px, " + dy.toFixed(1) + "px) scale(" + k.toFixed(4) + ")";
    dim.classList.add("on");
  }
  document.addEventListener("click", function (e) {
    if (zoomed) { unzoom(); return; }
    var f = e.target.closest && e.target.closest(".frame");
    if (f && f.querySelector("video")) zoom(f);
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") unzoom(); });
  window.addEventListener("scroll", function () { if (zoomed && Math.abs(scrollPos() - zoomY) > 1) unzoom(); }, { passive: true });
  window.addEventListener("wheel", function () { if (zoomed) unzoom(); }, { passive: true });   // at once, before the page has moved
  window.addEventListener("resize", unzoom);

  /* ---- wide tables scroll sideways inside their box: fade the right edge while there are more columns that way */
  Array.prototype.forEach.call(document.querySelectorAll(".tscroll"), function (w) {
    var more = function () { w.classList.toggle("more", w.scrollWidth - w.clientWidth - w.scrollLeft > 4); };
    w.addEventListener("scroll", more, { passive: true });
    window.addEventListener("resize", more); window.addEventListener("load", more);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(more);
    more();
  });

  /* ---- related projects: a menu that opens on a click and closes on a click elsewhere or Escape */
  var rel = document.querySelector(".related");
  if (rel) {
    var relBtn = rel.querySelector(".relbtn"), relMenu = rel.querySelector(".relmenu");
    var setOpen = function (o) { relMenu.hidden = !o; relBtn.setAttribute("aria-expanded", o ? "true" : "false"); };
    relBtn.addEventListener("click", function () { setOpen(relMenu.hidden); });
    document.addEventListener("click", function (e) { if (!rel.contains(e.target)) setOpen(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !relMenu.hidden) { setOpen(false); relBtn.focus(); } });
  }
})();
