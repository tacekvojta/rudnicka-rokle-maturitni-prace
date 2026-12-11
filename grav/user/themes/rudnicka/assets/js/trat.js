/**
 * O trati: rozbalování dlouhých textů na mobilu a fotogalerie s přepínáním.
 */
/* mobil: dlouhé texty sbalené na první odstavec, tlačítko Více je rozbalí */
Array.prototype.forEach.call(document.querySelectorAll(".more"), function (b) {
  b.addEventListener("click", function () {
    var box = b.parentNode, open = box.classList.toggle("is-open");
    b.setAttribute("aria-expanded", open); b.firstChild.textContent = open ? "Méně" : "Více";
    /* po sbalení vrátit pohled na začátek textu, ať stránka neskočí dolů */
    if (!open) window.scrollTo(0, Math.max(0, box.getBoundingClientRect().top + window.pageYOffset - 110));
  });
});
(function () {
  var root = document.getElementById("sl"), track = document.getElementById("slTrack"), dots = document.getElementById("slDots"), nEl = document.getElementById("slN");
  if (!root) return;
  var slides = Array.prototype.slice.call(track.children), n = slides.length, cur = 0, x0 = null;
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  /* lišta: jeden pruh na fotku, aktivní se plní a po naplnění přepne na další */
  for (var j = 0; j < n; j++) { (function (k) { var s = document.createElement("i"); s.appendChild(document.createElement("b")); s.addEventListener("click", function () { show(k); }); dots.appendChild(s); })(j); }
  var paint = function () {
    for (var j = 0; j < n; j++) dots.children[j].className = "";
    void dots.offsetWidth;
    for (var k = 0; k < n; k++) dots.children[k].className = k < cur ? "is-done" : (k === cur ? "is-on" : "");
    nEl.textContent = "0" + (cur + 1); if (!calm) { nEl.classList.remove("roll"); void nEl.offsetWidth; nEl.classList.add("roll"); }
  };
  var show = function (i) {
    i = (i + n) % n;
    if (i === cur) { paint(); return; }
    slides[cur].classList.remove("is-on");
    slides[i].classList.add("is-on");
    cur = i; paint();
  };
  dots.addEventListener("animationend", function (e) { if (e.target.parentNode === dots.children[cur]) show(cur + 1); });
  document.getElementById("slPrev").addEventListener("click", function () { show(cur - 1); });
  document.getElementById("slNext").addEventListener("click", function () { show(cur + 1); });
  root.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") show(cur + 1); if (e.key === "ArrowLeft") show(cur - 1); });
  root.addEventListener("pointerdown", function (e) { if (e.target.closest("button,i")) return; x0 = e.clientX; });
  root.addEventListener("pointerup", function (e) { if (x0 === null) return; var dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) show(dx < 0 ? cur + 1 : cur - 1); });
  if (calm) root.classList.add("is-calm");
  /* předdekódovat všechny fotky, aby přepnutí nikdy nezdrželo animaci lišty */
  slides.forEach(function (s) { var im = s.querySelector("img"); if (im) { im.loading = "eager"; if (im.decode) im.decode().catch(function () {}); } });
  slides[0].classList.add("is-on"); paint();
})();
