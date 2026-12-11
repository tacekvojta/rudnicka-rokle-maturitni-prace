/**
 * Aktuality: řazení podle data, vyhledávání (i s překlepy) a zvýraznění nalezeného.
 */
(function () {
  var heads = Array.prototype.slice.call(document.querySelectorAll(".an2__m"));
  if (!heads.length) return;
  var parent = heads[0].parentNode;
  var norm = function (s) { return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); };
  var groups = heads.map(function (h) { var l = h.nextElementSibling; return { head: h, list: l, key: l.querySelector("time").getAttribute("datetime").slice(0, 7), label: h.querySelector("span").textContent, yearTxt: h.querySelector("i").textContent }; });
  // pořadí se počítá z data, ne z pořadí v souboru
  groups.sort(function (a, b) { return a.key < b.key ? 1 : -1; });
  var rowsOf = groups.map(function (g) { return Array.prototype.slice.call(g.list.children).sort(function (a, b) { return a.querySelector("time").getAttribute("datetime") < b.querySelector("time").getAttribute("datetime") ? 1 : -1; }); });
  var rows = [];
  groups.forEach(function (g, gi) {
    rowsOf[gi].forEach(function (r) {
      var t = r.querySelector(".ar__t a"), x = r.querySelector(".ar__x");
      r.__t = t; r.__x = x; r.__tt = t.textContent; r.__xx = x.textContent;
      r.__all = norm([r.__tt, r.__xx, r.querySelector(".ar__d").textContent, g.label, g.yearTxt].join(" "));
      r.__words = r.__all.split(/[^a-z0-9.]+/).filter(Boolean);
      rows.push(r);
    });
  });
  var lev = function (a, b) { var m = a.length, n = b.length, d = [], i, j; for (i = 0; i <= m; i++) { d[i] = [i]; } for (j = 1; j <= n; j++) d[0][j] = j; for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; };
  var tokenMatch = function (tok, row) {
    if (row.__all.indexOf(tok) > -1) return true;
    if (tok.length < 4 || /[0-9]/.test(tok)) return false;
    var tol = tok.length >= 7 ? 2 : 1;
    return row.__words.some(function (w) { return Math.abs(w.length - tok.length) <= tol && lev(tok, w.slice(0, tok.length + tol)) <= tol; });
  };
  var esc = function (s) { return s.replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); };
  var mark = function (text, toks) {
    var n = norm(text), hit = new Array(text.length).fill(false);
    toks.forEach(function (t) { var i = n.indexOf(t); while (i > -1) { for (var k = 0; k < t.length; k++) hit[i + k] = true; i = n.indexOf(t, i + t.length); } });
    var out = "", open = false;
    for (var i = 0; i < text.length; i++) { if (hit[i] && !open) { out += "<mark>"; open = true; } if (!hit[i] && open) { out += "</mark>"; open = false; } out += esc(text[i]); }
    return open ? out + "</mark>" : out;
  };
  var empty = document.createElement("div"); empty.className = "an2__empty"; empty.hidden = true;
  empty.innerHTML = "<p>Nic jsme nenašli. Zkuste jiné slovo.</p>";
  parent.appendChild(empty);
  var st = { q: "", sort: "new" };
  var allD = rows.map(function (r) { return r.querySelector("time").getAttribute("datetime"); }).sort();
  var fmtD = function (d) { var p = d.split("-"); return (+p[2]) + ". " + (+p[1]) + ". " + p[0]; };
  var subs = document.querySelectorAll("#anSortMenu button small");
  if (subs.length === 2 && allD.length) { subs[0].textContent = fmtD(allD[allD.length - 1]) + " → " + fmtD(allD[0]); subs[1].textContent = fmtD(allD[0]) + " → " + fmtD(allD[allD.length - 1]); }
  var qEl = document.getElementById("anQ"), count = document.getElementById("anCount"), clear = document.getElementById("anClear");
  var sBtn = document.getElementById("anSortBtn"), sMenu = document.getElementById("anSortMenu");
  var syncUrl = function () {
    var p = new URLSearchParams(); if (st.q.trim()) p.set("q", st.q.trim()); if (st.sort !== "new") p.set("razeni", st.sort);
    var s = p.toString(); history.replaceState(null, "", location.pathname + (s ? "?" + s : ""));
  };
  var render = function () {
    var order = st.sort === "old" ? groups.slice().reverse() : groups.slice();
    var toks = norm(st.q).split(/\s+/).filter(Boolean), shown = 0, first = true;
    order.forEach(function (g) {
      var rs = rowsOf[groups.indexOf(g)].slice(); if (st.sort === "old") rs.reverse();
      var vis = 0;
      rs.forEach(function (r) {
        g.list.appendChild(r);
        var ok = toks.every(function (t) { return tokenMatch(t, r); });
        r.hidden = !ok; if (ok) vis++;
        r.__t.innerHTML = toks.length ? mark(r.__tt, toks) : esc(r.__tt);
        r.__x.innerHTML = toks.length ? mark(r.__xx, toks) : esc(r.__xx);
      });
      shown += vis; g.head.hidden = !vis; g.list.hidden = !vis;
      g.head.classList.toggle("an2__m--next", !first && vis > 0); if (vis) first = false;
      parent.insertBefore(g.head, empty); parent.insertBefore(g.list, empty);
    });
    empty.hidden = shown > 0;
    count.textContent = shown === rows.length ? rows.length + " aktualit" : shown + " z " + rows.length + " aktualit";
    clear.hidden = !st.q.trim();
    sBtn.classList.toggle("is-set", st.sort === "old");
    Array.prototype.forEach.call(sMenu.querySelectorAll("button"), function (b) { var on = b.getAttribute("data-sort") === st.sort; b.classList.toggle("is-on", on); b.setAttribute("aria-checked", on ? "true" : "false"); });
    syncUrl();
  };
  var closeMenu = function () { sMenu.classList.remove("is-open"); sBtn.setAttribute("aria-expanded", "false"); };
  sBtn.addEventListener("click", function (e) { e.stopPropagation(); var open = !sMenu.classList.contains("is-open"); sMenu.classList.toggle("is-open", open); sBtn.setAttribute("aria-expanded", open ? "true" : "false"); });
  sMenu.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; st.sort = b.getAttribute("data-sort"); closeMenu(); render(); });
  document.addEventListener("click", function (e) { if (sMenu.classList.contains("is-open") && !e.target.closest(".an2__sortwrap")) closeMenu(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && sMenu.classList.contains("is-open")) { closeMenu(); sBtn.focus(); } });
  qEl.addEventListener("input", function () { st.q = qEl.value; render(); });
  clear.addEventListener("click", function () { st.q = ""; qEl.value = ""; render(); qEl.focus(); });
  var P = new URLSearchParams(location.search);
  if (P.get("q")) { st.q = P.get("q"); qEl.value = st.q; }
  if (P.get("razeni") === "old") st.sort = "old";
  render();
})();
