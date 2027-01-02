# -*- coding: utf-8 -*-
import pathlib

# ---------- app.js ----------
p = pathlib.Path("app.js")
s = p.read_text(encoding="utf-8")

# shared game news page before openHomeAnnModal
anchor = "  function openHomeAnnModal(game, filter) {"
shared = r'''  window.__EF_RENDER_GAME_NEWS__ = function (game, rootId, selectedId) {
    var root = document.getElementById(rootId); if (!root) return;
    var isArk = game === "arknights";
    var D = window.__HOME_ANNOUNCEMENTS__ || {};
    var items = (((D[game] || {}).items) || []).slice().sort(function (a, b) { return Number(b.ts || 0) - Number(a.ts || 0); });
    var cur = selectedId || (items[0] && items[0].id) || "";
    var listHtml = items.map(function (x) {
      var lab = homeAnnLabel(isArk, x.tab);
      return '<button class="gn-item' + (String(x.id) === String(cur) ? " is-active" : "") + ' ' + (lab === "官网动态" ? "is-news" : "is-notice") + '" type="button" data-gn-select="' + esc(game) + '|' + esc(x.id) + '|' + esc(rootId) + '"><span class="fz-news-line"><span class="fz-news-date">' + esc(x.date || "") + '</span><span class="fz-news-badge ' + (lab === "官网动态" ? "is-news" : "is-notice") + '">' + lab + '</span></span><b>' + esc(x.title || "") + '</b></button>';
    }).join("");
    root.innerHTML = '<div class="ark-head"><h2>游戏动态</h2><span class="arch-en">' + (isArk ? "ARKNIGHTS · NEWS" : "ENDFIELD · NEWS") + '</span></div>' +
      '<p class="plan-note">' + (isArk ? "明日方舟" : "终末地") + '官方公告与官网动态：左侧为时间轴列表，右侧为站内公告全文；数据自动同步官方公告接口。</p>' +
      '<div class="gn-layout"><div class="gn-list">' + listHtml + '</div><div class="gn-article" id="' + esc(rootId) + '-article"><div class="ark-card">正在读取公告…</div></div></div>';
    if (!cur) { var box = document.getElementById(rootId + "-article"); if (box) box.innerHTML = '<div class="ark-card">暂无公告</div>'; return; }
    fetch("/api/bulletin?game=" + encodeURIComponent(game) + "&id=" + encodeURIComponent(cur), { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      var box = document.getElementById(rootId + "-article"); if (!box) return;
      if (!j || !j.ok || !j.item) { box.innerHTML = '<div class="ark-card">公告读取失败，请稍后重试。</div>'; return; }
      var it = j.item;
      box.innerHTML = '<article class="gn-body"><h1>' + esc(it.title || "") + '</h1><div class="home-ann-meta">' + esc(it.date || "") + ' · 官方公告</div><div class="home-ann-body">' + esc(it.plain || "").replace(/\n/g, "<br>") + '</div></article>';
    }).catch(function () { var box = document.getElementById(rootId + "-article"); if (box) box.innerHTML = '<div class="ark-card">公告读取失败，请稍后重试。</div>'; });
  };
  window.__EF_OPEN_GAME_NEWS__ = function (game, id) {
    window.__EF_GAME_NEWS_SELECTED__ = id || "";
    if (game === "arknights") {
      if (window.__ARK_APP__ && window.__ARK_APP__.show) { window.__ARK_APP__.show("gamenews"); if (window.__ARK_APP__.render) window.__ARK_APP__.render(); }
      return;
    }
    var oldBypass = window.__EF_PAGE_ANIM_BYPASS__;
    window.__EF_PAGE_ANIM_BYPASS__ = true;
    try { switchView("news", function () { window.__EF_RENDER_GAME_NEWS__("endfield", "news-root", window.__EF_GAME_NEWS_SELECTED__); }, "news"); }
    finally { window.__EF_PAGE_ANIM_BYPASS__ = oldBypass; }
  };
'''
assert anchor in s
s = s.replace(anchor, shared + anchor, 1)

