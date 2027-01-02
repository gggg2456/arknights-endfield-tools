# -*- coding: utf-8 -*-
import pathlib, re

p = pathlib.Path("app.js")
s = p.read_text(encoding="utf-8")

# zhClean helper before homeAnnLabel
anchor = "  function homeAnnLabel(isArk, tab) {"
helper = r'''  function zhClean(t) {
    t = String(t == null ? "" : t);
    return t.replace(/https?:\/\/\S+/g, "").replace(/<[^>]+>/g, "").replace(/`[^`]*`/g, "")
      .replace(/SideStory/gi, "支线故事").replace(/EPOQUE/gi, "时代")
      .replace(/DualSense®?/gi, "手柄").replace(/DUALSHOCK®?\s*\d*/gi, "手柄")
      .replace(/iPhone/gi, "手机").replace(/RTGI/g, "光线追踪全局光照").replace(/WSRC/g, "世界空间光照缓存")
      .replace(/Bindless/gi, "无绑定").replace(/RTX\s*\d*/gi, "显卡").replace(/UTC\+?8?/g, "协调世界时")
      .replace(/\b[A-Za-z][A-Za-z0-9_.+-]*\b/g, "")
      .replace(/[ \t]{2,}/g, " ").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  }
'''
assert anchor in s
s = s.replace(anchor, helper + anchor, 1)

# apply to rendered announcement titles/body
s = s.replace("""'"><b>' + esc(x.title || "") + '</b></button>'""", """'"><b>' + esc(zhClean(x.title || "")) + '</b></button>'""")
s = s.replace("""<b>' + esc(x.title || "") + '</b></button>'""", """<b>' + esc(zhClean(x.title || "")) + '</b></button>'""")
s = s.replace("""'<b>' + esc(x.title || "") + '</b></a>'""", """'<b>' + esc(zhClean(x.title || "")) + '</b></a>'""")
# game news page list & article
s = s.replace("""esc(x.title || "") + '</b></button>'""", """esc(zhClean(x.title || "")) + '</b></button>'""")
s = s.replace("""box.innerHTML = '<article class="gn-body"><h1>' + esc(it.title || "") + '</h1><div class="home-ann-meta">' + esc(it.date || "") + ' · 官方公告</div><div class="home-ann-body">' + esc(it.plain || "").replace(/\\n/g, "<br>") + '</div></article>';""", """box.innerHTML = '<article class="gn-body"><h1>' + esc(zhClean(it.title || "")) + '</h1><div class="home-ann-meta">' + esc(it.date || "") + ' · 官方公告</div><div class="home-ann-body">' + esc(zhClean(it.plain || "")).replace(/\\n/g, "<br>") + '</div></article>';""")
# reader modal if used
s = s.replace("""box.innerHTML = '<h1>' + esc(it.title || title || "") + '</h1><div class="home-ann-meta">' + esc(it.date || "") + ' · 游戏动态专区 · 官方原文</div><div class="home-ann-body">' + esc(it.plain || "").replace(/\\n/g, "<br>") + '</div>';""", """box.innerHTML = '<h1>' + esc(zhClean(it.title || title || "")) + '</h1><div class="home-ann-meta">' + esc(it.date || "") + ' · 游戏动态专区 · 官方原文</div><div class="home-ann-body">' + esc(zhClean(it.plain || "")).replace(/\\n/g, "<br>") + '</div>';""")
# remove English subtitle in game news page
s = s.replace("""<span class="arch-en">' + (isArk ? "ARKNIGHTS · NEWS" : "ENDFIELD · NEWS") + '</span>""", """<span class="arch-en">官方公告</span>""", 1)

# lazy load hero models after boot
old_boot = """  setTimeout(function () { try { bootHomeAnnouncements(); } catch (e) {} }, 900);"""
new_boot = """  setTimeout(function () { try { bootHomeAnnouncements(); } catch (e) {} }, 900);
  setTimeout(function () { try { if (window.__EF_LOAD_DATA__ && !window.__EF_HERO_MODELS__) window.__EF_LOAD_DATA__("hero-models-data.js", function () { try { document.querySelectorAll(".fz-hero-canvas").forEach(function (c) { c.__bound = false; }); if (typeof window.__EF_SETUP_HERO__ === "function") window.__EF_SETUP_HERO__(); } catch (e) {} }); } catch (e) {} }, 700);"""
assert old_boot in s
s = s.replace(old_boot, new_boot, 1)

p.write_text(s, encoding="utf-8")
print("zhClean, lazy hero, English labels patched")

# ---------- index loader: remove eager video data + hero models; add preconnect ----------
p = pathlib.Path("index.html")
s = p.read_text(encoding="utf-8")
s = s.replace('["hero-models-data.js",0],', '', 1)
s = s.replace('["ark-skill-atlas-data.js",0],["ark-video-data.js",0],["app.js",1]', '["ark-skill-atlas-data.js",0],["app.js",1]', 1)
if 'rel="preconnect" href="https://media.prts.wiki"' not in s:
    s = s.replace('<head>', '<head>\n<link rel="preconnect" href="https://media.prts.wiki">\n<link rel="preconnect" href="https://web.hycdn.cn">\n<link rel="dns-prefetch" href="https://i0.hdslb.com">', 1)
