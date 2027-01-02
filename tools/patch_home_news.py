# -*- coding: utf-8 -*-
import pathlib

p = pathlib.Path("app.js")
s = p.read_text(encoding="utf-8")

helper = r'''  function homeNewsNormDate(d) {
    var m = String(d || "").match(/(20\d\d)[年./-](\d{1,2})[月./-](\d{1,2})/);
    if (m) return m[1] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[3]).slice(-2);
    return String(d || "").slice(0, 10);
  }
  function homeNewsTitle(p) {
    var t = String(p.title || p.text || "").replace(/^\s+|\s+$/g, "");
    var lines = t.split("\n");
    for (var i = 0; i < lines.length; i++) if (lines[i] && !/^#/.test(lines[i].trim())) { t = lines[i]; break; }
    t = t.replace(/^#.*?#+\s*/, "").replace(/^\/\/\s*/, "").replace(/\s*\/\/\s*$/, "").trim();
    return t.slice(0, 60);
  }
  function homeNewsItems(isArk) {
    var out = [];
    function add(arr, kind, fallbackId) {
      (arr || []).forEach(function (p) {
        if (!p) return;
        var id = p.id || fallbackId || "";
        if (!id) return;
        var date = homeNewsNormDate(p.date || p.updated || "");
        var img = (p.images && p.images[0]) || "";
        if (!img && p.blocks) { for (var i = 0; i < p.blocks.length; i++) if (p.blocks[i].t === "img" && p.blocks[i].src) { img = p.blocks[i].src; break; } }
        out.push({ id: String(id), kind: kind, date: date, title: homeNewsTitle(p), img: img });
      });
    }
    if (isArk) {
      add(window.__ARK_SKIN_POSTS__ && window.__ARK_SKIN_POSTS__.items, "opus");
      add(window.__ARK_IS_POSTS__ && window.__ARK_IS_POSTS__.items, "opus");
    } else {
      add(window.__ENDFIELD_ARCHIVE_POSTS__ && window.__ENDFIELD_ARCHIVE_POSTS__.items, "opus");
      add(window.__ENDFIELD_SKIN_POSTS__ && window.__ENDFIELD_SKIN_POSTS__.items, "opus");
      var N = window.__ENDFIELD_NEWS__;
      if (N && N.title) add([{ id: "__news__", title: N.title, date: N.updated || "", images: N.cover ? [N.cover] : [] }], "news");
    }
    var seen = {};
    out = out.filter(function (x) { if (seen[x.id]) return false; seen[x.id] = 1; return true; });
    out.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    return out;
  }
  function homeNewsSectionHTML(isArk, promoCard, attrView) {
    var items = homeNewsItems(isArk);
    if (!items.length) return "";
    var feature = null;
    for (var i = 0; i < items.length; i++) if (items[i].img) { feature = items[i]; break; }
    if (!feature) feature = items[0];
    var featureAttr = feature.kind === "news" ? ' type="button" data-home-go="news"' : ' type="button" data-opus-open="' + esc(feature.id) + '"';
    var featureHtml = '<button class="fz-news-feature"' + featureAttr + '>' +
      '<span class="fz-news-feature-pic">' + (feature.img ? '<img loading="lazy" src="' + esc(feature.img) + '" alt="' + esc(feature.title) + '" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">' : '') + '</span>' +
      '<span class="fz-news-feature-info"><em>' + esc(feature.date) + '</em><b>' + esc(feature.title) + '</b></span></button>';
    var listHtml = items.slice(0, 8).map(function (x) {
      var attr = x.kind === "news" ? ' data-home-go="news"' : ' data-opus-open="' + esc(x.id) + '"';
      return '<button class="fz-news-item" type="button"' + attr + '><span>' + esc(x.date) + '</span><b>' + esc(x.title) + '</b></button>';
    }).join("");
    var allAttr = isArk ? ' data-ark-view="ridc"' : ' data-home-go="news"';
    return '<section class="fz-section fz-news-section"><div class="fz-news-head"><div class="fz-news-title"><i></i><h2>游戏动态 <small>GAME NEWS</small></h2></div><button class="fz-news-all" type="button"' + allAttr + '>全部动态 →</button></div>' +
      '<div class="fz-news-grid">' + featureHtml + '<div class="fz-news-list">' + listHtml + '</div></div></section>';
  }
'''
anchor = "  function wikiHomeHTML("
i = s.index(anchor)
s = s[:i] + helper + s[i:]

start = s.index("      (promoCard || true ? '<div class=\"fz-stats-row'")
end_marker = "' + '</div></section>' +\n      '<section class=\"fz-section\"><div class=\"fz-sec-head\"><h2>内容入口"
end = s.index(end_marker, start) + len("' + '</div></section>' +")
newblock = """      '<div class="fz-stats-row"><div class="fz-side-card fz-stats"><h3>实时统计</h3><div class="fz-stat-grid">' + stats.map(function (x) { return '<button class="fz-stat-item" type="button"' + (x[2] === "skland" ? ' data-skland-action="start"' : ' ' + attrView + '="' + esc(x[2]) + '"') + '><b>' + esc(String(x[1])) + '</b><span>' + esc(x[0]) + '</span></button>'; }).join("") + '</div></div></div></div></section>' +
      homeNewsSectionHTML(isArk, promoCard, attrView) +"""
s = s[:start] + newblock + s[end:]
p.write_text(s, encoding="utf-8")
print("home news section added")
