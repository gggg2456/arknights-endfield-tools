# -*- coding: utf-8 -*-
import pathlib

p = pathlib.Path("app.js")
s = p.read_text(encoding="utf-8")

# ---------- 1) Game news left + wide, stats right unchanged ----------
old = """'<div class="fz-stats-row' + (promoCard ? ' has-promo' : '') + '"><div class="fz-side-card fz-stats"><h3>实时统计</h3><div class="fz-stat-grid">' + stats.map(function (x) { return '<button class="fz-stat-item" type="button"' + (x[2] === "skland" ? ' data-skland-action="start"' : ' ' + attrView + '="' + esc(x[2]) + '"') + '><b>' + esc(String(x[1])) + '</b><span>' + esc(x[0]) + '</span></button>'; }).join("") + '</div></div>' + (promoCard ? promoCard.replace('class="fz-side-card fz-promo"','class="fz-side-card fz-promo fz-hero-promo-row"') : '') + '</div></div></section>' +"""
new = """'</div></section>' +
      (promoCard || true ? '<div class="fz-stats-row' + (promoCard ? ' has-promo' : '') + '">' + (promoCard ? promoCard.replace('class="fz-side-card fz-promo"','class="fz-side-card fz-promo fz-hero-promo-row"') : '') + '<div class="fz-side-card fz-stats"><h3>实时统计</h3><div class="fz-stat-grid">' + stats.map(function (x) { return '<button class="fz-stat-item" type="button"' + (x[2] === "skland" ? ' data-skland-action="start"' : ' ' + attrView + '="' + esc(x[2]) + '"') + '><b>' + esc(String(x[1])) + '</b><span>' + esc(x[0]) + '</span></button>'; }).join("") + '</div></div></div>' : '') +"""
assert old in s, "stats row block missing"
s = s.replace(old, new, 1)

# Need close fz-hero-side before hero closes. Current birthday card ends with + '</div>' + then our new '</div></section>'. That closes birthday card? Let's count:
# Original before stats: birthday card '</div>' + stats-row inside hero-side, then '</div></div></section>'.
# Our replacement starts with '</div></section>'; previous birthday card string ends with '</div>' which closed birthday card, so we still need close hero-side before </section>.
# Fix: emit '</div></div></section>'? Birthday card close is the trailing '</div>' in prior line. Yes need close hero-side first.
s = s.replace("""'</div></section>' +
      (promoCard || true ? '<div class="fz-stats-row'""", """'</div></div></section>' +
      (promoCard || true ? '<div class="fz-stats-row'""", 1)