p.write_text(s, encoding="utf-8")
print("loader optimized, preconnect added")

# ---------- arknights.js: lazy video data + pagination ----------
p = pathlib.Path("arknights.js")
s = p.read_text(encoding="utf-8")
s = s.replace("var arkVideoTab = \"ops\", arkVideoQ = \"\";", "var arkVideoTab = \"ops\", arkVideoQ = \"\", arkVideoLimit = 36;", 1)
# R.video lazy load guard
old = """  R.video = function () {
    var tab = arkVideoTab; var q = String(arkVideoQ || "").trim().toLowerCase();"""
new = """  R.video = function () {
    if (!window.__ARK_VIDEO_CLIPS__) {
      if (typeof window.__EF_LOAD_DATA__ === "function") window.__EF_LOAD_DATA__("ark-video-data.js", function () { try { render("video"); } catch (e) {} });
      return '<div class="ark-head"><h2>影片</h2><span class="arch-en">官方竖屏视频</span></div><div class="ark-card">正在加载视频列表…</div>';
    }
    var tab = arkVideoTab; var q = String(arkVideoQ || "").trim().toLowerCase();"""
assert old in s; s = s.replace(old, new, 1)
# tabs reset limit + more button; insert more button after cards
s = s.replace("""if (tab === "skins") { arkVideoTab = vtab.getAttribute("data-ark-video-tab") || "ops"; arkVideoQ = ""; render("video"); return; }""", """if (tab === "skins") { arkVideoTab = vtab.getAttribute("data-ark-video-tab") || "ops"; arkVideoQ = ""; arkVideoLimit = 36; render("video"); return; }""", 1)
s = s.replace("""if (vtab) { arkVideoTab = vtab.getAttribute("data-ark-video-tab") || "ops"; arkVideoQ = ""; render("video"); return; }""", """if (vtab) { arkVideoTab = vtab.getAttribute("data-ark-video-tab") || "ops"; arkVideoQ = ""; arkVideoLimit = 36; render("video"); return; }""", 1)
s = s.replace("""if (t.matches && t.matches("[data-ark-video-q]")) { clearTimeout(A.arkVideoT); var vq = t.value; A.arkVideoT = setTimeout(function () { arkVideoQ = vq; render("video"); }, 220); return; }""", """if (t.matches && t.matches("[data-ark-video-q]")) { clearTimeout(A.arkVideoT); var vq = t.value; A.arkVideoT = setTimeout(function () { arkVideoQ = vq; arkVideoLimit = 36; render("video"); }, 220); return; }""", 1)
# cards use slices + append more
old_skin_cards = """      cards = skins.map(function (x) {"""
new_skin_cards = """      var skinShown = skins.slice(0, arkVideoLimit);
      cards = skinShown.map(function (x) {"""
assert old_skin_cards in s; s = s.replace(old_skin_cards, new_skin_cards, 1)
old_ops_cards = """      cards = '<div class="ark-video-grid">' + ops.map(function (x) {"""
new_ops_cards = """      var opShown = ops.slice(0, arkVideoLimit);
      cards = '<div class="ark-video-grid">' + opShown.map(function (x) {"""
assert old_ops_cards in s; s = s.replace(old_ops_cards, new_ops_cards, 1)
# append more button in return
old_ret = """      (tab === "skins" ? '<div class="ark-video-grid">' + (cards || '<div class="ark-card">没有匹配的皮肤展示</div>') + '</div>' : cards) +
      '<div id="ark-video-modal" class="ark-video-modal" hidden></div>';"""
new_ret = """      (tab === "skins" ? '<div class="ark-video-grid">' + (cards || '<div class="ark-card">没有匹配的皮肤展示</div>') + '</div>' : cards) +
      ((tab === "skins" ? skins.length : ops.length) > arkVideoLimit ? '<div class="ark-video-more-wrap"><button class="btn-ghost" type="button" data-ark-video-more="1">加载更多（剩余 ' + ((tab === "skins" ? skins.length : ops.length) - arkVideoLimit) + '）</button></div>' : '') +
      '<div id="ark-video-modal" class="ark-video-modal" hidden></div>';"""
assert old_ret in s; s = s.replace(old_ret, new_ret, 1)
# click handler for load more
old_click = """    var vtab = t.closest("[data-ark-video-tab]");"""
new_click = """    if (t.closest("[data-ark-video-more]")) { arkVideoLimit += 36; render("video"); return; }
    var vtab = t.closest("[data-ark-video-tab]");"""
assert old_click in s; s = s.replace(old_click, new_click, 1)
# English label in video header
s = s.replace("""<span class="arch-en">ARKNIGHTS · SHOWCASE</span>""", """<span class="arch-en">官方竖屏视频</span>""", 1)
p.write_text(s, encoding="utf-8")
print("video lazy load + pagination patched")
