/**
 * Kontakt: celý řádek kontaktu (i ikona) vyvolá hovor nebo e-mail.
 */
/* celý řádek kontaktu (i ikona) vyvolá hovor / e-mail */
Array.prototype.forEach.call(document.querySelectorAll(".kt2__r"), function (li) {
  var a = li.querySelector("a[href]");
  if (!a) return;
  li.addEventListener("click", function (e) { if (e.target.closest("a")) return; window.location.href = a.getAttribute("href"); });
});