# ---------- 2) Newbie tutorial: spotlight guided tour ----------
start = s.index('  var NEWBIE_KEY = "ef_newbie_tutorial_v1";')
end = s.index('  function portalAuthHTML() { return ""; }', start)
newbie = r'''  var NEWBIE_KEY = "ef_newbie_tutorial_v1";
  var NEWBIE_STEPS = [
    { who: "amiya", name: "阿米娅", target: ".portal-hero", text: "欢迎来到本站，博士。这里同时收录《明日方舟》和《明日方舟：终末地》的工具与资料。" },
    { who: "perlica", name: "佩里卡", target: ".portal-games", text: "先在这里选择想进入的游戏；之后随时可以从顶部切换回来。" },
    { who: "amiya", name: "阿米娅", target: ".fz-header", text: "顶部栏可以切换游戏、打开搜索，还能进入使用文档和设置。" },
    { who: "perlica", name: "佩里卡", target: ".fz-hero, #site-nav", text: "进入游戏后，左侧导航（手机上点 ☰ 导航）可以切换配队、卡池、档案、音乐等页面。" },
    { who: "amiya", name: "阿米娅", target: ".fz-stats-row, .fz-section", text: "首页会显示实时统计、游戏动态和常用内容入口，点击卡片即可直达对应功能。" },
    { who: "perlica", name: "佩里卡", target: "[data-settings-open]", text: "左下角设置可以切换主题与语言，还能按类别关闭后台图片资源加载，节省流量。" },
    { who: "amiya", name: "阿米娅", target: "[data-settings-open]", text: "干员 Box、森空岛同步和收藏只保存在浏览器或站内账号；设置里也能清除本地数据。" },
    { who: "perlica", name: "佩里卡", target: "", text: "准备好了就点「开始使用」吧。之后可以在设置或首页新手指引里重新打开这份教程。" }
  ];
  var newbieStep = 0;
  var newbieTargetEl = null;
  function newbieSeen() { try { return localStorage.getItem(NEWBIE_KEY) === "1"; } catch (e) { return false; } }
  function newbieMarkSeen() { try { localStorage.setItem(NEWBIE_KEY, "1"); } catch (e) {} }
  function newbieAvatar(who) { return who === "amiya" ? "images/game-arknights.png" : "images/game-endfield.png"; }
  function newbieFindTarget(sel) {
    if (!sel) return null;
    var list = String(sel).split(",");
    for (var i = 0; i < list.length; i++) {
      var el = document.querySelector(list[i].trim());
      if (!el) continue;
      var r = el.getBoundingClientRect();
      if (r.width > 20 && r.height > 12 && getComputedStyle(el).display !== "none") return el;
    }
    return null;
  }
  function positionNewbie() {
    var m = document.getElementById("newbie-modal"); if (!m || m.hidden) return;
    var st = NEWBIE_STEPS[newbieStep] || NEWBIE_STEPS[0];
    var card = m.querySelector(".newbie-card"); var hl = m.querySelector(".newbie-highlight");
    if (!card || !hl) return;
    var vw = window.innerWidth, vh = window.innerHeight;
    var t = newbieFindTarget(st.target || "");
    if (t) {
      var r = t.getBoundingClientRect();
      var pad = 6;
      var x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad);
      var w = Math.min(vw - 8, r.width + pad * 2), h = Math.min(vh - 8, r.height + pad * 2);
      hl.style.display = "block";
      hl.style.left = x + "px"; hl.style.top = y + "px"; hl.style.width = w + "px"; hl.style.height = h + "px";
      hl.style.boxShadow = "0 0 0 9999px rgba(4,6,10,.74), 0 0 0 2px rgba(216,191,0,.85)";
      var cw = Math.min(380, vw - 20), ch = card.offsetHeight || 240;
      var left = Math.min(Math.max(10, r.left + r.width / 2 - cw / 2), vw - cw - 10);
      var top = r.bottom + 14;
      if (top + ch > vh - 10) top = r.top - ch - 14;
      if (top < 10) top = Math.max(10, vh - ch - 14);
      card.style.left = left + "px"; card.style.top = top + "px"; card.style.right = "auto"; card.style.bottom = "auto";
    } else {
      hl.style.display = "none";
      card.style.left = "50%"; card.style.top = "50%"; card.style.transform = "translate(-50%,-50%)"; card.style.right = "auto"; card.style.bottom = "auto";
    }
    if (t) card.style.transform = "none";
  }
  function renderNewbieStep() {
    var m = document.getElementById("newbie-modal"); if (!m) return;
    var st = NEWBIE_STEPS[newbieStep] || NEWBIE_STEPS[0];
    var dots = NEWBIE_STEPS.map(function (x, i) { return '<i class="' + (i === newbieStep ? "is-on" : "") + '"></i>'; }).join("");
    m.innerHTML = '<div class="newbie-mask"></div><div class="newbie-highlight"></div><div class="newbie-card">' +
      '<button class="modal-close" type="button" data-newbie-close="1">关闭</button>' +
      '<div class="newbie-head"><span class="newbie-kicker">新手指引 · GUIDE</span><b>' + (newbieStep + 1) + ' / ' + NEWBIE_STEPS.length + '</b></div>' +
      '<div class="newbie-speaker"><img src="' + newbieAvatar(st.who) + '" alt="' + esc(st.name) + '"><div><span>' + esc(st.name) + '</span><small>' + (st.who === "amiya" ? "罗德岛 · 阿米娅" : "终末地 · 佩里卡") + '</small></div></div>' +
      '<p class="newbie-text">' + esc(st.text) + '</p>' +
      '<div class="newbie-dots">' + dots + '</div>' +
      '<div class="newbie-actions">' +
        '<button class="btn-ghost" type="button" data-newbie-prev="1"' + (newbieStep === 0 ? ' disabled' : '') + '>上一步</button>' +
        '<button class="btn-ghost" type="button" data-newbie-close="1">跳过教程</button>' +
        (newbieStep >= NEWBIE_STEPS.length - 1 ? '<button class="fz-btn-gold" type="button" data-newbie-finish="1">开始使用</button>' : '<button class="fz-btn-gold" type="button" data-newbie-next="1">下一步</button>') +
      '</div></div>';
    m.hidden = false;
    positionNewbie();
  }
  function openNewbieTutorial(step) {
    newbieStep = Number(step) || 0;
    var m = document.getElementById("newbie-modal");
    if (!m) { m = document.createElement("div"); m.id = "newbie-modal"; m.className = "newbie-overlay"; document.body.appendChild(m); }
    renderNewbieStep();
    setTimeout(positionNewbie, 30);
  }
  function closeNewbieTutorial() {
    var m = document.getElementById("newbie-modal"); if (m) m.hidden = true;
    newbieMarkSeen();
  }
  function maybeShowNewbie() {
    if (newbieSeen()) return;
    if (state.view !== "portal") return;
    if (document.body.classList.contains("portal-home") === false) return;
    setTimeout(function () {
      var m = document.getElementById("newbie-modal");
      if (m && !m.hidden) return;
      openNewbieTutorial(0);
    }, 1200);
  }
  window.__EF_OPEN_NEWBIE__ = openNewbieTutorial;
  window.addEventListener("resize", function () { if (typeof positionNewbie === "function") positionNewbie(); });
'''
s = s[:start] + newbie + s[end:]

# handlers: reposition after step change
s = s.replace("""    if (t.closest("[data-newbie-next]")) { newbieStep = Math.min(NEWBIE_STEPS.length - 1, newbieStep + 1); renderNewbieStep(); return; }""",
              """    if (t.closest("[data-newbie-next]")) { newbieStep = Math.min(NEWBIE_STEPS.length - 1, newbieStep + 1); renderNewbieStep(); reply(); return; }""")
s = s.replace("""    if (t.closest("[data-newbie-prev]")) { newbieStep = Math.max(0, newbieStep - 1); renderNewbieStep(); return; }""",
              """    if (t.closest("[data-newbie-prev]")) { newbieStep = Math.max(0, newbieStep - 1); renderNewbieStep(); return; }""")
# remove accidental reply() (not defined)
s = s.replace("renderNewbieStep(); reply(); return;", "renderNewbieStep(); return;", 1)

p.write_text(s, encoding="utf-8")
print("layout swapped and spotlight tutorial patched")
