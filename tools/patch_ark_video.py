# -*- coding: utf-8 -*-
import pathlib

p = pathlib.Path("arknights.js")
s = p.read_text(encoding="utf-8")

# 1) VIEWS + nav
s = s.replace('["skland", "森空岛同步"], ["gacha", "抽卡分析"]', '["video", "影片"], ["skland", "森空岛同步"], ["gacha", "抽卡分析"]', 1)
s = s.replace("""        '<div class="ark-nav-group">漫画与频道</div>' + ["comic", "ridc"].map(navBtn).join("") +""",
              """        '<div class="ark-nav-group">影片</div>' + navBtn("video") +
        '<div class="ark-nav-group">漫画与频道</div>' + ["comic", "ridc"].map(navBtn).join("") +""", 1)

# 2) R.video implementation before R.medals
video_code = r'''  var arkVideoTab = "ops", arkVideoQ = "";
  function arkSkinName(p) {
    var t = String(p.title || "").replace(/^【[^】]+】\s*/, "").replace(/^\/\/\s*/, "").trim();
    t = t.replace(/\s*-\s*/, " · ");
    return t || "皮肤展示";
  }
  function arkVideoOps() {
    var D = (window.__OPERATOR_DEMOS__ && window.__OPERATOR_DEMOS__.arknights) || {};
    return Object.keys(D).map(function (n) {
      var g = (D[n].skillGifs || []).filter(function (x) { return !!x; });
      return { name: n, gifs: g };
    }).filter(function (x) { return x.gifs.length; }).sort(function (a, b) { return a.name.localeCompare(b.name, "zh"); });
  }
  function arkVideoSkins() {
    var D = window.__ARK_SKIN_POSTS__ || { items: [] };
    return (D.items || []).map(function (p) {
      var gv = (p.blocks || []).filter(function (b) { return b.t === "img" && /\.gif(\?|$)/i.test(b.src || ""); }).map(function (b) { return b.src; });
      return { id: String(p.id), name: arkSkinName(p), date: p.date || "", gifs: gv };
    }).filter(function (x) { return x.gifs.length; });
  }
  function openArkVideoGallery(key) {
    var parts = String(key || "").split("|"), kind = parts[0], name = parts.slice(1).join("|");
    var list = [];
    if (kind === "ops") { var o = arkVideoOps().filter(function (x) { return x.name === name; })[0]; list = o ? o.gifs : []; }
    else { var sk = arkVideoSkins().filter(function (x) { return x.id === name; })[0]; list = sk ? sk.gifs : []; }
    if (!list.length) return;
    var m = document.getElementById("ark-video-modal"); if (!m) return;
    m.innerHTML = '<div class="ark-video-modal-box"><button class="modal-close" type="button" data-ark-video-close="1">关闭</button><h3>' + esc(kind === "ops" ? name : name) + '</h3><p class="ark-note">官方竖屏展示 · ' + list.length + ' 段</p><div class="ark-video-gallery">' + list.map(function (g, i) { return '<button type="button" class="ark-video-gallery-item" data-ark-video-img="' + esc(g) + '" data-ark-video-title="' + esc(name) + '"><img loading="lazy" src="' + esc(g) + '" alt="' + esc(name) + ' ' + (i + 1) + '" referrerpolicy="no-referrer" onerror="this.parentNode.style.display=\'none\'"></button>'; }).join("") + '</div></div>';
    m.hidden = false;
  }
  R.video = function () {
    var tab = arkVideoTab; var q = String(arkVideoQ || "").trim().toLowerCase();
    var ops = arkVideoOps().filter(function (x) { return !q || x.name.toLowerCase().indexOf(q) >= 0; });
    var skins = arkVideoSkins().filter(function (x) { return !q || x.name.toLowerCase().indexOf(q) >= 0; });
    var cards;
    if (tab === "skins") {
      cards = skins.map(function (x) {
        return '<button class="ark-video-card" type="button" data-ark-video-open="skins|' + esc(x.id) + '"><span class="ark-video-thumb"><img loading="lazy" src="' + esc(x.gifs[0]) + '" alt="' + esc(x.name) + '" referrerpolicy="no-referrer" onerror="this.parentNode.style.display=\'none\'"><i>▶</i></span><b>' + esc(x.name) + '</b><em>皮肤展示 · ' + x.gifs.length + ' 段</em></button>';
      }).join("");
    } else {
      var feat = '<div class="ark-video-featured"><video class="ark-video-player" controls playsinline preload="metadata" poster="images/ark-videos/yuji.jpg"><source src="images/ark-videos/yuji.mp4" type="video/mp4"></video><div><span class="v20-tag">官方竖屏影片</span><h3>【活动奖励干员】语迹 - 干员展示</h3><p class="ark-note">来源：明日方舟官方抖音账号，竖屏 9:16。</p></div></div>';
      cards = feat + '<div class="ark-video-grid">' + ops.map(function (x) {
        return '<button class="ark-video-card" type="button" data-ark-video-open="ops|' + esc(x.name) + '"><span class="ark-video-thumb"><img loading="lazy" src="' + esc(x.gifs[0]) + '" alt="' + esc(x.name) + '" onerror="this.parentNode.style.display=\'none\'"><i>▶</i></span><b>' + esc(x.name) + '</b><em>干员展示 · ' + x.gifs.length + ' 段</em></button>';
      }).join("") + '</div>';
    }
    return '<div class="ark-head"><h2>影片</h2><span class="arch-en">ARKNIGHTS · SHOWCASE</span></div><p class="plan-note">明日方舟官方竖屏展示：干员展示与皮肤展示，均来自官方账号；点击卡片查看全部竖屏动画。</p>' +
      '<div class="ark-video-tabs"><button class="btn-ghost' + (tab === "ops" ? " is-active" : "") + '" type="button" data-ark-video-tab="ops">干员展示（' + arkVideoOps().length + '）</button><button class="btn-ghost' + (tab === "skins" ? " is-active" : "") + '" type="button" data-ark-video-tab="skins">皮肤展示（' + arkVideoSkins().length + '）</button><input type="search" data-ark-video-q placeholder="搜索干员 / 皮肤…" value="' + esc(arkVideoQ) + '"></div>' +
      (tab === "skins" ? '<div class="ark-video-grid">' + (cards || '<div class="ark-card">没有匹配的皮肤展示</div>') + '</div>' : cards) +
      '<div id="ark-video-modal" class="ark-video-modal" hidden></div>';
  };
'''
marker = "  R.medals = function () {"
assert marker in s
s = s.replace(marker, video_code + marker, 1)

