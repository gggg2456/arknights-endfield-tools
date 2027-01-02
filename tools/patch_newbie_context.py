# -*- coding: utf-8 -*-
import pathlib

p = pathlib.Path("app.js")
s = p.read_text(encoding="utf-8")

start = s.index('  var NEWBIE_KEY = "ef_newbie_tutorial_v2";')
end = s.index('  var newbieStep = 0;', start)
new_block = r'''  var NEWBIE_KEY = "ef_newbie_tutorial_v2";
  var NEWBIE_PORTAL_STEPS = [
    { who: "amiya", text: "欢迎来到双游戏工具站，博士。这里同时收录《明日方舟》和《明日方舟：终末地》的 Wiki、资料和实用工具。" },
    { who: "perlica", text: "先在这里选择想进入的游戏：明日方舟专区或终末地专区；进入后也可以随时从顶部切回来。" },
    { who: "amiya", text: "顶部栏可以切换游戏、搜索内容、切换主题，右上角的新手教程按钮可以随时回播这段讲解。" },
    { who: "perlica", text: "准备好了就开始吧。选择游戏后，会有对应专区的专属教程：阿米娅讲解明日方舟 Wiki，佩里卡讲解终末地 Wiki。" }
  ];
  var NEWBIE_ARK_STEPS = [
    { who: "amiya", text: "博士，欢迎来到明日方舟 Wiki。我是阿米娅，接下来带你熟悉这个专区。" },
    { who: "amiya", target: "#ark-nav", text: "左侧是明日方舟专区导航：角色技能、皮肤、剧情、插图册、百科全书、道具、抽卡分析和卡池模拟都在这里。" },
    { who: "amiya", target: ".fz-hero, .fz-stats-row", text: "首页展示账号统计、游戏动态和内容入口；右侧还能看到近期新增干员、生日和实时统计。" },
    { who: "amiya", target: '[data-ark-view="charskills"]', text: "在「角色技能」里可以搜索干员，查看技能说明、SP 消耗和官方技能演示动图；点击技能即可查看。" },
    { who: "amiya", target: '[data-ark-view="gacha"], [data-ark-view="gachapool"]', text: "「抽卡分析」可以导入或记录抽卡数据，「卡池模拟」可以模拟抽卡；历史卡池也在这里查看。" },
    { who: "amiya", target: '[data-skland-action="start"]', text: "右上角「森空岛同步」可以同步账号的干员 Box、抽卡记录和基建数据；数据只保存在本地或你的站内账号里。" },
    { who: "amiya", target: "[data-settings-open]", text: "在设置里可以切换主题、按类别关闭图片资源加载来节省流量，也可以清除本地保存的数据。" },
    { who: "amiya", text: "以上就是明日方舟专区的用法。准备好了就点「开始使用」吧，博士。" }
  ];
  var NEWBIE_END_STEPS = [
    { who: "perlica", text: "管理员，欢迎来到终末地 Wiki。我是佩里卡，接下来带你熟悉这个专区。" },
    { who: "perlica", target: "#site-nav", text: "左侧是终末地专区导航：配队归档、BOX 与库存、基建蓝图、卡池模拟、档案、勋章和音乐等内容都在这里。" },
    { who: "perlica", target: ".fz-hero, .fz-stats-row", text: "首页展示账号统计、游戏动态和内容入口；右侧还能看到近期新增干员、生日和实时统计。" },
    { who: "perlica", target: '[data-home-go="comps"], [data-view="comps"]', text: "「配队归档」可以查看和保存配队方案；「BOX & 库存」可以录入自己的干员和武器，按持有情况筛选配队。" },
    { who: "perlica", target: '[data-view="blueprints"], [data-home-go="blueprints"]', text: "「基建蓝图库」收录了已核验的帝江号基建蓝图，可以按设施和布局查看方案。" },
    { who: "perlica", target: '[data-skland-action="start"]', text: "右上角「森空岛同步」可以读取账号的干员、武器、基建设施和抽卡记录，用来完善配队和库存。" },
    { who: "perlica", target: "[data-settings-open]", text: "在设置里可以切换主题、按类别关闭图片资源加载来节省流量，也可以清除本地保存的数据。" },
    { who: "perlica", text: "以上就是终末地专区的用法。准备好了就点「开始使用」吧，管理员。" }
  ];
  function newbieSteps() {
    if (document.body.classList.contains("portal-home")) return NEWBIE_PORTAL_STEPS;
    var g = (typeof currentGame !== "undefined" && currentGame) ? currentGame : (document.body.dataset.game || "");
    return g === "arknights" ? NEWBIE_ARK_STEPS : NEWBIE_END_STEPS;
  }
'''
s = s[:start] + new_block + s[end:]

