/**
 * Detail aktuality: tlačítko „zpět“ vrací tam, odkud čtenář přišel (Start nebo Aktuality).
 */
/* Tlačítka zpět: vrátí tam, odkud čtenář přišel (Start nebo Aktuality) */
(function () {
  var btns = document.querySelectorAll('.js-back'); if (!btns.length) return;
  var u; try { u = new URL(document.referrer); } catch (e) { return; }
  if (u.origin !== location.origin) return;
  var file = u.pathname.replace(/\/+$/, '').split('/').pop();
  var home = (file === '' || file === 'index.html');
  if (!home && file !== 'aktuality.html') return;
  btns.forEach(function (a) {
    a.href = u.pathname + u.search;
    if (home) a.querySelector('span').textContent = 'Zpět na hlavní stránku';
    a.addEventListener('click', function (e) { if (history.length > 1) { e.preventDefault(); history.back(); } });
  });
})();
