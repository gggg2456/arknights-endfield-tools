# -*- coding: utf-8 -*-
import pathlib

p = pathlib.Path("app.js")
s = p.read_text(encoding="utf-8")

# 1) modal list rows -> buttons opening reader
old = """      return '<a class="home-ann-row" href="' + esc(x.url || "#") + '" target="_blank" rel="noopener noreferrer"><span class="home-ann-date">' + esc(x.date || "") + '</span><span class="home-ann-badge ' + (lab === "官网动态" ? "is-news" : "is-notice") + '">' + lab + '</span><b>' + esc(x.title || "") + '</b></a>';"""
new = """      return '<button class="home-ann-row" type="button" data-ann-open="' + esc(game) + '|' + esc(x.id || "") + '"><span class="home-ann-date">' + esc(x.date || "") + '</span><span class="home-ann-badge ' + (lab === "官网动态" ? "is-news" : "is-notice") + '">' + lab + '</span><b>' + esc(x.title || "") + '</b></button>';"""
assert old in s
s = s.replace(old, new, 1)

# 2) home list rows -> buttons opening reader
old2 = """      return '<a class="fz-news-item" href="' + esc(x.url || "#") + '" target="_blank" rel="noopener noreferrer"><span class="fz-news-date">' + esc(x.date || "") + '</span><span class="fz-news-badge ' + (lab === "官网动态" ? "is-news" : "is-notice") + '">' + lab + '</span><b>' + esc(x.title || "") + '</b></a>';"""
new2 = """      return '<button class="fz-news-item" type="button" data-ann-open="' + esc(game) + '|' + esc(x.id || "") + '"><span class="fz-news-date">' + esc(x.date || "") + '</span><span class="fz-news-badge ' + (lab === "官网动态" ? "is-news" : "is-notice") + '">' + lab + '</span><b>' + esc(x.title || "") + '</b></button>';"""
assert old2 in s
s = s.replace(old2, new2, 1)

# 3) reader function inserted before openHomeAnnModal
anchor = "  function openHomeAnnModal(game, filter) {"
reader = r'''  function openAnnouncementReader(game, id, title) {
    var m = document.getElementById("home-ann-modal");
    if (!m) { m = document.createElement("div"); m.id = "home-ann-modal"; m.className = "modal home-ann-modal"; document.body.appendChild(m); }
    m.innerHTML = '<div class="modal-box home-ann-box home-ann-reader"><button class="modal-close" type="button" data-home-ann-close="1">关闭</button><div class="home-ann-reader-bar"><button class="btn-ghost" type="button" data-home-ann-tab="' + game + '|all">← 返回游戏动态专区</button><span class="ark-note">' + (game === "arknights" ? "明日方舟" : "终末地") + ' · 官方公告</span></div><div id="home-ann-article"><div class="ark-card">正在读取公告…</div></div></div>';
    m.hidden = false;
    fetch("/api/bulletin?game=" + encodeURIComponent(game) + "&id=" + encodeURIComponent(id), { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      var box = document.getElementById("home-ann-article"); if (!box) return;
      if (!j || !j.ok || !j.item) { box.innerHTML = '<div class="ark-card">公告读取失败，请稍后重试。</div>'; return; }
      var it = j.item;
      box.innerHTML = '<h1>' + esc(it.title || title || "") + '</h1><div class="home-ann-meta">' + esc(it.date || "") + ' · 游戏动态专区 · 官方原文</div><div class="home-ann-body">' + esc(it.plain || "").replace(/\n/g, "<br>") + '</div>';
    }).catch(function () { var box = document.getElementById("home-ann-article"); if (box) box.innerHTML = '<div class="ark-card">公告读取失败，请稍后重试。</div>'; });
  }
'''
assert anchor in s
s = s.replace(anchor, reader + anchor, 1)

# 4) click handler for data-ann-open
old3 = """    if (t.closest("[data-home-ann-close]")) { var annM = document.getElementById("home-ann-modal"); if (annM) annM.hidden = true; return; }"""
new3 = """    if (t.closest("[data-home-ann-close]")) { var annM = document.getElementById("home-ann-modal"); if (annM) annM.hidden = true; return; }
    var annOpen = t.closest("[data-ann-open]"); if (annOpen) { var ao = String(annOpen.getAttribute("data-ann-open") || "").split("|"); openAnnouncementReader(ao[0], ao.slice(1).join("|"), annOpen.querySelector("b") ? annOpen.querySelector("b").textContent : ""); return; }"""
assert old3 in s
s = s.replace(old3, new3, 1)

# 5) skip cutscene for home news
old4 = """      if (gv === "news" && typeof renderEndfieldNewsView === "function") { switchView("news", renderEndfieldNewsView, "news"); return; }"""
new4 = """      if (gv === "news" && typeof renderEndfieldNewsView === "function") { window.__EF_PAGE_ANIM_BYPASS__ = true; try { switchView("news", renderEndfieldNewsView, "news"); } finally { window.__EF_PAGE_ANIM_BYPASS__ = false; } return; }"""
assert old4 in s
s = s.replace(old4, new4, 1)

p.write_text(s, encoding="utf-8")
print("announcement reader + no-cutscene added")