# replace Endfield news view
start = s.index("  function renderEndfieldNewsView() {")
end = s.index("  var efStoryTab = \"chapters\";", start)
newfn = '''  function renderEndfieldNewsView() {
    if (typeof window.__EF_RENDER_GAME_NEWS__ === "function") window.__EF_RENDER_GAME_NEWS__("endfield", "news-root", window.__EF_GAME_NEWS_SELECTED__ || "");
  }
'''
s = s[:start] + newfn + s[end:]

# data-ann-open -> navigate to game news page
old = """    var annOpen = t.closest("[data-ann-open]"); if (annOpen) { var ao = String(annOpen.getAttribute("data-ann-open") || "").split("|"); openAnnouncementReader(ao[0], ao.slice(1).join("|"), annOpen.querySelector("b") ? annOpen.querySelector("b").textContent : ""); return; }"""
new = """    var annOpen = t.closest("[data-ann-open]"); if (annOpen) { var ao = String(annOpen.getAttribute("data-ann-open") || "").split("|"); if (typeof window.__EF_OPEN_GAME_NEWS__ === "function") window.__EF_OPEN_GAME_NEWS__(ao[0], ao.slice(1).join("|")); return; }
    var gnSel = t.closest("[data-gn-select]"); if (gnSel) { var gp = String(gnSel.getAttribute("data-gn-select") || "").split("|"); window.__EF_RENDER_GAME_NEWS__(gp[0], gp[2] || "news-root", gp[1]); return; }"""
assert old in s
s = s.replace(old, new, 1)

# skip cutscene for news view
old2 = """    if (!window.__EF_PAGE_ANIM_BYPASS__ && next !== state.view && typeof window.__EF_PLAY_PAGE_CUTSCENE__ === "function") {"""
new2 = """    if (!window.__EF_PAGE_ANIM_BYPASS__ && next !== state.view && next !== "news" && typeof window.__EF_PLAY_PAGE_CUTSCENE__ === "function") {"""
assert old2 in s
s = s.replace(old2, new2, 1)
p.write_text(s, encoding="utf-8")

# ---------- arknights.js ----------
p = pathlib.Path("arknights.js")
s = p.read_text(encoding="utf-8")
s = s.replace('["video", "影片"], ["skland", "森空岛同步"]', '["video", "影片"], ["gamenews", "游戏动态"], ["skland", "森空岛同步"]', 1)
# add R.gamenews before R.video
marker = "  R.video = function () {"
gamenews = """  R.gamenews = function () { return '<div id="ark-gamenews-root"></div>'; };
"""
s = s.replace(marker, gamenews + marker, 1)
# render hook
old_r = """    try { root.innerHTML = (R[id] || function () { return ""; })(); } catch (e) { root.innerHTML = '<div class="ark-err">渲染出错：' + esc(e.message || e) + '</div>'; }"""
new_r = old_r + """
    if (id === "gamenews" && typeof window.__EF_RENDER_GAME_NEWS__ === "function") window.__EF_RENDER_GAME_NEWS__("arknights", "ark-gamenews-root", window.__EF_GAME_NEWS_SELECTED__ || "");"""
assert old_r in s
s = s.replace(old_r, new_r, 1)
# no cutscene for gamenews nav (if any) / data-ark-view
old_click = """    if (av) { var _avv = av.getAttribute("data-ark-view"); if (_avv !== A.view && typeof window.__EF_PLAY_PAGE_CUTSCENE__ === "function") { window.__EF_PLAY_PAGE_CUTSCENE__("arknights", _avv, function () { A.view = _avv; showAll(); }); return; } A.view = _avv; showAll(); return; }"""
new_click = """    if (av) { var _avv = av.getAttribute("data-ark-view"); if (_avv !== A.view && _avv !== "gamenews" && typeof window.__EF_PLAY_PAGE_CUTSCENE__ === "function") { window.__EF_PLAY_PAGE_CUTSCENE__("arknights", _avv, function () { A.view = _avv; showAll(); }); return; } A.view = _avv; showAll(); return; }"""
assert old_click in s
s = s.replace(old_click, new_click, 1)
p.write_text(s, encoding="utf-8")
print("game news page + navigation patched")
