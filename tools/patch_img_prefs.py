# -*- coding: utf-8 -*-
import pathlib

p = pathlib.Path("app.js")
s = p.read_text(encoding="utf-8")

# ---------- 1) helpers ----------
helpers = r'''  var IMG_PREF_CATS = [
    ["skill", "技能演示动图（GIF / WebP）", "打开技能详情时加载官方演示动图，单张 200–800KB", true],
    ["opart", "干员立绘与头像", "角色技能页立绘、档案与 Box 头像", true],
    ["cover", "列表封面（影片 / 卡池 / 视频封面）", "影片、卡池、视频等列表里的封面缩略图", true],
    ["skin", "皮肤 / 装扮图片", "皮肤页与装扮动态配图", true],
    ["opus", "官方动态配图", "档案库、集成战略等官方动态图文", false],
    ["comic", "漫画页面图片", "打开漫画阅读器时加载的页面图", false],
    ["audio", "音频 / 语音封面", "音乐播放器封面与语音头像", false]
  ];
  var IMG_PREF_KEY = "ef_img_prefs_v1";
  function imgPrefs() {
    var o = {};
    try { o = JSON.parse(localStorage.getItem(IMG_PREF_KEY) || "{}") || {}; } catch (e) { o = {}; }
    IMG_PREF_CATS.forEach(function (c) { if (typeof o[c[0]] !== "boolean") o[c[0]] = c[3]; });
    return o;
  }
  function imgPref(cat) { return imgPrefs()[cat] !== false; }
  function imgPrefSet(cat, on) { var p = imgPrefs(); p[cat] = !!on; try { localStorage.setItem(IMG_PREF_KEY, JSON.stringify(p)); } catch (e) {} }
  window.__EF_IMG_PREFS__ = imgPrefs;
  window.__EF_IMG_OK__ = imgPref;
  function imgPrefLabel(cat) { var c = IMG_PREF_CATS.filter(function (x) { return x[0] === cat; })[0]; return c ? c[1] : cat; }
  var IMG_OFF_URI = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  function imgCatOf(src) {
    var u = String(src || "");
    if (!u) return "";
    if (u.indexOf("op-skill-webp") >= 0 || u.indexOf("op-skill-gifs") >= 0) return "skill";
    if (/images\/characters\//.test(u) || /ArknightsGameResource.*(avatar|portrait)/.test(u) || /images\/ef-skill-icons/.test(u)) return "opart";
    if (/images\/skins?\//.test(u) || /skin/.test(u)) return "skin";
    if (/\/api\/comic|comic\.hypergryph/.test(u)) return "comic";
    if (/music|audio|voice/i.test(u)) return "audio";
    if (/hdslb\.com|opus|new_dyn/.test(u)) return "opus";
    if (/images\/items\/|gacha|banner|cover|archive|medal/i.test(u)) return "cover";
    return "";
  }
  function applyImgPrefs(root) {
    var host = root || document;
    var list = host.querySelectorAll("img");
    for (var i = 0; i < list.length; i++) {
      var img = list[i];
      var cat = img.getAttribute("data-imgcat") || imgCatOf(img.getAttribute("data-orig") || img.getAttribute("src"));
      if (!cat) continue;
      img.setAttribute("data-imgcat", cat);
      if (imgPref(cat)) {
        var orig = img.getAttribute("data-orig");
        if (orig) { img.setAttribute("src", orig); img.removeAttribute("data-orig"); }
        img.classList.remove("img-blocked");
        img.removeAttribute("title");
      } else {
        var cur = img.getAttribute("src");
        if (cur && cur !== IMG_OFF_URI && !img.getAttribute("data-orig")) img.setAttribute("data-orig", cur);
        if (cur !== IMG_OFF_URI) img.setAttribute("src", IMG_OFF_URI);
        img.classList.add("img-blocked");
        img.setAttribute("title", "已在设置中关闭：" + imgPrefLabel(cat));
      }
    }
  }
  window.__EF_APPLY_IMG_PREFS__ = applyImgPrefs;
  (function () {
    var t = null;
    function schedule() { clearTimeout(t); t = setTimeout(function () { applyImgPrefs(document); }, 120); }
    function boot() {
      var main = document.getElementById("main");
      if (!main || !window.MutationObserver) { applyImgPrefs(document); return; }
      new MutationObserver(schedule).observe(main, { childList: true, subtree: true });
      applyImgPrefs(document);
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  })();
'''
anchor = "  function portalAuthHTML() { return \"\"; }"
assert anchor in s, "portalAuthHTML anchor missing"
s = s.replace(anchor, helpers + anchor, 1)

# ---------- 2) settings section ----------
old_sec = """      '<div class="settings-sec settings-danger"><h4>本地数据</h4>"""
new_sec = """      '<div class="settings-sec"><h4>后台图片资源加载</h4><p class="ark-note">按类别控制是否自动加载图片资源；关闭后不再请求对应图片，可明显减少流量与卡顿。设置只保存在本机浏览器。</p><div class="img-pref-list">' + IMG_PREF_CATS.map(function (c) { var on = imgPrefs()[c[0]]; return '<div class="img-pref-row"><div><b>' + c[1] + '</b><span>' + c[2] + '</span></div><button class="btn-ghost img-pref-btn' + (on ? " is-active" : "") + '" type="button" data-img-pref="' + c[0] + '">' + (on ? "已开启" : "已关闭") + '</button></div>'; }).join("") + '</div><div class="settings-opts"><button class="btn-ghost" type="button" data-img-pref-all="1">全部开启</button><button class="btn-ghost" type="button" data-img-pref-all="0">全部关闭</button><button class="btn-ghost" type="button" data-img-pref-all="reset">恢复默认</button></div></div>' +
      '<div class="settings-sec settings-danger"><h4>本地数据</h4>"""
assert old_sec in s, "settings danger anchor missing"
s = s.replace(old_sec, new_sec, 1)

# ---------- 3) handlers ----------
old_h = """    if (t.closest("[data-settings-open]")) { openSettingsModal(); return; }"""
new_h = """    if (t.closest("[data-settings-open]")) { openSettingsModal(); return; }
    var imgPrefBtn = t.closest("[data-img-pref]");
    if (imgPrefBtn) {
      var cat = imgPrefBtn.getAttribute("data-img-pref");
      var now = !imgPref(cat);
      imgPrefSet(cat, now);
      imgPrefBtn.classList.toggle("is-active", now);
      imgPrefBtn.textContent = now ? "已开启" : "已关闭";
      if (typeof window.__EF_APPLY_IMG_PREFS__ === "function") window.__EF_APPLY_IMG_PREFS__(document);
      return;
    }
    var imgPrefAll = t.closest("[data-img-pref-all]");
    if (imgPrefAll) {
      var mode = imgPrefAll.getAttribute("data-img-pref-all");
      IMG_PREF_CATS.forEach(function (c) { imgPrefSet(c[0], mode === "reset" ? c[3] : mode === "1"); });
      if (typeof window.__EF_APPLY_IMG_PREFS__ === "function") window.__EF_APPLY_IMG_PREFS__(document);
      openSettingsModal();
      return;
    }"""
assert old_h in s, "settings handler anchor missing"
s = s.replace(old_h, new_h, 1)

p.write_text(s, encoding="utf-8")
print("app.js: image resource preferences added")
