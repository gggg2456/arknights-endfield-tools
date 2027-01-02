# -*- coding: utf-8 -*-
import pathlib

p = pathlib.Path("app.js")
s = p.read_text(encoding="utf-8")

start = s.index("  function homeNewsSectionHTML(isArk, promoCard, attrView) {")
end = s.index("  function wikiHomeHTML(", start)
newfn = r'''  function homeNewsSectionHTML(isArk, promoCard, attrView) {
    var D = window.__HOME_ANNOUNCEMENTS__ || {};
    var items = (((isArk ? D.arknights : D.endfield) || {}).items || []).slice();
    items.sort(function (a, b) { return Number(b.ts || 0) - Number(a.ts || 0); });
    var listHtml = items.slice(0, 8).map(function (x) {
      return '<a class="fz-news-item" href="' + esc(x.url || "#") + '" target="_blank" rel="noopener noreferrer"><span>' + esc(x.date || "") + '</span><b>' + esc(x.title || "") + '</b></a>';
    }).join("");
    var featureHtml = promoCard ? '<div class="fz-news-feature-slot">' + promoCard.replace('<h3>游戏动态 <small>GAME NEWS</small></h3>', "") + '</div>' : "";
    var allUrl = isArk ? "https://ak.hypergryph.com/news" : "https://endfield.hypergryph.com/news";
    return '<section class="fz-section fz-news-section"><div class="fz-news-head"><div class="fz-news-title"><i></i><h2>游戏动态 <small>GAME NEWS</small></h2></div><a class="fz-news-all" href="' + allUrl + '" target="_blank" rel="noopener noreferrer">全部公告 →</a></div>' +
      '<div class="fz-news-grid">' + featureHtml + '<div class="fz-news-list">' + (listHtml || '<div class="ark-note">暂无官方公告</div>') + '</div></div></section>';
  }
'''
s = s[:start] + newfn + s[end:]
p.write_text(s, encoding="utf-8")
print("news list switched to official announcements")

p = pathlib.Path("index.html")
s = p.read_text(encoding="utf-8")
s = s.replace('["home-banner-data.js",0],["endfield-silhouette-data.js",0]', '["home-banner-data.js",0],["home-announcements-data.js",0],["endfield-silhouette-data.js",0]', 1)
p.write_text(s, encoding="utf-8")
print("announcements data added to loader")

p = pathlib.Path("scripts/update-data-version.mjs")
s = p.read_text(encoding="utf-8")
s = s.replace('"home-banner-data.js", "live-events.js"', '"home-banner-data.js", "home-announcements-data.js", "live-events.js"')
p.write_text(s, encoding="utf-8")
print("version script updated")