# 3) click handlers at top of document click
click_old = '''    var av = t.closest("[data-ark-view]");'''
click_new = '''    var vtab = t.closest("[data-ark-video-tab]");
    if (vtab) { arkVideoTab = vtab.getAttribute("data-ark-video-tab") || "ops"; arkVideoQ = ""; render("video"); return; }
    var vopen = t.closest("[data-ark-video-open]");
    if (vopen) { openArkVideoGallery(vopen.getAttribute("data-ark-video-open")); return; }
    if (t.closest("[data-ark-video-close]")) { var avm = document.getElementById("ark-video-modal"); if (avm) avm.hidden = true; return; }
    var vimg = t.closest("[data-ark-video-img]");
    if (vimg) { if (window.__EF_ZOOM_IMAGE__) window.__EF_ZOOM_IMAGE__(vimg.getAttribute("data-ark-video-img"), vimg.getAttribute("data-ark-video-title") || ""); return; }
    var av = t.closest("[data-ark-view]");'''
assert click_old in s
s = s.replace(click_old, click_new, 1)

# 4) input handler for search
input_old = '''  document.addEventListener("input", function (ev) {
    var t = ev.target; if (!t) return;'''
input_new = '''  document.addEventListener("input", function (ev) {
    var t = ev.target; if (!t) return;
    if (t.matches && t.matches("[data-ark-video-q]")) { clearTimeout(A.arkVideoT); var vq = t.value; A.arkVideoT = setTimeout(function () { arkVideoQ = vq; render("video"); }, 220); return; }'''
assert input_old in s
s = s.replace(input_old, input_new, 1)

p.write_text(s, encoding="utf-8")
print("Ark video zone added")
