# -*- coding: utf-8 -*-
import pathlib

# ---------- index loader ----------
p = pathlib.Path("index.html")
s = p.read_text(encoding="utf-8")

# asset version placeholders
if "window.__EF_ASSET_VER__" not in s:
    s = s.replace("<script id=\"ef-data-url\">", "<script id=\"ef-asset-version\">window.__EF_ASSET_VER__ = \"6f8954c8884e1f19\"; window.__EF_CODE_VER__ = \"20270102a\";</script>\n<script id=\"ef-data-url\">", 1)

old_data_url = 'window.__EF_DATA_URL__ = function (name) { var q = "?t=" + Date.now(); if (/\\.netlify\\.app$/i.test(location.hostname || "")) return "https://gggg2456.github.io/arknights-endfield-tools/" + name + q; return name + q; };'
new_data_url = 'window.__EF_DATA_URL__ = function (name) { var q = "?v=" + (window.__EF_ASSET_VER__ || "0"); if (/\\.netlify\\.app$/i.test(location.hostname || "")) return "https://gggg2456.github.io/arknights-endfield-tools/" + name + q; return name + q; };'
assert old_data_url in s, "data url anchor missing"
s = s.replace(old_data_url, new_data_url, 1)

start = s.index('<script id="ef-live-data-loader">')
end = s.index('</script>', start) + len('</script>')
new_loader = '''<script id="ef-live-data-loader">
(function () {
  var ts = window.__EF_ASSET_VER__ || String(Date.now());
  var cts = window.__EF_CODE_VER__ || String(Date.now());
  var files = [
    ["arknights-data.js",0],["arknights.js",1],["endfield-news-data.js",0],["ark-new-ops-data.js",0],
    ["hero-models-data.js",0],["endfield-cutscenes-data.js",0],["ark-birthdays-data.js",0],
    ["endfield-archive-posts-data.js",0],["endfield-skin-videos-data.js",0],["ark-is-posts-data.js",0],
    ["ark-skin-posts-data.js",0],["ark-rhodes-dynamic-data.js",0],["outpost-data.js",0],
    ["home-banner-data.js",0],["endfield-silhouette-data.js",0],["live-events.js",0],["pv-data.js",0],
    ["ark-skill-atlas-data.js",0],["app.js",1]
  ];
  for (var i = 0; i < files.length; i++) {
    var s = document.createElement("script");
    s.async = false;
    var f = files[i][0], isCode = files[i][1];
    s.src = isCode ? (f + "?t=" + cts) : (window.__EF_DATA_URL__ ? window.__EF_DATA_URL__(f) : (f + "?t=" + ts));
    document.head.appendChild(s);
  }
  var loaded = {};
  window.__EF_LOAD_DATA__ = function (file, cb) {
    if (loaded[file]) { if (typeof cb === "function") cb(); return; }
    loaded[file] = 1;
    var sc = document.createElement("script");
    sc.src = window.__EF_DATA_URL__ ? window.__EF_DATA_URL__(file) : (file + "?t=" + ts);
    sc.onload = function () { if (typeof cb === "function") cb(); };
    sc.onerror = function () { loaded[file] = 0; if (typeof cb === "function") cb(); };
    document.head.appendChild(sc);
  };
})();
</script>'''
s = s[:start] + new_loader + s[end:]
p.write_text(s, encoding="utf-8")
print("loader patched")

# ---------- app.js lazy hooks ----------
p = pathlib.Path("app.js")
s = p.read_text(encoding="utf-8")

def hook(fn_header, global_name, file, view_name, re_render, loading_text):
    global s
    assert fn_header in s, "missing " + fn_header
    inject = fn_header + '''
    if (!window.%s) { if (window.__EF_LOAD_DATA__) window.__EF_LOAD_DATA__("%s", function () { if (state.view === "%s") %s(); }); var _r = document.getElementById("%s"); if (_r) _r.innerHTML = '<div class="ark-head"><h2>加载中</h2></div><div class="ark-card">%s</div>'; return; }''' % (global_name, file, view_name, re_render, "", loading_text)
    # We'll handle root id per function manually, so skip generic
