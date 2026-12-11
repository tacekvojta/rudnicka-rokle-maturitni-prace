/**
 * Start: video v úvodu (menší soubor na mobilu, start hned) a najíždění karet při scrollu.
 */
(function () {
  var v = document.getElementById("heroVideo");
  var small = window.innerWidth <= 640;
  v.poster = small ? v.dataset.posterM : v.dataset.poster;
  /* AV1: stejná kvalita při zhruba poloviční velikosti; kdo ho neumí, dostane H.264 */
  var av1 = v.canPlayType && v.canPlayType('video/mp4; codecs="av01.0.08M.08"') === "probably";
  var src = small ? v.dataset.srcM : v.dataset.src;
  v.src = av1 ? src.replace(/\.mp4$/, "-av1.mp4") : src;
  v.muted = true; v.defaultMuted = true;
  var go = function () { var p = v.play(); if (p && p.catch) p.catch(function () {}); };
  go();
  v.addEventListener("loadeddata", go);
  v.addEventListener("canplay", go);
  /* kdyby prohlížeč automatické přehrání zablokoval (spořič dat, nízká spotřeba), spustí se při první interakci */
  ["pointerdown", "touchstart", "keydown", "scroll", "click"].forEach(function (ev) {
    window.addEventListener(ev, function once() { if (v.paused) go(); else window.removeEventListener(ev, once); }, { passive: true });
  });
  document.addEventListener("visibilitychange", function () { if (!document.hidden && v.paused) go(); });
})();

// Karty najíždějí, když se objeví na obrazovce
document.addEventListener('DOMContentLoaded', () => {
  const reveals = Array.from(document.querySelectorAll('.reveal'));
  if (!reveals.length) return;
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-static'));
  }
});