# newbieWho: portal alternate, zone fixed
old_who = r'''  function newbieWho() {
    if (document.body.classList.contains("portal-home")) return (newbieStep % 2 === 0) ? "amiya" : "perlica";
    var g = (typeof currentGame !== "undefined" && currentGame) ? currentGame : (document.body.dataset.game || "");
    return g === "arknights" ? "amiya" : "perlica";
  }'''
new_who = r'''  function newbieWho() {
    if (document.body.classList.contains("portal-home")) return (newbieStep % 2 === 0) ? "amiya" : "perlica";
    var g = (typeof currentGame !== "undefined" && currentGame) ? currentGame : (document.body.dataset.game || "");
    return g === "arknights" ? "amiya" : "perlica";
  }'''
assert old_who in s
# no change needed but keep explicit

# positionNewbie step source
s = s.replace('''    var st = NEWBIE_STEPS[newbieStep] || NEWBIE_STEPS[0];
    var card = m.querySelector(".newbie-card"); var hl = m.querySelector(".newbie-highlight");''', '''    var steps = newbieSteps(); var st = steps[newbieStep] || steps[0];
    var card = m.querySelector(".newbie-card"); var hl = m.querySelector(".newbie-highlight");''', 1)

# renderNewbieStep
old_r = r'''    var st = NEWBIE_STEPS[newbieStep] || NEWBIE_STEPS[0];
    var who = newbieWho(); var sname = who === "amiya" ? "阿米娅" : "佩里卡";
    var dots = NEWBIE_STEPS.map(function (x, i) { return '<i class="' + (i === newbieStep ? "is-on" : "") + '"></i>'; }).join("");'''
new_r = r'''    var steps = newbieSteps(); var st = steps[newbieStep] || steps[0];
    var who = newbieWho(); var sname = who === "amiya" ? "阿米娅" : "佩里卡";
    var dots = steps.map(function (x, i) { return '<i class="' + (i === newbieStep ? "is-on" : "") + '"></i>'; }).join("");'''
assert old_r in s
s = s.replace(old_r, new_r, 1)
s = s.replace("(newbieStep >= NEWBIE_STEPS.length - 1 ?", "(newbieStep >= steps.length - 1 ?", 1)
s = s.replace("(newbieStep + 1) + ' / ' + NEWBIE_STEPS.length", "(newbieStep + 1) + ' / ' + steps.length", 1)

# openNewbieTutorial should clamp to current steps count
s = s.replace('''  function openNewbieTutorial(step) {
    newbieStep = Number(step) || 0;''', '''  function openNewbieTutorial(step) {
    var _steps = newbieSteps();
    newbieStep = Math.max(0, Math.min(_steps.length - 1, Number(step) || 0));''', 1)

# next handler uses steps length
s = s.replace('''    if (t.closest("[data-newbie-next]")) { newbieStep = Math.min(NEWBIE_STEPS.length - 1, newbieStep + 1); renderNewbieStep(); return; }''', '''    if (t.closest("[data-newbie-next]")) { var _ns = newbieSteps(); newbieStep = Math.min(_ns.length - 1, newbieStep + 1); renderNewbieStep(); return; }''', 1)

# finish/close maybe existing; ensure avatar label uses who
p.write_text(s, encoding="utf-8")
print("tutorial split into portal / Arknights / Endfield steps")
