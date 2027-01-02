# -*- coding: utf-8 -*-
import pathlib

p = pathlib.Path("app.js")
s = p.read_text(encoding="utf-8")

# save promo card for refresh
old_promo = """    var news = [];"""
new_promo = """    try { window.__EF_HOME_PROMO_CARD__ = window.__EF_HOME_PROMO_CARD__ || {}; window.__EF_HOME_PROMO_CARD__[isArk ? "arknights" : "endfield"] = promoCard; } catch (e) {}
    var news = [];"""
assert old_promo in s
s = s.replace(old_promo, new_promo, 1)

# helpers before homeNewsSectionHTML
helpers = r'''  function homeAnnLabel(isArk, tab) {
    var t = String(tab || "");
    if (isArk) return t === "1" ? "官网动态" : "游戏公告";
    return t === "news" ? "官网动态" : "游戏公告";
  }
  function homeAnnRenderList(game, filter) {
    var D = window.__HOME_ANNOUNCEMENTS__ || {};
    var items = (((D[game] || {}).items) || []).slice().sort(function (a, b) { return Number(b.ts || 0) - Number(a.ts || 0); });
    if (filter && filter !== "all") items = items.filter(function (x) { return homeAnnLabel(game === "arknights", x.tab) === filter; });
    return items.map(function (x) {
      var lab = homeAnnLabel(game === "arknights", x.tab);
      return '<a class="home-ann-row" href="' + esc(x.url || "#") + '" target="_blank" rel="noopener noreferrer"><span class="home-ann-date">' + esc(x.date || "") + '</span><span class="home-ann-badge ' + (lab === "官网动态" ? "is-news" : "is-notice") + '">' + lab + '</span><b>' + esc(x.title || "") + '</b></a>';
    }).join("") || '<div class="ark-note">暂无公告</div>';
  }
  function openHomeAnnModal(game, filter) {
    var m = document.getElementById("home-ann-modal");
    if (!m) { m = document.createElement("div"); m.id = "home-ann-modal"; m.className = "modal home-ann-modal"; document.body.appendChild(m); }
    var f = filter || "all";
    m.innerHTML = '<div class="modal-box home-ann-box"><button class="modal-close" type="button" data-home-ann-close="1">关闭</button>' +
      '<div class="home-ann-head"><h3>全部动态 · ' + (game === "arknights" ? "明日方舟" : "终末地") + '</h3><span class="ark-note">官网动态与游戏公告实时同步</span></div>' +
      '<div class="home-ann-tabs"><button class="btn-ghost' + (f === "all" ? " is-active" : "") + '" type="button" data-home-ann-tab="' + game + '|all">全部</button><button class="btn-ghost' + (f === "官网动态" ? " is-active" : "") + '" type="button" data-home-ann-tab="' + game + '|官网动态">官网动态</button><button class="btn-ghost' + (f === "游戏公告" ? " is-active" : "") + '" type="button" data-home-ann-tab="' + game + '|游戏公告">游戏公告</button></div>' +
      '<div class="home-ann-list">' + homeAnnRenderList(game, f) + '</div></div>';
    m.hidden = false;
  }
  function refreshHomeAnnouncementsSection() {
    ["endfield", "arknights"].forEach(function (game) {
      var isArk = game === "arknights";
      var root = document.getElementById(isArk ? "view-ark-home" : "view-home"); if (!root) return;
      var sec = root.querySelector(".fz-news-section"); if (!sec) return;
      var promo = window.__EF_HOME_PROMO_CARD__ && window.__EF_HOME_PROMO_CARD__[game];
      if (!promo) return;
      var wrap = document.createElement("div"); wrap.innerHTML = homeNewsSectionHTML(isArk, promo, "");
      if (wrap.firstElementChild) sec.replaceWith(wrap.firstElementChild);
    });
  }
  window.__EF_HOME_STATE__ = function () { return { game: (typeof currentGame !== "undefined" ? currentGame : "endfield"), view: (typeof state !== "undefined" ? state.view : "") }; };
  function loadHomeAnnouncements(game) {
    var url = "/api/bulletin?game=" + encodeURIComponent(game);
    return fetch(url, { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.ok || !Array.isArray(j.items) || !j.items.length) return;
      window.__HOME_ANNOUNCEMENTS__ = window.__HOME_ANNOUNCEMENTS__ || {};
      window.__HOME_ANNOUNCEMENTS__[game] = { items: j.items };
      refreshHomeAnnouncementsSection();
      var m = document.getElementById("home-ann-modal");
      if (m && !m.hidden) { var active = m.querySelector(".home-ann-tabs .is-active"); var f = active ? active.getAttribute("data-home-ann-tab").split("|")[1] : "all"; openHomeAnnModal(game, f); }
    }).catch(function () {});
  }
  function bootHomeAnnouncements() {
    loadHomeAnnouncements("endfield");
    loadHomeAnnouncements("arknights");
    setInterval(function () { loadHomeAnnouncements("endfield"); loadHomeAnnouncements("arknights"); }, 180000);
  }
'''
anchor = "  function homeNewsSectionHTML(isArk, promoCard, attrView) {"
assert anchor in s
s = s.replace(anchor, helpers + anchor, 1)

