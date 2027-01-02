# -*- coding: utf-8 -*-
import pathlib

p = pathlib.Path("app.js")
s = p.read_text(encoding="utf-8")

helper = r'''  var NEWBIE_KEY = "ef_newbie_tutorial_v1";
  var NEWBIE_STEPS = [
    { who: "amiya", name: "阿米娅", text: "欢迎来到本站，博士。这里同时收录《明日方舟》和《明日方舟：终末地》的工具与资料，可以从顶部切换游戏。" },
    { who: "perlica", name: "佩里卡", text: "进入站点后，用左侧导航切换页面（手机上点左上角的 ☰ 导航）；顶部还能直接搜索干员、技能和资料。" },
    { who: "amiya", name: "阿米娅", text: "首页的内容入口和卡片可以快速直达常用功能，进入某个游戏后再用侧边栏切换细分页面。" },
    { who: "perlica", name: "佩里卡", text: "卡池页可以模拟抽卡，不消耗游戏资源；抽卡记录只保存在本地浏览器里，可以随时重置。" },
    { who: "amiya", name: "阿米娅", text: "设置里可以切换主题和语言，还能按类别关闭后台图片资源加载，节省流量、让页面更快。" },
    { who: "perlica", name: "佩里卡", text: "干员 Box、森空岛同步和收藏只保存在你的浏览器或站内账号；随时可以在设置里清除本地数据。" },
    { who: "amiya", name: "阿米娅", text: "准备好了就点「开始使用」吧。之后可以在设置或首页新手指引里重新打开这份教程。" }
  ];
  var newbieStep = 0;
  function newbieSeen() { try { return localStorage.getItem(NEWBIE_KEY) === "1"; } catch (e) { return false; } }
  function newbieMarkSeen() { try { localStorage.setItem(NEWBIE_KEY, "1"); } catch (e) {} }
  function newbieAvatar(who) { return who === "amiya" ? "images/game-arknights.png" : "images/game-endfield.png"; }
  function renderNewbieStep() {
    var m = document.getElementById("newbie-modal"); if (!m) return;
    var st = NEWBIE_STEPS[newbieStep] || NEWBIE_STEPS[0];
    var dots = NEWBIE_STEPS.map(function (x, i) { return '<i class="' + (i === newbieStep ? "is-on" : "") + '"></i>'; }).join("");
    m.innerHTML = '<div class="modal-box newbie-box">' +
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
  }
  function openNewbieTutorial(step) {
    newbieStep = Number(step) || 0;
    var m = document.getElementById("newbie-modal");
    if (!m) { m = document.createElement("div"); m.id = "newbie-modal"; m.className = "modal newbie-modal"; document.body.appendChild(m); }
    renderNewbieStep();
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
'''
anchor = "  function portalAuthHTML() { return \"\"; }"
assert anchor in s, "portalAuthHTML missing"
s = s.replace(anchor, helper + anchor, 1)

# settings section
old_sec = """      '<div class="settings-sec"><h4>后台图片资源加载</h4>"""
new_sec = """      '<div class="settings-sec"><h4>新手教程</h4><p class="ark-note">由阿米娅与佩里卡用文字带你了解网站的基本用法，可随时重新查看。</p><div class="settings-opts"><button class="btn-ghost" type="button" data-newbie-open="1">重新查看新手教程</button></div></div>' +
      '<div class="settings-sec"><h4>后台图片资源加载</h4>"""
assert old_sec in s, "settings img anchor missing"
s = s.replace(old_sec, new_sec, 1)

# handlers at settings open handler
old_h = """    if (t.closest("[data-settings-open]")) { openSettingsModal(); return; }"""
new_h = """    if (t.closest("[data-settings-open]")) { openSettingsModal(); return; }
    if (t.closest("[data-newbie-open]")) { var nbm = document.getElementById("settings-modal"); if (nbm) nbm.hidden = true; openNewbieTutorial(0); return; }
    if (t.closest("[data-newbie-close]")) { closeNewbieTutorial(); return; }
    if (t.closest("[data-newbie-next]")) { newbieStep = Math.min(NEWBIE_STEPS.length - 1, newbieStep + 1); renderNewbieStep(); return; }
    if (t.closest("[data-newbie-prev]")) { newbieStep = Math.max(0, newbieStep - 1); renderNewbieStep(); return; }
    if (t.closest("[data-newbie-finish]")) { closeNewbieTutorial(); return; }"""
assert old_h in s, "settings handler missing"
s = s.replace(old_h, new_h, 1)

# home guide card: insert before 03 card (or after 02). Add a new guide card 04
old_guide = """'<button class="fz-guide-card" type="button" data-docs-page="1"><em>03</em><b>' + (isArk ? "数据与来源" : "数据与更新") + '</b>"""
new_guide = """'<button class="fz-guide-card" type="button" data-newbie-open="1"><em>04</em><b>新手教程</b><p>由阿米娅和佩里卡用文字讲解网站用法，第一次进入会自动展示，也可以在这里重看。</p></button>' +
      '<button class="fz-guide-card" type="button" data-docs-page="1"><em>03</em><b>' + (isArk ? "数据与来源" : "数据与更新") + '</b>"""
assert old_guide in s, "guide 03 anchor missing"
s = s.replace(old_guide, new_guide, 1)

# auto-show on portal end
old_end = """    refreshGreetUI();
    showCurrentBroadcastSoon();
    if (typeof window.__EF_CENTER_PORTAL__ === "function") setTimeout(window.__EF_CENTER_PORTAL__, 0);"""
new_end = """    refreshGreetUI();
    showCurrentBroadcastSoon();
    if (typeof window.__EF_CENTER_PORTAL__ === "function") setTimeout(window.__EF_CENTER_PORTAL__, 0);
    maybeShowNewbie();"""
assert old_end in s, "portal end anchor missing"
s = s.replace(old_end, new_end, 1)

p.write_text(s, encoding="utf-8")
print("newbie tutorial added")