# update homeNewsSectionHTML
start = s.index("  function homeNewsSectionHTML(isArk, promoCard, attrView) {")
end = s.index("  function wikiHomeHTML(", start)
newfn = r'''  function homeNewsSectionHTML(isArk, promoCard, attrView) {
    var game = isArk ? "arknights" : "endfield";
    var D = window.__HOME_ANNOUNCEMENTS__ || {};
    var items = (((D[game] || {}).items) || []).slice();
    items.sort(function (a, b) { return Number(b.ts || 0) - Number(a.ts || 0); });
    var listHtml = items.slice(0, 8).map(function (x) {
      var lab = homeAnnLabel(isArk, x.tab);
      return '<a class="fz-news-item" href="' + esc(x.url || "#") + '" target="_blank" rel="noopener noreferrer"><span class="fz-news-date">' + esc(x.date || "") + '</span><span class="fz-news-badge ' + (lab === "官网动态" ? "is-news" : "is-notice") + '">' + lab + '</span><b>' + esc(x.title || "") + '</b></a>';
    }).join("");
    var featureHtml = promoCard ? '<div class="fz-news-feature-slot">' + promoCard.replace('<h3>游戏动态 <small>GAME NEWS</small></h3>', "") + '</div>' : "";
    return '<section class="fz-section fz-news-section"><div class="fz-news-head"><div class="fz-news-title"><i></i><h2>游戏动态 <small>GAME NEWS</small></h2></div><button class="fz-news-all" type="button" data-home-ann-all="' + game + '">全部动态 <span>▾</span></button></div>' +
      '<div class="fz-news-grid">' + featureHtml + '<div class="fz-news-list">' + (listHtml || '<div class="ark-note">暂无官方公告</div>') + '</div></div></section>';
  }
'''
s = s[:start] + newfn + s[end:]

# click handlers
old_h = """    if (t.closest("[data-settings-open]")) { openSettingsModal(); return; }"""
new_h = """    if (t.closest("[data-settings-open]")) { openSettingsModal(); return; }
    var annAll = t.closest("[data-home-ann-all]"); if (annAll) { openHomeAnnModal(annAll.getAttribute("data-home-ann-all"), "all"); return; }
    var annTab = t.closest("[data-home-ann-tab]"); if (annTab) { var at = String(annTab.getAttribute("data-home-ann-tab") || "all|all").split("|"); openHomeAnnModal(at[0], at[1]); return; }
    if (t.closest("[data-home-ann-close]")) { var annM = document.getElementById("home-ann-modal"); if (annM) annM.hidden = true; return; }"""
assert old_h in s
s = s.replace(old_h, new_h, 1)

# boot call
s = s.replace("  sklandRestoreProfile();\n  boot();", "  sklandRestoreProfile();\n  boot();\n  setTimeout(function () { try { bootHomeAnnouncements(); } catch (e) {} }, 900);", 1)

p.write_text(s, encoding="utf-8")
print("home announcements timeline + modal + live refresh added")
