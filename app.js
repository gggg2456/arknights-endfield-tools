/* runtime data loader boot */
(function () {
  "use strict";

  var TITLE = "明日方舟 × 终末地 · 工具站";
  var reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  var state = { data: null, view: "portal", arch: null, token: 0 };
  var OWNED_KEY = "endfield_owned_ops";
  var WEAPON_OWNED_KEY = "endfield_owned_weapons";
  var PLAN_KEY = "endfield_plan_ops";
  var MAX_PLAN = 12;
  var ownedFiles = [];   // 已拥有干员 file 数组（localStorage）
  var ownedWeapons = []; // 已拥有武器名称数组（localStorage）
  var invWeaponQuery = "";
  var sklandState = { sessionId: null, account: null, fields: {}, chars: [], weapons: [], arknightsRoles: [], achieve: null, preChars: null, preWeapons: null, qrTimer: null, cdTimer: null, qrExpiresAt: 0, ticket: "", device: "", flowSid: "" };
  var SKLAND_REMEMBER_KEY = "ef_remember_session";
  function sklandRememberKey() { return currentGame === "arknights" ? "ef_remember_session_ark" : SKLAND_REMEMBER_KEY; }
  function sklandRememberToken() { try { return localStorage.getItem(sklandRememberKey()) || ""; } catch (e) { return ""; } }
  function sklandSaveRemember(tok) { try { if (tok) { localStorage.setItem(sklandRememberKey(), String(tok)); if (sklandAccountMode() === "shared") localStorage.setItem(currentGame === "arknights" ? SKLAND_REMEMBER_KEY : "ef_remember_session_ark", String(tok)); } } catch (e) {} if (tok) sklandCloudPush(currentGame, tok); if (tok) { try { if (typeof siteCloudPushSnapshot === "function") siteCloudPushSnapshot(); } catch (e) {} } }
  function sklandCloudPush(game, tok) {
    if (!tok || typeof siteLoggedIn !== "function" || !siteLoggedIn()) return;
    try { sklandApi("/cloud-save", { method: "POST", body: { siteToken: siteSession().token, game: game === "arknights" ? "arknights" : "endfield", rememberToken: String(tok) } }).then(function () {}).catch(function () {}); } catch (e) {}
  }
  var sklandCloudPulling = false;
  function sklandCloudPull() {
    if (sklandCloudPulling || typeof siteLoggedIn !== "function" || !siteLoggedIn()) return;
    sklandCloudPulling = true;
    sklandApi("/cloud-get", { method: "POST", body: { siteToken: siteSession().token } }).then(function (j) {
      sklandCloudPulling = false;
      var g = (j && j.games) || {};
      var changed = false;
      if (g.endfield && g.endfield.rememberToken) { try { localStorage.setItem(SKLAND_REMEMBER_KEY, String(g.endfield.rememberToken)); } catch (e) {} changed = true; }
      if (g.arknights && g.arknights.rememberToken) { try { localStorage.setItem("ef_remember_session_ark", String(g.arknights.rememberToken)); } catch (e) {} changed = true; }
      // 跨域名/换浏览器时，本地没有该账号数据则从云端完整快照恢复（Box、档案、规划等）
      var hadLocal = false; try { ACCOUNT_DATA_KEYS.forEach(function (k) { if (localStorage.getItem(k) != null) hadLocal = true; }); } catch (e) {}
      if (!hadLocal && j && j.data && j.data.data && typeof j.data.data === "object") {
        try { Object.keys(j.data.data).forEach(function (k) { if (ACCOUNT_DATA_KEYS.indexOf(k) >= 0) localStorage.setItem(k, String(j.data.data[k])); }); } catch (e) {}
        try { ownedFiles = JSON.parse(localStorage.getItem(OWNED_KEY) || "[]") || []; ownedWeapons = JSON.parse(localStorage.getItem(WEAPON_OWNED_KEY) || "[]") || []; } catch (e) {}
        try { sklandRestoreProfile(); } catch (e) {}
        changed = true;
        showToast("已从云端恢复该账号的本地数据");
      }
      if (changed) {
        if (currentGame === "arknights" && g.arknights) localStorage.setItem(sklandRememberKey(), String(g.arknights.rememberToken));
        if (currentGame === "endfield" && g.endfield) localStorage.setItem(sklandRememberKey(), String(g.endfield.rememberToken));
        if (typeof accountCacheApplyUI === "function") { try { accountCacheApplyUI(); } catch (e) {} }
        showToast("已从站内账号恢复云端森空岛同步信息");
        try { sklandRestoreProfile(); } catch (e) {}
        if (sklandRememberToken() && typeof sklandTryAutoRestore === "function") setTimeout(function () { sklandTryAutoRestore(); }, 200);
      }
    }).catch(function () { sklandCloudPulling = false; });
  }
  window.__SKL_CLOUD_PULL__ = sklandCloudPull;
  function sklandAccountMode() { try { return localStorage.getItem("ef_skland_account_mode") === "shared" ? "shared" : "separate"; } catch (e) { return "separate"; } }
  function sklandAccountModeLabel() { return sklandAccountMode() === "shared" ? "结合共用同一账号" : "分开登录（两游戏各自账号）"; }
  function sklandTryAutoRestore() {
    var tok = sklandRememberToken();
    if (!tok || !sklandConfigured()) return;
    sklandNewFlowSid();
    sklandApi("/session/restore", { method: "POST", body: { token: tok, game: currentGame } }).then(function (d) {
      if (d && d.rememberToken) sklandSaveRemember(d.rememberToken);
      sklandApplySyncData(d || {}, (d && d.sessionId) || "");
    }).catch(function (e) {
      var m = (e && e.message) || "";
      if (/失效|过期|不存在|REMEMBER_EXPIRED|REMEMBER_FAILED|401|404/.test(m)) {
        try {
          localStorage.removeItem(sklandRememberKey());
          localStorage.removeItem(sklandProfileKey());
          if (sklandAccountMode() === "shared") localStorage.removeItem(currentGame === "arknights" ? "ef_saved_profile" : "ef_saved_profile_ark");
        } catch (x) {}
        sklandState.account = null; sklandState.fields = {}; sklandState.chars = []; sklandState.weapons = [];
        renderSidebarAccount(); try { applyGuestGate(); } catch (x) {}
        if (currentGame === "arknights" && window.__ARK_APP__) { try { window.__ARK_APP__.render(); } catch (x) {} }
        else if (state.view === "home") renderHome();
        else if (state.view === "gacha") renderGacha();
        else if (state.view === "riic") renderRiic();
        showToast("森空岛同步已失效（后端账户变更后需重新同步），请重新扫码或导入凭证");
      }
    });
  }
  var planFiles = [];    // 角色计划干员 file 数组（localStorage）
  var onlyOwned = false;
  var charQuery = "";           // 全角色页搜索
  var charStar = "all";         // 星级筛选
  var charClass = "all";        // 职业筛选
  var INV_STORE_KEY = "ef_inventory_data";
  var invTab = "box";           // 库存页当前 Tab：box / res
  var invCat = "all";           // 资源分类筛选
  var invQuery = "";            // 资源搜索
  var invDraft = null;
  var invLoaded = false;
  var compIndex = {};   // compId -> { comp, archName }
  var charIndex = {};   // 干员名 -> characters[] 条目（唯一来源）
  var charByFile = {};  // 干员 file -> characters[] 条目
  var weaponMap = {};   // 武器名 -> weapons{} 条目（唯一定义）
  var weaponIndex = {}; // 归一化武器名 -> { name, stats, locations, priority }
  var charFilter = "all";
  var charTags = [];
  var boxSim = false;
  var simFiles = null;

  // 武器名比对：去空格、去标点、忽略大小写
  function normName(v) {
    return String(v || "").replace(/[\s·：:\.。\"'“”‘’「」()（）\[\]【】]/g, "").toLowerCase();
  }

  // 相对路径统一加 ./ 前缀（GitHub Pages 项目站子路径安全）
  function relSrc(p) {
    if (!p) return "";
    if (/^(?:[a-z]+:)?\/\//i.test(p) || p.indexOf("data:") === 0 || p.indexOf("./") === 0 || p.indexOf("/") === 0) return p;
    return "./" + p;
  }

  function indexData(data) {
    charIndex = {}; charByFile = {}; weaponMap = {}; weaponIndex = {};
    ((data && data.characters) || []).forEach(function (c) {
      if (c && c.name) charIndex[c.name] = c;
      if (c && c.file) charByFile[c.file] = c;
    });
    try {
      var savedCid = JSON.parse(localStorage.getItem("ef_charid_map_v1") || "{}");
      Object.keys(savedCid).forEach(function (n) { var cc = charIndex[n]; if (cc && !cc.charId && savedCid[n]) { cc.charId = String(savedCid[n]); cc.id = String(savedCid[n]); } });
    } catch (e) {}
    var wm = (data && data.weapons) || {};
    Object.keys(wm).forEach(function (k) {
      var w = wm[k];
      if (!w) return;
      weaponMap[w.name] = w;
      weaponIndex[normName(w.name)] = {
        name: w.name, stats: w.stats || null, locations: w.farmLocations || [],
        priority: w.priority || "", verification: w.verification || null
      };
    });
  }

  function weaponDef(name) {
    return weaponMap[name] || { name: name, icon: null, iconLocal: null, stats: null, farmLocations: [] };
  }

  // 干员武器桶（名字数组）→ 武器对象桶
  function resolveWeapons(buckets) {
    var out = {};
    ["signature", "battlepass", "transition", "other"].forEach(function (b) {
      out[b] = ((buckets || {})[b] || []).map(function (nm) {
        return typeof nm === "string" ? weaponDef(nm) : nm;
      });
    });
    return out;
  }

  // 配队里的引用 {ref, alternatives} / flex → 完整干员对象（从 characters 合并）
  function resolveOp(op) {
    if (!op) return { kind: "flex", name: "补位", alternatives: [] };
    if (typeof op === "string") op = { ref: op };
    if (op.kind === "flex") return { kind: "flex", name: op.name || "补位", alternatives: [] };
    var nm = op.ref || op.name || "";
    var c = charIndex[nm];
    if (!c) {
      return { kind: "char", name: nm, element: "physical", avatar: "", avatarLocal: "",
               equipment: [], weapons: resolveWeapons({}), alternatives: [], _missing: true };
    }
    var out = {};
    Object.keys(c).forEach(function (k) { out[k] = c[k]; });
    out.kind = "char";
    out.weapons = resolveWeapons(c.weapons);
    out.alternatives = (op.alternatives || []).map(function (n) {
      var an = typeof n === "string" ? n : (n.ref || n.name || "");
      var a = charIndex[an] || {};
      return { name: an, file: a.file || "", element: a.element || "physical",
               avatar: a.avatar || "", avatarLocal: a.avatarLocal || "" };
    });
    return out;
  }

  function weaponLookup(name) {
    return weaponIndex[normName(name)] ||
      { name: name, stats: null, locations: [], priority: "", verification: null };
  }

  /* ---------- 我的 Box / 角色计划：存储与联动 ---------- */
  function loadStore() {
    try {
      var o = JSON.parse(localStorage.getItem(OWNED_KEY) || "[]");
      ownedFiles = Array.isArray(o) ? o.filter(function (x) { return typeof x === "string"; }) : [];
    } catch (e) { ownedFiles = []; }
    try {
      var wo = JSON.parse(localStorage.getItem(WEAPON_OWNED_KEY) || "[]");
      ownedWeapons = Array.isArray(wo) ? wo.filter(function (x) { return typeof x === "string"; }) : [];
    } catch (e) { ownedWeapons = []; }
    try {
      var pl = JSON.parse(localStorage.getItem(PLAN_KEY) || "[]");
      planFiles = Array.isArray(pl) ? pl.filter(function (x) { return typeof x === "string"; }).slice(0, MAX_PLAN) : [];
    } catch (e) { planFiles = []; }
  }
  function saveOwned() {
    try { localStorage.setItem(OWNED_KEY, JSON.stringify(ownedFiles)); } catch (e) {}
  }
  function saveOwnedWeapons() {
    try { localStorage.setItem(WEAPON_OWNED_KEY, JSON.stringify(ownedWeapons)); } catch (e) {}
  }
  function isOwnedWeapon(n) { return isOwnedWeaponList(n); }
  function isOwnedWeaponList(n) { return !!n && ownedWeapons.indexOf(n) >= 0; }
  function weaponNamesFromData() {
    return Object.keys(weaponMap).sort(function (a, b) { return a.localeCompare(b, "zh-Hans-CN"); });
  }
  function matchWeaponNames(names) {
    var out = [], ignored = 0;
    (names || []).forEach(function (raw) {
      if (raw == null) return;
      var s = String(raw).trim();
      if (!s) return;
      var hit = null;
      if (weaponMap[s]) hit = s;
      if (!hit) {
        var low = normName(s);
        Object.keys(weaponMap).some(function (n) { if (normName(n) === low) { hit = n; return true; } return false; });
      }
      if (hit) { if (out.indexOf(hit) < 0) out.push(hit); }
      else ignored++;
    });
    return { names: out, ignored: ignored };
  }
  function savePlan() {
    try { localStorage.setItem(PLAN_KEY, JSON.stringify(planFiles)); } catch (e) {}
  }
  function downloadBoxSample() {
    var chars = ((state.data && state.data.characters) || []).slice(0, 3);
    var files = chars.map(function (c) { return c.file; }).filter(Boolean);
    var names = chars.map(function (c) { return c.name; }).filter(Boolean);
    var weapons = [];
    chars.forEach(function (c) {
      var sig = ((c.weapons || {}).signature || [])[0];
      if (sig && weapons.indexOf(sig) < 0) weapons.push(sig);
    });
    var payload = { version: (state.data && state.data.version) || "latest", exportedAt: new Date().toISOString(), owned: files, names: names, weapons: weapons };
    try {
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = "endfield-box-sample.json"; a.style.display = "none";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    } catch (e) {}
    showToast("已下载示例文件（endfield-box-sample.json）");
  }
  function openHelpModal() {
    var m = document.getElementById("help-modal");
    if (!m) return;
    m.innerHTML = '<div class="modal-box help-modal-box">' +
      '<button class="modal-close" type="button" data-close="help-modal">关闭</button>' +
      '<h3 id="help-title">使用帮助</h3>' +
      '<div class="bp-sec">1. 设置 Box 的 3 种方式</div><p class="plan-note">手动勾选（即时保存 localStorage）；文件导入（.json/.txt/.csv，可下载示例文件）；粘贴名单（逗号或换行）。森空岛同步仅在配置本站 Worker 代理时可用。</p>' +
      '<div class="bp-sec">2. 装备备选切换</div><p class="plan-note">配队详情里干员装备支持多个方案，通过方案标签原地切换，不影响其他干员。</p>' +
      '<div class="bp-sec">3. 武器弹窗内容</div><p class="plan-note">点击武器可查看基础/附加/技能属性、基质刷取地点与第三方外链；无数据时显示待确认/待补，不编造。</p>' +
      '<div class="bp-sec">4. 生成分享图</div><p class="plan-note">配队详情可生成竖版一图流海报与横版速览图 PNG，失败时提供直接截屏兜底。</p>' +
      '</div>';
    m.hidden = false;
  }
  function isOwnedFile(f) { return !!f && ownedFiles.indexOf(f) >= 0; }
  function opOwned(op) {
    if (!op || op.kind === "flex") return true;
    return isOwnedFile(op.file);
  }
  function boxBarHTML(variant) {
    return '<button class="btn-ghost" type="button" data-box-action="manual">手动勾选</button>' +
      '<button class="btn-ghost" type="button" data-box-action="import">文件导入</button>' +
      '<button class="btn-ghost" type="button" data-box-action="export">导出 Box</button>' +
      '<button class="btn-ghost" type="button" data-box-action="clear">清空</button>' +
      '<span class="box-sep"></span>' +
      '<button class="btn-ghost" type="button" data-box-action="plan">角色计划 (' + planFiles.length + ')</button>' +
      (variant === "chars"
        ? '<label class="box-toggle"><input type="checkbox" id="only-owned"' + (onlyOwned ? ' checked' : '') + '> 只看已拥有</label>'
        : "");
  }
  function updateBoxBars() {
    var home = $("#box-bar-home");
    if (home) home.innerHTML = boxBarHTML("home");
    var chars = $("#view-chars");
    if (chars && !chars.hidden) {
      var b = chars.querySelector(".boxbar");
      if (b) b.innerHTML = boxBarHTML("chars");
    }
  }
  function refreshCharOwnershipDOM() {
    var v = $("#view-chars");
    if (!v) return;
    $$(".charcard", v).forEach(function (card) {
      var f = card.getAttribute("data-file");
      var own = isOwnedFile(f);
      card.classList.toggle("is-owned", own);
      card.classList.toggle("is-unowned", !own);
      var tag = card.querySelector(".owned-tag");
      if (tag) tag.hidden = own;
      var oc = card.querySelector(".char-own-check");
      if (oc) oc.checked = own;
      var pc = card.querySelector(".char-plan-check");
      if (pc) pc.checked = planFiles.indexOf(f) >= 0;
    });
    applyCharFilter(charFilter);
  }
  function refreshAfterOwned() {
    renderSidebarAccount();
    updateBoxBars();
    if (state.view === "home") renderHome();
    else if (state.view === "arch" && state.arch) openArch(state.arch.id);
    else if (state.view === "chars") {
      refreshCharOwnershipDOM();
      var gm = $("#box-modal");
      if (gm && !gm.hidden) {
        var cnt = gm.querySelectorAll(".box-grid-check").length;
        $$(".box-grid-check", gm).forEach(function (cb) {
          cb.checked = isOwnedFile(cb.getAttribute("data-file"));
          if (cb.parentNode) cb.parentNode.classList.toggle("is-owned", cb.checked);
        });
      }
    }
    else if (state.view === "inventory") renderInventory();
  }
  function refreshPlanUI() {
    updateBoxBars();
    $$(".char-plan-check").forEach(function (cb) {
      cb.checked = planFiles.indexOf(cb.getAttribute("data-file")) >= 0;
    });
    if (state.view === "inventory") renderInventory();
  }

  /* ---------- 我的 Box 弹窗 ---------- */
  function setBoxStatus(msg, isErr) {
    var el = $("#box-status");
    if (!el) return;
    el.textContent = msg || "";
    el.classList.toggle("is-err", !!isErr);
  }
  function renderBoxModal(tab) {
    var m = $("#box-modal");
    var chars = (state.data && state.data.characters) || [];
    var tabs = [["manual", "手动勾选"], ["file", "文件导入"]];
    var pane = "";
    if (tab === "file") {
      pane = '<div class="box-pane">' +
        '<p class="box-guide">上传本地文件导入 Box（.json / .txt / .csv）。FileReader 本地读取，不发起网络请求。</p>' +
        '<div class="box-format"><b>支持格式与字段示例</b><br>' +
          '<b>Box 文件（.json）</b>：支持本站导出的 Box 文件与含干员名单的 JSON 文件；文件只用于导入识别，不会在页面上直接显示原始内容。<br>' +
          '<code>.txt</code>：逗号 / 空格 / 换行分隔干员名，例如 <code>明河, 弭弗, 陈千语</code><br>' +
          '<code>.csv</code>：按逗号分隔干员名，首行可含表头。</div>' +
        '<label class="field">选择 Box 文件<input type="file" id="box-file" accept=".json,.txt,.csv"></label>' +
        '<div class="bp-actions"><button class="btn-ghost" type="button" data-box-action="download-sample">下载示例文件</button></div>' +
        '<p class="box-guide">JSON 会递归识别 name / cnName / charName / file / avatar / id 字段；TXT/CSV 按逗号、空格、换行分隔干员名。本站导出的 endfield-box.json 可直接再次导入。</p>' +
        '<p class="box-status" id="box-status"></p></div>';
    } else {
      pane = '<div class="box-pane">' +
        '<p class="box-guide">' + (boxSim ? '模拟模式：临时勾选不会写入 localStorage；可组队伍与缺员实时预览，确认后点击「应用到我的 Box」。' : '勾选你已拥有的干员（36 名），即时生效并保存在本机 localStorage（key：endfield_owned_ops）。') + '</p>' +
        '<div class="box-sim-bar"><label><input type="checkbox" id="box-sim-toggle"' + (boxSim ? ' checked' : '') + '> 模拟模式（不写 localStorage）</label>' +
          '<button class="btn-ghost" type="button" data-box-action="sim-apply"' + (boxSim ? '' : ' disabled') + '>应用到我的 Box</button>' +
          '<button class="btn-ghost" type="button" data-box-action="sim-exit"' + (boxSim ? '' : ' disabled') + '>退出模拟</button>' +
          '<button class="btn-ghost" type="button" data-help-open="1">使用帮助</button></div>' +
        '<div id="box-sim-preview" class="box-sim-preview"' + (boxSim ? '' : ' hidden') + '></div>' +
        '<div class="box-checkgrid">' + chars.map(function (ch) {
          var own = boxSim ? (simFiles || []).indexOf(ch.file) >= 0 : isOwnedFile(ch.file);
          return '<label class="' + (own ? 'is-owned' : '') + '"><input type="checkbox" class="box-grid-check" data-file="' +
            esc(ch.file) + '"' + (own ? ' checked' : '') + '>' + esc(ch.name) + '</label>';
        }).join("") + '</div>' +
        '<div class="box-paste-row"><textarea id="box-paste" rows="2" placeholder="粘贴名单导入：干员名用逗号或换行分隔（如：明河, 弭弗, 陈千语）"></textarea>' +
        '<button class="btn-ghost" type="button" data-box-action="paste">按名单勾选</button></div>' +
        '<p class="box-status" id="box-status"></p></div>';
    }
    m.innerHTML = '<div class="modal-box box-modal-box">' +
      '<button class="modal-close" type="button" data-close="box-modal">关闭</button>' +
      '<h3 id="box-modal-title">我的 Box</h3>' +
      '<div class="box-tabs">' + tabs.map(function (t) {
        return '<button class="box-tab' + (t[0] === tab ? " is-active" : "") + '" type="button" data-box-tab="' + t[0] + '">' + t[1] + '</button>';
      }).join("") + '</div>' + pane + '</div>';
    if (tab !== "file" && boxSim) renderBoxSimPreview();
  }
  function openBoxModal(tab) {
    boxSim = false; simFiles = null;
    renderBoxModal(tab || "manual");
    $("#box-modal").hidden = false;
  }
  function renderBoxSimPreview() {
    var box = document.getElementById("box-sim-preview");
    if (!box) return;
    if (!boxSim || !simFiles) { box.hidden = true; box.innerHTML = ""; return; }
    var simSet = {};
    simFiles.forEach(function (f) { simSet[f] = 1; });
    var total = 0, ok = 0, missingAll = [];
    (state.data.archetypes || []).forEach(function (a) {
      [a.mainComp].concat(a.subComps || []).forEach(function (comp) {
        if (!comp) return;
        total++;
        var miss = [];
        (comp.ops || []).forEach(function (op) {
          if (!op || op.kind === "flex") return;
          var nm = op.ref || op.name || "";
          var ch = charIndex[nm];
          var f = ch ? ch.file : nm;
          if (!simSet[f]) { if (miss.indexOf(nm) < 0) miss.push(nm); if (missingAll.indexOf(nm) < 0) missingAll.push(nm); }
        });
        if (!miss.length) ok++;
      });
    });
    var misses = [];
    (state.data.archetypes || []).forEach(function (a) {
      [a.mainComp].concat(a.subComps || []).forEach(function (comp) {
        if (!comp) return;
        var miss = [];
        (comp.ops || []).forEach(function (op) {
          if (!op || op.kind === "flex") return;
          var nm = op.ref || op.name || "";
          var ch = charIndex[nm]; var f = ch ? ch.file : nm;
          if (!simSet[f] && miss.indexOf(nm) < 0) miss.push(nm);
        });
        if (miss.length) misses.push(a.name + (comp === a.mainComp ? "·主" : "·副") + " 缺 " + miss.join("、"));
      });
    });
    box.hidden = false;
    box.innerHTML = '<b>模拟中（尚未写入我的 Box）</b><br>可组队伍：<b>' + ok + ' / ' + total + '</b> · 缺员干员：<b>' + missingAll.length + '</b> 人' +
      (missingAll.length ? '（' + esc(missingAll.join("、")) + '）' : '') +
      (misses.length ? '<br>' + misses.map(esc).join('<br>') : '<br>所有已选配队均可组成');
  }
  /* ---------- Box 文件导入 / 粘贴名单 / 导出 ---------- */
  function matchNamesToFiles(names) {
    var files = [], ignored = 0, seenTok = {};
    (names || []).forEach(function (raw) {
      if (raw == null) return;
      var s = String(raw).trim();
      if (!s) return;
      if (seenTok[s]) return;
      seenTok[s] = 1;
      var hit = charIndex[s] || charByFile[s];
      if (!hit) {
        var low = s.toLowerCase().replace(/\.png$/i, "").replace(/^.*[\/\\]/, "");
        Object.keys(charByFile).some(function (f) {
          if (f.toLowerCase() === low) { hit = charByFile[f]; return true; }
          return false;
        });
        if (!hit) {
          Object.keys(charIndex).some(function (cn) {
            var ch = charIndex[cn];
            if (String(ch.name).toLowerCase() === low) { hit = ch; return true; }
            return false;
          });
        }
      }
      if (hit) { if (files.indexOf(hit.file) < 0) files.push(hit.file); }
      else ignored++;
    });
    return { files: files, ignored: ignored };
  }
  function collectTokensFromJSON(obj, out, keyHit) {
    if (obj == null) return;
    if (typeof obj === "string") { out.push(obj); return; }
    if (Array.isArray(obj)) { obj.forEach(function (v) { collectTokensFromJSON(v, out, keyHit); }); return; }
    if (typeof obj === "object") {
      Object.keys(obj).forEach(function (k) {
        var v = obj[k];
        if (/^(weapons?|ownedWeapons|weapon_names)$/i.test(k)) return;
        if (/^(name|cnName|charName|file|avatar|id|owned|names|characters|operators|roles|list)$/i.test(k)) {
          if (k === "owned" && Array.isArray(v)) { v.forEach(function (x) { out.push(x); }); }
          else collectTokensFromJSON(v, out, keyHit);
        } else if (v !== null && typeof v === "object") {
          collectTokensFromJSON(v, out, keyHit);
        }
      });
    }
  }
  function parseBoxText(text) {
    var tokens = [];
    var t = String(text || "").trim();
    if (!t) return tokens;
    if (t.charAt(0) === "{" || t.charAt(0) === "[") {
      try { var j = JSON.parse(t); collectTokensFromJSON(j, tokens, false); return tokens; } catch (e) {}
    }
    return t.split(/[\s,，;；、]+/).filter(Boolean);
  }
  function parseBoxWeapons(text) {
    var weapons = [];
    try {
      var j = JSON.parse(String(text || ""));
      if (j && typeof j === "object" && !Array.isArray(j)) {
        var arr = j.weapons || j.ownedWeapons || j.weapon_names;
        if (Array.isArray(arr)) weapons = arr;
      }
    } catch (e) {}
    return weapons;
  }
  function applyBoxImportText(text) {
    var tokens = parseBoxText(text || "");
    var m = matchNamesToFiles(tokens);
    var wm = matchWeaponNames(parseBoxWeapons(text || ""));
    if (!m.files.length && !wm.names.length) return { ok: false };
    ownedFiles = m.files; ownedWeapons = wm.names; saveOwned(); saveOwnedWeapons();
    return { ok: true, chars: m.files.length, charsIgnored: m.ignored, weapons: wm.names.length, weaponsIgnored: wm.ignored };
  }
  function handleBoxFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var r = applyBoxImportText(reader.result || "");
      if (!r.ok) {
        setBoxStatus("未识别到本站干员或武器，请检查格式或改用手动勾选", false);
        return;
      }
      refreshAfterOwned();
      setBoxStatus("已从文件导入 " + r.chars + " 名干员、" + r.weapons + " 把武器（忽略 " + r.charsIgnored + " 个干员项、" + r.weaponsIgnored + " 个武器项）", false);
    };
    reader.onerror = function () { setBoxStatus("文件读取失败，请重试或改用手动勾选", false); };
    reader.readAsText(file, "utf-8");
  }
  function pasteBoxNames() {
    var ta = $("#box-paste");
    var tokens = parseBoxText(ta ? ta.value : "");
    if (!tokens.length) { setBoxStatus("请先粘贴干员名单（逗号或换行分隔）", false); return; }
    var m = matchNamesToFiles(tokens);
    if (!m.files.length) { setBoxStatus("未识别到本站干员，请检查格式或改用手动勾选", false); return; }
    ownedFiles = ownedFiles.slice();
    m.files.forEach(function (f) { if (ownedFiles.indexOf(f) < 0) ownedFiles.push(f); });
    saveOwned(); refreshAfterOwned();
    setBoxStatus("已匹配 " + m.files.length + " 名干员，Box 已更新（忽略 " + m.ignored + " 项）", false);
  }
  function exportBox() {
    var names = ownedFiles.map(function (f) { return charByFile[f] ? charByFile[f].name : null; }).filter(Boolean);
    var payload = { version: (state.data && state.data.version) || "latest", exportedAt: new Date().toISOString(),
                    owned: ownedFiles.slice(), names: names, weapons: ownedWeapons.slice() };
    var text = JSON.stringify(payload, null, 2);
    var done = function () {
      try {
        var blob = new Blob([text], { type: "application/json" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url; a.download = "endfield-box.json"; a.style.display = "none";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      } catch (e) {}
      showToast("已导出 Box（endfield-box.json）");
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(names.join(",")).then(done, done);
        return;
      }
    } catch (e) {}
    done();
  }
  /* ---------- 角色计划 ---------- */
  function planSummary() {
    var chars = planFiles.map(function (f) { return charByFile[f]; }).filter(Boolean);
    return { chars: chars };
  }
  function renderPlanModal() {
    var m = $("#plan-modal");
    var sum = planSummary();
    var html = '<div class="modal-box plan-modal-box">' +
      '<button class="modal-close" type="button" data-close="plan-modal">关闭</button>' +
      '<h3 id="plan-modal-title">角色计划 (' + planFiles.length + ' / ' + MAX_PLAN + ')</h3>' +
      '<p class="plan-note">在「全部角色」展开卡片后勾选「加入角色计划」；数据保存在本机 localStorage（key：endfield_plan_ops）。仅作为角色关注清单，不计算任何养成资源。</p>';
    if (!sum.chars.length) {
      html += '<p class="plan-note" style="margin-top:12px">还没有选择干员。</p></div>';
      m.innerHTML = html; m.hidden = false; return;
    }
    html += '<div class="plan-sec">已选干员（' + sum.chars.length + '）</div><div class="plan-list">' +
      sum.chars.map(function (ch) {
        return '<span class="plan-pill">' + esc(ch.name) + '<button type="button" data-plan-remove="' + esc(ch.file) + '" title="移除">×</button></span>';
      }).join("") + '</div></div>';
    m.innerHTML = html;
    m.hidden = false;
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function firstChar(name) {
    var cps = Array.from(String(name || "").trim());
    return cps.length ? cps[0] : "?";
  }
  function fadeMs() { return reduceMQ.matches ? 0 : 180; }
  function elLabel(key) {
    var map = (state.data && state.data.elements) || {};
    return (map[key] && map[key].label) || key || "—";
  }

  /* ---------- 图标：本地 → raw → 色块 ---------- */
  function onIconError(ev) {
    var img = ev.currentTarget;
    if (!img || !img.parentNode) return;
    if (img.dataset.stage === "0" && img.dataset.raw) {
      img.dataset.stage = "1";
      img.src = img.dataset.raw;
      return;
    }
    img.dataset.stage = "2";
    img.parentNode.classList.add("is-fallback");
    img.parentNode.removeChild(img);
  }

  function wireIcons(root) {
    $$("img[data-stage]", root).forEach(function (img) {
      img.addEventListener("error", onIconError);
      if (img.complete && img.naturalWidth === 0) onIconError({ currentTarget: img });
    });
  }

  function tileHTML(op) {
    if (op.kind === "flex") {
      return '<span class="op is-flex">' +
        '<span class="op-ico" aria-hidden="true">+</span>' +
        '<span class="op-name">' + esc(op.name) + '</span>' +
        '</span>';
    }
    var raw = op.avatar || op.icon || "";
    var src = relSrc(op.avatarLocal || op.iconLocal || raw);
    return '<span class="op" data-el="' + esc(op.element || "physical") + '">' +
      '<span class="op-ico">' +
        '<img src="' + esc(src) + '" alt="' + esc(op.name) + '" width="32" height="32" ' +
        'decoding="async" data-raw="' + esc(raw) + '" data-stage="0">' +
        '<span class="op-fb" aria-hidden="true">' + esc(firstChar(op.name)) + '</span>' +
      '</span>' +
      '<span class="op-name">' + esc(op.name) + '</span>' +
      '</span>';
  }

  function opRowHTML(ops) {
    var parts = [];
    (ops || []).forEach(function (raw) {
      var op = resolveOp(raw);
      parts.push(tileHTML(op));
      (op.alternatives || []).forEach(function (alt) {
        parts.push('<span class="alt-or" aria-hidden="true">或</span>');
        parts.push(tileHTML(alt));
      });
    });
    return '<span class="oprow">' + parts.join("") + '</span>';
  }

  function miniIconHTML(op) {
    if (op.kind === "flex") return '<span class="mini-ico mini-flex" aria-hidden="true">+</span>';
    var raw = op.avatar || op.icon || "";
    var src = relSrc(op.avatarLocal || op.iconLocal || raw);
    return '<span class="mini-ico" data-el="' + esc(op.element || "physical") + '">' +
      '<img src="' + esc(src) + '" alt="" width="24" height="24" ' +
      'decoding="async" data-raw="' + esc(raw) + '" data-stage="0">' +
      '<span class="op-fb" aria-hidden="true">' + esc(firstChar(op.name)) + '</span>' +
      '</span>';
  }

  // equipment 值支持两种形态：字符串（旧数据）与 {set, source, url}
  var WLABEL = { signature: "专武", battlepass: "通行证", transition: "过渡", other: "其他" };

  function itemImg(entry, cls) {
    if (!entry || !entry.name) return "";
    var src = relSrc(entry.iconLocal || entry.icon || "");
    if (!src) {
      return '<span class="' + cls + ' is-none">' + esc(firstChar(entry.name)) + '</span>';
    }
    return '<span class="' + cls + '">' +
      '<img src="' + esc(src) + '" alt="" data-raw="' + esc(entry.icon || "") +
      '" data-stage="0" decoding="async">' +
      '<span class="op-fb" aria-hidden="true">' + esc(firstChar(entry.name)) + '</span>' +
      '</span>';
  }

  function gearSlotHTML(piece) {
    return '<div class="gearslot' + (piece.missing ? " is-empty" : "") + '">' + itemImg(piece, "gicon") +
      '<div class="gmeta">' +
        '<span class="lvl">Lv.' + esc(piece.level || "—") + '</span>' +
        '<span class="gname">' + esc(piece.name) + '</span>' +
      '</div></div>';
  }

  function gearGridHTML(items) {
    var pieces = (items || []).slice(0, 4);
    while (pieces.length < 4) pieces.push({ name: "装备待补", level: "—", kind: "part", missing: true });
    return pieces.map(gearSlotHTML).join("");
  }
  // 装备区固定 4 格图标槽（2×2）；多方案时显示标签原地切换（只重画该卡片的 4 格）
  function gearBlockHTML(op) {
    if (!verifyOK(op.equipmentVerification)) return '<p class="oc-warn">装备待多方核验（暂不上项目）：需至少 2 个独立来源确认。</p>';
    var vars = (op.equipmentVariants && op.equipmentVariants.length) ? op.equipmentVariants
      : [{ label: "主推方案", isDefault: true, items: op.equipment || [] }];
    var defIdx = 0;
    vars.forEach(function (v, i) { if (v.isDefault) defIdx = i; });
    var tabs = vars.length > 1 ? '<div class="eq-tabs" role="tablist" aria-label="装备方案">' + vars.map(function (v, i) {
      return '<button class="eq-tab' + (i === defIdx ? " is-active" : "") + '" type="button" role="tab" aria-selected="' +
        (i === defIdx ? "true" : "false") + '" data-eq-tab="' + i + '" title="' + esc(v.note || "") + '">' + esc(v.label) + '</button>';
    }).join("") + "</div>" : "";
    return tabs + '<div class="geargrid" data-eq-grid>' + gearGridHTML(vars[defIdx].items) + "</div>";
  }

  // 武器整块是一个按钮：点任意位置都弹「武器基质」弹窗（属性 + 地点）
  function weaponButtonHTML(wp) {
    return '<button class="witem" type="button" data-weapon="' + esc(wp.name) +
      '" title="查看武器基质与刷取地点">' + itemImg(wp, "wicon") +
      '<span class="wname">' + esc(wp.name) + '</span>' +
      (wp.iconNote ? '<span class="wicon-note">' + esc(wp.iconNote) + '</span>' : '') + '</button>';
  }

  function weaponsHTML(op) {
    var buckets = op.weapons || {};
    var groups = [];
    ["signature", "battlepass", "transition", "other"].forEach(function (k) {
      var list = (buckets[k] || []).filter(function (n) { var w = (typeof n === 'string') ? weaponLookup(n) : n; return verifyOK(w && w.verification); });
      if (!list.length) return;
      groups.push('<div class="wgroup" data-w="' + k + '"><span class="wlabel">' + WLABEL[k] + '</span>' +
        '<div class="wlist">' + list.map(weaponButtonHTML).join("") + '</div></div>');
    });
    return groups.length ? groups.join("") : '<p class="wempty">武器待补</p>';
  }

  function opCardHTML(op, comp) {
    if (op.kind === "flex") {
      return '<div class="opcard is-flex">' +
        '<div class="oc-left"><span class="ava is-flex">+</span>' +
          '<span class="ava-name">' + esc(op.name) + '</span></div>' +
        '<div class="oc-mid"><p class="tbd">自由位：按当期 boss 与练度补人</p></div>' +
        '<div class="oc-right"><p class="wempty">武器待补</p></div></div>';
    }
    return '<div class="opcard" data-op="' + esc(op.name) + '">' +
      '<div class="oc-left">' +
        '<span class="ava" data-el="' + esc(op.element || "physical") + '">' +
          '<img src="' + esc(relSrc(op.avatarLocal || op.avatar || "")) + '" alt="' + esc(op.name) +
          '" width="64" height="64" data-raw="' + esc(op.avatar || "") + '" data-stage="0">' +
          '<span class="op-fb" aria-hidden="true">' + esc(firstChar(op.name)) + '</span>' +
          (op.tag ? '<span class="ava-tag">' + esc(op.tag) + '</span>' : '') +
        '</span>' +
        '<span class="ava-name">' + esc(op.name) + '</span>' +
      '</div>' +
      '<div class="oc-mid">' +
        '<div class="gear-head"><span>装备</span></div>' +
        gearBlockHTML(op) +
        (verifyOK(op.equipmentVerification) ? '<p class="oc-src">' + verifyBadgeHTML(op.equipmentVerification, "装备多方核验") + '</p>' : '') +
        (op.equipmentSource ? '<p class="oc-src">来源：' + esc(op.equipmentSource) + '</p>' : '') +
        (op.warning ? '<p class="oc-warn">⚠ ' + esc(op.warning) + '</p>' : '') +
        (op.note ? '<p class="oc-note">' + esc(op.note) + '</p>' : '') +
      '</div>' +
      '<div class="oc-right">' + weaponsHTML(op) +
        ((op.alternatives || []).length
          ? '<p class="oc-alt">备选：' + op.alternatives.map(function (a) {
              return '<span class="alt-name">' + esc(a.name) + '</span>';
            }).join(" / ") + '</p>'
          : "") +
      '</div>' +
      '</div>';
  }

  function opCardsHTML(comp) {
    return '<div class="opcards">' + (comp.ops || []).map(function (raw) {
      return opCardHTML(resolveOp(raw), comp);
    }).join("") + '</div>';
  }

  function eqSourcesHTML(comp) {
    var order = [];
    (comp.ops || []).forEach(function (raw) {
      var src = resolveOp(raw).equipmentSource;
      if (src && order.indexOf(src) < 0) { order.push(src); }
    });
    if (!order.length) return "";
    return '<p class="eq-src">装备来源：' + order.map(function (s, i) {
      return '<span class="eq-mark">' + (i + 1) + '</span> ' + esc(s);
    }).join("　") + '　｜　装备数据随社区攻略更新补全</p>';
  }


  function notesHTML(comp) {
    if (!comp.notes || !comp.notes.length) return "";
    return '<ul class="notes">' + comp.notes.map(function (n) {
      return '<li>' + esc(n) + '</li>';
    }).join("") + '</ul>';
  }

  function verifyOK(v) {
    if (!v || v.status !== "verified" || v.confirmed !== true || !Array.isArray(v.sources)) return false;
    var seen = {}, n = 0;
    v.sources.forEach(function (x) { var k = String(x || "").trim(); if (k && !seen[k]) { seen[k] = 1; n++; } });
    return n >= 2;
  }
  function verifyText(v) {
    if (!v || !Array.isArray(v.sources)) return "";
    return v.sources.filter(Boolean).join(" / ");
  }
  function verifyBadgeHTML(v, label) {
    if (!verifyOK(v)) return '<span class="verify-badge is-pending">' + esc(label || "多方核验") + '：待多方核验（暂不上项目）</span>';
    return '<span class="verify-badge">✓ ' + esc(label || "多方核验") + '：' + esc(verifyText(v)) + (v.checkedAt ? " · " + esc(v.checkedAt) : "") + '</span>';
  }
  function srcHTML(comp) {
    return (verifyOK(comp.verification) ? '<p class="verify-line">' + verifyBadgeHTML(comp.verification, "配队多方核验") + '</p>' : '') +
      '<p class="src">' + esc(comp.source || "配队资料") + '</p>';
  }

  function toolLinksHTML(comp) {
    return '<div class="tool-links"><span class="tl-label">排轴 / 辅助工具</span>' +
      '<a href="https://www.end-axis.com/" target="_blank" rel="noopener noreferrer">在 Endaxis 中打开此轴</a>' +
      '<a href="https://github.com/HermesStar37/EndfieldRotPilot" target="_blank" rel="noopener noreferrer">RotPilot 轴提示</a>' +
      '<span>第三方外链，不内嵌</span></div>';
  }
  function posterButtonsHTML(comp) {
    return '<div class="comp-actions">' +
      '<button class="btn-ghost" type="button" data-poster="' + esc(comp.id) + '">生成一图流</button>' +
      '<button class="btn-ghost" type="button" data-poster-wide="' + esc(comp.id) + '">生成速览图</button></div>';
  }
  function panelHTML(comp, tagText) {
    return '<article class="panel">' +
      '<div class="panel-head">' +
        '<span class="tag">' + esc(tagText) + '</span>' +
        '<h3 class="comp-name">' + esc(comp.name) + '</h3>' +
        '<span class="comp-tag">' + esc(comp.tagline || "") + '</span>' +
      '</div>' +
      opCardsHTML(comp) +
      eqSourcesHTML(comp) +
      notesHTML(comp) +
      toolLinksHTML(comp) +
      srcHTML(comp) +
      posterButtonsHTML(comp) +
      '</article>';
  }

  function subHTML(comp) {
    var bodyId = "sub-body-" + comp.id;
    return '<article class="sub" data-sub="' + esc(comp.id) + '">' +
      '<button class="sub-head" type="button" aria-expanded="false" aria-controls="' + esc(bodyId) + '">' +
        '<span class="sub-top">' +
          '<span class="sub-name">' + esc(comp.name) + '</span>' +
          '<span class="sub-pos">' + esc(comp.tagline || "") + '</span>' +
          '<span class="sub-chev" aria-hidden="true">＋</span>' +
        '</span>' +
        opRowHTML(comp.ops) +
      '</button>' +
      '<div class="sub-body" id="' + esc(bodyId) + '">' +
        '<div class="sub-inner">' + opCardsHTML(comp) + eqSourcesHTML(comp) + notesHTML(comp) + toolLinksHTML(comp) + srcHTML(comp) +
          posterButtonsHTML(comp) +
        '</div>' +
      '</div>' +
      '</article>';
  }

  /* ---------- 配队页（view-comps） ---------- */
  var compsStyle = "all";
  var compsMode = "main";
  function renderComps() {
    var grid = $("#grid");
    if (!grid) return;
    var modeBtns = document.querySelectorAll("[data-comps-mode]");
    Array.prototype.forEach.call(modeBtns, function (b) { var on = b.getAttribute("data-comps-mode") === compsMode; b.classList.toggle("is-active", on); b.setAttribute("aria-selected", on ? "true" : "false"); });
    var boxWrap = $("#comps-box-similar");
    var charsEntry = $("#open-chars");
    var roster = $("#roster-block");
    var styleBar = $("#comps-style-filter");
    if (compsMode === "box") {
      grid.hidden = true;
      if (charsEntry) charsEntry.hidden = true;
      if (roster) roster.hidden = true;
      if (styleBar) styleBar.hidden = true;
      if (boxWrap) { boxWrap.hidden = false; renderBoxSimilar(); }
      return;
    }
    grid.hidden = false;
    if (charsEntry) charsEntry.hidden = false;
    if (roster) roster.hidden = false;
    if (boxWrap) boxWrap.hidden = true;
    var list = ((state.data && state.data.archetypes) || []).filter(function (a) { return verifyOK(a.mainComp && a.mainComp.verification); });
    grid.innerHTML = list.map(function (a, i) {
      var n = (a.subComps || []).length;
      return '<button class="card" type="button" data-arch="' + esc(a.id) + '" style="--i:' + i + '" ' +
        'aria-label="' + esc(a.name + "：" + (a.tagline || "")) + '">' +
        '<span class="card-top"><span class="card-idx">' + String(i + 1).padStart(2, "0") + '</span>' +
        '<span class="card-en">' + esc(a.nameEn || "") + '</span></span>' +
        '<span class="card-name">' + esc(a.name) + '</span>' +
        '<span class="card-line">' + esc(a.tagline || "") + '</span>' +
        '<span class="card-foot"><span class="card-tag">' + (n ? "副方案 " + n : "仅主方案") + '</span>' +
        '<span class="card-go">查看方案 →</span></span>' +
        '</button>';
    }).join("");
    $$(".card[data-arch]", grid).forEach(function (btn) {
      btn.addEventListener("click", function () { openArch(btn.dataset.arch); });
    });
    applyCompsStyleFilter();
  }
  function renderBoxSimilar() {
    var wrap = $("#comps-box-similar"); if (!wrap) return;
    var ownedNames = {};
    ownedFiles.forEach(function (f) {
      var c = ((state.data && state.data.characters) || []).filter(function (x) { return x.file === f; })[0];
      if (c) ownedNames[c.name] = 1; else ownedNames[f] = 1;
    });
    var ownCount = Object.keys(ownedNames).length;
    if (!ownCount) {
      wrap.innerHTML = '<div class="ark-card"><h3 class="home-sec">按我的 Box 找相似配队</h3><p class="plan-note">还没有勾选 Box。请先到「BOX & 库存」勾选你拥有的干员（或导入/森空岛同步），再回来查看与你 Box 最接近的主流配队。</p><div class="ark-toolbar"><button class="btn-ghost" type="button" data-comps-goto-box="1">去 BOX &amp; 库存勾选干员</button></div></div>';
      return;
    }
    var chars = ((state.data && state.data.characters) || []);
    var byName = {}; chars.forEach(function (c) { byName[c.name] = c; });
    var rows = [];
    ((state.data && state.data.archetypes) || []).forEach(function (a) {
      if (!verifyOK(a.mainComp && a.mainComp.verification)) return;
      var comps = [{ comp: a.mainComp, label: "主方案" }].concat((a.subComps || []).map(function (c) { return { comp: c, label: "副方案" }; }));
      comps.forEach(function (x) {
        var c = x.comp; if (!c) return;
        var ops = (c.ops || []).filter(function (o) { return o && o.kind !== "flex"; }).map(function (o) { return o.ref || (resolveOp(o) || {}).name || o.name || ""; }).filter(Boolean);
        var flex = (c.ops || []).filter(function (o) { return o && o.kind === "flex"; }).map(function (o) { return o.name || "自由位"; });
        if (!ops.length) return;
        var have = ops.filter(function (n) { return ownedNames[n]; });
        var miss = ops.filter(function (n) { return !ownedNames[n]; });
        var ratio = have.length / ops.length;
        rows.push({ style: a, comp: c, label: x.label, ops: ops, flex: flex, have: have, miss: miss, ratio: ratio });
      });
    });
    rows.sort(function (x, y) { return (y.ratio - x.ratio) || (y.have.length - x.have.length) || x.miss.length - y.miss.length; });
    var cards = rows.map(function (r) {
      var opsHtml = r.ops.map(function (n) {
        var c = byName[n] || {}; var own = !!ownedNames[n];
        return '<span class="sim-op' + (own ? " is-own" : " is-miss") + '"><img src="' + esc(relSrc(c.avatarLocal || c.avatar || "")) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'"><span>' + esc(n) + '</span>' + (own ? '' : '<em>缺</em>') + '</span>';
      }).join("");
      if (r.flex.length) opsHtml += r.flex.map(function (n) { return '<span class="sim-op is-flex"><span>' + esc(n) + '</span></span>'; }).join("");
      var pct = Math.round(r.ratio * 100);
      return '<article class="sim-card"><div class="sim-head"><div><span class="sim-style">' + esc(r.style.name) + '</span><b>' + esc(r.comp.name || r.label) + '</b><em>' + esc(r.label) + ' · 匹配 ' + r.have.length + '/' + r.ops.length + '（' + pct + '%）</em></div><div class="sim-bar"><i style="width:' + pct + '%"></i></div></div>' +
        '<div class="sim-ops">' + opsHtml + '</div>' +
        (r.miss.length ? '<p class="sim-miss">缺少：' + esc(r.miss.join("、")) + '</p>' : '<p class="sim-ok">Box 干员齐全，可直接参考该方案</p>') +
        '<div class="sim-foot"><span>匹配仅按干员是否拥有，不含练度/武器</span><button class="btn-ghost" type="button" data-comps-open-arch="' + esc(r.style.id) + '">查看配队详情 →</button></div></article>';
    }).join("");
    wrap.innerHTML = '<div class="sim-top"><b>我的 Box：' + ownCount + ' 名干员</b><span>按现有 Box 与主流配队的干员重合度从高到低排序</span></div>' + (cards ? '<div class="sim-grid">' + cards + '</div>' : '<div class="ark-card">暂无可匹配的配队数据</div>') +
      '<p class="ark-note">匹配度 = 你的 Box 中已拥有该方案干员数 / 该方案需求干员数；自由位不计入。相似配队仅作参考，实际强度还与练度、武器、装备和敌人机制有关。</p>';
  }
  function applyCompsStyleFilter() {
    var grid = $("#grid");
    if (!grid) return;
    var style = compsStyle || "all";
    $$("#grid .card", grid).forEach(function (c) {
      c.hidden = style !== "all" && c.getAttribute("data-arch") !== style;
    });
    var bar = $("#comps-style-filter");
    if (bar) {
      var a = (state.data && state.data.archetypes || []).filter(function (x) { return x.id === style; })[0];
      bar.hidden = style === "all";
      bar.innerHTML = style === "all" ? "" : '当前流派筛选：<b>' + esc(a ? a.name : style) + '</b> <button class="btn-ghost" type="button" data-comps-clear-style>清除筛选</button>';
    }
  }
  function parseCompsHash() {
    var h = String(location.hash || "");
    var m = /^#comps(?:\?(.*))?$/.exec(h);
    if (!m) return null;
    var q = m[1] || "";
    var sm = /(?:^|&)style=([^&]+)/.exec(q);
    return sm ? decodeURIComponent(sm[1]) : "all";
  }
  function openComps(style, opts) {
    opts = opts || {};
    compsStyle = style || "all";
    if (opts.updateHash !== false) {
      var hash = "#comps" + (compsStyle !== "all" ? "?style=" + encodeURIComponent(compsStyle) : "");
      if (location.hash !== hash) { try { history.replaceState(null, "", hash); } catch (e) { location.hash = hash; } }
    }
    if (state.view === "comps") { renderComps(); updateNav("comps"); window.scrollTo(0, 0); return; }
    switchView("comps", function () { renderComps(); document.title = "配队 · 终末地"; }, "comps");
  }

  /* ---------- 首页（着陆页，仅概览/导航/森空岛模块） ---------- */
  function homeStat(n) { return (typeof n === "number" && n > 0) ? String(n) : "暂无"; }
  var sklandHomeRefreshTried = false;
  var sklandRefreshBusy = false;
  function sklandRefreshHomeInfo() {
    if (sklandRefreshBusy) return;
    var tok = sklandRememberToken();
    if (!tok || !sklandState.account) { showToast("尚未完成森空岛同步，请先扫码或导入凭证"); openSklandModal(); return; }
    sklandRefreshBusy = true;
    sklandNewFlowSid();
    sklandApi("/session/restore", { method: "POST", body: { token: tok, game: currentGame } }).then(function (d) {
      sklandRefreshBusy = false;
      if (d && d.rememberToken) sklandSaveRemember(d.rememberToken);
      sklandApplySyncData(d || {}, (d && d.sessionId) || sklandState.sessionId || "");
      showToast("森空岛信息已刷新");
      if (currentGame === "arknights" && window.__ARK_APP__) window.__ARK_APP__.render(); else if (state.view === "home") renderHomeView();
    }).catch(function (e) { sklandRefreshBusy = false; showToast("刷新失败：" + ((e && e.message) || "请稍后重试")); });
  }
  function homeSklandHTML() {
    if (!sklandState.account) {
      return '<div class="skland-panel"><div class="ark-card">请先登录森空岛并同步账号，登录后这里会显示实时数据。</div><div class="bp-actions"><button class="btn-ghost" type="button" data-skland-action="start">森空岛同步（扫码 / 凭证）</button></div></div>';
    }
    if (!sklandRememberToken()) {
      return '<div class="skland-panel"><div class="ark-card">森空岛登录已失效（例如后端账户变更），请重新同步森空岛账号。</div><div class="bp-actions"><button class="btn-ghost" type="button" data-skland-action="start">重新同步森空岛（扫码 / 凭证）</button></div></div>';
    }
    var a = sklandState.account || {}; var f = sklandState.fields || {};
    function deepFind(obj, keys, depth) {
      if (!obj || typeof obj !== "object" || depth > 4) return undefined;
      for (var i = 0; i < keys.length; i++) if (obj[keys[i]] !== undefined && obj[keys[i]] !== null && obj[keys[i]] !== "") return obj[keys[i]];
      for (var k in obj) { if (!Object.prototype.hasOwnProperty.call(obj, k)) continue; var v = obj[k]; if (v && typeof v === "object") { var r = deepFind(v, keys, depth + 1); if (r !== undefined) return r; } }
      return undefined;
    }
    function pair(cur, max) { return (cur === undefined || cur === null || max === undefined || max === null) ? "待补" : (String(cur) + " / " + String(max)); }
    function leftMs(ts) { var n = Number(ts); if (!isFinite(n) || n <= 0) return ""; if (n < 1e12) n *= 1000; var ms = n - Date.now(); if (ms <= 0) return "即将刷新"; var m = Math.floor(ms / 60000); var d = Math.floor(m / 1440); m %= 1440; var h = Math.floor(m / 60); m %= 60; if (d > 0) return d + "天" + (h ? h + "小时" : ""); return (h ? h + "小时" : "") + m + "分钟"; }
    var sanity = sklandPick(f, ["sanity", "curStamina", "currentSanity"]);
    var sanityMax = sklandPick(f, ["sanityMax", "maxStamina", "maxSanity"]);
    var recT = deepFind(f, ["recoverTime", "maxTs", "completeRecoveryTime"]);
    var recTxt = ""; if (recT) { var rtMs = /^\d{4}-\d{2}-\d{2}T/.test(String(recT)) ? new Date(recT).getTime() : Number(recT) * (Number(recT) < 1e12 ? 1000 : 1); recTxt = leftMs(rtMs); }
    var dm = (f.dailyMission && typeof f.dailyMission === "object") ? f.dailyMission : null;
    var daily = dm ? (dm.current !== undefined ? dm.current : dm.dailyActivation) : deepFind(f, ["dailyActivation", "dailyActive"]);
    var dailyMax = dm ? (dm.total !== undefined ? dm.total : dm.maxDailyActivation) : deepFind(f, ["maxDailyActivation", "maxDailyActive"]);
    var wm = (f.weeklyMission && typeof f.weeklyMission === "object") ? f.weeklyMission : null;
    var weeklyCur = wm ? (wm.score !== undefined ? wm.score : wm.current) : sklandPick(f, ["weeklyScore", "weeklyCurrent"]);
    var weeklyMax = wm ? (wm.total !== undefined ? wm.total : wm.max) : sklandPick(f, ["weeklyTotal", "weeklyMax"]);
    var bp = (f.bpSystem && typeof f.bpSystem === "object") ? f.bpSystem : null;
    var bpCur = bp ? (bp.curLevel !== undefined ? bp.curLevel : bp.level) : sklandPick(f, ["bpLevel"]);
    var bpMax = bp ? (bp.maxLevel !== undefined ? bp.maxLevel : bp.max) : sklandPick(f, ["bpMax"]);
    var cr = (f.credit && typeof f.credit === "object") ? f.credit : null;
    var credit = cr ? cr.count : sklandPick(f, ["creditCount", "credit"]);
    var creditMax = cr ? cr.total : sklandPick(f, ["creditTotal", "creditMax"]);
    var creditNext = cr ? cr.nextRefreshTs : sklandPick(f, ["creditNextTs", "creditOverflowTs"]);
    var ss = (f.seekSuspicion && typeof f.seekSuspicion === "object") ? f.seekSuspicion : null;
    var seek = ss ? ss.count : sklandPick(f, ["seekCount", "seekSuspicion"]);
    var seekMax = ss ? ss.total : sklandPick(f, ["seekTotal", "seekSuspicionMax"]);
    function card(label, val, sub) { return '<div class="rt-card"><span class="rt-label">' + esc(label) + '</span><b>' + esc(val == null || val === "" ? "待补" : String(val)) + '</b><em>' + esc(sub || "") + '</em></div>'; }
    var cards = [
      card("理智", pair(sanity, sanityMax), (sanity != null && sanityMax != null && Number(sanity) >= Number(sanityMax)) ? "理智已满" : (recTxt ? recTxt + "后全部恢复" : "恢复时间待补")),
      card("活跃度", pair(daily, dailyMax), "每日活跃"),
      card("每周事务", pair(weeklyCur, weeklyMax), "每周任务进度"),
      card("通行证", pair(bpCur, bpMax), "通行证等级"),
      card("信用", pair(credit, creditMax), creditNext ? "清空溢出信用剩余：" + leftMs(creditNext) : "信用上限"),
      card("蚀像寻遗", pair(seek, seekMax), "本周进度")
    ];
    var shown = cards.filter(function (c) { return c.indexOf('待补') < 0; });
    var hiddenN = cards.length - shown.length;
    if (!shown.length) return '<div class="skland-panel"><div class="ark-card">森空岛已同步，但当前接口未返回可展示的实时数据；请稍后点刷新或重新同步森空岛。</div><div class="bp-actions"><button class="btn-ghost" type="button" data-skland-refresh="1">刷新森空岛信息</button></div></div>';
    return '<div class="rt-head"><div><h3>实时数据</h3><span class="rt-en">TIMING DATA</span></div></div>' +
      '<p class="ark-note">数据同步有一定延迟；账号：' + esc(a.nickname || a.name || "—") + (hiddenN ? '；森空岛未返回的 ' + hiddenN + ' 项已隐藏' : '') + '</p>' +
      '<div class="rt-grid">' + shown.join("") + '</div>';
  }
  function liveEventsFor(game) {
    var all = (window.__LIVE_EVENTS__ && window.__LIVE_EVENTS__[game]) || [];
    var now = Date.now();
    return all.filter(function (ev) {
      var from = ev.visibleFrom ? new Date(ev.visibleFrom).getTime() : (new Date(ev.start).getTime() - 7 * 86400000);
      var end = ev.end ? new Date(ev.end).getTime() : (new Date(ev.start).getTime() + 6 * 3600000);
      return now >= from && now <= end;
    }).sort(function (a, b) { return new Date(a.start) - new Date(b.start); });
  }
  function liveEventState(ev) {
    var now = Date.now(), start = new Date(ev.start).getTime(), preheat = ev.preheat ? new Date(ev.preheat).getTime() : start, end = ev.end ? new Date(ev.end).getTime() : start + 6 * 3600000;
    if (now > end) return { live: false, ended: true, label: "直播结束", countdown: "" };
    if (now >= start) return { live: true, ended: false, label: "直播进行中", countdown: "直播已开始" };
    if (now >= preheat) return { live: false, ended: false, label: "预热中", countdown: "即将开始" };
    return { live: false, ended: false, label: "即将开播", countdown: "加载倒计时…" };
  }
  function liveWidgetHTML(game) {
    var list = liveEventsFor(game);
    if (!list.length) return "";
    return list.map(function (ev) {
      var st = liveEventState(ev);
      if (st.ended) return "";
      var start = new Date(ev.start).getTime();
      return '<a class="live-card' + (st.live ? " is-live" : "") + '" data-live-card="' + esc(ev.id) + '" data-live-start="' + start + '" data-live-end="' + (ev.end ? new Date(ev.end).getTime() : start + 6 * 3600000) + '" data-live-preheat="' + (ev.preheat ? new Date(ev.preheat).getTime() : start) + '" href="' + esc(ev.url) + '" target="_blank" rel="noopener noreferrer">' +
        '<div class="live-main"><span class="live-kicker">' + (st.live ? "LIVE · 官方直播进行中" : "版本前瞻 · 官方直播预告") + '</span>' +
        '<span class="live-title">' + esc(ev.title) + '</span>' +
        '<span class="live-meta">开播时间：' + esc(new Date(ev.start).toLocaleString("zh-CN", { hour12: false })) + ' · ' + esc(ev.platform || "官方直播间") + (ev.room ? "（房间 " + esc(ev.room) + "）" : "") + '</span>' +
        '<span class="live-meta live-countdown" data-live-countdown>' + esc(st.live ? "直播已开始，点击卡片直接进入官方直播间" : "距开播：" + liveCountdownText(start - Date.now())) + '</span>' +
        (ev.note ? '<span class="live-meta">' + esc(ev.note) + '</span>' : '') + '</div>' +
        '<div class="live-actions"><span class="live-enter" data-live-enter>' + (st.live ? "进入官方直播间 →" : "打开官方直播间 ↗") + '</span></div></a>';
    }).join("");
  }
  function liveCountdownText(ms) {
    if (ms <= 0) return "直播已开始";
    var sec = Math.floor(ms / 1000), d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return (d ? d + "天 " : "") + String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }
  function tickLiveWidgets() {
    var now = Date.now();
    $$("[data-live-card]").forEach(function (el) {
      var start = Number(el.getAttribute("data-live-start") || 0), end = Number(el.getAttribute("data-live-end") || 0), preheat = Number(el.getAttribute("data-live-preheat") || start), cd = el.querySelector("[data-live-countdown]"), enter = el.querySelector("[data-live-enter]");
      if (now > end) { el.style.display = "none"; return; }
      el.style.display = "";
      var live = now >= start && (!end || now <= end);
      el.classList.toggle("is-live", live);
      var kicker = el.querySelector(".live-kicker");
      if (kicker) kicker.textContent = live ? "LIVE · 官方直播进行中" : "版本前瞻 · 官方直播预告";
      if (cd) cd.textContent = live ? "直播已开始，点击卡片直接进入官方直播间" : (now >= preheat ? "预热中，即将开播" : "距开播：" + liveCountdownText(start - now));
      if (enter) enter.textContent = live ? "进入官方直播间 →" : "打开官方直播间 ↗";
    });
  }
  function homeNewsNormDate(d) {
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
  function zhClean(t) {
    t = String(t == null ? "" : t);
    return t.replace(/https?:\/\/\S+/g, "").replace(/<[^>]+>/g, "").replace(/`[^`]*`/g, "")
      .replace(/SideStory/gi, "支线故事").replace(/EPOQUE/gi, "时代")
      .replace(/DualSense®?/gi, "手柄").replace(/DUALSHOCK®?\s*\d*/gi, "手柄")
      .replace(/iPhone/gi, "手机").replace(/RTGI/g, "光线追踪全局光照").replace(/WSRC/g, "世界空间光照缓存")
      .replace(/Bindless/gi, "无绑定").replace(/RTX\s*\d*/gi, "显卡").replace(/UTC\+?8?/g, "协调世界时")
      .replace(/\b[A-Za-z][A-Za-z0-9_.+-]*\b/g, "")
      .replace(/[ \t]{2,}/g, " ").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  function homeAnnLabel(isArk, tab) {
    var t = String(tab || "");
    if (isArk) return t === "1" ? "官网动态" : "游戏公告";
    return t === "news" ? "官网动态" : "游戏公告";
  }
  function homeAnnRenderList(game, filter) {
    var D = window.__HOME_ANNOUNCEMENTS__ || {};
    var items = (((D[game] || {}).items) || []).slice().sort(function (a, b) { return Number(b.ts || 0) - Number(a.ts || 0); });
    if (filter && filter !== "all") items = items.filter(function (x) { return homeAnnLabel(game === "arknights", x.tab) === filter; });
    return items.map(function (x) {
      var lab = homeAnnLabel(game === "arknights", x.tab);
      return '<button class="home-ann-row" type="button" data-ann-open="' + esc(game) + '|' + esc(x.id || "") + '"><span class="home-ann-date">' + esc(x.date || "") + '</span><span class="home-ann-badge ' + (lab === "官网动态" ? "is-news" : "is-notice") + '">' + lab + '</span><b>' + esc(zhClean(x.title || "")) + '</b></button>';
    }).join("") || '<div class="ark-note">暂无公告</div>';
  }
  function openAnnouncementReader(game, id, title) {
    var m = document.getElementById("home-ann-modal");
    if (!m) { m = document.createElement("div"); m.id = "home-ann-modal"; m.className = "modal home-ann-modal"; document.body.appendChild(m); }
    m.innerHTML = '<div class="modal-box home-ann-box home-ann-reader"><button class="modal-close" type="button" data-home-ann-close="1">关闭</button><div class="home-ann-reader-bar"><button class="btn-ghost" type="button" data-home-ann-tab="' + game + '|all">← 返回游戏动态专区</button><span class="ark-note">' + (game === "arknights" ? "明日方舟" : "终末地") + ' · 官方公告</span></div><div id="home-ann-article"><div class="ark-card">正在读取公告…</div></div></div>';
    m.hidden = false;
    fetch("/api/bulletin?game=" + encodeURIComponent(game) + "&id=" + encodeURIComponent(id), { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      var box = document.getElementById("home-ann-article"); if (!box) return;
      if (!j || !j.ok || !j.item) { box.innerHTML = '<div class="ark-card">公告读取失败，请稍后重试。</div>'; return; }
      var it = j.item;
      box.innerHTML = '<h1>' + esc(zhClean(it.title || title || "")) + '</h1><div class="home-ann-meta">' + esc(it.date || "") + ' · 游戏动态专区 · 官方原文</div><div class="home-ann-body">' + esc(zhClean(it.plain || "")).replace(/\n/g, "<br>") + '</div>';
    }).catch(function () { var box = document.getElementById("home-ann-article"); if (box) box.innerHTML = '<div class="ark-card">公告读取失败，请稍后重试。</div>'; });
  }
  window.__EF_RENDER_GAME_NEWS__ = function (game, rootId, selectedId) {
    var root = document.getElementById(rootId); if (!root) return;
    var isArk = game === "arknights";
    var D = window.__HOME_ANNOUNCEMENTS__ || {};
    var items = (((D[game] || {}).items) || []).slice().sort(function (a, b) { return Number(b.ts || 0) - Number(a.ts || 0); });
    var cur = selectedId || (items[0] && items[0].id) || "";
    var listHtml = items.map(function (x) {
      var lab = homeAnnLabel(isArk, x.tab);
      return '<button class="gn-item' + (String(x.id) === String(cur) ? " is-active" : "") + ' ' + (lab === "官网动态" ? "is-news" : "is-notice") + '" type="button" data-gn-select="' + esc(game) + '|' + esc(x.id) + '|' + esc(rootId) + '"><span class="fz-news-line"><span class="fz-news-date">' + esc(x.date || "") + '</span><span class="fz-news-badge ' + (lab === "官网动态" ? "is-news" : "is-notice") + '">' + lab + '</span></span><b>' + esc(zhClean(x.title || "")) + '</b></button>';
    }).join("");
    root.innerHTML = '<div class="ark-head"><h2>游戏动态</h2><span class="arch-en">官方公告</span></div>' +
      '<p class="plan-note">' + (isArk ? "明日方舟" : "终末地") + '官方公告与官网动态：左侧为时间轴列表，右侧为站内公告全文；数据自动同步官方公告接口。</p>' +
      '<div class="gn-layout"><div class="gn-list">' + listHtml + '</div><div class="gn-article" id="' + esc(rootId) + '-article"><div class="ark-card">正在读取公告…</div></div></div>';
    if (!cur) { var box = document.getElementById(rootId + "-article"); if (box) box.innerHTML = '<div class="ark-card">暂无公告</div>'; return; }
    fetch("/api/bulletin?game=" + encodeURIComponent(game) + "&id=" + encodeURIComponent(cur), { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      var box = document.getElementById(rootId + "-article"); if (!box) return;
      if (!j || !j.ok || !j.item) { box.innerHTML = '<div class="ark-card">公告读取失败，请稍后重试。</div>'; return; }
      var it = j.item;
      var blocks = Array.isArray(it.blocks) ? it.blocks : [];
      var bodyHtml = blocks.length ? blocks.map(function (b, bi) {
        if (b.t === "img") return '<figure class="gn-img"><img ' + (bi === 0 ? '' : 'loading="lazy" ') + 'referrerpolicy="no-referrer" src="' + esc(b.src || "") + '" alt="官方配图" onerror="this.parentNode.style.display=\'none\'"></figure>';
        var tx = zhClean(b.x || "");
        return tx ? '<p>' + esc(tx).replace(/\n/g, "<br>") + '</p>' : '';
      }).join("") : '<p>' + esc(zhClean(it.plain || "")).replace(/\n/g, "<br>") + '</p>';
      box.innerHTML = '<article class="gn-body"><h1>' + esc(zhClean(it.title || "")) + '</h1><div class="home-ann-meta">' + esc(it.date || "") + ' · 官方公告</div><div class="home-ann-body">' + bodyHtml + '</div></article>';
    }).catch(function () { var box = document.getElementById(rootId + "-article"); if (box) box.innerHTML = '<div class="ark-card">公告读取失败，请稍后重试。</div>'; });
  };
  window.__EF_OPEN_GAME_NEWS__ = function (game, id) {
    window.__EF_GAME_NEWS_SELECTED__ = id || "";
    if (game === "arknights") {
      if (window.__ARK_APP__ && window.__ARK_APP__.show) { window.__ARK_APP__.show("gamenews"); if (window.__ARK_APP__.render) window.__ARK_APP__.render(); }
      return;
    }
    var oldBypass = window.__EF_PAGE_ANIM_BYPASS__;
    window.__EF_PAGE_ANIM_BYPASS__ = true;
    try { switchView("news", function () { window.__EF_RENDER_GAME_NEWS__("endfield", "news-root", window.__EF_GAME_NEWS_SELECTED__); }, "news"); }
    finally { window.__EF_PAGE_ANIM_BYPASS__ = oldBypass; }
  };
  function openHomeAnnModal(game, filter) {
    var m = document.getElementById("home-ann-modal");
    if (!m) { m = document.createElement("div"); m.id = "home-ann-modal"; m.className = "modal home-ann-modal"; document.body.appendChild(m); }
    var f = filter || "all";
    m.innerHTML = '<div class="modal-box home-ann-box"><button class="modal-close" type="button" data-home-ann-close="1">关闭</button>' +
      '<div class="home-ann-head"><h3>游戏动态专区 · ' + (game === "arknights" ? "明日方舟" : "终末地") + '</h3><span class="ark-note">官网动态与游戏公告实时同步</span></div>' +
      '<div class="home-ann-tabs"><button class="btn-ghost' + (f === "all" ? " is-active" : "") + '" type="button" data-home-ann-tab="' + game + '|all">全部</button><button class="btn-ghost' + (f === "官网动态" ? " is-active" : "") + '" type="button" data-home-ann-tab="' + game + '|官网动态">官网动态</button><button class="btn-ghost' + (f === "游戏公告" ? " is-active" : "") + '" type="button" data-home-ann-tab="' + game + '|游戏公告">游戏公告</button></div>' +
      '<div class="home-ann-list">' + homeAnnRenderList(game, f) + '</div></div>';
    m.hidden = false;
  }
  function refreshHomeAnnouncementsSection() {
    ["endfield", "arknights"].forEach(function (game) {
      var isArk = game === "arknights";
      var root = document.getElementById(isArk ? "view-ark-home" : "view-home"); if (!root) return;
      var sec = root.querySelector(".fz-news-section"); if (!sec) return;
      var promo = window.__EF_HOME_PROMO_CARD__ && window.__EF_HOME_PROMO_CARD__[game];
      if (!promo) return;
      var wrap = document.createElement("div"); wrap.innerHTML = homeNewsSectionHTML(isArk, promo, "");
      if (wrap.firstElementChild) sec.replaceWith(wrap.firstElementChild);
    });
  }
  window.__EF_HOME_STATE__ = function () { return { game: (typeof currentGame !== "undefined" ? currentGame : "endfield"), view: (typeof state !== "undefined" ? state.view : "") }; };
  function loadHomeAnnouncements(game) {
    var url = "/api/bulletin?game=" + encodeURIComponent(game);
    return fetch(url, { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.ok || !Array.isArray(j.items) || !j.items.length) return;
      window.__HOME_ANNOUNCEMENTS__ = window.__HOME_ANNOUNCEMENTS__ || {};
      window.__HOME_ANNOUNCEMENTS__[game] = { items: j.items };
      refreshHomeAnnouncementsSection();
      var m = document.getElementById("home-ann-modal");
      if (m && !m.hidden) { var active = m.querySelector(".home-ann-tabs .is-active"); var f = active ? active.getAttribute("data-home-ann-tab").split("|")[1] : "all"; openHomeAnnModal(game, f); }
    }).catch(function () {});
  }
  function bootHomeAnnouncements() {
    loadHomeAnnouncements("endfield");
    loadHomeAnnouncements("arknights");
    setInterval(function () { loadHomeAnnouncements("endfield"); loadHomeAnnouncements("arknights"); }, 180000);
  }
  function homeNewsSectionHTML(isArk, promoCard, attrView) {
    var game = isArk ? "arknights" : "endfield";
    var D = window.__HOME_ANNOUNCEMENTS__ || {};
    var items = (((D[game] || {}).items) || []).slice();
    items.sort(function (a, b) { return Number(b.ts || 0) - Number(a.ts || 0); });
    var featDate = items[0] ? (items[0].date || "") : "";
    var listHtml = items.slice(0, 5).map(function (x, i) {
      var lab = homeAnnLabel(isArk, x.tab);
      return '<button class="fz-news-item ' + (lab === "官网动态" ? "is-news" : "is-notice") + '" type="button" data-ann-open="' + esc(game) + '|' + esc(x.id || "") + '"><span class="fz-news-line"><span class="fz-news-date">' + esc(x.date || "") + '</span>' + (i === 0 ? '<span class="fz-news-latest">最新</span>' : '') + '</span><b>' + esc(zhClean(x.title || "")) + '</b></button>';
    }).join("");
    var pvHtml = promoCard ? promoCard.replace('<h3>游戏动态 <small>GAME NEWS</small></h3>', "") : "";
    if (pvHtml) {
      var capM = pvHtml.match(/<span class="fz-ark-pv-cap">[\s\S]*?<\/span>/);
      var capHtml = capM ? capM[0] : "";
      if (capHtml) {
        pvHtml = pvHtml.replace(capHtml, "");
        var closeTag = pvHtml.indexOf("</button>") >= 0 ? "</button>" : "</a>";
        pvHtml = pvHtml.replace(closeTag, '<span class="fz-news-feature-date">' + esc(featDate) + '</span>' + capHtml + closeTag);
      }
    }
    var featureHtml = pvHtml ? '<div class="fz-news-feature-slot">' + pvHtml + '</div>' : "";
    return '<section class="fz-section fz-news-section"><div class="fz-news-head"><div class="fz-news-title"><i></i><h2>游戏动态 <small>GAME NEWS</small></h2></div><button class="fz-news-all" type="button" data-home-ann-all="' + game + '">全部动态 <span>▾</span></button></div>' +
      '<div class="fz-news-grid">' + featureHtml + '<div class="fz-news-list">' + (listHtml || '<div class="ark-note">暂无官方公告</div>') + '</div></div></section>';
  }
  function wikiHomeHTML(game) {
    var isArk = game === "arknights";
    var W = window.__ARK_DATA__ || {}; var arkOps = W.operators || [];
    var chars = (state.data && state.data.characters) || [];
    var newEf = chars.filter(function (c) { return c && c.isNew; });
    var arkNew = arkOps.slice().sort(function (a, b) { var na = Number((String(a.id || "").match(/char_(\d+)/) || [0, 0])[1]) || 0, nb = Number((String(b.id || "").match(/char_(\d+)/) || [0, 0])[1]) || 0; return nb - na; });
    var featured = isArk ? (window.__ARK_NEW_OPS__ && window.__ARK_NEW_OPS__.ops && window.__ARK_NEW_OPS__.ops.length ? window.__ARK_NEW_OPS__.ops.map(function (o) { return { name: o.name, img: o.avatar || (window.__EF_IMG_PROXY__ ? window.__EF_IMG_PROXY__(o.avatar || "") : ""), meta: (o.rarity || "") + "★ · " + (o.profession || "新干员") }; }) : arkNew.slice(0, 2).map(function (o) { return { name: o.name, img: (function () { try { return typeof window.__EF_IMG_PROXY__ === "function" ? window.__EF_IMG_PROXY__(o.avatar) : o.avatar; } catch (e) { return o.avatar; } })(), meta: (o.rarity || "") + "★ · " + (o.profession || "") }; })) : newEf.slice(0, 2).map(function (c) { return { name: c.name, img: c.avatarLocal || c.avatar, meta: (c.rarity || "") + "★ · " + (c.class || "") }; });
    var skf = (typeof sklandState !== "undefined" && sklandState.fields) || {}; var skSynced = !!(typeof sklandState !== "undefined" && sklandState.account);
    var skChars = skSynced && sklandState.chars ? sklandState.chars.length : null;
    var skWeapons = skSynced && sklandState.weapons ? sklandState.weapons.length : null;
    var skRoles = skSynced && sklandState.arknightsRoles ? sklandState.arknightsRoles.length : null;
    var skMedals = 0; try { var _sa = sklandState.achieve || {}; var _ma = Array.isArray(_sa.achieveMedals) ? _sa.achieveMedals : (Array.isArray(_sa.medals) ? _sa.medals : []); skMedals = skSynced ? _ma.length : null; } catch (e) { skMedals = null; }
    var pickSk = function (keys) { if (typeof sklandPick === "function") return sklandPick(skf, keys); for (var i = 0; i < keys.length; i++) { var v = skf[keys[i]]; if (v !== undefined && v !== null && v !== "") return v; } return null; };
    var skSanity = pickSk(["sanity", "currentSanity", "sanityCurrent", "ap", "currentAp"]);
    var skSanityMax = pickSk(["sanityMax", "maxSanity", "sanityLimit", "maxAp", "apMax"]);
    var skLevel = pickSk(["level", "accountLevel", "roleLevel", "lv"]);
    var fmtSk = function (v) { return (skSynced && v !== null && v !== undefined) ? String(v) : "—"; };
    var sanityTxt = (skSynced && skSanity !== null) ? (String(skSanity) + (skSanityMax !== null ? "/" + String(skSanityMax) : "")) : "—";
    var stats = isArk ? [["干员", fmtSk(skChars), "skland"], ["角色", fmtSk(skRoles), "skland"], ["理智", sanityTxt, "skland"], ["等级", fmtSk(skLevel), "skland"]] : [["干员", fmtSk(skChars), "skland"], ["武器", fmtSk(skWeapons), "skland"], ["蚀刻章", fmtSk(skMedals), "skland"], ["理智", sanityTxt, "skland"]];
    var entries = isArk ? [
      ["干员技能", "CHARSKILLS", "charskills", "⚔", "images/fz-icons/干员.png"], ["基建排班", "RIIC", "riic", "🏗", "images/fz-icons/副本.png"], ["养成计算", "GROW", "grow", "📈", "images/fz-icons/装备.png"], ["账号体检", "CHECK", "check", "🩺", "images/fz-icons/物品.png"], ["专精规划", "MASTERY", "mastery", "🎯", "images/fz-icons/武器.png"], ["公招计算", "RECRUIT", "recruit", "🔎", "images/fz-icons/新手入门.png"],
      ["关卡", "STAGES", "stages", "🗺", "images/icons/ark-class/vanguard.png"], ["剧情", "STORY", "story", "📖", "images/fz-icons/PRTS记录.png"], ["插图册", "GALLERY", "gallery", "🖼", "images/fz-icons/活动.png"], ["皮肤", "SKINS", "skins", "👕", "images/fz-icons/商店.png"], ["百科全书", "ENCYCLOPEDIA", "encyclopedia", "📚", "images/fz-icons/敌人.png"],
      ["危机合约", "CC", "cc", "⚡", "images/fz-icons/危机合约.png"], ["集成战略", "ROGUE", "rogue", "🎲", "images/fz-icons/贡献指南.png"], ["卫戍协议", "AUTO CHESS", "fun", "♟", "images/fz-icons/战争回响.png"], ["蚀刻章", "MEDALS", "medals", "🎖", "images/fz-icons/蚀刻章.png"], ["抽卡分析", "GACHA", "gacha", "🎴", "images/fz-icons/卡池.png"], ["攒抽计算器", "PULL PLANNER", "pull", "💎", "images/game-arknights.png"]
    ] : [
      ["角色技能", "CHARSKILLS", "charskills", "⚔", "images/fz-icons/干员.png"], ["配队", "COMPS", "comps", "🧩", "images/fz-icons/武器.png"], ["技能 Wiki", "WIKI", "wiki", "🛠", "images/fz-icons/装备.png"], ["基建蓝图库", "BLUEPRINTS", "blueprints", "📐", "images/fz-icons/贡献指南.png"], ["基建排班", "RIIC", "riic", "🏗", "images/fz-icons/副本.png"], ["据点升级", "OUTPOST", "outpost", "🏕", "images/fz-icons/新手入门.png"],
      ["地图", "MAP", "map", "🗺", "images/game-endfield.png"], ["百科全书", "ENCYCLOPEDIA", "encyclopedia", "📚", "images/fz-icons/敌人.png"], ["档案库", "ARCHIVES", "archives", "📖", "images/fz-icons/PRTS记录.png"], ["蚀刻章", "MEDALS", "medals", "🎖", "images/fz-icons/蚀刻章.png"], ["角色剪影", "SILHOUETTE", "silhouette", "👤", "images/fz-icons/Baker.png"],
      ["音乐", "MUSIC", "music", "🎵", "images/fz-icons/活动.png"], ["抽卡分析", "GACHA", "gacha", "🎴", "images/fz-icons/卡池.png"], ["BOX & 库存", "INVENTORY", "inventory", "📦", "images/fz-icons/物品.png"], ["战争回响", "WAR ECHOES", "fun", "♟", "images/fz-icons/战争回响.png"]
    ];
    var attrView = isArk ? "data-ark-view" : "data-home-go";
    var links = entries.map(function (x, i) { return '<button class="fz-entry" type="button" ' + attrView + '="' + esc(x[2]) + '"><span class="fz-entry-ico">' + (x[4] ? '<img loading="lazy" src="' + esc(x[4]) + '" alt="" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'block\'"><span style="display:none">' + x[3] + '</span>' : x[3]) + '</span><b>' + esc(x[0]) + '</b><em>' + esc(x[1]) + '</em></button>'; }).join("");
    var promoGifs = []; if (!isArk && window.__ENDFIELD_NEWS__) { promoGifs = (window.__ENDFIELD_NEWS__.blocks || []).filter(function (b) { return b.t === "img" && /\.gif(\?|$)/i.test(b.src || ""); }).map(function (b) { return b.src; }); }
    var promoCover = !isArk && window.__ENDFIELD_NEWS__ ? (window.__ENDFIELD_NEWS__.cover || (promoGifs[0] || "")) : "";
    var promoCard = (function () {
      if (!isArk) {
        var newsTitle = (window.__ENDFIELD_NEWS__ && window.__ENDFIELD_NEWS__.title) || "游戏动态";
        if (promoCover) return '<div class="fz-side-card fz-promo fz-hero-promo fz-ark-promo fz-ef-promo"><h3>游戏动态 <small>GAME NEWS</small></h3><button class="fz-ark-pv" type="button" data-home-go="news" title="查看游戏动态"><span class="fz-ark-pv-pic"><img src="' + esc(promoCover) + '" alt="' + esc(newsTitle) + '" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'"><span class="fz-ark-pv-play">▶</span><span class="fz-ark-pv-cap">' + esc(newsTitle) + '</span></span></button></div>';
        return '<button class="fz-side-card fz-promo" type="button" data-home-go="news" title="前往游戏动态"><h3>游戏动态 <small>GAME NEWS</small></h3><img src="images/game-endfield.png" alt="终末地"></button>';
      }
      var pv = (window.__EF_PV_DATA__ && window.__EF_PV_DATA__.pv && window.__EF_PV_DATA__.pv.arknights) || null;
      if (!pv) return '<div class="fz-side-card fz-promo"><h3>游戏动态 <small>GAME NEWS</small></h3><img src="images/game-arknights.png" alt="明日方舟"></div>';
      return '<div class="fz-side-card fz-promo fz-hero-promo fz-ark-promo"><h3>游戏动态 <small>GAME NEWS</small></h3><a class="fz-ark-pv" href="' + esc(pv.url || ("https://www.bilibili.com/video/" + (pv.bvid || ""))) + '" target="_blank" rel="noopener noreferrer"><span class="fz-ark-pv-pic"><img src="' + esc(pv.pic || "images/pv/arknights.jpg") + '" alt="' + esc(pv.title || "宣传PV") + '" onerror="this.style.display=\'none\'"><span class="fz-ark-pv-play">▶</span><span class="fz-ark-pv-cap">' + esc(pv.title || "") + '</span></span></a></div>';
    })();
    try { window.__EF_HOME_PROMO_CARD__ = window.__EF_HOME_PROMO_CARD__ || {}; window.__EF_HOME_PROMO_CARD__[isArk ? "arknights" : "endfield"] = promoCard; } catch (e) {}
    var news = [];
    if (isArk) {
      var st = (window.__ARK_STAGES__ && window.__ARK_STAGES__.stages) || [];
      news = st.filter(function (x) { return x.group === "活动剧情"; }).slice(0, 4).map(function (x) { return { date: "", title: (x.code || "") + " " + (x.name || ""), tag: "关卡" }; });
      if (!news.length) news = [{ date: "", title: "角色技能 / 关卡 / 剧情资料持续更新", tag: "资料" }, { date: "", title: "森空岛同步、抽卡分析与攒抽计算器可用", tag: "工具" }];
    } else {
      var evs = (typeof ENDFIELD_EVENTS !== "undefined" ? ENDFIELD_EVENTS : []) || [];
      news = evs.slice(0, 4).map(function (e) { return { date: (e.start || "").slice(0, 10), title: e.name || "", tag: e.type || "活动" }; });
      var nw = window.__ENDFIELD_NEWS__;
      if (nw && nw.title) news.unshift({ date: (nw.updated || "").slice(0, 10), title: nw.title, tag: "研发通讯" });
      if (!news.length) news = [{ date: "", title: "2.0 版本内容与档案持续更新", tag: "版本" }, { date: "", title: "基建蓝图库、蚀刻章与角色技能已上线", tag: "工具" }];
    }
    var newsHtml = news.map(function (n) { var clk = (isArk ? "" : ' role="button" tabindex="0" data-home-go="news" style="cursor:pointer"'); return '<div class="fz-news-row"' + clk + '><span class="fz-news-tag">' + esc(n.tag) + '</span><div><b>' + esc(n.title) + '</b><small>' + esc(n.date) + '</small></div></div>'; }).join("");
    if (!isArk && window.__ENDFIELD_NEWS__ && promoGifs.length) {
      var gifCards = promoGifs.slice(0, 4).map(function (u, i) { return '<button class="fz-gif-card' + (i === 0 ? " is-main" : "") + '" type="button" data-home-go="news"><img loading="lazy" src="' + esc(u) + '" alt="游戏动态动图" onerror="this.style.display=\'none\'"><span>' + (i === 0 ? esc(window.__ENDFIELD_NEWS__.title || "游戏动态") : "研发通讯 · 动图 " + i) + '</span></button>'; }).join("");
      newsHtml = '<div class="fz-gif-grid">' + gifCards + '</div>';
    }
    var quick = entries.slice(0, 6).map(function (x) { return '<button class="fz-quick-row" type="button" ' + attrView + '="' + esc(x[2]) + '"><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></button>'; }).join("");
    var recent = entries.slice(6, 11).map(function (x) { return '<button class="fz-quick-row" type="button" ' + attrView + '="' + esc(x[2]) + '"><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></button>'; }).join("");
    var title = isArk ? "明日方舟WIKI" : "终末地WIKI"; var kicker = isArk ? "ARKNIGHTS ARCHIVE" : "ENDFIELD ARCHIVE"; var desc = isArk ? "玩家社区维护的《明日方舟》工具百科" : "玩家社区维护的《明日方舟：终末地》工具百科";
    return '<div class="fz-home"><section class="fz-hero"><div class="fz-hero-main"><span class="fz-kicker">' + kicker + '</span><h1>' + title + '</h1><p>' + desc + '</p><div class="fz-hero-btns"><button class="fz-btn-gold" type="button" data-fz-browse="1">浏览内容</button><button class="fz-btn-line" type="button" data-docs-page="1">使用指南</button><button class="fz-btn-line" type="button" data-newbie-open="1">新手教程</button></div>' + '<canvas class="fz-hero-canvas" id="fz-hero-canvas-' + (isArk ? "ark" : "ef") + '" data-hero-game="' + (isArk ? "arknights" : "endfield") + '" width="1024" height="384" aria-hidden="true"></canvas><span class="fz-hero-hint">3D 点云 · 按住拖动旋转</span>' + '</div>' +
      '<div class="fz-hero-side"><div class="fz-side-card"><h3>近期新增干员</h3>' + featured.map(function (f) { return '<button class="fz-featured" type="button" ' + (isArk ? 'data-ark-archive-open="' + esc(f.name || "") + '"' : 'data-home-featured-char="' + esc(f.name || "") + '"') + ' title="查看 ' + esc(f.name || "") + '">' + (f.img ? '<img loading="lazy" src="' + esc(f.img) + '" alt="">' : '') + '<div><b>' + esc(f.name || "") + '</b><span>' + esc(f.meta || "") + ' · NEW</span></div></button>'; }).join("") + '</div>' +
      '<div class="fz-side-card"><h3>' + (isArk ? "即将过生日的干员" : "即将过生日的干员") + '</h3>' + (isArk ? (function () { var raw = (window.__ARK_BIRTHDAYS__ && window.__ARK_BIRTHDAYS__.items) || []; var today = new Date(); today.setHours(0, 0, 0, 0); var list = raw.map(function (x) { var y = today.getFullYear(); var dt = new Date(y, (x.month || 1) - 1, x.day || 1); dt.setHours(0, 0, 0, 0); if (dt.getTime() < today.getTime()) dt = new Date(y + 1, (x.month || 1) - 1, x.day || 1); var days = Math.round((dt.getTime() - today.getTime()) / 86400000); return { name: x.name, avatar: x.avatar || "", days: days }; }).sort(function (a, b) { return a.days - b.days; }).slice(0, 3); if (!list.length) return '<div class="fz-bday"><b>生日资料加载中</b><span>—</span></div>'; return list.map(function (x) { var ds = x.days === 0 ? "今天" : (x.days === 1 ? "明天" : x.days + " 天后"); return '<div class="fz-bday"><img loading="lazy" src="' + esc(x.avatar) + '" alt="" onerror="this.style.visibility=\'hidden\'"><b>' + esc(x.name) + '</b><span>' + esc(ds) + '</span></div>'; }).join(""); })() : (function () { var bd = [["弧光", "明天"], ["提弗洛斯", "11 天后"], ["小刻", "54 天后"]]; return bd.map(function (x) { var c = chars.filter(function (y) { return y.name === x[0]; })[0] || {}; var av = c.avatarLocal || c.avatar || ""; return '<div class="fz-bday"><img loading="lazy" src="' + esc(av) + '" alt="" onerror="this.style.visibility=\'hidden\'"><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></div>'; }).join(""); })()) + '</div>' +
      
      '<div class="fz-stats-row"><div class="fz-side-card fz-stats"><h3>实时统计</h3><div class="fz-stat-grid">' + stats.map(function (x) { return '<button class="fz-stat-item" type="button"' + (x[2] === "skland" ? ' data-skland-action="start"' : ' ' + attrView + '="' + esc(x[2]) + '"') + '><b>' + esc(String(x[1])) + '</b><span>' + esc(x[0]) + '</span></button>'; }).join("") + '</div></div></div></div></section>' +
      homeNewsSectionHTML(isArk, promoCard, attrView) +
      '<section class="fz-section"><div class="fz-sec-head"><h2>内容入口 <small>CONTENTS</small></h2></div><div class="fz-entry-grid">' + links + '</div></section>' +
      '<section class="fz-section"><div class="fz-sec-head"><h2>新手指引 <small>GETTING STARTED</small></h2></div><div class="fz-guide-grid">' +
      '<button class="fz-guide-card" type="button" data-docs-page="1"><em>01</em><b>浏览与检索</b><p>用顶部搜索、内容入口与侧边栏，快速定位干员、技能、基建、蓝图和档案。</p></button>' +
      '<button class="fz-guide-card" type="button" data-docs-page="1"><em>02</em><b>' + (isArk ? "森空岛同步" : "同步与收藏") + '</b><p>' + (isArk ? "登录站内账号并完成森空岛同步，可读取真实 Box、基建、抽卡与卫戍协议数据。" : "登录并同步森空岛后，BOX、抽卡、战争回响与蚀刻章会自动匹配；本地数据按账号缓存。") + '</p></button>' +
      '<button class="fz-guide-card" type="button" data-newbie-open="1"><em>04</em><b>新手教程</b><p>由阿米娅和佩里卡用文字讲解网站用法，第一次进入会自动展示，也可以在这里重看。</p></button>' +
      '<button class="fz-guide-card" type="button" data-docs-page="1"><em>03</em><b>' + (isArk ? "数据与来源" : "数据与更新") + '</b><p>' + (isArk ? "数据来自 PRTS 与官方公开资料；无可靠来源的内容不会伪造。" : "蓝图、档案、技能与版本资源持续更新；官方未公开内容会明确标注，不编造。") + '</p></button></div></section>' +
      '<section class="fz-section fz-two-col"><div><div class="fz-sec-head"><h2>常用入口 <small>QUICK LINKS</small></h2></div><div class="fz-quick-list">' + quick + '</div></div><div><div class="fz-sec-head"><h2>最近更新 <small>RECENT EDITS</small></h2></div><div class="fz-quick-list">' + recent + '</div></div></section>' +
            '<section class="fz-section"><div class="fz-sec-head"><h2>平台动态 <small>PLATFORM UPDATES</small></h2></div><div class="fz-platform"><div class="fz-plat-row"><em>v0.4.0</em><span>新功能</span><p>数据与内容持续扩充：干员、技能、蓝图、档案、蚀刻章与森空岛同步。</p></div><div class="fz-plat-row"><em>v0.3.0</em><span>优化</span><p>站点主题、侧边栏与移动端体验优化，实时更新数据源。</p></div></div></section>' +
      '<div class="fz-footer">欢迎来到' + title + ' · 玩家社区维护的非官方工具站 · 游戏内容版权归鹰角网络所有</div></div>';
  }
  window.__EF_WIKI_HOME__ = wikiHomeHTML;
  var PAGE_INTRO = {
    endfield: {
      portal: ["双游戏工具站", "ARKNIGHTS × ENDFIELD", "终末地工具与明日方舟工具，从这里进入", "◈"],
      home: ["终末地WIKI", "ENDFIELD ARCHIVE", "配队 · 基建蓝图 · 角色技能 · 百科全书", "◆"],
      comps: ["配队归档", "COMPS", "查看与搭配干员队伍", "⚔"],
      chars: ["全部干员", "OPERATORS", "角色资料 · 职业 · 星级", "✦"],
      wiki: ["技能 Wiki", "SKILL WIKI", "帝江号技能与干员技能资料", "✧"],
      blueprints: ["基建蓝图库", "BLUEPRINTS", "蓝图分享 · 导入 · 扫描", "▦"],
      inventory: ["BOX & 库存", "INVENTORY", "已拥有干员与武器", "▣"],
      riic: ["基建排班", "RIIC", "帝江号自动排班求解器", "◈"],
      gacha: ["抽卡分析", "GACHA", "寻访记录与概率分析", "✧"],
      fun: ["战场回响", "WAR ECHOES", "玩法数据与统计", "◆"],
      map: ["地图", "MAP", "塔卫二资源与探索地图", "▧"],
      music: ["音乐", "MUSIC", "终末地音乐试听", "♫"],
      medals: ["蚀刻章", "MEDALS", "蚀刻章收集与森空岛同步", "✪"],
      outpost: ["据点升级", "OUTPOST", "据点建设与升级规划", "⌂"],
      encyclopedia: ["百科全书", "ENCYCLOPEDIA", "物品 · 装备 · 敌人资料", "▤"],
      charskills: ["角色技能", "CHARSKILLS", "角色完整战斗技能", "⚔"],
      silhouette: ["角色剪影", "SILHOUETTE", "剪影识别与角色档案", "☗"],
      version20: ["2.0 汇总", "VERSION 2.0", "新版本内容一览", "✦"],
      cc: ["危机合约", "CONTINGENCY CONTRACT", "合约数据与音乐", "⚡"],
      archives: ["档案库", "ARCHIVES", "干员档案与世界观资料", "▤"],
      video: ["影片", "ENDFIELD VIDEOS", "剧情过场 · 引导 · 演示影片", "▶"],
      comic: ["加油吧！终末地", "ENDFIELD COMIC", "官方四格 · 塔卫二日常", "▣"],
      pool: ["卡池", "GACHA POOL", "卡池汇总与抽卡模拟", "✧"],
      news: ["游戏动态", "GAME NEWS", "官方研发通讯与版本内容", "◈"]
    },
    arknights: {
      portal: ["双游戏工具站", "ARKNIGHTS × ENDFIELD", "从这里选择游戏", "◈"],
      home: ["明日方舟WIKI", "ARKNIGHTS ARCHIVE", "罗德岛档案与工具", "◆"],
      charskills: ["干员技能", "OPERATORS", "干员与技能资料", "⚔"],
      riic: ["基建排班", "RIIC", "罗德岛基建排班计算", "◈"],
      grow: ["养成计算", "GROW", "材料与养成规划", "✦"],
      check: ["账号体检", "CHECK", "账号与资源体检", "✧"],
      cost: ["练卡建议", "COST", "干员养成优先级", "▤"],
      mastery: ["专精规划", "MASTERY", "技能专精路线", "◆"],
      recruit: ["公招计算", "RECRUIT", "公开招募标签计算", "▣"],
      stages: ["关卡", "STAGES", "主线 · 活动 · 材料关卡", "▧"],
      story: ["明日方舟剧情", "ARKNIGHTS STORY", "外链网站 · 干员档案报道", "▶"],
      gallery: ["插图册", "GALLERY", "立绘与剧情插画", "▥"],
      skins: ["皮肤", "SKINS", "时装图鉴", "♢"],
      wiki: ["基建技能", "WIKI", "基建技能资料", "✧"],
      encyclopedia: ["百科全书", "ENCYCLOPEDIA", "敌人与敌方图鉴", "▤"],
      items: ["道具", "ITEMS & FURNITURE", "道具与家具资料", "▣"],
      music: ["音乐", "MUSIC", "明日方舟音乐", "♫"],
      medals: ["蚀刻章", "MEDALS", "蚀刻章图鉴", "✪"],
      skland: ["森空岛同步", "SKLAND", "同步真实游戏数据", "◈"],
      gacha: ["抽卡分析", "GACHA", "寻访记录分析", "✧"],
      pull: ["攒抽计算器", "PULL PLANNER", "计算未来可攒抽数", "◆"],
      mat: ["材料收益", "MATERIALS", "材料关卡收益", "▤"],
      data: ["数据工具", "DATA TOOLS", "游戏数据与计算工具", "▣"],
      cc: ["危机合约", "CONTINGENCY CONTRACT", "合约数据与音乐", "⚡"],
      rogue: ["集成战略", "INTEGRATED STRATEGIES", "肉鸽主题与收藏品", "◆"],
      fun: ["卫戍协议", "AUTO CHESS", "自走棋数据与阵容", "♟"]
    }
  };
  function pageIntroData(game, view) {
    var g = PAGE_INTRO[game] || PAGE_INTRO.endfield; var d = g[view] || [view, "PAGE", "页面加载中", "◆"];
    return { title: d[0], kicker: d[1], sub: d[2], glyph: d[3] };
  }
  window.__EF_PLAY_STORY_CUTSCENE__ = function (game, next) { window.__EF_PLAY_PAGE_CUTSCENE__(game, "story", next); };
  window.__EF_PLAY_PAGE_CUTSCENE__ = function (game, view, next) {
    var d = pageIntroData(game, view); var isArk = game === "arknights";
    var old = document.getElementById("ef-page-cutscene"); if (old) old.remove();
    var ov = document.createElement("div"); ov.id = "ef-page-cutscene"; ov.className = "page-cutscene " + (isArk ? "is-ark" : "is-ef");
    ov.innerHTML = '<div class="pc-grid"></div><div class="pc-scan"></div><div class="pc-glyph">' + esc(d.glyph) + '</div><div class="pc-content"><span class="pc-kicker">' + (isArk ? "ARKNIGHTS" : "ENDFIELD") + ' · ' + esc(d.kicker) + '</span><h1>' + esc(d.title) + '</h1><div class="pc-line"></div><p>' + esc(d.sub) + '</p></div><button class="sc-skip" type="button">跳过 ›</button><span class="pc-bar"></span>';
    document.body.appendChild(ov);
    var done = false; var timer = setTimeout(finish, 1350);
    function finish() { if (done) return; done = true; clearTimeout(timer); ov.classList.add("is-closing"); setTimeout(function () { try { ov.remove(); } catch (e) {} try { if (next) next(); } catch (e) {} }, 240); }
    ov.addEventListener("click", finish);
  };
  function efCutsceneList() { var D = window.__ENDFIELD_CUTSCENES__; return (D && D.items) || []; }
  function efDefaultCutscene() {
    var list = efCutsceneList(); if (!list.length) return null;
    var p = list.find(function (x) { return x.name === "进程·冷启动"; }); if (p) return p;
    var st = list.filter(function (x) { return (x.order || 0) >= 0 && x.kind === "story"; });
    return st[0] || list[0];
  }
  window.__EF_STOP_ALL_CUTSCENE_VIDEOS__ = function () {
    try { document.querySelectorAll("#ef-story-cutscene video, #ef-story-cutscene iframe, .ef-cut-card video").forEach(function (v) { try { if (v.pause) v.pause(); if (v.tagName === "VIDEO") { v.removeAttribute("src"); v.load(); } } catch (e) {} }); } catch (e) {}
  };
  window.__EF_PLAY_EF_CUTSCENE_VIDEO__ = function (item, next, isAuto) {
    window.__EF_STOP_ALL_CUTSCENE_VIDEOS__();
    var old = document.getElementById("ef-story-cutscene"); if (old) old.remove();
    if (!item) item = efDefaultCutscene(); if (!item) { if (typeof next === "function") next(); return; }
    var ov = document.createElement("div"); ov.id = "ef-story-cutscene"; ov.className = "story-cutscene official-cut is-long-video";
    var dur = item.duration ? Math.round(item.duration) + " 秒" : "";
    ov.innerHTML = '<div class="official-cut-head"><span class="sc-kicker">ENDFIELD · OFFICIAL VIDEO</span><b>' + esc(item.name || "剧情过场动画") + '</b><span class="official-cut-meta">' + esc([item.category || item.chapter, item.episode, dur].filter(Boolean).join(" · ")) + '</span></div><div class="official-cut-frame official-video-frame"><video controls autoplay playsinline muted preload="metadata" src="' + esc(item.video || "") + '"></video></div><div class="official-cut-foot"><span>官方游戏内影片 · 来自官方 wiki 影片资料</span><button class="official-audio-btn" type="button" hidden>🔊 中文语音</button><button class="sc-skip official-cut-enter" type="button">' + (isAuto ? "跳过并进入剧情 ›" : "关闭 ›") + '</button></div>';
    document.body.appendChild(ov);
    var done = false, vid = ov.querySelector("video");
    var aud = null, audBtn = ov.querySelector(".official-audio-btn");
    if (item.audio) {
      aud = new Audio(item.audio); aud.preload = "auto";
      if (audBtn) { audBtn.hidden = false; audBtn.addEventListener("click", function (e) { e.stopPropagation(); if (aud.paused) { try { aud.currentTime = vid.currentTime || 0; } catch (er) {} aud.play().catch(function () {}); } else aud.pause(); }); }
      var syncAud = function () { if (!aud || !vid) return; if (!aud.paused && Math.abs(aud.currentTime - vid.currentTime) > 0.35) { try { aud.currentTime = vid.currentTime; } catch (e) {} } };
      vid.addEventListener("play", function () { if (aud && aud.paused) { try { aud.currentTime = vid.currentTime || 0; } catch (e) {} aud.play().catch(function () {}); } });
      vid.addEventListener("pause", function () { if (aud && !aud.paused) aud.pause(); });
      vid.addEventListener("seeking", function () { if (aud && !aud.paused) { try { aud.currentTime = vid.currentTime; } catch (e) {} } });
      vid.addEventListener("timeupdate", syncAud);
      vid.addEventListener("ratechange", function () { try { aud.playbackRate = vid.playbackRate; } catch (e) {} });
      vid.addEventListener("ended", function () { if (aud) aud.pause(); });
    }
    function finish() { if (done) return; done = true; try { if (aud) { aud.pause(); aud.removeAttribute("src"); aud.load(); } } catch (e) {} try { if (vid) { vid.pause(); vid.removeAttribute("src"); vid.load(); } } catch (e) {} ov.classList.add("is-closing"); setTimeout(function () { try { ov.remove(); } catch (e) {} if (isAuto && typeof next === "function") { try { next(); } catch (e) {} } }, 260); }
    ov.querySelector(".official-cut-enter").addEventListener("click", function (e) { e.stopPropagation(); finish(); });
    ov.addEventListener("click", function (e) { if (e.target === ov) finish(); });
    if (vid) vid.addEventListener("ended", finish);
  };
  window.__EF_PLAY_ENDFIELD_STORY_CUTSCENE__ = function (next) { window.__EF_PLAY_EF_CUTSCENE_VIDEO__(efDefaultCutscene(), next, typeof next === "function"); };
  window.__EF_SETUP_HERO__ = function () {
    var c = document.querySelector("#main > .view:not([hidden]) .fz-hero-canvas") || document.querySelector(".fz-hero-canvas"); if (!c || c.__bound) return; c.__bound = true;
    var ctx = c.getContext("2d"); var game = (c.getAttribute("data-hero-game") || document.body.dataset.game) === "arknights" ? "arknights" : "endfield";
    var accent = [255, 255, 255];
    var A = "rgba(" + accent.join(",") + ",";
    var W = 1024, H = 520; var PN = 2200; var ZOOM = 1.5;
    c.width = W; c.height = H;
    // 1) 3D 星舰（帝江号 / 罗德岛）程序化点云
    function heroModelList(ark) {
      var root = window.__EF_HERO_MODELS__; if (!root) return [];
      var g = ark ? root.arknights : root.endfield;
      if (g && Array.isArray(g.models) && g.models.length) return g.models;
      if (g && g.points && g.points.length) return [{ name: ark ? "luodedao" : "spaceship", points: g.points }];
      return [];
    }
    function makeShipPoints(ark, idx) {
      var mlist = heroModelList(ark);
      if (mlist.length) { var mo = mlist[(idx || 0) % mlist.length]; return mo.points.map(function (p) { return { x: p[0], y: p[1], z: p[2], w: 1 }; }); }
      var pts = []; function add(x, y, z, w) { pts.push({ x: x, y: y, z: z, w: w || 1 }); }
      if (ark) {
        // 罗德岛陆行舰：方盒船体 + 高舰桥 + 四组履带轮 + 吊臂
        for (var i = 0; i < 170; i++) {
          var t = i / 170; var x = -240 + t * 480;
          add(x, -28 + (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 56, 0.9);
          add(x, 34 + (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 56, 0.9);
          if (i % 2 === 0) { add(x, (Math.random() - 0.5) * 30, -52, 0.8); add(x, (Math.random() - 0.5) * 30, 52, 0.8); }
        }
        for (var i2 = 0; i2 < 100; i2++) {
          var x2 = -70 + Math.random() * 120, y2 = -34 - Math.random() * 95, z2 = (Math.random() - 0.5) * 42;
          add(x2, y2, z2, 1);
        }
        for (var i3 = 0; i3 < 24; i3++) { var yy = -34 - i3 * 3.8; add(-70 + (Math.random() - 0.5) * 10, yy, -21, 1.2); add(50 + (Math.random() - 0.5) * 10, yy, 21, 1.2); }
        [-1, 1].forEach(function (sgn) {
          [-160, -40, 80, 170].forEach(function (wx) {
            for (var k = 0; k < 18; k++) { var a = (k / 18) * Math.PI * 2; add(wx + Math.cos(a) * 26, 42 + Math.sin(a) * 16, sgn * 40, 0.9); }
          });
        });
        for (var i4 = 0; i4 < 36; i4++) { var cx = -150 + i4 * 3; add(cx, 40 - Math.sin(i4 * 0.15) * 8, 44, 1); add(cx, 40 - Math.sin(i4 * 0.15) * 8, -44, 1); }
        add(-40, -140, 0, 1.4); add(-40, -160, 0, 1.2);
      } else {
        // 帝江号：楔形舰体 + 环形结构 + 舰桥 + 引擎阵列
        for (var i = 0; i < 170; i++) {
          var u = i / 170; var x = -250 + u * 520;
          var half = (u < 0.16 ? 0.35 + u * 3.9 : 1) * (u > 0.9 ? (1 - u) * 8 + 0.2 : 1);
          var hh = 34 * Math.max(0.15, half);
          add(x, -hh + (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 30, 0.9);
          add(x, hh * 0.85 + (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 24, 0.9);
          if (i % 2 === 0) { add(x, (Math.random() - 0.5) * 22, -Math.max(8, 26 * half), 0.8); add(x, (Math.random() - 0.5) * 22, Math.max(8, 26 * half), 0.8); }
        }
        for (var i2 = 0; i2 < 80; i2++) {
          var ang = (i2 / 80) * Math.PI * 2; add(-20 + Math.cos(ang) * 120, Math.sin(ang) * 58, Math.sin(ang * 2) * 30, 0.9);
        }
        for (var i3 = 0; i3 < 110; i3++) {
          var x3 = 30 + (Math.random() - 0.5) * 70, y3 = -28 - Math.random() * 62, z3 = (Math.random() - 0.5) * 30;
          add(x3, y3, z3, 1);
        }
        for (var i4 = 0; i4 < 30; i4++) { var xx = -250 - Math.random() * 22; add(xx, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 26, 1.4); }
      }
      for (var si = pts.length - 1; si > 0; si--) { var sj = Math.floor(Math.random() * (si + 1)); var stmp = pts[si]; pts[si] = pts[sj]; pts[sj] = stmp; }
      return pts.slice(0, PN);
    }
    // 2) 从官方图标采样点云（终末地图标 / 明日方舟图标）
    function fallbackLogoPoints() {
      var pts = []; for (var i = 0; i < PN; i++) { var a = Math.random() * Math.PI * 2, r = Math.sqrt((i + 0.5) / PN) * 150; pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: (Math.random() - 0.5) * 26, w: 1 }); } return pts;
    }
    function makeLogoPoints(img) {
      if (!img || !img.naturalWidth) return fallbackLogoPoints();
      var oc = document.createElement("canvas"); oc.width = 64; oc.height = 64; var ox = oc.getContext("2d"); ox.drawImage(img, 0, 0, 64, 64);
      var data = ox.getImageData(0, 0, 64, 64).data; var pts = [];
      for (var y = 0; y < 64; y += 1) for (var x = 0; x < 64; x += 1) {
        var k = (y * 64 + x) * 4; var al = data[k + 3]; if (al < 100) continue;
        pts.push({ x: (x - 32) * 5.0, y: (y - 32) * 5.0, z: ((x * 7 + y * 13) % 17 - 8) * 1.2, w: 1 });
      }
      if (pts.length > PN) { for (var i = pts.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = pts[i]; pts[i] = pts[j]; pts[j] = t; } pts = pts.slice(0, PN); }
      while (pts.length && pts.length < PN) { var src = pts[Math.floor(Math.random() * pts.length)]; pts.push({ x: src.x + (Math.random() - 0.5) * 6, y: src.y + (Math.random() - 0.5) * 6, z: src.z + (Math.random() - 0.5) * 6, w: 1 }); }
      return pts.length ? pts : fallbackLogoPoints();
    }
    var heroModels = heroModelList(game === "arknights"), modelIdx = 0;
    var ship = makeShipPoints(game === "arknights", modelIdx), logo = null;
    // 初始粒子
    var particles = [];
    function buildParticles(from, to) {
      particles = []; var n = PN;
      for (var i = 0; i < n; i++) {
        var a = from[i % from.length], b = to[i % to.length];
        particles.push({ x: a.x, y: a.y, z: a.z, tx: b.x, ty: b.y, tz: b.z, w: (a.w || 1), ph: Math.random() * 6.28, sz: 0.95 + Math.random() * 0.7 });
      }
    }
    // 等待图标采样完成后切换目标
    var img = new Image(); img.onload = function () { logo = makeLogoPoints(img); if (!particles.length) buildParticles(ship, logo); initTargets(); };
    img.onerror = function () { logo = fallbackLogoPoints(); if (!particles.length) buildParticles(ship, logo); initTargets(); };
    img.src = game === "arknights" ? "images/game-arknights.png" : "images/game-endfield.png";
    if (!logo) buildParticles(ship, ship);
    var target = ship, morphing = false, morphProg = 0, showLogo = false, modelShownAt = 0, logoShownAt = 0;
    function initTargets() {
      // 前 6 秒显示星舰，随后变形为图标，保持 4.5 秒，再变回星舰
      particles.forEach(function (p, i) { var src = showLogo ? logo : ship; var t = src[i % src.length]; p.x = t.x; p.y = t.y; p.z = t.z; p.w = t.w || 1; p.tx = t.x; p.ty = t.y; p.tz = t.z; p.morph = 0; });
    }
    function startMorph(toLogo) {
      if (!toLogo) { modelIdx = (modelIdx + 1) % Math.max(1, heroModels.length); ship = makeShipPoints(game === "arknights", modelIdx); }
      showLogo = toLogo; target = toLogo ? logo : ship;
      particles.forEach(function (p, i) { var b = target[i % target.length]; p.tx = b.x; p.ty = b.y; p.tz = b.z; p.startX = p.x; p.startY = p.y; p.startZ = p.z; p.morph = 0; });
      morphing = true; morphProg = 0;
    }
    // 旋转控制
    var yaw = -0.45, pitch = -0.18, roll = 0, drag = null;
    window.__EF_HERO_DEBUG__ = function () { return { yaw: yaw, pitch: pitch, roll: roll, drag: !!drag, game: game, modelIdx: modelIdx, morphing: morphing, showLogo: showLogo, model: heroModels[modelIdx] ? heroModels[modelIdx].name : "" }; };
    var pendingDrag = null, suppressClick = false;
    function pointerDown(e) { var t = e.touches ? e.touches[0] : e; pendingDrag = { x: t.clientX, y: t.clientY, roll: !!(e.shiftKey || e.button === 2) }; }
    function pointerMove(e) {
      var t = e.touches ? e.touches[0] : e;
      if (!drag && pendingDrag && t) {
        var dx0 = t.clientX - pendingDrag.x, dy0 = t.clientY - pendingDrag.y;
        if (Math.sqrt(dx0 * dx0 + dy0 * dy0) > 6) { drag = { x: pendingDrag.x, y: pendingDrag.y, roll: pendingDrag.roll }; c.style.cursor = "grabbing"; }
      }
      if (!drag) return;
      var cx = t.clientX, cy = t.clientY;
      if (drag.roll) { roll += (cx - drag.x) * 0.007; } else { yaw += (cx - drag.x) * 0.008; pitch += (cy - drag.y) * 0.005; }
      drag.x = cx; drag.y = cy;
      if (e.cancelable) e.preventDefault();
    }
    function pointerUp() {
      if (drag) { suppressClick = true; setTimeout(function () { suppressClick = false; }, 80); }
      drag = null; pendingDrag = null; c.style.cursor = "grab";
    }
    var heroHost = c.closest(".fz-hero") || c;
    heroHost.addEventListener("mousedown", function (e) { pendingDrag = { x: e.clientX, y: e.clientY, roll: !!(e.shiftKey || e.button === 2) }; });
    window.addEventListener("mousemove", pointerMove, { passive: false });
    window.addEventListener("mouseup", function () { if (drag || pendingDrag) pointerUp(); });
    heroHost.addEventListener("click", function (e) { if (suppressClick) { e.preventDefault(); e.stopPropagation(); suppressClick = false; } }, true);
    heroHost.addEventListener("dragstart", function (e) { e.preventDefault(); });
    heroHost.addEventListener("touchstart", function (e) { var t = e.touches && e.touches[0]; if (t) pendingDrag = { x: t.clientX, y: t.clientY, roll: false }; }, { passive: true });
    window.addEventListener("touchmove", pointerMove, { passive: false });
    window.addEventListener("touchend", function () { if (drag || pendingDrag) pointerUp(); });
    heroHost.addEventListener("contextmenu", function (e) { if (canRotate(e)) e.preventDefault(); });
    // 星空
    var stars = []; for (var i = 0; i < 70; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, z: 0.3 + Math.random() * 1, r: 0.4 + Math.random() * 1.1, ph: Math.random() * 6.28 });
    var last = performance.now(), t0 = 0, frame = 0;
    function draw(now) {
      if (!document.body.contains(c)) return;
      var lightMode = document.documentElement.dataset.theme === "light";
      var accent = lightMode ? [38, 42, 50] : [255, 255, 255];
      var A = "rgba(" + accent.join(",") + ",";
      var dt = Math.min(50, now - last); last = now; frame++; t0 += dt;
      // 不自动旋转，只有拖动才旋转
      // 每个模型独立展示一段时间，再变形为图标，图标停留后切换到下一个模型
      if (!modelShownAt) modelShownAt = t0;
      if (logo && !morphing) {
        if (!showLogo && t0 - modelShownAt > 7000) startMorph(true);
        else if (showLogo && t0 - logoShownAt > 4500) startMorph(false);
      }
      var morphT = 0;
      if (morphing) {
        morphProg = Math.min(1, morphProg + dt / 1800); morphT = morphProg;
        if (morphProg >= 1) {
          morphing = false; particles.forEach(function (p) { p.x = p.tx; p.y = p.ty; p.z = p.tz; });
          if (showLogo) logoShownAt = t0; else modelShownAt = t0;
        }
      }
      ctx.clearRect(0, 0, W, H);
      // 背景柔光
      var bg = ctx.createRadialGradient(W * .58, H * .42, 10, W * .58, H * .42, 430);
      bg.addColorStop(0, A + ".10)"); bg.addColorStop(.55, A + ".03)"); bg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      // 投影
      var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      var cr = Math.cos(roll), sr = Math.sin(roll);
      function project(x, y, z) {
        var x1 = x * cy - z * sy, z1 = x * sy + z * cy;
        var y1 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
        var x2 = x1 * cr - y1 * sr, y2 = x1 * sr + y1 * cr;
        var persp = 900 / (900 + z2);
        return { sx: W * 0.60 + x2 * persp * ZOOM, sy: H * 0.54 + y2 * persp * ZOOM, z: z2, p: persp };
      }
      // 粒子
      particles.forEach(function (p) {
        if (morphing) {
          var ease = morphT < 0.5 ? 2 * morphT * morphT : 1 - Math.pow(-2 * morphT + 2, 2) / 2;
          var swirl = Math.sin(ease * Math.PI);
          p.x = p.startX + (p.tx - p.startX) * ease + Math.sin(p.ph + frame * 0.04) * 14 * swirl;
          p.y = p.startY + (p.ty - p.startY) * ease + Math.cos(p.ph + frame * 0.05) * 10 * swirl;
          p.z = p.startZ + (p.tz - p.startZ) * ease + Math.sin(p.ph * 1.7 + frame * 0.03) * 20 * swirl;
        } else { p.x = p.tx; p.y = p.ty; p.z = p.tz; }
        // 轻微呼吸漂移
        var jitter = showLogo ? 0.5 : 0.8;
        var px = p.x + Math.sin(frame * 0.02 + p.ph) * jitter, py = p.y + Math.cos(frame * 0.017 + p.ph) * jitter, pz = p.z + Math.sin(frame * 0.015 + p.ph * 2) * jitter;
        var q = project(px, py, pz); if (q.sx < -20 || q.sx > W + 20 || q.sy < -20 || q.sy > H + 20) return;
        var alpha = Math.max(0.18, Math.min(0.9, (game === "arknights" ? .42 : .44) + q.p * .30 + (showLogo ? .08 : 0)));
        var sz = Math.max(0.8, (p.sz || 1) * (game === "arknights" ? 1.0 : 1.05) * q.p);
        ctx.fillStyle = A + alpha.toFixed(2) + ")";
        ctx.beginPath(); ctx.arc(q.sx, q.sy, sz, 0, 6.283); ctx.fill();
        if (sz > 1.15) { ctx.fillStyle = A + (alpha * .08).toFixed(2) + ")"; ctx.beginPath(); ctx.arc(q.sx, q.sy, sz * 1.55, 0, 6.283); ctx.fill(); }
      });
      // 底部提示
      ctx.fillStyle = lightMode ? "rgba(0,0,0,.45)" : "rgba(255,255,255,.32)"; ctx.font = "10px ui-monospace, Menlo, Consolas, monospace"; ctx.fillText(game === "arknights" ? "RHODES ISLAND // DRAG TO ROTATE" : "DIJIANG // DRAG TO ROTATE", 22, H - 18);
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  };
  function renderHome() {
    setTimeout(function () { if (typeof maybeGreet === "function") maybeGreet("endfield"); }, 380);
    var root = $("#home-root");
    if (!root) return;
    root.innerHTML = wikiHomeHTML("endfield");
    setTimeout(function () { try { window.__EF_SETUP_HERO__(); } catch (e) {} }, 30);
    setTimeout(function () { try { if (!window.__EF_NEWS_LIVE_AT || Date.now() - window.__EF_NEWS_LIVE_AT > 300000) { window.__EF_NEWS_LIVE_AT = Date.now(); var sc = document.createElement("script"); sc.src = window.__EF_DATA_URL__ ? window.__EF_DATA_URL__("endfield-news-data.js") : ("endfield-news-data.js?t=" + Date.now()); sc.onload = function () { if (state.view === "home") { try { root.innerHTML = wikiHomeHTML("endfield"); window.__EF_SETUP_HERO__(); } catch (e) {} } }; document.body.appendChild(sc); } } catch (e) {} }, 400);
    return;
    var data = state.data || {};
    var chars = data.characters || [];
    var weapons = data.weapons || {};
    var archs = data.archetypes || [];
    var sb = window.__BUILD_STATIC__ || {};
    var bpN = Array.isArray(sb.blueprints) ? sb.blueprints.length : 0;
    var oreN = Array.isArray(sb.orePoints) ? sb.orePoints.length : 0;
    var buildTime = sb.buildTime || "待注入";
    var subsN = archs.reduce(function (n, a) { return n + ((a.subComps || []).length); }, 0);
    var ownedN = 0, ownWeaponsN = 0;
    try { ownedN = (JSON.parse(localStorage.getItem("endfield_owned_ops") || "[]") || []).length; } catch (e) {}
    try { ownWeaponsN = (JSON.parse(localStorage.getItem("endfield_owned_weapons") || "[]") || []).length; } catch (e) {}
    var candN = 0;
    try { candN = (JSON.parse(localStorage.getItem("ef_blueprint_candidates") || "[]") || []).length; } catch (e) {}
    var latestEv = (typeof ENDFIELD_EVENTS !== "undefined" && ENDFIELD_EVENTS.length) ? ENDFIELD_EVENTS[0] : null;
    var evCard = latestEv ? '<div class="home-latest-event ark-card"><h3 class="home-sec">最新活动</h3><b>' + esc(latestEv.name || "") + '</b><p class="ark-muted">' + esc(latestEv.type || "") + ' · 开始 ' + esc((latestEv.start || "").slice(0, 10)) + (latestEv.end ? ' · 结束 ' + esc(String(latestEv.end).slice(0, 10)) : ' · 结束时间待公布') + '</p><p class="ark-note">' + esc(latestEv.note || "") + '</p><a class="btn-ghost" href="https://endfield.hypergryph.com/news" target="_blank" rel="noopener noreferrer">官方公告 ↗</a></div>' : "";
    var html = homeBannerHTML("endfield") + evCard + '<div class="home-hero">' +
      '<h1>终末地 配队与基建工具（社区整理版）</h1>' +
      '<p class="home-sub">静态网页｜数据随打包构建更新｜蓝图与排班离线可用</p>' +
      '<p class="home-meta">社区整理 · 数据更新时间：<code>' + esc(buildTime) + '</code></p>' +
      '<p class="home-disclaimer">社区资料汇总，非官方结论，未核验内容标记待补/待确认</p>' +
      '<div class="bp-actions"><button class="btn-ghost" type="button" data-help-open="1">使用帮助</button></div></div>' +
      '<div class="home-stats" id="home-stats">' +
        '<span>干员：<b>' + homeStat(chars.length) + '</b></span>' +
        '<span>武器：<b>' + homeStat(Object.keys(weapons).length) + '</b></span>' +
        '<span>配队流派：<b>' + homeStat(archs.length) + '</b></span>' +
        '<span>已核验蓝图：<b>' + homeStat(bpN) + '</b></span>' +
        '</div>' +
      '<div class="fx-event-bar" id="event-board"></div>' +
      '<div id="home-live">' + liveWidgetHTML("endfield") + '</div>' +
      homePvHTML("endfield") +
      '<section class="home-v20"><h2 class="home-sec">终末地 2.0 官方资源汇总 <span class="v20-live-note">官方 B 站动态 · 9 张长图</span></h2>' + version20OfficialHTML() + '<p class="ark-note">仅保留官方资源汇总图片；正式版本上线后如官方内容有变会再更新，下一版本开放后再整理下一期。</p></section>' +
      '<h2 class="home-sec">森空岛账号 · 理智 / 基建</h2><div id="home-skland">' + homeSklandHTML() + '</div>' +
      '<div id="fx-carousel" class="fx-carousel" aria-label="六大流派透视轮播"><div class="fx-carousel-bg"></div><div class="fx-carousel-stage"></div><div class="fx-carousel-tabs"></div><div class="fx-carousel-nav"><button type="button" data-fx-carousel="prev">‹</button><button type="button" data-fx-carousel="next">›</button></div></div>' +
      '<h2 class="home-sec">快捷功能</h2><div class="home-quick" id="home-quick">' +
        '<button class="home-quick-card" type="button" data-home-go="comps"><b>配队归档</b><span>共 ' + esc(String(archs.length + subsN)) + ' 套方案</span></button>' +
        '<button class="home-quick-card" type="button" data-home-go="wiki"><b>技能 Wiki</b><span>35 名干员帝江号技能</span></button>' +
        '<button class="home-quick-card" type="button" data-home-go="blueprints"><b>基建蓝图库</b><span>' + (bpN ? ("已核验 " + bpN) : "暂无收录") + '</span></button>' +
        '<button class="home-quick-card" type="button" data-home-go="riic"><b>基建排班（帝江号）</b><span>RIIC-Web 求解器</span></button>' +
        '<button class="home-quick-card" type="button" data-home-go="inventory"><b>BOX &amp; 库存</b><span>已录入干员 ' + esc(String(ownedN)) + '</span></button>' +
        '<button class="home-quick-card" type="button" data-home-search="1"><b>全站搜索</b><span>干员 / 武器 / 蓝图 / 技能</span></button></div>' +
      '<div class="home-footer"><p>社区来源：B站 / NGA / TapTap / 小黑盒 社区整理</p>' +
      '' +
      '<p>本项目不再提供养成资源计算功能</p></div>';
    root.innerHTML = html;
  }

  window.__EF_IMG_PROXY__ = function (u) {
    if (!u || !/^https?:/i.test(String(u))) return u;
    if (!/\.netlify\.app$/i.test(location.hostname)) return u;
    return "/api/img?u=" + encodeURIComponent(String(u));
  };
  var HOME_PVS = {
    endfield: { key: "endfield", bv: "BV1wD2KzxEMY", title: "《明日方舟：终末地》2.0全面革新「苍白的终结者」版本概念CG", desc: "2.0 全面革新「苍白的终结者」官方版本概念 CG · 明日方舟终末地官方", img: "images/pv/endfield.jpg" },
    arknights: { key: "arknights", bv: "BV1bZ2DzbEPD", title: "《明日方舟》SideStory「再造霸迩萨」活动宣传 PV", desc: "SideStory「再造霸迩萨」官方活动宣传 PV · 明日方舟官方", img: "images/pv/arknights.jpg" }
  };
  function applyPvData(pv) {
    if (!pv || typeof pv !== "object") return;
    Object.keys(pv).forEach(function (game) {
      var d = pv[game]; if (!d || !d.bvid) return;
      var card = document.querySelector('.home-pv-card[data-pv-card="' + game + '"]'); if (!card) return;
      var img = card.querySelector(".home-pv-cover img");
      if (img && d.pic) { img.src = d.pic; img.alt = d.title || ""; }
      var h = card.querySelector(".home-pv-body h3"); if (h && d.title) h.textContent = d.title;
      var p = card.querySelector(".home-pv-body p"); if (p && d.desc) p.textContent = d.desc.slice(0, 120);
      var a = card.querySelector(".home-pv-link"); if (a) a.href = d.url || ("https://www.bilibili.com/video/" + d.bvid + "/");
      var b = card.querySelector("[data-pv-play]"); if (b) b.setAttribute("data-pv-play", d.bvid);
      card.setAttribute("data-pv-bvid", d.bvid);
    });
  }
  function loadLatestPv(force) {
    var KEY = "ef_pv_latest_v1"; var cached = null;
    try { if (window.__EF_PV_DATA__ && window.__EF_PV_DATA__.pv) applyPvData(window.__EF_PV_DATA__.pv); } catch (e) {}
    try { cached = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
    if (!force && cached && cached.ts && Date.now() - cached.ts < 10 * 60 * 1000 && cached.pv) { applyPvData(cached.pv); return; }
    if (cached && cached.pv) applyPvData(cached.pv);
    fetch("/api/pv?t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.ok && j.pv && Object.keys(j.pv).length) { try { localStorage.setItem(KEY, JSON.stringify({ ts: Date.now(), pv: j.pv })); } catch (e) {} applyPvData(j.pv); }
    }).catch(function () {});
  }
  function homePvHTML(game) {
    var v = HOME_PVS[game]; if (!v) return "";
    setTimeout(function () { if (typeof loadLatestPv === "function") loadLatestPv(false); }, 30);
    return '<section class="home-pv"><h2 class="home-sec">最新宣传 PV <span class="v20-live-note" data-pv-live-note>官方视频 · 自动更新</span></h2><div class="home-pv-card" data-pv-card="' + esc(v.key) + '"><div class="home-pv-cover"><img src="' + esc(v.img) + '" alt="' + esc(v.title) + '" loading="eager" fetchpriority="high" decoding="async"><button class="home-pv-play" type="button" data-pv-play="' + esc(v.bv) + '">▶ 播放宣传 PV</button></div><div class="home-pv-body"><span class="v20-tag">OFFICIAL PV</span><h3>' + esc(v.title) + '</h3><p>' + esc(v.desc) + '</p><a class="home-pv-link" href="https://www.bilibili.com/video/' + esc(v.bv) + '/" target="_blank" rel="noopener noreferrer">在 B 站打开 ↗</a></div></div></section>';
  }
  window.__EF_HOME_PV__ = homePvHTML;

  /* ---------- 详情页 ---------- */
  function openArch(id) {
    var a = (state.data.archetypes || []).filter(function (x) { return x.id === id; })[0];
    if (!a) return;
    var view = $("#view-arch");
    var subs = (a.subComps || []).filter(function (sc) { return verifyOK(sc.verification); });
    var mainOK = verifyOK(a.mainComp && a.mainComp.verification);

    view.innerHTML =
      '<div class="arch-head">' +
        '<button class="back" type="button">← 流派总览</button>' +
        '<div class="arch-title"><h2>' + esc(a.name) + '</h2>' +
          '<span class="arch-en">' + esc(a.nameEn || "") + '</span></div>' +
        '<p class="arch-sub">' + esc(a.tagline || "") + '</p>' +
      '</div>' +
      (mainOK ? panelHTML(a.mainComp, "主方案 MAIN") : '<p class="empty">主方案尚未通过多方核验，暂不上项目。</p>') +
      '<div class="subs">' +
        '<div class="subs-head"><span>副方案</span><span class="line"></span>' +
        '<span class="cnt">' + (subs.length ? "共 " + subs.length + " 套" : "暂无") + '</span></div>' +
        (subs.length ? subs.map(subHTML).join("")
          : '<p class="empty">本期资料未给出这套流派的副方案。</p>') +
      '</div>';

    wireIcons(view);
    $$(".sub-head", view).forEach(function (btn) {
      btn.addEventListener("click", function () { toggleSub(btn); });
    });
    var back = $(".back", view);
    if (back) back.addEventListener("click", function () { openComps("all"); });

    compIndex = {};
    if (mainOK) compIndex[a.mainComp.id] = { comp: a.mainComp, archName: a.name };
    subs.forEach(function (sc) { compIndex[sc.id] = { comp: sc, archName: a.name }; });

    state.arch = a;
    switchView("arch");
    document.title = a.name + " · 终末地 配队";
  }

  function toggleSub(btn) {
    var body = document.getElementById(btn.getAttribute("aria-controls"));
    if (!body) return;
    var card = btn.closest(".sub");
    var open = btn.getAttribute("aria-expanded") === "true";
    if (open) {
      body.style.maxHeight = "0px";
      btn.setAttribute("aria-expanded", "false");
      if (card) card.classList.remove("open");
      $("#status").textContent = "已收起副方案";
    } else {
      btn.setAttribute("aria-expanded", "true");
      if (card) card.classList.add("open");
      body.style.maxHeight = body.scrollHeight + "px";
      $("#status").textContent = "已展开副方案：" + (btn.querySelector(".sub-name") || {}).textContent;
    }
  }

  var NAV_VIEWS = ["portal", "home", "comps", "arch", "chars", "wiki", "blueprints", "inventory", "riic", "riic-report", "gacha", "fun", "map", "music", "medals", "outpost", "encyclopedia", "charskills", "silhouette", "version20", "cc", "archives", "video", "comic", "skins", "pool", "news"];
  var NAV_FOR_VIEW = { portal: "portal", home: "home", comps: "comps", arch: "comps", chars: "comps", wiki: "wiki", blueprints: "blueprints", medals: "medals", story: "story", pool: "pool", news: "news",
    inventory: "inventory", riic: "riic", riicreport: "riic", gacha: "gacha", fun: "fun", map: "map", music: "music", outpost: "outpost", encyclopedia: "encyclopedia", charskills: "charskills", silhouette: "silhouette", version20: "version20", cc: "cc", archives: "archives" };
  var NAV_DOC_TITLES = { home: TITLE, comps: "配队 · 终末地", wiki: "技能 Wiki · 终末地", blueprints: "基建蓝图库 · 终末地", medals: "蚀刻章 · 终末地", video: "影片 · 终末地", comic: "加油吧！终末地 · 终末地", skins: "皮肤 · 终末地", pool: "卡池 · 终末地", news: "游戏动态 · 终末地",
 inventory: "BOX & 库存 · 终末地", riic: "基建排班 · 终末地", riicreport: "排班报告 · 终末地", gacha: "抽卡分析 · 终末地", fun: "战场回响 · 终末地", map: "地图 · 终末地", music: "音乐 · 官方", outpost: "据点升级 · 终末地", encyclopedia: "百科全书 · 终末地", charskills: "角色技能 · 终末地", silhouette: "角色剪影 · 终末地", version20: "2.0 汇总 · 终末地", cc: "危机合约 · 终末地", archives: "档案库 · 终末地", portal: "首页" };
  var currentNav = null;
  function updateNav(key) {
    setTimeout(stopHiddenMedia, 60);
    currentNav = key || "home";
    $$("#site-nav .nav-item").forEach(function (b) {
      var on = b.getAttribute("data-nav") === currentNav;
      b.classList.toggle("is-active", on);
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
  }
  var currentGame = "endfield";
  var ENDFIELD_SHELL = null;
  var navOriginals = {};
  function captureEndfieldShell() {
    if (ENDFIELD_SHELL) return;
    var head = document.querySelector(".site-head");
    if (!head) return;
    ENDFIELD_SHELL = {
      ver: (head.querySelector(".ver") || {}).textContent || "",
      brandEn: (head.querySelector(".brand-en") || {}).textContent || "",
      h1: (head.querySelector("h1") || {}).textContent || "",
      lede: (head.querySelector(".lede") || {}).textContent || "",
      metaCount: (document.getElementById("meta-count") || {}).textContent || "",
      metaUpdated: (document.getElementById("meta-updated") || {}).textContent || "",
      metaSource: (document.getElementById("meta-source") || {}).textContent || "",
      updateDisplay: (document.getElementById("update-btn") || {}).style ? document.getElementById("update-btn").style.display : "",
      brandHTML: (document.querySelector(".side-brand") || {}).innerHTML || "",
      searchPlaceholder: (document.getElementById("global-search") || {}).getAttribute ? document.getElementById("global-search").getAttribute("placeholder") : ""
    };
  }
  function applyArknightsShell() {
    var head = document.querySelector(".site-head");
    if (head) {
      var v = head.querySelector(".ver"); if (v) v.textContent = "ARK";
      var be = head.querySelector(".brand-en"); if (be) be.textContent = "Arknights";
      var h1 = head.querySelector("h1"); if (h1) h1.textContent = "明日方舟 · 工具站";
      var lede = head.querySelector(".lede"); if (lede) lede.textContent = "明日方舟工具合集：基建排班、养成规划、公招、角色技能、基建技能、关卡、泰拉纪年剧情地图、插图册、皮肤、材料收益与卫戍协议。";
    }
    var mc = document.getElementById("meta-count"); if (mc) mc.textContent = "明日方舟工具";
    var mu = document.getElementById("meta-updated"); if (mu) mu.textContent = "本地数据";
    var ms = document.getElementById("meta-source"); if (ms) ms.textContent = "PRTS / 本地规则";
    var ub = document.getElementById("update-btn"); if (ub) ub.style.display = "none";
    var brand = document.querySelector(".side-brand"); if (brand) brand.innerHTML = '<img class="brand-mark" src="images/favicon.png" alt="EA 站点图标"><div class="brand-text"><b>明日方舟WIKI</b><span>BETA</span></div>';
    var gs = document.getElementById("global-search");
    if (gs) { gs.value = ""; gs.disabled = true; gs.setAttribute("placeholder", "搜索干员 / 技能…"); }
    var res = document.getElementById("global-search-results"); if (res) res.hidden = true;
    var sn0 = document.getElementById("site-nav"); if (sn0) sn0.hidden = true;
    var an0 = document.getElementById("ark-nav"); if (an0) an0.hidden = false;
  }
  function restoreEndfieldShell() {
    var S = ENDFIELD_SHELL; var head = document.querySelector(".site-head");
    if (head && S) {
      var v = head.querySelector(".ver"); if (v) v.textContent = S.ver;
      var be = head.querySelector(".brand-en"); if (be) be.textContent = "Endfield";
      var h1 = head.querySelector("h1"); if (h1) h1.textContent = "明日方舟：终末地 · 工具站";
      var lede = head.querySelector(".lede"); if (lede) lede.textContent = "终末地工具合集：配队、帝江号自动排班、基建蓝图、据点升级、角色技能、百科全书、地图、战争回响与音乐。";
    }
    if (S) {
      var mc = document.getElementById("meta-count"); if (mc) mc.textContent = S.metaCount;
      var mu = document.getElementById("meta-updated"); if (mu) mu.textContent = S.metaUpdated;
      var ms = document.getElementById("meta-source"); if (ms) ms.textContent = S.metaSource;
      var ub = document.getElementById("update-btn"); if (ub) ub.style.display = S.updateDisplay || "";
      var brand = document.querySelector(".side-brand"); if (brand) brand.innerHTML = S.brandHTML;
      var gs2 = document.getElementById("global-search"); if (gs2) { gs2.disabled = false; gs2.setAttribute("placeholder", S.searchPlaceholder || "搜索干员 / 武器 / 流派 / 蓝图 / 技能…"); }
    }
    var sn1 = document.getElementById("site-nav"); if (sn1) sn1.hidden = false;
    var an1 = document.getElementById("ark-nav"); if (an1) an1.hidden = true;
    Object.keys(navOriginals).forEach(function (k) { var b = document.querySelector('#site-nav .nav-item[data-nav="' + k + '"]'); if (b) { b.textContent = navOriginals[k]; b.style.display = ""; } });
  }
  var efArkLoading = false, efArkCbs = [];
  function loadEfScript(src) {
    return new Promise(function (resolve, reject) {
      var sc = document.createElement("script"); sc.charset = "utf-8"; sc.src = src; sc.onload = function () { resolve(); }; sc.onerror = function () { reject(new Error("加载失败：" + src)); };
      document.body.appendChild(sc);
    });
  }
  function ensureArkLoaded(cb) {
    if (window.__ARK_APP__) { if (cb) cb(); return; }
    if (cb) efArkCbs.push(cb);
    if (efArkLoading) return;
    efArkLoading = true;
    var arkDataUrl = function (name) { return window.__EF_DATA_URL__ ? window.__EF_DATA_URL__(name) : name + "?v=" + (window.__EF_ASSET_VER__ || Date.now()); };
    loadEfScript(arkDataUrl("arknights-data.js")).then(function () {
      return Promise.all(["ark-birthdays-data.js", "ark-is-posts-data.js", "ark-rhodes-dynamic-data.js", "ark-skin-posts-data.js", "ark-skill-atlas-data.js"].map(function (f) { return loadEfScript(arkDataUrl(f)); }));
    }).then(function () { return loadEfScript("arknights.js?t=" + (window.__EF_CODE_VER__ || Date.now())); }).then(function () {
      efArkLoading = false; var cbs = efArkCbs.slice(); efArkCbs = [];
      cbs.forEach(function (f) { try { f(); } catch (e) {} });
    }).catch(function () {
      efArkLoading = false; efArkCbs = [];
      var root = document.getElementById("ark-root-home");
      if (root) root.innerHTML = '<div class="ark-card">明日方舟数据加载失败，请刷新页面重试。</div>';
    });
  }
  var BGM_BUILTIN = [
    { id: "sisheng", game: "arknights", name: "生命流（明日方舟 · 塞壬唱片）", url: "https://music.163.com/song/media/outer/url?id=1371757760.mp3", fallback: "https://res01.hycdn.cn/d813b48bab391fbc484d605bfd45aa6a/6B2EB326/siren/audio/20210323/46dfbba04213a8df54cb21c7a4cc8ac8.mp3" },
    { id: "xieyi", game: "endfield", name: "协议流（终末地 · 铁痕电台）", url: "https://music.163.com/song/media/outer/url?id=3349368519.mp3" },
    { id: "chunjing", game: "endfield", name: "春景故人来（终末地 OST）", url: "https://music.163.com/song/media/outer/url?id=3349390502.mp3" },
    { id: "tindar", game: "endfield", name: "丁达尔现象（终末地 OST）", url: "https://music.163.com/song/media/outer/url?id=3465938917.mp3" },
    { id: "alive", game: "arknights", name: "ALIVE（明日方舟 · 塞壬唱片）", url: "https://res01.hycdn.cn/414ec0a70180b99a54a7807cc5eb8cd1/6B2EB404/siren/audio/20210323/a8e582eb0e91108465cd329071ecdf61.mp3" },
    { id: "chunxian", game: "arknights", name: "春弦（明日方舟 · 塞壬唱片）", url: "https://res01.hycdn.cn/7d905710322fc55c0c2dfebab56ee3e1/6B2EB408/siren/audio/20210323/969830fd0359e067473b8df8259d1b0a.mp3" },
    { id: "acheron", game: "endfield", name: "ACHERON（终末地 OST）", url: "https://music.163.com/song/media/outer/url?id=3412017940.mp3" },
    { id: "storyteller", game: "endfield", name: "Storyteller（终末地 OST）", url: "https://music.163.com/song/media/outer/url?id=2148767644.mp3" },
    { id: "adelphoclast", game: "endfield", name: "ADELPHOCLAST（终末地 OST）", url: "https://music.163.com/song/media/outer/url?id=3412017939.mp3" },
    { id: "symphony", game: "arknights", name: "Symphony（明日方舟 · 塞壬唱片）", url: "https://music.163.com/song/media/outer/url?id=3678894506.mp3" },
    { id: "fuzhou", game: "arknights", name: "浮舟（明日方舟 · 塞壬唱片）", url: "https://music.163.com/song/media/outer/url?id=3448796122.mp3" },
    { id: "fendie", game: "arknights", name: "焚蝶（明日方舟 · 塞壬唱片）", url: "https://music.163.com/song/media/outer/url?id=3371305930.mp3" }
  ];
  var bgmUserTracks = [], bgmDBPromise = null, arkBgmPausedByUser = false;
  function bgmOpenDB() {
    if (bgmDBPromise) return bgmDBPromise;
    bgmDBPromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error("no indexedDB")); return; }
      var req = indexedDB.open("ef_music_db", 1);
      req.onupgradeneeded = function () { var db = req.result; if (!db.objectStoreNames.contains("songs")) db.createObjectStore("songs", { keyPath: "id" }); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error("db error")); };
    });
    return bgmDBPromise;
  }
  function bgmLoadUserTracks() {
    return bgmOpenDB().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction("songs", "readonly"), st = tx.objectStore("songs"), rq = st.getAll();
        rq.onsuccess = function () {
          bgmUserTracks = (rq.result || []).map(function (x) { var url = ""; try { url = URL.createObjectURL(x.blob); } catch (e) {} return { id: x.id, name: x.name, url: url, custom: true, size: x.size || 0 }; }).filter(function (x) { return x.url; });
          resolve();
        };
        rq.onerror = function () { resolve(); };
      });
    }).catch(function () {}).then(function () { bgmRefreshUI(); });
  }
  function bgmAllTracks() { return BGM_BUILTIN.concat(bgmUserTracks); }
  function bgmGameKey() { return currentGame === "arknights" ? "ef_bgm_sel_ark_v2" : "ef_bgm_sel_endfield_v2"; }
  function bgmDefaultId() { return currentGame === "arknights" ? "sisheng" : "xieyi"; }
  function bgmSelectedId() {
    var v = ""; try { v = localStorage.getItem(bgmGameKey()) || ""; } catch (e) {}
    var all = bgmAllTracks(), want = v || bgmDefaultId();
    for (var i = 0; i < all.length; i++) if (all[i].id === want) return want;
    return bgmDefaultId();
  }
  function bgmCurrentTrack() {
    var all = bgmAllTracks(), id = bgmSelectedId();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    var def = bgmDefaultId();
    for (var j = 0; j < all.length; j++) if (all[j].id === def) return all[j];
    return BGM_BUILTIN[0];
  }
  function arkBgmEl() { return document.getElementById("ark-bgm"); }
  function bgmRefreshUI() {
    var box = document.getElementById("bgm-ctl"), sel = document.getElementById("bgm-select"), btn = document.getElementById("ark-bgm-ctl");
    if (!box) return;
    var inGame = currentGame === "arknights" || currentGame === "endfield";
    if (state.view === "portal") inGame = false;
    box.hidden = !inGame;
    if (!inGame) return;
    if (sel) {
      var cur = bgmSelectedId(), all = bgmAllTracks();
      sel.innerHTML = all.map(function (t) { return '<option value="' + esc(t.id) + '"' + (t.id === cur ? " selected" : "") + '>' + esc(t.name) + '</option>'; }).join("");
      if (!all.some(function (t) { return t.id === cur; })) sel.value = bgmDefaultId();
    }
    var a = arkBgmEl(); var playing = !!(a && !a.paused && !a.ended);
    if (btn) btn.textContent = playing ? "❚❚ 暂停" : "▶ 播放";
  }
  function arkBgmUpdateUI() { bgmRefreshUI(); }
  function bgmApplyTrack(autoplay) {
    var a = arkBgmEl(); if (!a) return;
    var t = bgmCurrentTrack(); var src = t.url || "";
    if (a.getAttribute("data-track") !== t.id || a.src !== src) {
      try { a.pause(); } catch (e) {}
      a.setAttribute("data-track", t.id);
      a.onerror = function () { if (t.fallback && a.getAttribute("data-fallback") !== "1") { a.setAttribute("data-fallback", "1"); a.src = t.fallback; try { a.load(); } catch (e) {} if (autoplay && !arkBgmPausedByUser) { try { a.play(); } catch (e) {} } } };
      a.removeAttribute("data-fallback");
      a.src = src;
      try { a.load(); } catch (e) {}
    }
    bgmRefreshUI();
    if (autoplay && !arkBgmPausedByUser && !window.__EF_BGM_HOLD__) {
      try { a.volume = 0.42; } catch (e) {}
      var pr = a.play();
      if (pr && pr.catch) pr.catch(function () { bgmRefreshUI(); });
      setTimeout(bgmRefreshUI, 120);
    }
  }
  function arkBgmPlay() {
    if (currentGame !== "arknights" && currentGame !== "endfield" || state.view === "portal" || arkBgmPausedByUser || window.__EF_BGM_HOLD__) { bgmRefreshUI(); return; }
    var a = arkBgmEl(); if (!a) return;
    var t = bgmCurrentTrack();
    if (!a.getAttribute("data-track") || a.getAttribute("data-track") !== t.id) { bgmApplyTrack(true); return; }
    try { a.volume = 0.42; } catch (e) {}
    var pr = a.play(); if (pr && pr.catch) pr.catch(function () { bgmRefreshUI(); });
    bgmRefreshUI(); setTimeout(bgmRefreshUI, 120);
  }
  function arkBgmPause() { var a = arkBgmEl(); if (a) { try { a.pause(); } catch (e) {} } bgmRefreshUI(); }
  window.__EF_BGM_PAUSE__ = function (hold) { if (hold) { arkBgmPausedByUser = true; window.__EF_BGM_HOLD__ = true; } arkBgmPause(); };
  window.__EF_RENDER_VOICE__ = function (root, game) { renderVoicePage(root, game); };
  function arkBgmToggle() {
    var a = arkBgmEl(); if (!a) return;
    if (!a.paused) { arkBgmPausedByUser = true; window.__EF_BGM_HOLD__ = false; arkBgmPause(); return; }
    window.__EF_BGM_HOLD__ = false;
    arkBgmPausedByUser = false; arkBgmPlay();
  }
  function bgmEnterGame() {
    if (window.__EF_BGM_HOLD__) { arkBgmPausedByUser = true; arkBgmPause(); return; }
    arkBgmPausedByUser = false;
    bgmApplyTrack(true);
    bgmRefreshUI();
  }
  function bgmImportFiles(files) {
    var arr = Array.prototype.slice.call(files || []); if (!arr.length) return;
    var ok = 0, fail = 0, firstId = "";
    bgmOpenDB().then(function (db) {
      arr.forEach(function (f, i) {
        if (!/^audio\//i.test(f.type) && !/\.(mp3|m4a|aac|ogg|wav|flac|webm)$/i.test(f.name)) { fail++; return; }
        var id = "u_" + Date.now().toString(36) + "_" + i + "_" + Math.random().toString(36).slice(2, 6);
        var name = f.name.replace(/\.[^.]+$/, "");
        var tx = db.transaction("songs", "readwrite");
        tx.objectStore("songs").put({ id: id, name: name, blob: f, size: f.size || 0, added: Date.now() });
        tx.oncomplete = function () { ok++; if (!firstId) firstId = id; };
        tx.onerror = function () { fail++; };
      });
      setTimeout(function () {
        bgmLoadUserTracks().then(function () {
          if (firstId) { try { localStorage.setItem(bgmGameKey(), firstId); } catch (e) {} arkBgmPausedByUser = false; bgmApplyTrack(true); }
          showToast(ok ? ("已导入 " + ok + " 首音乐" + (fail ? "（" + fail + " 个失败）" : "")) : "导入失败：请检查音频文件");
        });
      }, 300);
    }).catch(function () { showToast("当前浏览器不支持本地音乐存储"); });
  }
  (function () {
    var a = document.getElementById("ark-bgm"); if (a) { a.addEventListener("play", bgmRefreshUI); a.addEventListener("pause", bgmRefreshUI); a.addEventListener("ended", bgmRefreshUI); a.addEventListener("error", bgmRefreshUI); }
    var sel = document.getElementById("bgm-select");
    if (sel) sel.addEventListener("change", function () { try { localStorage.setItem(bgmGameKey(), sel.value); } catch (e) {} arkBgmPausedByUser = false; bgmApplyTrack(true); });
    var bbtn = document.getElementById("ark-bgm-ctl");
    if (bbtn) bbtn.addEventListener("click", function (e) { e.preventDefault(); arkBgmToggle(); });
    var fi = document.getElementById("bgm-file");
    if (fi) fi.addEventListener("change", function () { bgmImportFiles(fi.files); fi.value = ""; });
    bgmLoadUserTracks();
  })();
  var GREETINGS = {
    arknights: { name: "阿米娅", img: "images/assistant/amiya.png", cv: { zh: "陶典", en: "Emma Ballantine", ja: "黑泽朋世", ko: "李智贤" }, voices: { zh: "audio/greet/amiya-zh.mp3", en: "audio/greet/amiya-en.mp3", ja: "audio/greet/amiya-ja.mp3", ko: "audio/greet/amiya-ko.mp3" }, lines: { zh: "欢迎回家，博士。", en: "Welcome home, Doctor.", ja: "おかえりなさい、ドクター。", ko: "어서 오세요, 박사님." } },
    endfield: { name: "佩丽卡", img: "images/assistant/perlica.png", cv: { zh: "陈婷婷" }, voices: { zh: "audio/greet/perlica-zh.m4a" }, lines: { zh: "欢迎回来，管理员。", en: "Welcome back, Endministrator.", ja: "おかえりなさい、エンドミニストレーター。", ko: "어서 오세요, 엔드미니스트레이터." } }
  };
  var GREET_LANGS = [["zh", "中文"], ["en", "English"], ["ja", "日本語"], ["ko", "한국어"]];
  var GREET_TTS = { zh: "zh-CN", en: "en-US", ja: "ja-JP", ko: "ko-KR" };
  var greetSeenMem = {}, greetHideTimer = null, greetGame = "arknights";
  function greetLang() { try { var v = localStorage.getItem("ef_greet_lang") || "zh"; return GREETINGS.arknights.lines[v] ? v : "zh"; } catch (e) { return "zh"; } }
  function greetLangButtons(active) { return GREET_LANGS.map(function (x) { return '<button type="button" class="greet-lang-btn' + (x[0] === active ? " is-active" : "") + '" data-greet-lang="' + x[0] + '">' + x[1] + '</button>'; }).join(""); }
  var greetAudio = null, greetUnlocked = false, greetPlaying = false;
  function greetSetState(txt) { var el = document.getElementById("greet-voice-state"); if (el) el.textContent = txt || ""; }
  function unlockGreetAudio() {
    if (greetUnlocked) return; greetUnlocked = true;
    try { var a = new Audio("audio/greet/amiya-zh.mp3"); a.muted = true; var p = a.play(); if (p && p.then) p.then(function () { try { a.pause(); } catch (e) {} }).catch(function () {}); } catch (e) {}
  }
  document.addEventListener("pointerdown", function () {
    unlockGreetAudio();
  }, true);
  document.addEventListener("keydown", function () {
    unlockGreetAudio();
  }, true);
  function stopGreetAudio() { greetPlaying = false; if (greetAudio) { try { greetAudio.pause(); greetAudio.currentTime = 0; } catch (e) {} } greetSetState(""); }
  function speakGreeting() {
    var d = GREETINGS[greetGame] || GREETINGS.arknights; var lang = greetLang();
    var src = (d.voices && d.voices[lang]) || "";
    if (!src) { greetSetState("该语种暂无官方语音"); return; }
    try { if (greetAudio) { greetAudio.pause(); greetAudio.currentTime = 0; } } catch (e) {}
    try {
      if (!greetAudio) { greetAudio = new Audio(); greetAudio.preload = "auto"; }
      greetAudio.onended = function () { greetPlaying = false; greetSetState(""); };
      greetAudio.onerror = function () { greetPlaying = false; greetSetState("语音加载失败，点「再听一次」重试"); };
      greetAudio.ontimeupdate = null;
      if (greetGame === "endfield") {
        greetAudio.ontimeupdate = function () { if (greetAudio.currentTime >= 6) { try { greetAudio.pause(); greetAudio.currentTime = 0; } catch (e) {} greetPlaying = false; greetSetState(""); greetAudio.ontimeupdate = null; } };
      }
      greetAudio.src = src; greetAudio.currentTime = 0; greetAudio.volume = 0.9;
      greetSetState("正在播放官方语音…");
      var pr = greetAudio.play();
      if (pr && pr.then) pr.then(function () { greetPlaying = true; greetSetState(""); }).catch(function () { greetPlaying = false; greetSetState("浏览器拦截了自动播放：点页面任意处或「再听一次」播放"); });
      else { greetPlaying = true; }
    } catch (e) { greetPlaying = false; greetSetState("点击「再听一次」播放语音"); }
  }
  function refreshGreetUI() {
    var box = document.getElementById("greet-box"); if (!box) return;
    var lang = greetLang(); var d = GREETINGS[greetGame] || GREETINGS.arknights;
    var av = document.getElementById("greet-avatar"); if (av) { av.src = d.img; av.alt = d.name; }
    var nm = document.getElementById("greet-name"); if (nm) nm.textContent = d.name + (d.cv && d.cv[lang] ? " · CV " + d.cv[lang] : "");
    var tx = document.getElementById("greet-text"); if (tx) tx.textContent = d.lines[lang];
    var lb = document.getElementById("greet-lang-btns"); if (lb) lb.innerHTML = greetLangButtons(lang);
    var portalSel = document.getElementById("portal-greet-lang"); if (portalSel) portalSel.innerHTML = '<span>首页问候语语言</span>' + greetLangButtons(lang);
  }
  function showGreeting(game) {
    greetGame = game === "endfield" ? "endfield" : "arknights";
    var box = document.getElementById("greet-box"); if (!box) return;
    refreshGreetUI();
    box.hidden = false; box.setAttribute("data-game", greetGame);
    // 欢迎语音不自动播放，避免被浏览器拦截后又在切换页面时被点击手势触发重播；仅在用户点击「再听一次」时播放
    stopGreetAudio();
    greetSetState("点击「再听一次」播放语音");
    if (greetHideTimer) clearTimeout(greetHideTimer);
    greetHideTimer = setTimeout(function () { hideGreeting(); }, 9000);
  }
  function hideGreeting() { stopGreetAudio(); var box = document.getElementById("greet-box"); if (box) box.hidden = true; if (greetHideTimer) { clearTimeout(greetHideTimer); greetHideTimer = null; } }
  function maybeGreet(game) {
    game = game === "arknights" ? "arknights" : "endfield";
    if (game === "arknights" && currentGame !== "arknights") return;
    if (game === "endfield" && (currentGame !== "endfield" || state.view !== "home")) return;
    var key = game === "arknights" ? "ef_greet_seen_ark_v1" : "ef_greet_seen_endfield_v1";
    var seen = false;
    try {
      if (localStorage.getItem(key) === "1" || sessionStorage.getItem(key) === "1" || greetSeenMem[key]) seen = true;
      else { localStorage.setItem(key, "1"); sessionStorage.setItem(key, "1"); }
    } catch (e) { if (greetSeenMem[key]) seen = true; else greetSeenMem[key] = 1; }
    if (seen) return;
    showGreeting(game);
  }
  window.__EF_GREET__ = maybeGreet;
  document.addEventListener("input", function (e) {
    var t = e.target; if (!t || !t.matches || !t.matches("[data-ef-vg]")) return;
    var rows = efVgState(); var k = t.getAttribute("data-ef-vg");
    rows.forEach(function (x) { if (x.key === k) x.draws = Number(t.value) || 0; });
    efVgSave(rows);
    var box = document.getElementById("ef-vg-result"); if (box) { var total = efVgTotal(rows); box.innerHTML = '<b>该版本合计约 ' + total + ' 抽</b><span>登录奖励已计入；其余项目请按实际填写。</span><em>1 抽按游戏内寻访凭证/嵌晶玉实际消耗计算；本工具不换算武库配额。</em>'; }
  });
  document.addEventListener("change", function (e) {
    var f = e.target && e.target.matches && e.target.matches("[data-bp-scan-file]") ? e.target.files && e.target.files[0] : null; if (f) { bpScanRun(f); return; }
    if (e.target && e.target.matches && e.target.matches("[data-ef-medal-cat]")) { window.__EF_MEDAL_CAT__ = e.target.value; if (state.view === "medals") renderEndfieldMedalsView(); return; }
    var t = e.target; if (!t || !t.matches) return;
    if (t.matches("[data-cc-music-select]")) { var mg1 = t.getAttribute("data-cc-music-game") || window.__EF_CC_GAME__; window.__EF_CC_GAME__ = mg1; try { localStorage.setItem(ccMusicKey(mg1), t.value); } catch (er) {} ccMusicPlay(mg1); return; }
    if (!t.matches("[data-act-collect]")) return;
    var col = actLoadCollected(); var key = t.getAttribute("data-act-collect"); if (t.checked) col[key] = 1; else delete col[key]; actSaveCollected();
    if (state.view === "blueprints" && bpGuideTab === "activity") renderBlueprints();
  });
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var gl = t.closest("[data-greet-lang]");
    if (gl) { var lang = gl.getAttribute("data-greet-lang") || "zh"; if (!GREETINGS.arknights.lines[lang]) lang = "zh"; try { localStorage.setItem("ef_greet_lang", lang); } catch (er) {} refreshGreetUI(); var box = document.getElementById("greet-box"); if (box && !box.hidden) speakGreeting(); return; }
    if (t.closest("[data-greet-close]")) { hideGreeting(); return; }
    if (t.closest("[data-greet-speak]")) { speakGreeting(); return; }
  }, true);
  function homeBannerHTML(game) {
    var b = (window.__HOME_BANNERS__ || {})[game]; if (!b) return "";
    return '<a class="home-event-banner" href="' + esc(b.link || "#") + '" target="_blank" rel="noopener noreferrer"><div class="heb-img"><img src="' + esc(b.img) + '" alt="' + esc(b.title || "当期活动") + '" loading="lazy"></div><div class="heb-info"><span>' + esc(b.subtitle || "当期活动") + '</span><h3>' + esc(b.title || "当期活动") + '</h3><em>查看当期活动资料 ↗</em></div></a>';
  }
  window.__EF_HOME_BANNER__ = homeBannerHTML;
  var NAV_ICON_PATHS = {
    home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v9h12v-9"/><path d="M10 19v-5h4v5"/>',
    comps: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3 2.5-5 6-5s6 2 6 5"/><path d="M15 20c0-2.5 1.8-4 4-4 1.2 0 2.3.4 3 1.2"/>',
    riic: '<path d="M3 20V9l6 3V9l6 3V6h6v14z"/><path d="M7 16h1m5 0h1m5 0h1"/>',
    map: '<path d="M12 21s7-6 7-12a7 7 0 10-14 0c0 6 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    music: '<path d="M9 18V6l10-2v12"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="16" r="2"/>',
    outpost: '<path d="M4 20V9l8-5 8 5v11"/><path d="M9 20v-6h6v6"/><path d="M4 20h16"/>',
    charskills: '<path d="M13 3L5 13h6l-1 8 8-11h-6z"/>',
    encyclopedia: '<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1z"/><path d="M12 6v14"/>',
    wiki: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
    blueprints: '<path d="M4 20L20 4"/><path d="M7 17l-3-3 6-6 3 3"/><path d="M14 10l3 3 3-3-3-3"/>',
    inventory: '<path d="M4 7l8-4 8 4-8 4z"/><path d="M4 7v10l8 4 8-4V7"/><path d="M12 11v10"/>',
    gacha: '<path d="M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1L3.2 9.4l6.1-.9z"/>',
    fun: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14c1 1.5 2.2 2 3.5 2s2.5-.5 3.5-2"/><path d="M9 9h.01M15 9h.01"/>',
    feedback: '<path d="M4 5h16v12H9l-5 4z"/><path d="M8 9h8M8 13h5"/>',
    check: '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/><path d="M9 12l2 2 5-5"/>',
    cost: '<circle cx="12" cy="12" r="8"/><path d="M9 8h4a3 3 0 010 6H9m0 0h5M9 8v8"/>',
    mastery: '<path d="M12 4l2.3 4.7 5.2.8-3.8 3.7.9 5.2L12 16l-4.6 2.4.9-5.2L4.5 9.5l5.2-.8z"/>',
    recruit: '<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/><path d="M8 11h6M11 8v6"/>',
    mat: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-14 14z"/><path d="M5 19l8-8"/>',
    pull: '<path d="M4 8h16v4H4z"/><path d="M6 12v7h12v-7"/><path d="M12 8V5m0 0l3 2"/>',
    data: '<path d="M4 20V4"/><path d="M4 20h16"/><path d="M8 16v-5m4 5V8m4 8v-3"/>',
    voice: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0"/><path d="M12 18v3"/>',
    stages: '<path d="M5 21V4"/><path d="M5 5h12l-2 4 2 4H5"/><path d="M8 9h6"/>',
    story: '<path d="M5 4h10a3 3 0 013 3v13H8a3 3 0 00-3 3z"/><path d="M8 8h7M8 12h7"/>',
    skins: '<path d="M8 4l4 2 4-2 4 4-3 3v9H7v-9L4 8z"/>',
    gallery: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
    encyclopedia2: '<path d="M4 5h6v14H4zM14 5h6v14h-6z"/><path d="M10 7l4 0M10 11h4M10 15h4"/>',
    docs: '<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 00-3 3z"/><path d="M8 8h7M8 12h7M8 16h5"/>',
    sponsor: '<path d="M12 20s-7-4.3-7-9.5A3.8 3.8 0 0112 8a3.8 3.8 0 017 2.5C19 15.7 12 20 12 20z"/><path d="M12 10v5M9.5 12.5h5"/>',
    changelog: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    invite: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.2 2.5-5 6-5s6 1.8 6 5"/><path d="M18 8v6M15 11h6"/>',
    onboarding: '<path d="M5 4v16"/><path d="M5 5h12l-2 4 2 4H5"/><path d="M8 9h6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"/>',
    terms: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 9h6M9 13h6M9 17h4"/>',
    privacy: '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/><path d="M9 12l2 2 4-4"/>'
  };
  function navIconSVG(key) {
    var p = NAV_ICON_PATHS[key] || NAV_ICON_PATHS.wiki;
    return '<span class="nav-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg></span>';
  }
  window.__EF_NAV_ICON__ = navIconSVG;
  function enhanceNavIcons(root) {
    if (!root) return;
    var items = root.querySelectorAll(".nav-item");
    for (var i = 0; i < items.length; i++) {
      var b = items[i]; if (b.querySelector(".nav-ico")) continue;
      var key = b.getAttribute("data-nav") || b.getAttribute("data-view") || (b.hasAttribute("data-feedback-open") ? "feedback" : "wiki");
      b.insertAdjacentHTML("afterbegin", navIconSVG(key === "blueprints" ? "blueprints" : key === "outpost" ? "outpost" : key === "charskills" ? "charskills" : key === "encyclopedia" ? "encyclopedia" : key));
    }
  }
  window.__EF_ENHANCE_NAV__ = enhanceNavIcons;
  function enhanceSideLinks() {
    var mp = { sponsor: "sponsor", changelog: "changelog", invite: "invite", onboarding: "onboarding", settings: "settings", docs: "docs" };
    var els = document.querySelectorAll(".side-bottom-link, #docs-entry");
    for (var i = 0; i < els.length; i++) {
      var b = els[i]; if (b.querySelector(".nav-ico")) continue;
      var key = ""; if (b.hasAttribute("data-sponsor-open")) key = "sponsor"; else if (b.hasAttribute("data-changelog-open")) key = "changelog"; else if (b.hasAttribute("data-side-invite")) key = "invite"; else if (b.hasAttribute("data-onboarding-open")) key = "onboarding"; else if (b.hasAttribute("data-settings-open")) key = "settings"; else if (b.hasAttribute("data-docs-page")) key = "docs";
      if (!key) continue;
      b.insertAdjacentHTML("afterbegin", navIconSVG(key));
    }
  }
  window.__EF_ENHANCE_SIDE__ = enhanceSideLinks;
  var ONBOARD_KEY = "ef_onboarding_v1";
  var ONBOARD_STEPS = [
    { key: "account", title: "注册并登录站内账号", desc: "点击左下角「注册账号」，填写邮箱、昵称、密码并登录。登录后才能同步森空岛并解除访客内容限制。", check: function () { return siteLoggedIn(); } },
    { key: "comps", title: "查看终末地配队", desc: "在左侧导航点击「配队」，浏览一套配队方案并打开任意方案详情。", check: function () { return state.view === "comps"; } },
    { key: "riic", title: "打开基建排班", desc: "点击「基建排班（帝江号）」，了解排班与效率概览页面。", check: function () { return state.view === "riic"; } },
    { key: "charskills", title: "查看角色技能", desc: "点击「角色技能」，搜索或浏览任意一名干员的技能说明。", check: function () { return state.view === "charskills"; } },
    { key: "encyclopedia", title: "打开百科全书", desc: "点击「百科全书」，查看敌人图鉴与设备图鉴。", check: function () { return state.view === "encyclopedia"; } },
    { key: "blueprints", title: "浏览蓝图攻略", desc: "点击「基建蓝图库」，在「蓝图攻略 / 活动攻略」中查看蓝图画卷或活动收集资料。", check: function () { return state.view === "blueprints"; } },
    { key: "ark", title: "切换到明日方舟", desc: "点击左侧「明日方舟」切换游戏，进入明日方舟首页。", check: function () { return currentGame === "arknights"; } },
    { key: "docs", title: "阅读使用文档", desc: "点击左下角「使用文档」，了解各模块与森空岛同步方法。", check: function () { return !!onboardState.docsRead; } }
  ];
  if (!SITE_ACCOUNT_ENABLED) ONBOARD_STEPS = ONBOARD_STEPS.filter(function (st) { return st.key !== "account"; });
  var onboardState = (function () { try { var v = JSON.parse(localStorage.getItem(ONBOARD_KEY) || "{}") || {}; return { done: v.done || {}, dismissed: !!v.dismissed, docsRead: !!v.docsRead, current: Number(v.current) || 0 }; } catch (e) { return { done: {}, dismissed: false, docsRead: false, current: 0 }; } })();
  function onboardSave() { try { localStorage.setItem(ONBOARD_KEY, JSON.stringify(onboardState)); } catch (e) {} }
  function onboardCurrentIndex() { for (var i = 0; i < ONBOARD_STEPS.length; i++) if (!onboardState.done[ONBOARD_STEPS[i].key]) return i; return ONBOARD_STEPS.length; }
  function openOnboarding() {
    if (onboardState.dismissed) { showToast("入门任务已永久关闭，可在使用文档中重新开启"); return; }
    var m = document.getElementById("onboarding-modal"); if (!m) { m = document.createElement("div"); m.id = "onboarding-modal"; m.className = "modal"; document.body.appendChild(m); }
    var idx = onboardCurrentIndex(); var doneN = Object.keys(onboardState.done).filter(function (k) { return onboardState.done[k]; }).length;
    var rows = ONBOARD_STEPS.map(function (st, i) {
      var done = !!onboardState.done[st.key]; var active = i === idx;
      return '<div class="onboard-step' + (done ? " is-done" : "") + (active ? " is-active" : "") + '"><div class="onboard-num">' + (done ? "✓" : (i + 1)) + '</div><div class="onboard-main"><b>' + esc(st.title) + '</b><p>' + esc(st.desc) + '</p>' + (active ? '<button class="btn-ghost" type="button" data-onboard-confirm="1">我已完成这一步</button>' : '') + '</div></div>';
    }).join("");
    m.innerHTML = '<div class="modal-box onboard-box"><button class="modal-close" type="button" data-onboard-close="1">关闭</button><h3>入门任务 · 新手教程</h3><p class="plan-note">按顺序一步一步完成：完成当前步骤后会自动标记，也可以点击「我已完成这一步」手动确认。进度保存在本机浏览器。</p>' +
      '<div class="onboard-progress"><div class="onboard-bar"><i style="width:' + Math.round(doneN / ONBOARD_STEPS.length * 100) + '%"></i></div><span>' + doneN + ' / ' + ONBOARD_STEPS.length + ' 步</span></div>' +
      '<div class="onboard-steps">' + rows + '</div>' +
      (idx >= ONBOARD_STEPS.length ? '<div class="ark-card"><b>全部完成！</b><p class="ark-note">你已经熟悉本站主要功能，可以开始使用工具了。</p></div>' : '') +
      '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-onboard-close="1">暂时关闭</button><button class="btn-ghost" type="button" data-onboard-dismiss="1">永久关闭入门任务</button></div></div>';
    m.hidden = false;
  }
  function updateOnboardEntry() { var b = document.querySelector("[data-onboarding-open]"); if (b) b.style.display = onboardState.dismissed ? "none" : ""; }
  function onboardCheck() {
    updateOnboardEntry();
    var idx = onboardCurrentIndex(); if (idx >= ONBOARD_STEPS.length) return;
    var changed = false;
    // mark only the current step when its condition is met (sequential)
    var st = ONBOARD_STEPS[idx];
    try { if (st && st.check()) { onboardState.done[st.key] = true; changed = true; } } catch (e) {}
    if (changed) { onboardState.current = onboardCurrentIndex(); onboardSave(); var m = document.getElementById("onboarding-modal"); if (m && !m.hidden) openOnboarding(); }
  }
  function onboardConfirm() {
    var idx = onboardCurrentIndex(); if (idx >= ONBOARD_STEPS.length) return;
    onboardState.done[ONBOARD_STEPS[idx].key] = true; onboardState.current = onboardCurrentIndex(); onboardSave(); openOnboarding();
  }
  var DOCS_HTML = '<div class="modal-box docs-box"><button class="modal-close" type="button" data-docs-close="1">关闭</button><h3>使用文档 · 新手教程</h3>' +
    '<h4>1. 快速开始</h4><p>本站包含两个游戏的工具：终末地（配队、基建排班、蓝图、地图、据点升级、角色技能、百科全书等）与明日方舟（基建排班、养成、公招、角色技能、关卡、剧情、插图册、皮肤等）。点击左侧「游戏切换」可在终末地与明日方舟之间切换。</p>' +
    '<h4>2. 访客与站内账号</h4><p>访客可查看首页与有限内容；注册并登录站内账号后解锁完整页面。点击左侧栏的「注册账号 / 登录」，填写邮箱、昵称、密码即可。站内账号用于访问控制，不等同于森空岛授权。</p>' +
    '<h4>3. 森空岛同步</h4><p>先登录站内账号，再点击「账号登录 / 森空岛同步」，按弹窗指引使用森空岛 App 扫码或导入凭证。本站不会要求鹰角账号密码或短信验证码；不要通过聊天、Issue 或公开渠道发送凭证。同步后可读取账号基础信息、干员与武器 Box、基建设施、抽卡等数据。可在账号区退出或清除同步信息。</p>' +
    '<h4>4. 终末地模块</h4><ul><li><b>配队</b>：查看配队流派与方案，结合自己 Box 调整。</li><li><b>基建排班（帝江号）</b>：选择布局、干员与设施，生成排班与效率概览。</li><li><b>基建蓝图库 / 攻略</b>：在「蓝图攻略」复制蓝图码，在「活动攻略」查看各地图醚质与宝箱收集入口。</li><li><b>角色技能</b>：查看干员核心机制与技能升级优先级。</li><li><b>百科全书</b>：敌人图鉴与设备图鉴，支持搜索与查看大图。</li><li><b>据点升级</b>：按 6 个据点与等级查看升级所需经验与推荐兑换材料。</li><li><b>地图 / 音乐</b>：查看地图工具与官方音乐入口；音乐可在左下角控制。</li></ul>' +
    '<h4>5. 明日方舟模块</h4><ul><li><b>角色技能</b>：按干员查看战斗技能名称、类型、SP 与效果。</li><li><b>关卡</b>：查看最新活动关卡与关卡敌人。</li><li><b>剧情</b>：主线/活动剧情，支持文字模式与动画逐句播放。</li><li><b>插图册</b>：主线/支线剧情插图，支持左右翻页。</li><li><b>皮肤</b>：最新皮肤立绘与搜索。</li><li><b>百科全书</b>：敌人图鉴与搜索。</li></ul>' +
    '<h4>6. AI 助理与角色语音</h4><p>右下角 AI 助理使用你自行填写的第三方 API 进行对话；点击 AI 面板中的「角色语音」可查看阿米娅/佩丽卡的官方语音。AI 内容仅供参考，请勿发送账号凭证等敏感信息。</p>' +
    '<h4>7. 本地数据与隐私</h4><p>主题、Box 勾选、排班、收藏、站内账号、入门进度等保存在本机浏览器；清除浏览器数据会移除这些内容。更多说明见左下角「隐私政策」与「服务条款」。</p>' +
    '<h4>8. 常见问题</h4><p><b>页面被锁定？</b>访客遮罩限制，请先注册并登录站内账号。<br><b>森空岛同步按钮无反应？</b>请确认已登录站内账号并完成森空岛授权。<br><b>想重新做入门任务？</b>在使用文档底部点击「重新开启入门任务」。</p>' +
    '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-onboard-reset="1">重新开启入门任务</button></div></div>';
  updateOnboardEntry();
  var DOCS_HTML_EN = '<div class="modal-box docs-box"><button class="modal-close" type="button" data-docs-close="1">Close</button><h3>User Guide · Beginner Tutorial</h3>' +
    '<h4>1. Quick start</h4><p>The site contains tools for two games: Endfield (team building, base scheduling, blueprints, map, outpost upgrades, operator skills, encyclopedia, etc.) and Arknights (base scheduling, growth, recruitment, operator skills, stages, story, gallery, skins, etc.). Use the game switch in the left sidebar to change games.</p>' +
    '<h4>2. Guests & site account</h4><p>Guests can view the homepage and limited content. Register and sign in to unlock full pages. Click "Register / Sign in" in the left sidebar and enter email, nickname and password. Registration requires a real email verification code. Site accounts are for access control and are not Skland authorization.</p>' +
    '<h4>3. Skland sync</h4><p>Sign in to your site account first, then click "Account login / Skland sync" and follow the QR or credential import prompt. We never ask for your Hypergryph password or SMS code. Never send credentials through chat, issues or public channels. After sync you can read account basics, operator/weapon Box, base facilities and gacha data. Sign out or clear sync data from the account area.</p>' +
    '<h4>4. Endfield modules</h4><ul><li><b>Team building</b>: browse archetypes and teams, adjust for your Box.</li><li><b>Base scheduling (Dijiang)</b>: choose layout, operators and facilities to generate schedules and efficiency overview.</li><li><b>Blueprint library / Guides</b>: copy blueprint codes in Blueprint Guide; open map Ether/chest collection entries in Activity Guide.</li><li><b>Operator skills</b>: core mechanics and skill upgrade priority.</li><li><b>Encyclopedia</b>: enemy and device galleries with search and large images.</li><li><b>Outpost upgrades</b>: required EXP and recommended materials for six outposts per level.</li><li><b>Map / Music</b>: map tools and official music entries; music controls at bottom-left.</li></ul>' +
    '<h4>5. Arknights modules</h4><ul><li><b>Operator skills</b>: combat skill name, type, SP and effect.</li><li><b>Stages</b>: latest event stages and enemies.</li><li><b>Story</b>: main/event stories in text mode or animated line-by-line mode.</li><li><b>Gallery</b>: main/side story illustrations with prev/next navigation.</li><li><b>Skins</b>: latest skin art and search.</li><li><b>Encyclopedia</b>: enemy gallery and search.</li></ul>' +
    '<h4>6. AI assistant & character voices</h4><p>The AI assistant at bottom-right uses your own third-party API. Click "Character voices" inside the AI panel to view official Amiya/Perlica voices. AI content is for reference only; do not send credentials or sensitive information.</p>' +
    '<h4>7. Local data & privacy</h4><p>Theme, Box selections, schedules, favorites, site account session, onboarding progress and similar data are stored in your browser. Clearing browser data removes them. See Terms of Service and Privacy Policy at bottom-left for details.</p>' +
    '<h4>8. FAQ</h4><p><b>Page locked?</b> Guest overlay applies; register and sign in first.<br><b>Skland sync button does nothing?</b> Make sure you are signed in to your site account and completed Skland authorization.<br><b>Want to redo onboarding?</b> Use "重新开启入门任务" at the bottom of this guide.</p>' +
    '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-onboard-reset="1">Restart onboarding</button></div></div>';
  function openDocsPage() {
    var page = document.getElementById("docs-page");
    if (!page) { page = document.createElement("section"); page.id = "docs-page"; page.className = "docs-page"; page.setAttribute("aria-label", "使用文档"); document.body.appendChild(page); }
    var head = '<div class="docs-page-head"><button class="btn-ghost" type="button" data-docs-page-close="1">← 返回</button><h2>' + (docLang() === "en" ? 'User Guide' : '使用文档') + '</h2>' + docLangTabs("docs-page") + '</div>';
    var body = (docLang() === "en" ? DOCS_HTML_EN : DOCS_HTML).replace(/^<div class="modal-box docs-box">/, '').replace(/<button class="modal-close"[^>]*>.*?<\/button>/, '').replace(/<h3>.*?<\/h3>/, '').replace(/<\/div>$/, '');
    page.innerHTML = head + '<div class="docs-page-body">' + body + '</div>';
    page.hidden = false; document.body.classList.add("docs-open"); try { onboardState.docsRead = true; onboardSave(); } catch (e) {} window.scrollTo(0, 0);
  }
  function closeDocsPage() { var page = document.getElementById("docs-page"); if (page) page.hidden = true; document.body.classList.remove("docs-open"); }
  var CHANGELOG_DATA = [
    { date: "2026-12-26", text: "新增站内账号邮箱验证码注册/登录框架（Netlify + Resend，当前因 Netlify 额度暂停显示入口）；新增使用文档独立分区并支持中英文切换；服务条款、隐私政策迁至登录/注册弹窗与页面底部。" },
    { date: "2026-12-26", text: "新增入门任务（分步新手教程，可永久关闭并在使用文档重新开启）；新增方舟排班干员悬停显示基建技能；新增明日方舟/终末地角色技能专区。" },
    { date: "2026-12-26", text: "首页顶部加入当期活动宣传图（本地图片）；新增明日方舟皮肤专区；新增关卡与剧情分区（文字/动画模式）；插图册更新最新活动插画。" },
    { date: "2026-12-26", text: "新增角色获取数据（后按反馈移除）；开启/关闭开发者模式；修复音乐与角色语音自动播放、皮肤与敌人图片加载；新增百科全书（敌人/设备）。" },
    { date: "2026-09-06", text: "站点上线：终末地 / 明日方舟配队、基建排班、蓝图、地图、公开资料与本地工具。" }
  ];
  function openChangelogModal() { var m = document.getElementById("changelog-modal"); if (!m) { m = document.createElement("div"); m.id = "changelog-modal"; m.className = "modal"; document.body.appendChild(m); } m.innerHTML = '<div class="modal-box changelog-modal-box"><button class="modal-close" type="button" data-changelog-close="1">关闭</button><h3>更新日志</h3><p class="plan-note">本站近期更新记录（站内维护，不跳转外部仓库）。</p>' + CHANGELOG_DATA.map(function (c) { return '<div class="changelog-item"><span>' + esc(c.date) + '</span><p>' + esc(c.text) + '</p></div>'; }).join("") + '</div>'; m.hidden = false; }
  function aiFabEnabled() { try { return localStorage.getItem("ef_ai_fab_enabled_v1") !== "0"; } catch (e) { return true; } }
  function applyAiFabPref() { var fab = document.getElementById("ai-fab"); if (fab) fab.style.display = aiFabEnabled() ? "" : "none"; }
  var UI_EN = {
    "首页":"Home","配队":"Teams","角色技能":"Skills","技能 Wiki":"Skill Wiki","百科全书":"Encyclopedia","地图":"Map",
    "角色剪影":"Silhouettes","基建排班（帝江号）":"Base Schedule","基建蓝图库":"Blueprint Library","据点升级":"Outpost Upgrade",
    "BOX & 库存":"BOX & Inventory","抽卡分析":"Gacha Analysis","趣味数据":"Fun Stats","音乐":"Music","角色语音":"Voices",
    "使用文档":"Docs","设置":"Settings","关闭":"Close","登录注册":"Login / Register","退出登录":"Log out","返回入口":"← Back to Portal",
    "进入终末地 →":"Enter Endfield →","进入明日方舟 →":"Enter Arknights →","危机合约":"Contingency Contract","档案库":"Archives",
    "森空岛同步":"Skland Sync","森空岛同步（扫码 / 凭证）":"Skland Sync (QR / Credential)","明日方舟":"Arknights","明日方舟：终末地":"Arknights: Endfield",
    "全部角色":"All Operators","搜索干员 / 武器 / 流派 / 蓝图 / 技能…":"Search operators / weapons / teams / blueprints / skills…",
    "白光 / 明亮":"Light","夜光 / 暗色":"Dark","跟随系统":"System","中文":"中文","English":"English",
    "基建排班":"Base Schedule","练卡建议":"Training Advice","公招计算":"Recruitment","养成计算":"Cost Planner","专精规划":"Mastery Plan",
    "关卡":"Stages","剧情":"Story","插图册":"Gallery","皮肤":"Skins","数据工具":"Data Tools","攒抽计算器":"Pull Planner","材料收益":"Material Profit","账号体检":"Account Check",
    "趣味数据":"Fun Stats","基建技能":"Base Skills","角色技能":"Skills","返回":"Back","刷新":"Refresh","保存":"Save","取消":"Cancel"
  };
  var uiOrig = typeof WeakMap !== "undefined" ? new WeakMap() : null;
  function uiLang() { try { return localStorage.getItem("ef_ui_lang_v1") === "en" ? "en" : "zh"; } catch (e) { return "zh"; } }
  function uiTranslateNode(node, en) {
    if (!node || node.nodeType !== 3) return;
    var parent = node.parentElement; if (!parent) return;
    if (parent.closest && parent.closest("script,style,textarea,code,pre,.en-data")) return;
    var raw = node.nodeValue || ""; var key = raw.trim();
    if (!key) return;
    if (en) {
      var tr = UI_EN[key]; if (!tr || tr === key) return;
      if (uiOrig && !uiOrig.has(node)) uiOrig.set(node, raw);
      var lead = raw.indexOf(key) > 0 ? raw.slice(0, raw.indexOf(key)) : ""; var tail = raw.slice(raw.indexOf(key) + key.length);
      var nv = lead + tr + tail; if (node.nodeValue !== nv) node.nodeValue = nv;
    } else if (uiOrig && uiOrig.has(node)) { var ov = uiOrig.get(node); if (node.nodeValue !== ov) node.nodeValue = ov; uiOrig.delete(node); }
  }
  function uiScan(root, en) {
    if (!root) return;
    if (root.nodeType === 3) { uiTranslateNode(root, en); return; }
    if (root.nodeType !== 1) return;
    if (root.closest && root.closest("script,style,textarea,code,pre")) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null); var n;
    while (n = w.nextNode()) uiTranslateNode(n, en);
    if (!en && uiOrig && uiOrig.has) {} else if (!en && root.querySelectorAll) root.querySelectorAll("*").forEach(function (el) { var t = el.firstChild; while (t) { if (t.nodeType === 3) uiTranslateNode(t, false); t = t.nextSibling; } });
  }
  var uiObserver = null;
  function applyUiLang(force) {
    var en = uiLang() === "en";
    document.documentElement.lang = en ? "en" : "zh-CN";
    document.body.classList.toggle("ui-en", en);
    if (en || force) uiScan(document.body, en);
    if (!uiObserver && typeof MutationObserver !== "undefined") {
      uiObserver = new MutationObserver(function (list) { if (uiLang() !== "en") return; list.forEach(function (m) { if (m.type === "childList") { for (var i = 0; i < m.addedNodes.length; i++) uiScan(m.addedNodes[i], true); } else if (m.type === "characterData") uiScan(m.target, true); }); });
      uiObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
    }
  }
  window.__EF_UI_LANG__ = { get: uiLang, apply: applyUiLang };
  function openSettingsModal() {
    var m = document.getElementById("settings-modal"); if (!m) { m = document.createElement("div"); m.id = "settings-modal"; m.className = "modal"; document.body.appendChild(m); }
    var pref = (function () { try { return localStorage.getItem("ef_theme") || "auto"; } catch (e) { return "auto"; } })();
    var lang = docLang();
    var dismissed = !!onboardState.dismissed, doneN = Object.keys(onboardState.done || {}).filter(function (k) { return onboardState.done[k]; }).length;
    var themes = [["auto", "跟随系统"], ["light", "白光 / 明亮"], ["dark", "夜光 / 暗色"]];
    var accInfo = siteCurrentAccount();
    var accSec = '';
    if (accInfo) {
      var createdTxt = accInfo.createdAt ? new Date(accInfo.createdAt).toLocaleDateString('zh-CN') : '—';
      accSec = '<div class="settings-sec"><h4>账户信息</h4><div class="site-account-info"><div><span>邮箱</span><b>' + esc(accInfo.email || '') + '</b></div><div><span>邮箱状态</span><b>' + (accInfo.emailVerified ? '已验证' : '未验证') + '</b></div><div><span>注册时间</span><b>' + esc(createdTxt) + '</b></div></div><label class="site-account-edit">昵称<input id="settings-account-nick" type="text" maxlength="30" value="' + esc(accInfo.nick || '') + '" placeholder="显示昵称"></label><div class="settings-opts"><button class="btn-ghost" type="button" data-settings-account-save="1">保存昵称</button><button class="btn-ghost" type="button" data-site-auth-open="logout">退出登录</button></div><p class="ark-note">账号资料用于站内访问控制与云端同步，不代表森空岛授权。</p></div>';
    } else {
      accSec = '<div class="settings-sec"><h4>账户信息</h4><p class="ark-note">当前为访客模式。注册并登录站内账号后可同步森空岛、保存账号资料并查看完整内容。</p><div class="settings-opts"><button class="btn-ghost" type="button" data-site-auth-open="login">登录</button><button class="btn-ghost" type="button" data-site-auth-open="register">注册账号</button></div></div>';
    }
    m.innerHTML = '<div class="modal-box settings-box"><button class="modal-close" type="button" data-settings-close="1">关闭</button><h3>设置</h3>' + accSec +
      '<div class="settings-sec"><h4>外观主题</h4><div class="settings-opts">' + themes.map(function (x) { return '<button class="btn-ghost' + (pref === x[0] ? " is-active" : "") + '" type="button" data-settings-theme="' + x[0] + '">' + x[1] + '</button>'; }).join("") + '</div><p class="ark-note">切换后立即生效，并保存在本机浏览器。</p></div>' +
      '<div class="settings-sec"><h4>界面语言（全站文字）</h4><p class="ark-note">支持中文 / English 切换；主要导航、按钮与常用界面文字会切换语言。</p><div class="settings-opts"><button class="btn-ghost' + (uiLang() === "zh" ? " is-active" : "") + '" type="button" data-settings-ui-lang="zh">中文</button><button class="btn-ghost' + (uiLang() === "en" ? " is-active" : "") + '" type="button" data-settings-ui-lang="en">English</button></div></div>' +
      '<div class="settings-sec"><h4>文档语言（服务条款 / 隐私政策 / 使用文档）</h4><div class="settings-opts"><button class="btn-ghost' + (lang === "zh" ? " is-active" : "") + '" type="button" data-settings-lang="zh">中文</button><button class="btn-ghost' + (lang === "en" ? " is-active" : "") + '" type="button" data-settings-lang="en">English</button></div></div>' +
      '<div class="settings-sec"><h4>入门任务</h4><p class="ark-note">当前：' + (dismissed ? "已永久关闭" : "进行中，已完成 " + doneN + " 步") + '</p><div class="settings-opts"><button class="btn-ghost" type="button" data-settings-onboard="open">打开入门任务</button><button class="btn-ghost" type="button" data-settings-onboard="reset">重新开始</button></div></div>' +
      '<div class="settings-sec"><h4>快捷入口</h4><div class="settings-opts"><button class="btn-ghost" type="button" data-settings-link="docs">使用文档</button><button class="btn-ghost" type="button" data-settings-link="sponsor">赞助网站</button><button class="btn-ghost" type="button" data-settings-link="changelog">更新日志</button><button class="btn-ghost" type="button" data-settings-link="terms">服务条款</button><button class="btn-ghost" type="button" data-settings-link="privacy">隐私政策</button></div></div>' +
      '<div class="settings-sec"><h4>邀请好友</h4><p class="ark-note">好友注册时填写你的邀请码，邀请人可获得 ' + INVITE_REWARD + ' 积分奖励（好友需用邮箱验证并注册成功）。</p><div class="ai-redeem-row"><input id="settings-invite-code" type="text" readonly value="' + esc(inviteMyCode()) + '"><button class="btn-ghost" type="button" data-settings-copy-invite="1">复制邀请码</button><button class="btn-ghost" type="button" data-settings-invite-link="1">复制邀请链接</button></div><p class="ark-note">可领取的邀请奖励积分：<b id="settings-invite-reward">' + ((inviteState().rewards[inviteMyCode()] || 0)) + '</b> <button class="btn-ghost" type="button" data-settings-invite-claim="1">领取到 AI 积分</button></p></div>' +
      '<div class="settings-sec"><h4>新手教程</h4><p class="ark-note">由阿米娅与佩里卡用文字带你了解网站的基本用法，可随时重新查看。</p><div class="settings-opts"><button class="btn-ghost" type="button" data-newbie-open="1">重新查看新手教程</button></div></div>' +
      '<div class="settings-sec"><h4>后台图片资源加载</h4><p class="ark-note">按类别控制是否自动加载图片资源；关闭后不再请求对应图片，可明显减少流量与卡顿。设置只保存在本机浏览器。</p><div class="img-pref-list">' + IMG_PREF_CATS.map(function (c) { var on = imgPrefs()[c[0]]; return '<div class="img-pref-row"><div><b>' + c[1] + '</b><span>' + c[2] + '</span></div><button class="btn-ghost img-pref-btn' + (on ? " is-active" : "") + '" type="button" data-img-pref="' + c[0] + '">' + (on ? "已开启" : "已关闭") + '</button></div>'; }).join("") + '</div><div class="settings-opts"><button class="btn-ghost" type="button" data-img-pref-all="1">全部开启</button><button class="btn-ghost" type="button" data-img-pref-all="0">全部关闭</button><button class="btn-ghost" type="button" data-img-pref-all="reset">恢复默认</button></div></div>' +
      '<div class="settings-sec settings-danger"><h4>本地数据</h4><p class="ark-note">清除主题、Box 勾选、排班、收藏、入门进度、音乐列表等本机数据，并刷新页面。不会影响游戏官方账号；森空岛云端数据需在账号区另行清除。</p><div class="settings-opts"><button class="btn-ghost" type="button" data-settings-clear="1">清除本地数据</button></div></div>' +
      '</div>';
    m.hidden = false;
  }
  function sponsorLedgerRows(list) { if (!list.length) return '<tr><td colspan="3" class="ark-muted">暂无记录</td></tr>'; return list.slice(0, 8).map(function (x) { var d = new Date(x.t); return '<tr><td>' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + '</td><td>' + esc(x.r || "") + '</td><td style="color:' + (x.d < 0 ? '#ff8a7a' : 'var(--accent)') + '">' + (x.d > 0 ? '+' : '') + x.d + '</td></tr>'; }).join(""); }
  function renderSponsorPage() {
    var page = document.getElementById("sponsor-page");
    if (!page) { page = document.createElement("section"); page.id = "sponsor-page"; page.className = "sponsor-page"; page.setAttribute("aria-label", "赞助网站"); document.body.appendChild(page); }
    var p = aiPointsLoad(); var ledger = p.ledger || []; var spends = ledger.filter(function (x) { return x.d < 0; });
    var tiers = [
      { name: "小额赞助", price: "￥5", pts: "50 积分（30天有效）", note: "感谢支持网站运营，赞助后获得 50 积分，自到账起 30 天内有效。" },
      { name: "支持网站运营", price: "￥10", pts: "110 积分（30天有效）", note: "感谢支持网站运营，赞助后获得 110 积分，自到账起 30 天内有效。" },
      { name: "月度赞助", price: "￥19.90", pts: "300 月卡积分（30天有效）", note: "感谢支持网站运营，赞助后获得 300 月卡积分，自到账起 30 天内有效，到期未用额度不累积。" }
    ];
    page.innerHTML = '<div class="sponsor-shell">' +
      '<div class="sponsor-top"><div><h2>赞助网站运营</h2><p>你的赞助将用于网站运营与维护。作为感谢，你将获得可用于助理对话的站内积分。基建求解、养成计算等网站功能始终免费。</p></div><button class="btn-ghost" type="button" data-return-ai="1">返回助理</button></div>' +
      '<div class="sponsor-stats"><div class="sponsor-stat"><span>可用积分</span><b>' + p.balance + '</b><em>积分</em><p>仅用于助理对话，基建计算器求解免费</p></div><div class="sponsor-stat"><span>最近到期</span><b>' + (function () { var cs = (p.credits || []).slice().sort(function (a, b) { return a.exp - b.exp; }); if (!cs.length) return '—'; try { return new Date(cs[0].exp).toLocaleString('zh-CN', { hour12: false, month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return '—'; } })() + '</b><em>到期时间</em><p>到期未使用额度自动清除</p></div><div class="sponsor-stat"><span>积分有效期</span><b>30 天</b><em>自到账起</em><p>所有积分统一 30 天有效</p></div></div>' +
      '<div class="sponsor-warn">请务必通过本站按钮跳转爱发电完成付款，直接在爱发电购买将无法自动发放积分。</div>' +
      '<h3 class="sponsor-h">赞助付款须知</h3><div class="sponsor-tiers">' + tiers.map(function (t) { return '<div class="sponsor-tier"><div class="sponsor-tier-head"><b>' + esc(t.name) + '</b><span>' + esc(t.price) + '</span></div><div class="sponsor-tier-pts"><b>' + esc(t.pts) + '</b></div><p>' + esc(t.note) + '</p><a class="btn-ghost" href="https://ifdian.net/a/lotspint" target="_blank" rel="noopener noreferrer">前往爱发电赞助 ↗</a></div>'; }).join("") + '</div>' +
      '<h3 class="sponsor-h">核销兑换码</h3><div class="sponsor-redeem"><input id="sponsor-redeem-code" type="text" placeholder="RIIC-XXXX-XXXX" autocomplete="off"><button class="btn-ghost" type="button" data-sponsor-redeem="1">核销并入账</button></div><p class="sponsor-sub">每码限兑一次，请在有效期内兑换；到账后积分自入账起 30 天内有效。兑换记录保存本机。</p>' +
      '<div class="sponsor-cols"><div class="sponsor-card"><div class="sponsor-card-head"><b>最近订单</b><button class="btn-ghost" type="button" data-sponsor-clear-orders="1">一键清空未支付订单</button></div><p class="sponsor-sub">最近 6 笔 · 待支付订单 3 天后自动关闭</p><p class="ark-muted">暂无可显示的订单，从本页发起赞助后会显示在这里。</p></div>' +
      '<div class="sponsor-card"><div class="sponsor-card-head"><b>积分账本</b><span class="sponsor-sub">最近 8 笔 · 积分收支</span></div>' + (ledger.length ? '<table class="ark-table"><thead><tr><th>时间</th><th>说明</th><th>积分</th></tr></thead><tbody>' + sponsorLedgerRows(ledger) + '</tbody></table>' : '<p class="ark-muted">赞助积分到账或使用助理后，积分变动会显示在这里。</p>') + '</div></div>' +
      '<div class="sponsor-cols"><div class="sponsor-card"><div class="sponsor-card-head"><b>最近扣费</b><span class="sponsor-sub">最近 8 笔 · 点击查看明细</span></div>' + (spends.length ? '<table class="ark-table"><thead><tr><th>时间</th><th>说明</th><th>积分</th></tr></thead><tbody>' + sponsorLedgerRows(spends) + '</tbody></table>' : '<p class="ark-muted">还没有扣费记录，使用助理后会显示在这里。</p>') + '</div>' +
      '<div class="sponsor-card"><div class="sponsor-card-head"><b>助理入口</b></div><p class="sponsor-sub">点击查看 ' + (typeof aiName === "function" ? esc(aiRoleLabel()) : "助理") + '</p><button class="btn-ghost" type="button" data-return-ai="1">打开助理</button></div></div>' +
      '</div>';
    page.hidden = false; document.body.classList.add("sponsor-open"); window.scrollTo(0, 0);
  }
  function showSponsorNotice() {
    var m = document.getElementById("sponsor-notice-modal");
    if (!m) { m = document.createElement("div"); m.id = "sponsor-notice-modal"; m.className = "modal"; document.body.appendChild(m); }
    m.innerHTML = '<div class="modal-box sponsor-notice-box"><button class="modal-close" type="button" data-sponsor-notice-close="1">关闭</button><h3>赞助付款须知</h3>' +
      '<p>我们正在排查偶发的付款后积分未到账问题。给你带来的不便，我们深表歉意。</p>' +
      '<p>请务必通过本站按钮跳转爱发电完成付款，直接在爱发电购买将无法自动发放积分。</p>' +
      '<p>请将爱发电账号绑定邮箱设置为你在本网站登录的邮箱，方便核对赞助与积分到账情况。</p>' +
      '<p>如付款后积分未到账，请通过爱发电后台联系客服，并提供付款订单号和本站登录邮箱，我们会协助核查处理。</p>' +
      '<div class="sponsor-notice-actions"><button class="btn-ghost" type="button" data-sponsor-notice-close="1">我已了解</button></div></div>';
    m.hidden = false;
  }
  function openSponsorModal() { renderSponsorPage(); showSponsorNotice(); }
  function closeSponsorPage() { var page = document.getElementById("sponsor-page"); if (page) page.hidden = true; var snm = document.getElementById("sponsor-notice-modal"); if (snm) snm.hidden = true; document.body.classList.remove("sponsor-open"); }
  var DOC_LANG_KEY = "ef_doc_lang_v1";
  function docLang() { try { return localStorage.getItem(DOC_LANG_KEY) === "en" ? "en" : "zh"; } catch (e) { return "zh"; } }
  function docLangTabs(kind) { return '<div class="doc-lang-tabs"><button class="btn-ghost' + (docLang() === "zh" ? " is-active" : "") + '" type="button" data-doc-lang="zh" data-doc-kind="' + kind + '">中文</button><button class="btn-ghost' + (docLang() === "en" ? " is-active" : "") + '" type="button" data-doc-lang="en" data-doc-kind="' + kind + '">English</button></div>'; }
  var LEGAL_TEXT_EN = {
    terms: { title: "Terms of Service", date: "Version & effective date: 2026-12-26", body: [
      ["1. Service", "This site (Arknights × Endfield Toolbox) is a non-official, non-commercial community tool providing team building, base scheduling, blueprints, maps, operator data, voice indexes and optional Skland synchronization. It is not affiliated with, authorized by or endorsed by Hypergryph, Skland or MAA. Results are for reference only; verify them yourself."],
      ["2. Acceptance", "You may use local tools without signing in or authorizing Skland. Before using Skland QR or credential sync, you must separately accept these Terms and the Privacy Policy; after a policy version change you must confirm again."],
      ["3. Site account & authorization", "Skland sync requires a registered and signed-in site account (email, nickname, password; registration requires a real email verification code). Site accounts are stored on the sync backend; passwords are stored only as irreversible PBKDF2 hashes. You may only sync Skland accounts and game roles you are entitled to use. Skland authorization uses QR code or credential import; we never ask for your Hypergryph password or SMS code. Credentials are the equivalent of Skland login permission: submit them only in the credential input on this site, never via chat, issues, logs or public channels. Protect your credentials, device and browser session, and sign out/delete Skland data on shared devices."],
      ["4. Rules", "Do not use this site to access others' accounts, bypass official authorization, abuse APIs, disrupt service stability, spread illegal content or infringe others' rights. We may restrict features for abuse, security risks or upstream rule changes."],
      ["5. Third-party services", "Skland login and sync rely on third-party networks and APIs and are subject to Skland's terms and privacy policy. Upstream API, rule or availability changes may interrupt sync; we cannot guarantee continuous availability. The AI assistant uses a third-party API you configure yourself, subject to that provider's terms."],
      ["6. Results & liability", "Scheduling, efficiency, growth and data suggestions are generated from your input, game data and public sources and are for reference only. Verify before changing in-game facilities or importing configs. To the extent permitted by law, we are not liable for indirect losses from test feature interruption, upstream data errors, device failures or actions based on suggestions."],
      ["7. Changes & termination", "We may adjust features for security fixes, upstream changes or ending the test. Material changes to personal information purposes or authorization scope take effect after updating the policy version and obtaining consent again. You may stop using the site and delete Skland data and local data at any time."],
      ["8. Contact & disputes", "For questions about these Terms, contact us via the project feedback channel. The parties should first negotiate in good faith; otherwise applicable law applies."],
      ["Third-party names, trademarks & game assets", "Company names, logos, trademarks, product names and other marks belong to their respective owners and are used only to identify and describe products, services and sources; no affiliation, agency, cooperation, authorization or endorsement is implied. Game images, character art, animation, audio and text from Arknights and Arknights: Endfield belong to Hypergryph and other rights holders; third-party crossover content belongs to its respective owners. Such assets are used only for auxiliary display, introduction and explanation. We do not claim intellectual property rights in them; attribution or non-commercial use does not replace authorization from rights holders."],
      ["Content reposting & attribution", "Unless otherwise required by law, licensed or agreed in writing, you may repost, copy, distribute, display or communicate original explanations, guides, manual annotations, charts and page designs owned or licensable by this site for non-commercial purposes, provided you prominently credit the source with a valid link to the specific page, do not remove or alter attributions/copyright notices or necessary qualifications, and do not imply the content is published, reviewed or endorsed by this site. Only rights this site may license are covered; third-party game assets and others' works are excluded. Commercial use (sale, paid provision, paid courses/consulting, commercial promotion, advertising, paid membership, etc.) requires prior written permission from the relevant rights holders."],
      ["Software & source", "Page code, public repository contents and third-party dependencies are governed by their respective licenses or rights notices. Public source does not mean all components, assets or services use the same license. Third-party game assets and fonts are subject to their owners' licenses."]
    ] },
    privacy: { title: "Privacy Policy", date: "Version & effective date: 2026-12-26", body: [
      ["1. Scope & operator", "This policy applies to the Arknights × Endfield Toolbox, a non-official, non-commercial community tool not affiliated with Hypergryph, Skland or game official services. No site account is required to browse; we do not collect email or passwords for browsing. Contact us via the project feedback channel."],
      ["2. Information stored locally", "Site account data (email, nickname, password hash, email verification status, creation time) is stored on the sync backend; the browser only keeps the login session token and display info (nickname, email). For preferences, the browser localStorage/IndexedDB stores: theme, local Box selections, manual schedules, blueprint/activity favorites and check-ins, music selection/imported audio, voice preferences, AI assistant API settings and UI state. These stay in your browser and are not uploaded except when you actively trigger sync/AI requests. Clear site data or use the in-page clear function to delete them."],
      ["3. Skland sync", "Only when you actively scan a QR code or import credentials do we submit them to the Skland sync backend to obtain a session and sync account basics, operator/weapon Box, base facilities, gacha records and role bindings. Credentials are used only for sync and refresh, not for check-in, posting, likes or community actions. Credentials are kept in backend session/remember-me storage and expire after the retention period or when you sign out/delete data. We do not write Skland credentials to page logs or public responses. Synced Box and facility data are used for team building, scheduling and growth tools and may be saved in your browser for offline use."],
      ["4. Guest restrictions", "Guests who are not registered/signed in may view the homepage and limited content; some pages are restricted by a guest overlay. Registering and signing in unlocks full content and Skland sync. Site accounts are only for access control, are not linked to Skland accounts, and do not replace Skland authorization."],
      ["4.1 Content you provide", "AI assistant API Base URL, API Key and model you enter are stored in your browser; chat requests are sent directly from your browser to the third-party service you configure, not through our server. Do not send account credentials in chats. Feedback you actively submit is sent to the feedback channel to handle the issue; do not put sensitive information in public feedback."],
      ["5. Logs & security", "To secure APIs and troubleshoot, the sync backend may briefly process request time, route, error codes, response status and network address; it does not record request bodies or login credentials. We do not sell your personal information and do not integrate third-party ads or analytics SDKs."],
      ["6. Third-party services", "Skland login/sync sends requests to Skland and Hypergryph login services and is subject to their terms and privacy policies. The AI assistant uses a third-party API of your choice, subject to its terms. Music/images and other external links come from third-party sites."],
      ["7. Your choices & rights", "You may use local tools without Skland login or AI assistant; you may sign out of Skland, delete all Skland data and clear browser data at any time. To access, correct or delete information that cannot be removed via the page, contact us through the project feedback channel."],
      ["8. Minors", "If you are a minor under applicable law, use Skland sync and similar features only after your guardian has read and agreed to this policy; guardians may contact us to delete relevant data."],
      ["9. Security & changes", "We use HTTPS, same-origin checks, rate limiting, field whitelists and minimal logs to reduce risk; no internet service can guarantee absolute security. Material changes to the policy or purposes will be published with a new version and consent obtained again before the next Skland authorization."],
      ["De-identification", "Session identifiers and browser local identifiers used for login and preferences are de-identification measures, not complete anonymity. We do not read, store or display Skland warehouse materials, do not auto check-in, and do not post, like or operate community content."]
    ] }
  };
  var LEGAL_TEXT = {
    terms: { title: "服务条款", date: "版本与生效日期：2026-12-26", body: [
      ["1. 服务说明", "本站（明日方舟 × 终末地 工具站）为非官方、非商业的社区工具，提供配队、基建排班、蓝图、地图、角色资料、语音索引与森空岛数据同步等辅助功能。本站与鹰角网络、森空岛、MAA 项目不存在隶属、代理、合作或背书关系。工具结果仅供游戏辅助参考，请自行核对。"] ,
      ["2. 条款接受", "你可以不登录、不授权森空岛，直接使用无需登录的本地工具。使用森空岛扫码或凭证同步前，你需要分别同意本条款和本站隐私政策；政策版本变化后需要重新确认。"] ,
      ["3. 站内账号与授权", "使用森空岛同步前必须先注册并登录本站账号（邮箱、昵称、密码；注册需通过真实邮箱验证码验证）。账号资料保存在本站同步后端（Netlify Blobs），密码仅保存不可逆 PBKDF2 哈希，不保存原文。你只能同步自己有权使用的森空岛账号和游戏角色。森空岛授权通过扫码或凭证导入完成，本站不会要求你输入鹰角账号密码或短信验证码。凭证等同森空岛登录权限，只能在本站凭证输入框提交，不要通过聊天、Issue、日志或其他公开渠道发送。请妥善保护凭证、设备和浏览器会话，在共享设备上及时退出并删除森空岛数据。"] ,
      ["4. 使用规则", "不得利用本站侵入他人账号、绕过官方授权、批量滥用接口、破坏服务稳定性、传播违法内容，或用于侵犯他人合法权益的活动。出现明显滥用、安全风险或上游规则变化时，本站可以限制相关功能。"] ,
      ["5. 第三方服务", "森空岛登录与同步依赖第三方网络和接口，同时受森空岛使用许可及服务协议、个人信息保护政策约束。上游接口、规则或可用性变化可能导致同步中断，本站无法承诺持续可用。AI 助理使用你自行填写的第三方 API，受相应服务商条款约束。"] ,
      ["6. 结果与责任限制", "排班、效率、练度与资料建议由输入数据、游戏数据和公开资料整理生成，仅供游戏辅助参考；你应在调整游戏内设施、导入配置或据此操作前自行核对。对于测试功能中断、上游数据错误、设备故障或依据建议操作造成的间接损失，本站在法律允许范围内不承担超出合理范围的责任。"] ,
      ["7. 服务变更与终止", "本站可能为修复安全问题、适配上游变化或结束测试而调整功能。涉及个人信息处理目的或授权范围的实质变化，会通过更新政策版本并重新取得同意后生效。你可以随时停止使用并删除全部森空岛数据与本地数据。"] ,
      ["8. 联系与争议", "如对本条款有疑问，请通过项目问题反馈渠道联系我们。双方应先友好协商；协商不成的，按照适用法律处理。"] ,
      ["第三方名称、商标及游戏素材", "本站涉及的公司名称、商号、商标、服务标志、产品名称及其他商业标识，其相关权利均归各自合法权利人所有；使用上述名称或标识仅用于识别、介绍和说明相关产品、服务和资料来源，不表示本站与相关权利人存在隶属、代理、合作、授权或背书关系。本站展示或引用的《明日方舟》《明日方舟：终末地》游戏图片、角色形象、动画、音频、游戏文本及其他素材，其著作权及相关权利归上海鹰角网络科技有限公司及其他相应权利人所有；涉及联动作品或第三方授权内容的，相关权利归其各自权利人所有。上述素材仅用于辅助展示、介绍和说明游戏资料及玩法；本站不主张取得其知识产权，注明来源或非商业目的不当然替代权利人的授权。"] ,
      ["内容转载与来源", "除法律另有规定、内容另有许可声明或双方另有书面约定外，本站允许使用者为非商业目的转载、复制、发行、公开展示或传播本站依法享有权利或有权授权的原创说明、攻略、人工注释、图表与页面设计，但须在显著位置注明来源并附被引用具体页面的有效链接；不得删除、遮挡或篡改原有署名、版权声明及必要限定说明，不得使公众误认为相关内容由本站发布、审核或认可。本站有权授权的仅限自身有权处分的部分，不包含第三方游戏素材及他人作品。商业使用（出售、付费提供、收费课程/咨询、商业宣传、广告、付费会员等）须另行取得相关权利人的书面许可。"] ,
      ["软件与源码", "本站页面代码、公开仓库内容及第三方依赖分别适用其自身许可或权利声明；源码公开不意味着全部组件、素材或服务均采用相同授权。第三方游戏素材与字体等分别适用其权利人许可。"]
    ] },
    privacy: { title: "隐私政策", date: "版本与生效日期：2026-12-26", body: [
      ["1. 适用范围与运营者", "本政策适用于明日方舟 × 终末地 工具站。本站是非官方、非商业的社区工具，与鹰角网络、森空岛及游戏官方不存在隶属、代理或背书关系。本站不要求注册账号，也不收集邮箱或密码。你可以通过项目问题反馈渠道联系我们。"] ,
      ["2. 本地保存的信息", "站内账号（邮箱、昵称、密码哈希、邮箱验证状态、创建时间）保存在本站同步后端；浏览器只保存登录会话令牌与昵称、邮箱显示信息。为保存使用偏好，本站会在浏览器 localStorage / IndexedDB 中保存：主题设置、本地 Box 勾选、手动排班、蓝图/天气/活动收藏与打卡、音乐选择与导入音频、角色语音偏好、AI 助理 API 设置、界面状态等。它们仅保存在本机浏览器，不上传本站服务器（森空岛同步、AI 请求等你主动触发的功能除外）。你可通过浏览器清除站点数据或页面清除本地数据功能删除。"] ,
      ["3. 森空岛同步", "只有你主动扫码或导入凭证时，本站才会将凭证提交给森空岛同步后端，用于换取登录会话、同步账号基础信息、干员与武器 Box、基建/设施数据、抽卡记录及角色绑定信息。凭证仅用于上述同步与刷新，不会用于签到、发布、点赞或社区操作。凭证保存在同步后端的会话/记住登录存储中并在到期或你退出/删除数据后失效。我们不会把森空岛凭证写入页面日志或公开响应。同步得到的 Box 与设施数据按你的操作用于配队、排班、养成等工具页面，并可能保存在本机浏览器供离线使用。"] ,
      ["3.1 访客访问限制", "未注册/未登录的访客仅能查看首页与有限内容，部分页面以访客遮罩限制浏览；注册并登录后解锁完整内容与森空岛同步。站内账号仅用于本站访问控制，不与森空岛账号绑定，也不替代森空岛授权。"] ,
      ["4. 主动提供的内容", "你主动填写的 AI 助理 API Base URL、API Key、模型保存在本机浏览器，聊天请求由浏览器直接发送到你填写的第三方服务，本站服务器不经手；请勿在对话中发送账号凭证。你主动提交的反馈内容会发送到反馈渠道用于处理问题；请勿在公开反馈中填写敏感信息。"] ,
      ["5. 日志与安全", "为保障接口安全与排查故障，同步后端可能短暂处理请求时间、路由、错误码、响应状态和网络地址等信息；不记录请求正文或登录凭证。本站不会出售你的个人信息，也不接入第三方广告或统计 SDK。"] ,
      ["6. 第三方服务", "森空岛登录与同步需向森空岛及鹰角登录服务发送请求，并受其服务协议与隐私政策约束；AI 助理使用你自行选择的第三方 API，受其条款约束；音乐、图片等外链来自对应第三方站点。本站不对第三方服务的数据处理负责。"] ,
      ["7. 你的选择与权利", "你可以不使用森空岛登录或 AI 助理，继续使用本地工具；可以随时退出森空岛账号、删除全部森空岛数据、清除浏览器本地数据。如需查询、更正或处理无法通过页面删除的信息，可通过项目反馈渠道联系我们。"] ,
      ["8. 未成年人", "如果你属于法律规定的未成年人，请在监护人阅读并同意本政策后使用森空岛同步等功能；监护人可以联系我们删除相关数据。"] ,
      ["9. 安全与变更", "本站采用 HTTPS、同源校验、限流、字段白名单和最小日志等措施降低风险；互联网服务无法保证绝对安全。如政策内容或处理目的发生实质变化，本站会更新版本并在下一次森空岛授权前重新取得同意。"] ,
      ["去标识化与说明", "同步后端保存的会话标识、浏览器本地标识等用于维持登录与偏好，属于去标识化措施，不应理解为完全匿名。本站不会读取、保存或展示森空岛仓库物资，不会自动签到，也不会发布、点赞或操作社区内容。"]
    ] }
  };
  function openLegalModal(kind) {
    var key = kind === "privacy" ? "privacy" : "terms";
    var L = (docLang() === "en" ? LEGAL_TEXT_EN : LEGAL_TEXT)[key];
    var m = document.getElementById("legal-modal"); if (!m) { m = document.createElement("div"); m.id = "legal-modal"; m.className = "modal"; document.body.appendChild(m); }
    m.innerHTML = '<div class="modal-box legal-modal-box"><button class="modal-close" type="button" data-legal-close="1">' + (docLang() === "en" ? "Close" : "关闭") + '</button><h3>' + esc(L.title) + '</h3><p class="legal-date">' + esc(L.date) + '</p>' + docLangTabs("legal:" + key) + L.body.map(function (x) { return '<h4>' + esc(x[0]) + '</h4><p>' + esc(x[1]) + '</p>'; }).join("") + '</div>';
    m.hidden = false;
  }
  function gameIntroFeatured(game) {
    if (game === "arknights") {
      var D = window.__ARK_DATA__ || {}; var ops = Array.isArray(D.operators) ? D.operators : [];
      var o = ops.length ? ops[ops.length - 1] : null;
      if (!o) return null;
      var img = o.avatar || "";
      if (img && typeof window.__EF_IMG_PROXY__ === "function") { try { img = window.__EF_IMG_PROXY__(img); } catch (e) {} }
      return { game: "arknights", key: "ark:" + String(o.name || ""), name: o.name || "", img: img, meta: (o.rarity ? o.rarity + "★ · " : "") + (o.profession || ""), kicker: "ARKNIGHTS · 当期干员", title: "明日方舟", tagline: "基建排班 / 养成 / 公招 / 角色技能 / 剧情" };
    }
    var cs = (state.data && Array.isArray(state.data.characters)) ? state.data.characters : [];
    var news = cs.filter(function (c) { return c && c.isNew; });
    var c = news[0] || cs[cs.length - 1] || null;
    if (!c) return null;
    return { game: "endfield", key: "ef:" + news.map(function (x) { return x.name; }).join(","), name: c.name || "", img: c.avatarLocal || c.avatar || "", meta: (c.rarity ? c.rarity + "★ · " : "") + (c.class || "") + (c.element ? " · " + ({ physical: "物理", heat: "灼热", electric: "电磁", cryo: "寒冷", natura: "自然" }[c.element] || c.element) : ""), kicker: "ENDFIELD · 当期干员", title: "终末地", tagline: "配队 / 帝江号排班 / 蓝图 / 据点 / 角色技能 / 档案" };
  }
  function playGameIntro(game, next) {
    var key = "ef_game_intro_seen_v1_" + game;
    var d = null; try { d = gameIntroFeatured(game); } catch (e) {}
    var seen = ""; try { seen = localStorage.getItem(key) || ""; } catch (e) {}
    if (!d || !d.key || seen === d.key) { try { next(); } catch (e) {} return; }
    try { localStorage.setItem(key, d.key); } catch (e) {}
    var old = document.getElementById("ef-game-intro"); if (old) old.remove();
    var ov = document.createElement("div"); ov.id = "ef-game-intro"; ov.className = "ef-game-intro is-" + game; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
    ov.innerHTML = '<div class="gi-bg" style="background-image:url(\'' + esc(d.img || "") + '\')"></div><div class="gi-shade"></div><div class="gi-grid"></div><div class="gi-scan"></div><div class="gi-progress"></div><div class="gi-top"><span class="gi-logo">' + (d.game === "arknights" ? "明日方舟WIKI" : "终末地WIKI") + ' <b>BETA</b></span><span class="gi-game">' + esc(d.game === "arknights" ? "ARKNIGHTS" : "ENDFIELD") + '</span><span class="gi-kicker">' + esc(d.kicker) + '</span></div>' +
      '<div class="gi-center"><div class="gi-line"></div><h1 class="gi-name">' + esc(d.name) + '</h1><p class="gi-meta">' + esc(d.meta) + '</p><div class="gi-line"></div><p class="gi-tagline">' + esc(d.title) + ' · ' + esc(d.tagline) + '</p></div>' +
      '<div class="gi-bottom"><span>点击任意处跳过</span><button class="gi-enter" type="button">进入' + esc(d.title) + ' →</button></div>';
    document.body.appendChild(ov);
    var closed = false;
    function close() { if (closed) return; closed = true; clearTimeout(timer); ov.classList.add("is-closing"); setTimeout(function () { try { ov.remove(); } catch (e) {} try { next(); } catch (e) {} }, 280); }
    var timer = setTimeout(close, 4200);
    ov.addEventListener("click", function (e) { if (e.target && e.target.closest && e.target.closest(".gi-enter")) { e.stopPropagation(); close(); return; } close(); });
  }
  function setGame(game) {
    if (game === "arknights") {
      captureEndfieldShell();
      currentGame = "arknights";
      state.view = "home";
      document.body.dataset.game = "arknights";
      document.body.classList.remove("portal-home");
      sklandRestoreProfile(); sklandTryAutoRestore();
      applyArknightsShell();
      renderSidebarAccount();
      if (window.__ARK_APP__) window.__ARK_APP__.show(); else ensureArkLoaded(function () { if (currentGame === "arknights" && window.__ARK_APP__) window.__ARK_APP__.show(); });
      setTimeout(checkArkDataUpdate, 300);
      bgmEnterGame();
      updateNav("home");
      if (typeof maybeGreet === "function") maybeGreet("arknights");
      setTimeout(function () { maybeGreet("arknights"); }, 450);
      document.title = "明日方舟 · 工具";
    } else {
      currentGame = "endfield";
      document.body.dataset.game = "endfield";
      document.body.classList.remove("portal-home");
      sklandRestoreProfile(); sklandTryAutoRestore();
      if (window.__ARK_APP__) window.__ARK_APP__.hide();
      try { if (typeof arkWeiBgmSync === "function") arkWeiBgmSync(false); } catch (e) {}
      restoreEndfieldShell();
      var a2 = document.getElementById("view-arknights"); if (a2) { a2.hidden = true; a2.classList.remove("is-active"); }
      var target = state.view || "home"; if (target === "arknights" || target === "portal") target = "home";
      var v2 = document.getElementById("view-" + target);
      if (!v2) { target = "home"; v2 = document.getElementById("view-home"); }
      $$("#main > .view").forEach(function (x) { if (x.id === "view-arknights") return; var on = x === v2; x.hidden = !on; x.classList.toggle("is-active", on); });
      updateNav(NAV_FOR_VIEW[target] || target || "home");
      renderSidebarAccount();
      bgmEnterGame();
      if (target === "home") setTimeout(function () { maybeGreet("endfield"); }, 450);
      document.title = TITLE;
      window.scrollTo(0, 0);
    }
    $$(".game-btn").forEach(function (b) { var on = b.getAttribute("data-game") === currentGame; b.classList.toggle("is-active", on); b.setAttribute("aria-selected", on ? "true" : "false"); });
    if (typeof updateAiFab === "function") updateAiFab();
    if (typeof fxSchedule === "function") fxSchedule();
    stopHiddenMedia();
  }
  function openNavItem(btn) {
    try { var _sb = document.getElementById("admin-sidebar"), _ov = document.getElementById("nav-overlay"), _nt = document.getElementById("nav-toggle"); if (_sb) _sb.classList.remove("is-open"); if (_ov) _ov.classList.remove("is-open"); if (_nt) _nt.setAttribute("aria-expanded", "false"); document.body.classList.remove("nav-open"); } catch (e) {}
    var key = btn.getAttribute("data-nav");
    var target = btn.getAttribute("data-view");
    if (currentGame === "arknights") { if (window.__ARK_APP__) window.__ARK_APP__.show(); return; }
    if (!target || NAV_VIEWS.indexOf(target) < 0) return;
    if (target === "home") {
      if (state.view === "home") {
        if (location.hash && location.hash !== "#home") { try { history.replaceState(null, "", "#home"); } catch (e) {} }
        renderHome(); window.scrollTo(0, 0); updateNav(key); document.title = TITLE;
      } else {
        if (location.hash && location.hash !== "#home") { try { history.replaceState(null, "", "#home"); } catch (e) {} }
        switchView("home", function () { renderHome(); document.title = TITLE; }, key);
      }
      return;
    }
    if (target === "comps") { openComps("all"); return; }
    switchView(target, function () {
      document.title = NAV_DOC_TITLES[target] || TITLE;
      if (target === "inventory") renderInventory();
      if (target === "riic") renderRiic();
      if (target === "wiki") renderWiki();
      if (target === "blueprints") renderBlueprints();
      if (target === "gacha") renderGacha();
      if (target === "fun") renderEndfieldFun();
      if (target === "map") renderMapView();
      if (target === "music") renderMusicView("endfield");
      if (target === "outpost") renderOutpostView();
      if (target === "encyclopedia") renderEncyclopediaView();
      if (target === "charskills") renderCharSkillsView();
      if (target === "silhouette") renderSilhouetteView();
      if (target === "version20") renderVersion20View();
      if (target === "cc") renderEndfieldCCView();
      if (target === "archives") renderEndfieldArchivesView();
      if (target === "medals") renderEndfieldMedalsView();
      if (target === "video") renderEndfieldVideosView();
      if (target === "comic") renderEndfieldComicView();
      if (target === "skins") renderEndfieldSkinsView();
      if (target === "pool") renderEndfieldPoolView();
      if (target === "news") renderEndfieldNewsView();
    }, key);
  }

  function goHome() {
    if (location.hash && location.hash !== "#home") { try { history.replaceState(null, "", "#home"); } catch (e) {} }
    switchView("home", function () { renderHome(); document.title = TITLE; }, "home");
  }

  function stopVoicePlayback() {
    try { if (window.__EF_VOICE_AUDIO__) { window.__EF_VOICE_AUDIO__.pause(); window.__EF_VOICE_AUDIO__.currentTime = 0; } } catch (e) {}
    try { if (typeof greetAudio !== "undefined" && greetAudio) { greetAudio.pause(); greetAudio.currentTime = 0; greetPlaying = false; } } catch (e) {}
    var st = document.getElementById("voice-page-status"); if (st) st.textContent = "点击左侧状态播放语音";
  }
  function stopHiddenMedia() {
    try {
      var views = document.querySelectorAll("#main > .view, .view");
      views.forEach(function (v) {
        var on = !v.hidden && v.classList.contains("is-active");
        if (on) return;
        v.querySelectorAll("iframe").forEach(function (f) { try { f.src = "about:blank"; } catch (e) {} });
        v.querySelectorAll("video,audio").forEach(function (m) { try { m.pause(); } catch (e) {} });
      });
    } catch (e) {}
  }
  window.__STOP_HIDDEN_MEDIA__ = stopHiddenMedia;
  var arkWeiBgmWasPlayingMain = false, arkWeiBgmUserPaused = false;
  function arkWeiBgmSync(on) {
    var w = document.getElementById("ark-wei-bgm"), main = document.getElementById("ark-bgm");
    if (!w) return;
    if (on) {
      if (main && !main.paused) { arkWeiBgmWasPlayingMain = true; try { main.pause(); } catch (e) {} }
      if (!arkWeiBgmUserPaused && w.paused) { try { var pr = w.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {} }
    } else {
      if (!w.paused) { try { w.pause(); w.currentTime = 0; } catch (e) {} }
      if (arkWeiBgmWasPlayingMain) { arkWeiBgmWasPlayingMain = false; if (main && main.paused) { try { var pr2 = main.play(); if (pr2 && pr2.catch) pr2.catch(function () {}); } catch (e) {} } }
    }
  }
  window.__ARK_FUN_BGM_SYNC__ = arkWeiBgmSync;
  function switchView(next, after, navKey) {
    if (NAV_VIEWS.indexOf(next) < 0) return;
    if (!window.__EF_PAGE_ANIM_BYPASS__ && next !== state.view && next !== "news" && typeof window.__EF_PLAY_PAGE_CUTSCENE__ === "function") {
      window.__EF_PLAY_PAGE_CUTSCENE__("endfield", next, function () { window.__EF_PAGE_ANIM_BYPASS__ = true; try { switchView(next, after, navKey); } finally { window.__EF_PAGE_ANIM_BYPASS__ = false; } });
      return;
    }
    if (next !== "portal") document.body.classList.remove("portal-home"); else { document.body.classList.add("portal-home"); try { var _hl2 = document.querySelector(".fz-head-logo"); if (_hl2) _hl2.innerHTML = "ARKNIGHTS × ENDFIELD <span>双游戏工具站</span>"; } catch (e) {} }
    if (state.view === next) { updateNav(navKey || NAV_FOR_VIEW[next] || "home"); if (after) after(); return; }
    if (next !== "voice") stopVoicePlayback();
    if (next !== "cc" && typeof ccMusicStop === "function") { try { ccMusicStop(); } catch (e) {} }
    if (next !== "home" && typeof hideGreeting === "function") hideGreeting();
    var cur = document.getElementById("view-" + state.view);
    var nxt = document.getElementById("view-" + next);
    if (!cur || !nxt) return;
    var token = ++state.token;
    state.view = next;
    cur.classList.remove("is-active");

    var swap = function () {
      if (token !== state.token) return;
      cur.hidden = true;
      nxt.hidden = false;
      window.scrollTo(0, 0);
      requestAnimationFrame(function () { nxt.classList.add("is-active"); setTimeout(stopHiddenMedia, 0); });
      if (after) after();
    };
    var ms = fadeMs();
    if (ms === 0) swap(); else setTimeout(swap, ms);
    updateNav(navKey || NAV_FOR_VIEW[next] || "home");
    var STATUS = { home: "已进入首页", comps: "已进入配队", arch: "已进入流派详情", chars: "已进入全部角色",
      blueprints: "已进入基建蓝图库", inventory: "已进入 BOX & 库存",
      riic: "已进入基建排班", riicreport: "已进入排班报告" };
    $("#status").textContent = STATUS[next] || "";
    try { if (typeof bgmRefreshUI === "function") bgmRefreshUI(); } catch (e) {}
    stopHiddenMedia();
  }

  /* ---------- 危机合约（外链官方 PV / 搜索兜底，不留死链） ---------- */
  var CC_FALLBACK = {
    endfieldCC: "https://search.bilibili.com/all?keyword=%E6%98%8E%E6%97%A5%E6%96%B9%E8%88%9F%E7%BB%88%E6%9C%AB%E5%9C%B0%20%E5%8D%B1%E6%9C%BA%E5%90%88%E7%BA%A6",
    arknightsCC: "https://search.bilibili.com/all?keyword=%E6%98%8E%E6%97%A5%E6%96%B9%E8%88%9F%20%E5%8D%B1%E6%9C%BA%E5%90%88%E7%BA%A6"
  };
  function renderCC(data) {
    var box = $("#cc-block"); if (!box) return;
    var defs = [
      { key: "endfieldCC", cn: "终末地 危机合约", en: "ENDFIELD CC" },
      { key: "arknightsCC", cn: "明日方舟 危机合约", en: "ARKNIGHTS CC" }
    ];
    box.innerHTML = defs.map(function (d) {
      var st = data[d.key] || {};
      var label = st.active ? (st.season ? "进行中 · " + st.season : "进行中") : "查看 PV ›";
      var href = (st.pvUrl && String(st.pvUrl).trim()) ? String(st.pvUrl).trim() : CC_FALLBACK[d.key];
      return '<a class="cc-card" data-cc="' + d.key + '" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer" ' +
        'title="查看官方 PV（新窗口）">' +
        '<span class="cc-en">' + d.en + '</span>' +
        '<span class="cc-name">' + d.cn + '</span>' +
        '<span class="cc-tag">' + esc(label) + '</span>' +
        '</a>';
    }).join("");
  }

  /* ---------- 全角色装备武器速查 ---------- */
  function collectRoster(data) {
    return (data.characters || []).slice();
  }

  function rosterGearText(op) {
    var pieces = op.equipment || [];
    if (!pieces.length) return '<span class="r-tbd">待补</span>';
    return pieces.map(function (p) {
      return esc(p.name) + (p.level ? ' <span class="r-tbd">Lv.' + esc(p.level) + '</span>' : "");
    }).join(" / ");
  }

  function rosterWeaponText(op) {
    var buckets = op.weapons || {};
    var parts = [];
    ["signature", "battlepass", "transition", "other"].forEach(function (k) {
      var list = buckets[k] || [];
      if (!list.length) return;
      parts.push('<span class="wl">' + WLABEL[k] + '</span>' + list.map(esc).join(" / "));
    });
    return parts.length ? parts.join("　·　") : '<span class="r-tbd">待补</span>';
  }

  function renderRoster(data) {
    var box = $("#roster-block"); if (!box) return;
    var list = collectRoster(data);
    box.innerHTML =
      '<div class="roster-head"><h2>// 全角色装备武器速查</h2>' +
        '<span class="rcnt">' + list.length + ' 名干员 · 左右滑动查看</span></div>' +
      '<div class="roster-scroll"><table class="roster-tbl">' +
        '<thead><tr><th>角色</th><th>装备</th><th>武器</th></tr></thead><tbody>' +
        list.map(function (op) {
          return '<tr data-roster="' + esc(op.name) + '">' +
            '<td class="r-name">' + efClassIcon(op.class || "", false) + esc(op.name) +
              '<span class="r-el">' + (op.element ? efElementIcon(op.element, true) : "") + '</span></td>' +
            '<td class="r-eq">' + rosterGearText(op) + '</td>' +
            '<td class="r-wn">' + rosterWeaponText(op) + '</td>' +
            '</tr>';
        }).join("") +
      '</tbody></table></div>';
  }

  /* ---------- 基建蓝图库（view-blueprints）---------- */
  // 正式库：只收人工核对过、带真实链接/作者/原文摘录的条目；当前为空，禁止虚构数据。
  var BLUEPRINT_CATEGORIES = ["新手蓝图", "新手开荒", "武陵完整体", "四号谷地完整体", "重建禁区阶段", "单品 / 模块蓝图", "优化 / 衍生", "历史版本"];
  var BLUEPRINT_LIST = (window.__BUILD_STATIC__ && Array.isArray(window.__BUILD_STATIC__.blueprints)) ? window.__BUILD_STATIC__.blueprints : [];
  var BP_STATUS = { pending: { label: "待核验", cls: "pending" }, partial: { label: "部分核验", cls: "partial" }, complete: { label: "已核验", cls: "complete" } };
  var bpView = "card", bpGuideTab = "blueprint", actCollected = null;
  var bpFilters = { category: "all", map: "all", version: "all", author: "all", status: "all", query: "" };
  var bpSort = "hot";
  var bpHotCache = null, bpLastLive = 0, bpLiveLoading = false;
  function bpStatus(s) { return BP_STATUS[s] || { label: s || "待核验", cls: "pending" }; }
  function bpUnique(key) {
    var out = [];
    BLUEPRINT_LIST.forEach(function (b) { if (out.indexOf(b[key]) < 0) out.push(b[key]); });
    return out;
  }
  function bpSelectOptions(id, label, values, cur) {
    return '<select id="' + id + '" aria-label="' + label + '">' +
      '<option value="all">' + label + '</option>' +
      values.map(function (v) { return '<option value="' + esc(v) + '"' + (v === cur ? " selected" : "") + '>' + esc(v) + '</option>'; }).join("") +
      '</select>';
  }
  function bpFiltered() {
    var q = (bpFilters.query || "").trim().toLowerCase();
    var arr = BLUEPRINT_LIST.filter(function (b) {
      if (bpFilters.category !== "all" && b.category !== bpFilters.category) return false;
      if (bpFilters.map !== "all" && (b.map || b.mapType) !== bpFilters.map) return false;
      if (bpFilters.version !== "all" && b.version !== bpFilters.version) return false;
      if (bpFilters.author !== "all" && b.sourceAuthor !== bpFilters.author) return false;
      if (bpFilters.status !== "all" && b.verifyStatus !== bpFilters.status) return false;
      if (q) {
        var hay = [b.title, b.up || b.sourceAuthor, b.sourceSummary, b.map || b.mapType, b.region || "", b.output || "", (b.shareCodes || []).join(" "), (b.items || []).map(function (x) { return (x.label || "") + " " + (x.code || ""); }).join(" "), b.pageNote || ""].join(" ").toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    function hotScore(b) { var h = b.hot || {}; var play = Number(h.play || 0), like = Number(h.like || 0), fav = Number(h.favorite || 0); return play + like * 8 + fav * 10 + (b.beginner ? 1200 : 0) + (String(b.output || b.title || "").match(/毕业|完整|最终版|全自动|一图流/g) ? 3000 : 0); }
    if (bpSort === "content") arr.sort(function (a, b) { return String(a.region || a.map || "").localeCompare(String(b.region || b.map || ""), "zh") || String(a.output || "").localeCompare(String(b.output || ""), "zh") || hotScore(b) - hotScore(a); });
    else if (bpSort === "latest") arr.sort(function (a, b) { return String(b.sourceDate || "").localeCompare(String(a.sourceDate || "")) || hotScore(b) - hotScore(a); });
    else arr.sort(function (a, b) { return hotScore(b) - hotScore(a) || String(b.sourceDate || "").localeCompare(String(a.sourceDate || "")); });
    return arr;
  }
  function bpRegionGroupsHTML(list) {
    var map = {};
    list.forEach(function (b) {
      var reg = String(b.region || b.map || b.mapType || "未分类地区").trim() || "未分类地区";
      if (!map[reg]) map[reg] = { codes: [], items: [] };
      var codes = (b.blueprintCodes && b.blueprintCodes.length) ? b.blueprintCodes : (b.shareCodes || []);
      codes.forEach(function (c) { if (c && map[reg].codes.indexOf(c) < 0) map[reg].codes.push(c); });
      map[reg].items.push(b);
    });
    var regs = Object.keys(map).filter(function (r) { return map[r].codes.length; });
    if (!regs.length) return "";
    return '<details class="bp-region-groups"><summary><b>按地区合并蓝图码</b><span class="ark-muted">同一地区的蓝图码合在一起（' + regs.length + ' 个地区），点击展开复制</span></summary>' + regs.slice(0, 30).map(function (r) {
      return '<div class="bp-region-group"><h4>' + esc(r) + '</h4><div class="bp-region-codes">' + map[r].codes.map(function (c) { return '<button class="hc-stat" type="button" data-bp-copy="' + esc(c) + '" title="复制蓝图码">' + esc(c) + ' ⧉</button>'; }).join(" ") + '</div></div>';
    }).join("") + '</details>';
  }
  function refreshBlueprintsLive(force) {
    if (bpLiveLoading) return;
    if (!force && Date.now() - bpLastLive < 60000) return;
    bpLiveLoading = true;
    fetch(window.__EF_DATA_URL__ ? window.__EF_DATA_URL__("blueprints.json") : ("blueprints.json?t=" + Date.now()), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      bpLiveLoading = false; bpLastLive = Date.now();
      if (!Array.isArray(j) || !j.length) return;
      BLUEPRINT_LIST = j;
      try { if (window.__BUILD_STATIC__) window.__BUILD_STATIC__.blueprints = j; window.__BUILD_STATIC__ = window.__BUILD_STATIC__ || { blueprints: j }; } catch (e) {}
      if (state.view === "blueprints") { var box = document.getElementById("bp-content"); if (box) renderBlueprintsList(); }
    }).catch(function () { bpLiveLoading = false; bpLastLive = Date.now(); });
  }
  function bpTags(b) {
    var st = bpStatus(b.verifyStatus);
    return '<div class="bp-tags"><span class="bp-tag type">' + esc(b.category || "未分类") + '</span>' +
      '<span class="bp-tag status-' + st.cls + '">' + esc(st.label) + '</span></div>';
  }
  function hotText(h) {
    if (!h || (h.play == null && h.like == null && h.favorite == null)) return "热度待确认";
    return "播放 " + (h.play == null ? "待确认" : h.play) + " / 点赞 " + (h.like == null ? "待确认" : h.like) + " / 收藏 " + (h.favorite == null ? "待确认" : h.favorite);
  }
  var ENDFIELD_DEFENSE_VIDEOS = [
    { bv: "BV1QkzWBJEJn", title: "【终末地】四号谷地/武陵 预警终端全难度 摆完挂机 简单好抄 据点入侵 基地塔防 干员介入/自动防御", author: "萧然Q", area: "四号谷地 / 武陵", level: "1–3 级 / 全难度", mode: "auto", modeLabel: "自动防御 / 干员介入", duration: "40:28", note: "源石研究园 / 谷地通道 / 景玉谷预警终端；摆完可按 M 看俯视图。" },
    { bv: "BV14gti6JEMB", title: "【终末地1.5】武陵 应龙关塔防 预警终端4级 摆完挂机 简单好抄 据点入侵 干员介入/自动防御 盈天台建设站", author: "萧然Q", area: "武陵 · 应龙关 / 盈天台建设站", level: "4 级", mode: "auto", modeLabel: "自动防御 / 干员介入", duration: "03:37", note: "在 3 级作业基础上多摆 1 个毒沼即可，求稳可多摆 2 个电荷。" },
    { bv: "BV1mRzNBtE6Q", title: "【终末地塔防全攻略】等级一/二/三/四 干员介入/自动防御 谷地通道/源石工业园/景玉谷/难民暂居处/基建前站/天王坪/四号谷地/武陵/盈天台", author: "杨颜同学", area: "全地图合集", level: "1–4 级", mode: "all", modeLabel: "合集（自动防御 + 干员介入）", duration: "2:26:57", note: "33 个分P合集，按据点与等级选看。" },
    { bv: "BV1Dxc6zDE9Y", title: "终末地天王坪援建点预警终端等级三 干员介入与自动防御摆法", author: "细雨ヽ烟尘", area: "天王坪援建点", level: "3 级", mode: "intervene", modeLabel: "干员介入 / 自动防御", duration: "03:20", note: "等级三 干员介入与自动防御通用摆法。" }
  ];
  var bpDefenseFilter = "all";
  var bpZipOnly = false;
  var ENDFIELD_ZIP_GUIDES = [
    { area: "四号谷地", modeLabel: "全图收菜", title: "【终末地】滑索毕业作业！一条龙直接全图收菜：四号谷地篇！", author: "终末协约攻略组", bv: "BV1KBz7BZEbW", date: "2026-01-21", note: "四号谷地全图滑索毕业作业，一条龙收菜路线参考。" },
    { area: "四号谷地", modeLabel: "送货 / 资源点", title: "【终末地】四号谷地滑索送货/材料资源点点位攻略 简单好抄", author: "萧然Q", bv: "BV12L6FBCEkd", date: "2026-01-29", note: "枢纽区/谷地通道/源石研究园/采石场/矿脉源区/供能高地等送货与材料点位。" },
    { area: "武陵", modeLabel: "送货 / 资源点", title: "【终末地】武陵滑索送货/材料资源点滑索点位攻略 简单好抄", author: "萧然Q", bv: "BV1hW6kBME9U", date: "2026-01-31", note: "武陵城/景玉谷滑索点位，适合照着摆放。" },
    { area: "四号谷地", modeLabel: "美观 / 毕业", title: "【终末地】全网最美观实用 四号谷地毕业滑索攻略 全资源点/送货点（含拉电线）", author: "浅予Asai", bv: "BV1XV64BfE3G", date: "2026-02-01", note: "全资源点与送货点覆盖，包含拉电线部分。" },
    { area: "供能高地", modeLabel: "最优滑索", title: "【终末地】供能高地最优滑索", author: "青空Hyaline", bv: "BV1Nr6HBKETZ", date: "2026-02-01", note: "供能高地滑索摆放优化。" },
    { area: "枢纽区", modeLabel: "全点位覆盖", title: "【终末地】全点位覆盖最优滑索(枢纽区)", author: "青空Hyaline", bv: "BV1DsfZBtEsg", date: "2026-02-04", note: "枢纽区全点位覆盖滑索方案。" },
    { area: "供能高地", modeLabel: "送货索道", title: "【终末地物流】可能是供能高地送货索道的最优解", author: "涂山周周", bv: "BV1XT6iBREm1", date: "2026-01-30", note: "供能高地送货索道摆放思路。" },
    { area: "枢纽区", modeLabel: "美观 / 无穿模", title: "【无穿模】全网最美观的 枢纽区 滑索攻略 片叶不沾身 全程带拉 放置简单", author: "时空旅鼠", bv: "BV1VoQdBVEXn", date: "2026-03-23", note: "枢纽区美观无穿模滑索摆放，全程带拉。" }
  ];
  var GUIDES_LIVE = null, guidesLiveBusy = false, guidesLiveLast = 0;
  function refreshGuidesLive(force) {
    if (guidesLiveBusy) return; if (!force && Date.now() - guidesLiveLast < 60000) return;
    guidesLiveBusy = true;
    fetch(window.__EF_DATA_URL__ ? window.__EF_DATA_URL__("guides.json") : ("guides.json?t=" + Date.now()), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      guidesLiveBusy = false; guidesLiveLast = Date.now();
      if (!j) return; GUIDES_LIVE = j;
      if (Array.isArray(j.defense) && j.defense.length) ENDFIELD_DEFENSE_VIDEOS = j.defense;
      if (Array.isArray(j.zip) && j.zip.length) ENDFIELD_ZIP_GUIDES = j.zip;
      if (state.view === "blueprints") renderBlueprints();
    }).catch(function () { guidesLiveBusy = false; guidesLiveLast = Date.now(); });
  }
  function zipGuideHTML() {
    var live = GUIDES_LIVE && Array.isArray(GUIDES_LIVE.zip) && GUIDES_LIVE.zip.length ? ' · 已实时更新（多UP主）' : '';
    var cards = ENDFIELD_ZIP_GUIDES.map(function (x) {
      return '<div class="defense-card"><div class="defense-meta"><span>' + esc(x.area) + '</span><span>' + esc(x.modeLabel) + '</span><span>' + esc(x.date) + '</span></div>' +
        '<h4>' + esc(x.title) + '</h4><p class="defense-note">' + esc(x.note) + '</p>' +
        '<div class="defense-foot"><span>UP：' + esc(x.author) + '</span><a class="btn-ghost" href="https://www.bilibili.com/video/' + esc(x.bv) + '/" target="_blank" rel="noopener">在 Bilibili 观看 ↗</a></div></div>';
    }).join("");
    return '<div class="defense-sec"><h3 class="home-sec">滑索摆放攻略</h3><p class="plan-note">收录实机滑索点位/路线攻略视频（多 UP 主、按热度排序，自动更新）' + live + '；滑索摆放没有通用蓝图码，按视频点位在游戏中摆放即可。</p>' +
      '<div class="ark-toolbar"><a class="btn-ghost" href="https://search.bilibili.com/all?keyword=' + encodeURIComponent("终末地 滑索摆放") + '" target="_blank" rel="noopener">更多 B 站滑索攻略搜索 ↗</a></div>' +
      '<div class="defense-grid">' + cards + '</div></div>';
  }
  var bpDefenseOnly = false;
  function defenseGuideHTML() {
    var tabs = [["all", "全部"], ["auto", "自动防御"], ["intervene", "干员介入"]];
    var live = GUIDES_LIVE && Array.isArray(GUIDES_LIVE.defense) && GUIDES_LIVE.defense.length ? ' · 已实时更新（多UP主）' : '';
    var list = ENDFIELD_DEFENSE_VIDEOS.filter(function (v) { return bpDefenseFilter === "all" || v.mode === "all" || v.mode === bpDefenseFilter; });
    var cards = list.map(function (v) {
      return '<div class="defense-card"><div class="defense-meta"><span>' + esc(v.area) + '</span><span>' + esc(v.level) + '</span><span>' + esc(v.duration) + '</span></div>' +
        '<h4>' + esc(v.title) + '</h4><p class="defense-note">' + esc(v.note) + '</p>' +
        '<div class="defense-foot"><span>UP：' + esc(v.author) + ' · ' + esc(v.modeLabel) + '</span><a class="btn-ghost" href="https://www.bilibili.com/video/' + esc(v.bv) + '/" target="_blank" rel="noopener">在 Bilibili 观看 ↗</a></div></div>';
    }).join("");
    return '<h3 class="home-sec">据点防守攻略（B站热门视频）</h3><p class="plan-note">终末地据点入侵 / 预警终端：自动防御需提前摆好防御塔并通电，塔与塔之间保持间距；优先减速塔配合火力塔。以下为人工核对的公开 B 站视频，点击卡片前往原视频。</p>' +
      '<div class="ark-toolbar">' + tabs.map(function (t) { return '<button class="btn-ghost' + (bpDefenseFilter === t[0] ? " is-active" : "") + '" type="button" data-bp-defense-filter="' + t[0] + '">' + t[1] + '</button>'; }).join("") + '<a class="btn-ghost" href="https://search.bilibili.com/all?keyword=' + encodeURIComponent("终末地 据点防守 预警终端") + '" target="_blank" rel="noopener">更多 B 站搜索 ↗</a></div>' +
      '<div class="defense-grid">' + cards + '</div>';
  }
  var ACTIVITY_MAPS = [
    { name: "四号谷地", alias: "四号谷地", note: "矿脉源区 / 供能高地 / 谷地通道 / 采石场等区域" },
    { name: "武陵", alias: "武陵", note: "武陵城 / 景玉谷 / 旧水坝 / 应龙关等区域" },
    { name: "应龙关", alias: "应龙关", note: "应龙关及周边地图" },
    { name: "北部禁区", alias: "北部禁区", note: "北部禁区 / 重建禁区相关地图" }
  ];
  function actLoadCollected() { if (actCollected) return actCollected; try { actCollected = JSON.parse(localStorage.getItem("ef_activity_collected_v1") || "{}") || {}; } catch (e) { actCollected = {}; } return actCollected; }
  function actSaveCollected() { try { localStorage.setItem("ef_activity_collected_v1", JSON.stringify(actCollected || {})); } catch (e) {} }
  function activityGuideHTML() {
    var col = actLoadCollected();
    var maps = ACTIVITY_MAPS.map(function (m) {
      var k1 = m.alias + "|ether", k2 = m.alias + "|chest";
      var eQ = encodeURIComponent("终末地 " + m.alias + " 醚质 位置"), cQ = encodeURIComponent("终末地 " + m.alias + " 宝箱 全收集"), aQ = encodeURIComponent("终末地 " + m.alias + " 全收集 攻略");
      return '<article class="act-map-card"><div class="act-map-head"><div><span class="act-map-region">地图收集资料库</span><h3>' + esc(m.name) + '</h3><p>' + esc(m.note) + '</p></div><div class="act-map-checks"><label class="act-check' + (col[k1] ? " is-done" : "") + '"><input type="checkbox" data-act-collect="' + esc(k1) + '"' + (col[k1] ? " checked" : "") + '> 醚质已收集</label><label class="act-check' + (col[k2] ? " is-done" : "") + '"><input type="checkbox" data-act-collect="' + esc(k2) + '"' + (col[k2] ? " checked" : "") + '> 宝箱已收集</label></div></div>' +
        '<div class="act-map-links"><div class="act-link-group"><b>醚质点位</b><a class="btn-ghost" href="https://game.skland.com/map/endfield?header=0" target="_blank" rel="noopener noreferrer">官方地图 ↗</a><a class="btn-ghost" href="https://search.bilibili.com/all?keyword=' + eQ + '" target="_blank" rel="noopener noreferrer">B 站醚质攻略 ↗</a></div>' +
        '<div class="act-link-group"><b>宝箱点位</b><a class="btn-ghost" href="https://www.zmdmap.com/" target="_blank" rel="noopener noreferrer">ZMDMAP 互动地图 ↗</a><a class="btn-ghost" href="https://search.bilibili.com/all?keyword=' + cQ + '" target="_blank" rel="noopener noreferrer">B 站宝箱攻略 ↗</a></div>' +
        '<div class="act-link-group"><b>全收集</b><a class="btn-ghost" href="https://opendfieldmap.cn/" target="_blank" rel="noopener noreferrer">OpenEndfieldMap ↗</a><a class="btn-ghost" href="https://search.bilibili.com/all?keyword=' + aQ + '" target="_blank" rel="noopener noreferrer">B 站全收集搜索 ↗</a></div></div></article>';
    }).join("");
    var done = 0, total = ACTIVITY_MAPS.length * 2;
    ACTIVITY_MAPS.forEach(function (m) { if (col[m.alias + "|ether"]) done++; if (col[m.alias + "|chest"]) done++; });
    var actLive = (GUIDES_LIVE && Array.isArray(GUIDES_LIVE.activity) && GUIDES_LIVE.activity.length) ? '<div class="defense-sec"><h3 class="home-sec">B 站最新活动 / 收集攻略（多 UP 主）</h3><div class="defense-grid">' + GUIDES_LIVE.activity.slice(0, 12).map(function (x) { return '<div class="defense-card"><div class="defense-meta"><span>' + esc(x.area || "终末地") + '</span><span>' + esc(x.modeLabel || "攻略") + '</span><span>' + esc(x.date || "") + '</span></div><h4>' + esc(x.title) + '</h4><p class="defense-note">' + esc(x.note || "") + '</p><div class="defense-foot"><span>UP：' + esc(x.author) + '</span><a class="btn-ghost" href="https://www.bilibili.com/video/' + esc(x.bv) + '/" target="_blank" rel="noopener">在 Bilibili 观看 ↗</a></div></div>'; }).join("") + '</div></div>' : '';
    return '<div class="act-guide">' + actLive + '<p class="plan-note">资料库按地图收集 <b>醚质（谜质）</b> 与 <b>宝箱</b> 点位入口：可在地图工具中按资源筛选定位，也可直接看对应地图的 B 站收集攻略。当前覆盖四号谷地 / 武陵 / 应龙关 / 北部禁区；不编造点位数量，具体以地图工具与游戏内为准。</p>' +
      '<div class="act-progress"><b>我的收集打卡：' + done + ' / ' + total + '</b><span>仅保存在本机浏览器，勾选不代表游戏内真实进度</span></div>' +
      '<div class="act-map-grid">' + maps + '</div>' +
      '<p class="ark-note">地图工具：官方森空岛地图、ZMDMAP、OpenEndfieldMap；攻略搜索跳转 Bilibili。若某地图暂未收录独立点位页，可先用地图工具筛选“醚质/宝箱”查看。</p></div>';
  }
  function renderBlueprints() {
    var view = document.getElementById("view-blueprints");
    if (!view) return;
    var quick = [["all", "全部"], ["newbie", "新手先用"], ["wuling", "武陵"], ["rebuild", "重建禁区"], ["valley", "四号谷地"], ["defense", "据点防守"], ["zip", "滑索摆放"]];
    var qActive = "all";
    if (bpDefenseOnly) qActive = "defense";
    else if (bpZipOnly) qActive = "zip";
    else if (bpFilters.query) qActive = "";
    else if (bpFilters.category === "新手蓝图") qActive = "newbie";
    else if (bpFilters.category === "重建禁区阶段") qActive = "rebuild";
    else if (bpFilters.map === "武陵") qActive = "wuling";
    else if (bpFilters.map === "四号谷地") qActive = "valley";
    var ups = (function () { var cnt = {}; BLUEPRINT_LIST.forEach(function (b) { var a = b.up || b.sourceAuthor || ""; if (a) cnt[a] = (cnt[a] || 0) + 1; }); var arr = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).slice(0, 12); return arr.length ? arr : ["魔法ZC目录", "流星飞", "萧然Q"]; })();
    var headHtml = '<div class="inv-head"><h2>攻略</h2><span class="arch-en">GUIDES</span></div>' +
      '<div class="guide-tabs" role="tablist" aria-label="攻略分类"><button class="btn-ghost' + (bpGuideTab === "blueprint" ? " is-active" : "") + '" type="button" role="tab" aria-selected="' + (bpGuideTab === "blueprint" ? "true" : "false") + '" data-bp-guide-tab="blueprint">蓝图攻略</button><button class="btn-ghost' + (bpGuideTab === "activity" ? " is-active" : "") + '" type="button" role="tab" aria-selected="' + (bpGuideTab === "activity" ? "true" : "false") + '" data-bp-guide-tab="activity">活动攻略 · 醚质 &amp; 宝箱</button></div>';
    if (bpGuideTab === "activity") { view.innerHTML = headHtml + activityGuideHTML(); return; }
    headHtml += '<div class="bp-quick-row"><span class="bp-quick-label">我想找：</span>' + quick.map(function (q) { return '<button class="bp-quick-btn' + (q[0] === qActive ? " is-active" : "") + '" type="button" data-bp-quick="' + q[0] + '">' + q[1] + '</button>'; }).join("") + '</div>';
    if (bpDefenseOnly) {
      view.innerHTML = headHtml + '<div id="bp-defense-guide" class="defense-sec">' + defenseGuideHTML() + '</div>';
      return;
    }
    if (bpZipOnly) {
      view.innerHTML = headHtml + '<div id="bp-zip-guide">' + zipGuideHTML() + '</div>';
      return;
    }
    view.innerHTML = headHtml +
      '<div class="bp-guide"><b>蓝图怎么用？记住 3 步</b><ol><li><b>选蓝图</b>：先点下面的「新手先用 / 武陵 / 重建禁区」快捷筛选，或按地图找。</li><li><b>复制蓝图码</b>：点击蓝色码块一键复制完整分享码（不用手动选中，别带多余空格）。</li><li><b>游戏内导入</b>：游戏里打开基建蓝图 → 粘贴分享码 → 按原视频摆放；不确定就看原视频或「查看详情」。</li></ol></div>' +
      '<details class="bp-adv"><summary>更多筛选 / 搜索 / 表格视图（高级）</summary><div class="bp-toolbar">' +
        '<div class="bp-seg" role="group" aria-label="视图切换">' +
          '<button class="bp-view-btn' + (bpView === "card" ? " is-active" : "") + '" type="button" data-bp-view="card" aria-pressed="' + (bpView === "card" ? "true" : "false") + '">卡片视图</button>' +
          '<button class="bp-view-btn' + (bpView === "table" ? " is-active" : "") + '" type="button" data-bp-view="table" aria-pressed="' + (bpView === "table" ? "true" : "false") + '">表格视图</button>' +
        '</div>' +
        bpSelectOptions("bp-filter-category", "全部分类", BLUEPRINT_CATEGORIES, bpFilters.category) +
        bpSelectOptions("bp-filter-map", "全部地图", bpUnique("map"), bpFilters.map) +
        bpSelectOptions("bp-filter-version", "全部版本", bpUnique("version"), bpFilters.version) +
        bpSelectOptions("bp-filter-author", "全部作者", bpUnique("sourceAuthor"), bpFilters.author) +
        bpSelectOptions("bp-filter-status", "全部核验状态", ["pending", "partial", "complete"], bpFilters.status) +
        '<input id="bp-search" class="bp-search" type="search" placeholder="搜索标题 / 作者 / 蓝图码 / 简介…" aria-label="搜索蓝图" value="' + esc(bpFilters.query) + '">' +
        '<select id="bp-sort" data-bp-sort><option value="hot"' + (bpSort === "hot" ? " selected" : "") + '>按热度排序</option><option value="content"' + (bpSort === "content" ? " selected" : "") + '>按内容/地区排序</option><option value="latest"' + (bpSort === "latest" ? " selected" : "") + '>按最新排序</option></select>' +
        '<button class="btn-ghost" type="button" data-bp-live-refresh="1">实时刷新蓝图</button><button class="btn-ghost" type="button" data-bp-share="1">一图流分享</button><button class="btn-ghost" type="button" data-bp-scan="1">识图 / 以图找布局</button><span id="bp-count" class="bp-count"></span>' +
      '</div></details>' +
      '<div id="bp-content"></div>' +
      '<div id="bp-follow-panel" class="bp-follow-panel"></div>';
    renderBlueprintsList();
    renderFollow();
    try { refreshBlueprintsLive(false); } catch (e) {}
    try { refreshGuidesLive(false); } catch (e) {}
  }
  var bpScanWorker = null, bpScanBusy = false;
  function bpScanCodesFromText(text) {
    var raw = String(text || "").replace(/[Oo]/g, function (m, i) { return m; });
    var normalized = String(text || "").toUpperCase().replace(/EFO01/g, "EF01").replace(/[ \t\r\n]+/g, " ");
    var out = []; var re = /EF(?:O01|01)[0-9A-Z]{15,17}/g; var m;
    while ((m = re.exec(normalized))) {
      var c = m[0].replace(/^EF[O0]01/, "EF01");
      if (out.indexOf(c) < 0) out.push(c);
    }
    if (!out.length) {
      // 去掉空白后再试一次，处理 OCR 在字符间插空格
      var compact = normalized.replace(/[^A-Z0-9]/g, "");
      var re2 = /EF(?:O01|01)[0-9A-Z]{15,17}/g;
      while ((m = re2.exec(compact))) { var c2 = m[0].replace(/^EF[O0]01/, "EF01"); if (out.indexOf(c2) < 0) out.push(c2); }
    }
    return out;
  }
  function bpEditDist(a, b) {
    a = String(a || ""); b = String(b || ""); var m = a.length, n = b.length; if (Math.abs(m - n) > 3) return 99;
    var prev = []; for (var j = 0; j <= n; j++) prev[j] = j;
    for (var i = 1; i <= m; i++) { var cur = [i]; for (var j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
    return prev[n];
  }
  function bpFindByCode(code) {
    var lc = String(code || "").toLowerCase(); var best = null, bestD = 3;
    for (var i = 0; i < BLUEPRINT_LIST.length; i++) {
      var b = BLUEPRINT_LIST[i]; var codes = (b.blueprintCodes && b.blueprintCodes.length) ? b.blueprintCodes : (b.shareCodes || []);
      for (var j = 0; j < codes.length; j++) {
        var cand = String(codes[j]).toLowerCase(); if (cand === lc) return { bp: b, code: codes[j], fuzzy: false };
        var d = bpEditDist(cand, lc); if (d < bestD) { bestD = d; best = { bp: b, code: codes[j], fuzzy: true, dist: d }; }
      }
    }
    return best && bestD <= 2 ? best : null;
  }
  function bpScanModal() {
    var m = document.getElementById("bp-scan-modal");
    if (!m) { m = document.createElement("div"); m.id = "bp-scan-modal"; m.className = "modal"; document.body.appendChild(m); }
    m.innerHTML = '<div class="modal-box bp-scan-box"><button class="modal-close" type="button" data-bp-scan-close="1">关闭</button><h3>识图找蓝图 / 以图找布局</h3><p class="plan-note">上传、拖拽或 Ctrl+V 粘贴截图：本地 OCR 识别 EF01/EFO01 蓝图码，同时用图像相似度匹配蓝图库参考图。图片不会上传服务器，不消耗后端额度。</p>' +
      '<div class="bp-scan-actions"><label class="btn-ghost ark-file">选择图片<input type="file" accept="image/*" data-bp-scan-file="1"></label><button class="btn-ghost" type="button" data-bp-scan-run="1">重新识别</button><span class="ark-muted" data-bp-scan-status>请选择截图，或直接粘贴图片</span></div>' +
      '<div class="bp-scan-drop" data-bp-scan-drop="1"><img id="bp-scan-preview" alt="待识别蓝图截图预览"><span>拖拽图片到此处，或 Ctrl+V 粘贴截图</span></div><div id="bp-layout-result" class="bp-scan-result"></div><div id="bp-scan-result" class="bp-scan-result"></div>' +
      '<p class="ark-note">仅识别截图中的蓝图分享码；布局识别暂未开放。识别后请核对蓝图码，必要时可手动复制修改。</p></div>';
    m.hidden = false;
  }
  function bpScanPreprocess(img) {
    var maxW = 1800, scale = Math.min(1, maxW / Math.max(1, img.naturalWidth || img.width || 1));
    var w = Math.max(1, Math.round((img.naturalWidth || img.width || 1) * scale)), h = Math.max(1, Math.round((img.naturalHeight || img.height || 1) * scale));
    var c = document.createElement("canvas"); c.width = w; c.height = h; var ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
    try {
      var d = ctx.getImageData(0, 0, w, h), p = d.data;
      for (var i = 0; i < p.length; i += 4) { var g = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; g = Math.max(0, Math.min(255, (g - 128) * 1.35 + 128)); p[i] = p[i + 1] = p[i + 2] = g; }
      ctx.putImageData(d, 0, 0);
    } catch (e) {}
    return c;
  }
  function bpLayoutLoadRefs() {
    if (window.__BP_LAYOUT_REFS__) return Promise.resolve(window.__BP_LAYOUT_REFS__);
    return new Promise(function (resolve, reject) {
      var sc = document.createElement("script"); sc.charset = "utf-8"; sc.src = window.__EF_DATA_URL__ ? window.__EF_DATA_URL__("blueprint-layout-data.js") : "blueprint-layout-data.js?v=20270101a";
      sc.onload = function () { resolve(window.__BP_LAYOUT_REFS__ || { refs: [] }); };
      sc.onerror = function () { reject(new Error("参考图数据加载失败")); };
      document.body.appendChild(sc);
    });
  }
  function bpRawCanvas(img) {
    var maxW = 480, scale = Math.min(1, maxW / Math.max(1, img.naturalWidth || img.width || 1));
    var w = Math.max(1, Math.round((img.naturalWidth || img.width || 1) * scale)), h = Math.max(1, Math.round((img.naturalHeight || img.height || 1) * scale));
    var c = document.createElement("canvas"); c.width = w; c.height = h; var ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h); return c;
  }
  function bpAhashFromCanvas(c) {
    var t = document.createElement("canvas"); t.width = 16; t.height = 16; var x = t.getContext("2d"); x.drawImage(c, 0, 0, 16, 16);
    var d = x.getImageData(0, 0, 16, 16).data; var vals = [];
    for (var i = 0; i < d.length; i += 4) vals.push(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    var avg = vals.reduce(function (a, b) { return a + b; }, 0) / vals.length;
    return vals.map(function (v) { return v >= avg ? "1" : "0"; }).join("");
  }
  function bpHashDist(a, b) { var d = 0; for (var i = 0; i < 256; i++) if (a[i] !== b[i]) d++; return d; }
  function bpLayoutMatch(imgEl) {
    var box = document.getElementById("bp-layout-result"); if (!box) return;
    box.innerHTML = '<div class="ark-card">正在匹配蓝图库布局参考图…</div>';
    bpLayoutLoadRefs().then(function (data) {
      var refs = (data && data.refs) || []; if (!refs.length) { box.innerHTML = '<div class="ark-card">暂无布局参考图（网上参考图还在收集中）</div>'; return; }
      var hash = bpAhashFromCanvas(bpRawCanvas(imgEl)); var ranked = refs.map(function (r) { var d = bpHashDist(hash, r.hash); return { r: r, score: Math.max(0, Math.round((1 - d / 256) * 100)) }; }).sort(function (a, b) { return b.score - a.score; });
      var bestByBv = {}, out = [];
      ranked.forEach(function (x) { var k = x.r.bv; if (!bestByBv[k] && out.length < 6) { bestByBv[k] = 1; out.push(x); } });
      out = out.filter(function (x) { return x.score >= 45; }).slice(0, 4);
      if (!out.length) { box.innerHTML = '<div class="ark-card">未找到足够相似的蓝图库布局参考图；可能该蓝图暂无参考帧，或截图角度/缩放差异较大。</div>'; return; }
      box.innerHTML = '<div class="bp-scan-layout-title">可能布局匹配（仅供参考，请人工确认）</div>' + out.map(function (x) {
        var r = x.r; var bp = (BLUEPRINT_LIST || []).filter(function (b) { return b.bvId === r.bv; })[0] || {};
        return '<div class="ark-card bp-layout-hit"><div class="bp-layout-hit-head"><img loading="lazy" src="' + esc(r.image) + '" alt="布局参考图"><div><b>' + esc(bp.title || r.title || "蓝图视频") + '</b><span class="ark-muted">匹配度 ' + x.score + '% · ' + esc(bp.region || r.region || "") + ' · ' + esc(bp.output || r.output || "") + '</span><div class="ark-toolbar"><a class="btn-ghost" href="https://www.bilibili.com/video/' + esc(r.bv) + '/" target="_blank" rel="noopener noreferrer">查看原视频 ↗</a>' + (bp.id ? '<button class="btn-ghost" type="button" data-bp-open-btn="' + esc(bp.id) + '">查看蓝图详情</button>' : '') + '</div></div></div></div>';
      }).join("");
    }).catch(function (e) { box.innerHTML = '<div class="ark-card">布局匹配失败：' + esc(e.message || e) + '</div>'; });
  }
  function bpScanSetStatus(t) { var e = document.querySelector("[data-bp-scan-status]"); if (e) e.textContent = t; }
  function bpScanShowResult(codes, rawText, err) {
    var box = document.getElementById("bp-scan-result"); if (!box) return;
    if (err) { box.innerHTML = '<div class="ark-card">识图失败：' + esc(err) + '。请换一张更清晰的截图，或查看原视频手动复制蓝图码。</div>'; return; }
    if (!codes.length) { box.innerHTML = '<div class="ark-card">未识别到蓝图码（EF01 / EFO01 开头）。请确认截图包含完整蓝图码，或放大后重试。</div>' + (rawText ? '<details><summary>查看 OCR 原始文本</summary><pre class="bp-scan-raw">' + esc(String(rawText).slice(0, 1200)) + '</pre></details>' : ''); return; }
    var html = codes.map(function (c) {
      var hit = bpFindByCode(c); var canonical = hit ? hit.code : c; var b = hit && hit.bp;
      return '<div class="ark-card bp-scan-hit"><div class="bp-scan-code"><button class="hc-stat" type="button" data-bp-copy="' + esc(canonical) + '">' + esc(canonical) + ' ⧉</button><span class="ark-muted">' + (hit ? "已匹配本站蓝图" : "本站暂未收录，仍可复制") + '</span></div>' + (b ? '<div class="bp-meta"><b>' + esc(b.title || b.label || "") + '</b> · ' + esc(b.region || b.map || "") + ' · ' + esc(b.output || "") + ' · UP ' + esc(b.up || b.sourceAuthor || "") + '</div><div class="ark-toolbar"><a class="btn-ghost" href="' + esc(b.videoUrl || b.sourceUrl || "#") + '" target="_blank" rel="noopener noreferrer">查看原视频 ↗</a><button class="btn-ghost" type="button" data-bp-open-btn="' + esc(b.id) + '">查看详情</button></div>' : '') + '</div>';
    }).join("");
    box.innerHTML = html + (rawText ? '<details><summary>查看 OCR 原始文本</summary><pre class="bp-scan-raw">' + esc(String(rawText).slice(0, 1200)) + '</pre></details>' : '');
  }
  function bpScanRun(file) {
    if (!file) return;
    var preview = document.getElementById("bp-scan-preview");
    var reader = new FileReader();
    reader.onload = function () {
      if (preview) { preview.src = reader.result; preview.style.display = "block"; preview.onload = function () { bpScanRecognize(preview); }; }
    };
    reader.readAsDataURL(file);
  }
  function bpScanRecognize(imgEl) {
    if (bpScanBusy) return; bpScanBusy = true;
    try { bpLayoutMatch(imgEl); } catch (e) {}
    var box = document.getElementById("bp-scan-result"); if (box) box.innerHTML = '<div class="ark-card">正在本地识别蓝图码…首次使用需加载 OCR 模型（约 7MB）</div>';
    bpScanSetStatus("正在本地识别，首次加载模型可能需要几秒…");
    function run() {
      if (!window.Tesseract || typeof Tesseract.createWorker !== "function") {
        var sc = document.createElement("script"); sc.charset = "utf-8"; sc.src = "vendor/tesseract/tesseract.min.js"; sc.onload = function () { run(); }; sc.onerror = function () { bpScanBusy = false; bpScanShowResult([], "", "OCR 引擎加载失败"); }; document.body.appendChild(sc); return;
      }
      var canvas = bpScanPreprocess(imgEl);
      function getWorker() {
        if (bpScanWorker) return Promise.resolve(bpScanWorker);
        var base = new URL("vendor/tesseract/", location.href).href;
        return Tesseract.createWorker("eng", 1, {
          workerPath: base + "worker.min.js",
          corePath: base + "core/tesseract-core-simd-lstm.wasm.js",
          langPath: base + "lang",
          workerBlobURL: false,
          logger: function (m) { if (m && m.status === "recognizing text") bpScanSetStatus("识别中 " + Math.round((m.progress || 0) * 100) + "%"); }
        }).then(function (w) { bpScanWorker = w; return w; });
      }
      getWorker().then(function (w) { return w.recognize(canvas); }).then(function (res) {
        bpScanBusy = false; var text = (res && res.data && res.data.text) || "";
        var codes = bpScanCodesFromText(text); bpScanSetStatus(codes.length ? "识别到 " + codes.length + " 个蓝图码" : "未识别到蓝图码"); bpScanShowResult(codes, text, "");
      }).catch(function (e) { bpScanBusy = false; bpScanShowResult([], "", (e && e.message) || "识别失败"); });
    }
    run();
  }
  function renderBlueprintsList() {
    var box = document.getElementById("bp-content");
    if (!box) return;
    var list = bpFiltered();
    var countEl = document.getElementById("bp-count");
    if (countEl) countEl.textContent = "共 " + list.length + " 条已核对蓝图";
    if (!list.length) {
      var msg = bpFilters.category === "新手开荒"
        ? "新手蓝图待核对：暂无已核对的公开新手视频（整理中）。"
        : "暂无收录（整理中）；后续仅展示人工核对过的公开蓝图。产能待确认 / 占地待确认 / 设备数量待确认。";
      box.innerHTML = '<p class="bp-empty">' + esc(msg) + '</p>';
      return;
    }
    var regionHtml = bpRegionGroupsHTML(list);
    if (bpView === "table") {
      box.innerHTML = regionHtml + '<div class="bp-table-wrap"><table class="bp-table"><thead><tr>' +
        '<th>标题</th><th>UP 主</th><th>分类</th><th>地图</th><th>版本</th><th>核验状态</th><th>操作</th></tr></thead><tbody>' +
        list.map(function (b) {
          var st = bpStatus(b.verifyStatus);
          var tCodes = (b.blueprintCodes && b.blueprintCodes.length) ? b.blueprintCodes : (b.shareCodes || []);
          var tUrl = b.videoUrl || b.sourceUrl || ("https://www.bilibili.com/video/" + (b.bvId || ""));
          return '<tr data-bp-open="' + esc(b.id) + '"><td>' + esc(b.title || b.name || "") + '</td><td>' + esc(b.up || b.sourceAuthor || "") + '</td>' +
            '<td>' + esc(b.category || "") + '</td><td>' + esc(b.map || b.mapType || "—") + ' / ' + esc(b.region || "—") + ' / ' + esc(b.output || b.blueprintType || "—") + '</td><td>' + esc(b.version || "latest") +
            '</td><td><span class="bp-tag status-' + st.cls + '">' + esc(st.label) + '</span>' + (tCodes.length ? '<br>' + tCodes.slice(0, 2).map(function (c) { return '<button class="hc-stat" type="button" data-bp-copy="' + esc(c) + '">' + esc(c) + '</button>'; }).join(" ") : ' 码在简介/评论区') + '</td>' +
            '<td><a class="btn-ghost" data-bp-video="1" href="' + esc(tUrl) + '" target="_blank" rel="noopener noreferrer">查看原视频</a> ' +
            '<button class="btn-ghost" type="button" data-bp-open-btn="' + esc(b.id) + '">详情</button> ' +
            '<button class="btn-ghost" type="button" data-bp-export="' + esc(b.id) + '">导出 JSON</button></td></tr>';
        }).join("") + '</tbody></table></div>';
      return;
    }
    box.innerHTML = regionHtml + '<div class="bp-grid">' + list.map(function (b) {
      var codes = (b.blueprintCodes && b.blueprintCodes.length) ? b.blueprintCodes : (b.shareCodes || []);
      var items = (b.items && b.items.length) ? b.items : codes.map(function (c) { return { label: "", code: c, beginner: false }; });
      var videoUrl = b.videoUrl || b.sourceUrl || ("https://www.bilibili.com/video/" + (b.bvId || ""));
      var codeHtml = items.length
        ? '<div class="bp-code-list">' + items.map(function (it) {
            return '<div class="bp-code-item">' + (it.beginner ? '<span class="bp-tag beginner">新手</span> ' : '') +
              (it.label ? '<span class="bp-code-label">' + esc(it.label) + '</span> ' : '') +
              '<button class="hc-stat" type="button" data-bp-copy="' + esc(it.code) + '" data-beginner="' + (it.beginner ? "1" : "0") + '" title="点击复制蓝图码">' + esc(it.code) + ' ⧉</button></div>';
          }).join("") + '</div>'
        : '<p class="bp-note"><span class="r-tbd">码在简介/评论区</span></p>';
      return '<article class="bp-card" data-bp-open="' + esc(b.id) + '" data-bp-map="' + esc(b.map || b.mapType || "") + '" data-bp-region="' + esc(b.region || "") + '" data-bp-beginner="' + (b.beginner ? "1" : "0") + '" tabindex="0" role="button" aria-label="查看蓝图详情：' + esc(b.label || b.title || b.name || "") + '">' +
        '<div class="bp-card-top"><h3>' + esc(b.label || b.title || b.name || "") + '</h3><span class="bp-version">v' + esc(b.version || "latest") + '</span></div>' +
        '<div class="bp-meta"><span class="bp-src">' + esc(b.title || "") + '</span></div>' +
        '<div class="bp-meta">UP 主：<b>' + esc(b.up || b.sourceAuthor || "") + '</b> · 地图：' + esc(b.map || b.mapType || "—") + ' · 地区：' + esc(b.region || "—") + '</div>' +
        '<div class="bp-meta">产物：' + esc(b.output || b.blueprintType || "—") + (b.sourceDate ? ' · ' + esc(b.sourceDate) : '') + '</div>' + bpTags(b) +
        codeHtml +
        '<p class="bp-note">' + esc(b.notes || b.sourceSummary || "") + '</p>' +
        '<div class="bp-actions">' +
        '<a class="btn-ghost" data-bp-video="1" href="' + esc(videoUrl) + '" target="_blank" rel="noopener noreferrer">查看原视频</a>' +
        '<button class="btn-ghost" type="button" data-bp-open-btn="' + esc(b.id) + '">查看详情</button>' +
        '<button class="btn-ghost" type="button" data-bp-export="' + esc(b.id) + '">导出 JSON</button></div>' +
        '</article>';
    }).join("") + '</div>';
  }
  function findBlueprint(id) {
    return BLUEPRINT_LIST.filter(function (b) { return b.id === id; })[0] || null;
  }
  function openBlueprintModal(id) {
    var b = findBlueprint(id);
    if (!b) return;
    var m = document.getElementById("blueprint-modal");
    if (!m) return;
    var st = bpStatus(b.verifyStatus);
    var codes = (b.shareCodes && b.shareCodes.length) ? b.shareCodes.map(function (c) { return '<span class="hc-stat">' + esc(c) + '</span>'; }).join("") : '<span class="plan-note">蓝图码待确认</span>';
    var imgs = (b.images && b.images.length) ? b.images.map(function (im) {
      return '<figure class="bp-image"><img src="' + esc(im.url || "") + '" alt="布局图" loading="lazy"><figcaption>来源：' +
        (im.sourceUrl ? '<a href="' + esc(im.sourceUrl) + '" target="_blank" rel="noopener noreferrer">原视频</a>' : "待确认") +
        ' · 时间点：' + esc(im.time || "待确认") + '</figcaption></figure>';
    }).join("") : '<p class="plan-note">原文未提供独立布局图</p>';
    var checks = (b.pendingChecks || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join("");
    m.innerHTML = '<div class="modal-box bp-modal-box">' +
      '<button class="modal-close" type="button" data-close="blueprint-modal">关闭</button>' +
      '<h3 id="blueprint-title">' + esc(b.title || b.name || "") + '</h3>' +
      bpTags(b) +
      '<div class="bp-detail-meta">UP 主：' + esc(b.sourceAuthor || "待确认") + ' · 平台：' + esc(b.sourcePlatform || "待确认") +
        ' · 地图：' + esc(b.mapType || "待确认") + ' · 蓝图类型：' + esc(b.blueprintType || "待确认") +
        ' · 版本：当前' + ' · 核验：' + esc(st.label) + '</div>' +
      '<div class="bp-sec">全部蓝图码</div><div class="hc-stats">' + codes + '</div>' +
      '<div class="bp-sec">对应布局图</div>' + imgs +
      '<div class="bp-sec">来源简介</div><p class="bp-note">' + esc(b.sourceSummary || "原文简介待确认") + '</p>' +
      '<div class="bp-sec">整理说明</div><p class="bp-note">' + esc(b.pageNote || "待确认") + '</p>' +
      '<div class="bp-sec">待确认项</div><ul class="plan-note">' + (checks || "<li>待确认</li>") + '</ul>' +
      '<div class="bp-sec">来源视频</div><p class="bp-source"><a href="' + esc(b.sourceUrl || "#") + '" target="_blank" rel="noopener noreferrer">' + esc(b.sourceUrl || "链接待确认") + '</a></p>' +
      '<div class="bp-sec">产能 / 占地 / 设备 / 热度</div><p class="bp-note">产能：' + esc(b.capacity || "产能待确认") +
        ' · 占地：' + esc(b.footprint || "待确认") + ' · 设备数量：' + esc(b.devices || "待确认") + ' · ' + esc(hotText(b.hot)) + '</p>' +
      '<div class="bp-actions"><button class="btn-ghost" type="button" data-bp-export="' + esc(b.id) + '">导出 JSON</button></div>' +
      '</div>';
    m.hidden = false;
  }
  function exportBlueprintJson(id) {
    var b = findBlueprint(id);
    if (!b) return;
    try {
      var blob = new Blob([JSON.stringify(b, null, 2)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = b.id + "-blueprint.json"; a.style.display = "none";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    } catch (e) {}
    showToast("已导出蓝图 JSON（" + b.id + "-blueprint.json）");
  }

  /* ---------- 蓝图关注（view-follow）---------- */
  var FOLLOW_AUTHORS_DEFAULT = ["萧然 Q", "魔法 Zc 目录", "MR 流星飞", "曳光 UwU", "梦轩 dada", "Bio-Hazard", "金乌___", "良木", "粉红布丁", "倒不如黄粱一梦"];
  var FOLLOW_CATEGORIES = ["新手开荒", "武陵完整体", "四号谷地完整体", "重建禁区", "模块单品", "优化衍生"];
  var followTab = "candidate";
  var FOLLOW_STORE_KEY = "ef_follow_authors";
  var CAND_STORE_KEY = "ef_blueprint_candidates";
  var followAuthors = null;
  var followCandidates = null;
  var followLoaded = false;
  var followFilters = { author: "all", category: "all", query: "", sort: "latest" };
  function followNum(v) { return (typeof v === "number" && isFinite(v) && v >= 0) ? v : null; }
  function followClassify(c) {
    var t = String((c.title || "") + " " + (c.summary || c.description || "")).toLowerCase();
    if (/优化|补丁|衍生/.test(t)) return "优化衍生";
    if (/重建禁区/.test(t)) return "重建禁区";
    if (/武陵/.test(t) && /完整体|毕业基建|终盘/.test(t)) return "武陵完整体";
    if (/四号谷地|谷地/.test(t) && /完整体|毕业基建|终盘/.test(t)) return "四号谷地完整体";
    if (/新手|开荒|前期|入门/.test(t)) return "新手开荒";
    if (/单品|模块/.test(t)) return "模块单品";
    if (/历史|旧版|1\.6/.test(t)) return "历史版本";
    return c.category || "模块单品";
  }
  function normalizeCandidate(c, i) {
    c = c || {};
    var hot = c.hot && typeof c.hot === "object" ? c.hot : {};
    var play = followNum(c.play != null ? c.play : hot.play);
    var like = followNum(c.like != null ? c.like : hot.like);
    var favorite = followNum(c.favorite != null ? c.favorite : hot.favorite);
    var codes = Array.isArray(c.shareCodes) ? c.shareCodes.filter(Boolean) : [];
    if (!codes.length && c.code) codes = [c.code];
    return {
      id: c.id || ("cand-" + i),
      title: c.title || "",
      author: c.author || c.up || c.owner || "",
      platform: c.platform || "B站",
      url: c.url || c.sourceUrl || "",
      pubdate: c.pubdate || c.publishTime || c.pubDate || "",
      play: play, like: like, favorite: favorite,
      cover: c.cover || c.pic || "",
      summary: c.summary || c.description || c.desc || "",
      shareCodes: codes,
      category: c.category || followClassify(c),
      hot: { play: play, like: like, favorite: favorite },
      state: c.state || (c.verifyStatus === "rejected" ? "excluded" : "candidate"),
      verifyStatus: c.verifyStatus || "pending",
      rejectionReason: c.rejectionReason || "",
      reviewDecision: c.reviewDecision || "",
      pendingChecks: Array.isArray(c.pendingChecks) ? c.pendingChecks : [],
      sourceNote: c.sourceNote || "",
      attribution: c.attribution || ""
    };
  }
  function ensureFollowStore() {
    if (followLoaded) return;
    var authors = null, cands = null;
    try { authors = JSON.parse(localStorage.getItem(FOLLOW_STORE_KEY) || "null"); } catch (e) {}
    try { cands = JSON.parse(localStorage.getItem(CAND_STORE_KEY) || "null"); } catch (e) {}
    var oldDefault = ["萧然 Q","魔法 Zc 目录","MR 流星飞","曳光 UwU","梦轩 dada","Bio-Hazard","金乌___","良木","粉红布丁","倒不如黄粱一梦"];
    if (Array.isArray(authors) && authors.length && authors.slice().sort().join("|") === oldDefault.slice().sort().join("|")) authors = [];
    followAuthors = Array.isArray(authors) ? authors : [];
    followCandidates = Array.isArray(cands) ? cands.map(normalizeCandidate) : [];
    followLoaded = true;
  }
  function followSuggestedAuthors(q) {
    var names = {};
    followAuthors.forEach(function (a) { names[a] = 1; });
    (followCandidates || []).forEach(function (c) { if (c.author) names[c.author] = 1; });
    (typeof BLUEPRINT_LIST !== "undefined" ? BLUEPRINT_LIST : []).forEach(function (b) { var a = b.up || b.sourceAuthor; if (a) names[a] = 1; });
    ["萧然 Q","魔法 Zc 目录","MR 流星飞","Bio-Hazard","金乌___","夏后曦和"].forEach(function (a) { names[a] = 1; });
    var list = Object.keys(names);
    var kw = String(q || "").trim().toLowerCase();
    if (kw) list = list.filter(function (a) { return a.toLowerCase().indexOf(kw) >= 0; });
    return list.slice(0, 12);
  }
  function saveFollowAuthors() { try { localStorage.setItem(FOLLOW_STORE_KEY, JSON.stringify(followAuthors)); } catch (e) {} }
  function saveFollowCandidates() { try { localStorage.setItem(CAND_STORE_KEY, JSON.stringify(followCandidates)); } catch (e) {} }
  function followScore(c) { return (c.play || 0) + (c.like || 0) * 10 + (c.favorite || 0) * 20; }
  function followHasHeat(c) { return c.play != null || c.like != null || c.favorite != null; }
  function followHotText(c) {
    if (!followHasHeat(c)) return "热度待确认";
    return "播放 " + (c.play == null ? "待确认" : c.play) + " / 点赞 " + (c.like == null ? "待确认" : c.like) +
      " / 收藏 " + (c.favorite == null ? "待确认" : c.favorite) + " · score " + followScore(c);
  }
  function followFiltered() {
    var q = (followFilters.query || "").trim().toLowerCase();
    var list = followCandidates.filter(function (c) {
      if (followFilters.author !== "all" && c.author !== followFilters.author) return false;
      if (followFilters.category !== "all" && c.category !== followFilters.category) return false;
      if (q && (c.title + " " + c.author + " " + c.summary + " " + (c.shareCodes || []).join(" ")).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var val = function (c, k) { var v = k === "score" ? (followHasHeat(c) ? followScore(c) : null) : c[k]; return v == null ? -1 : v; };
    if (followFilters.sort === "latest") list.sort(function (a, b) { return String(b.pubdate || "").localeCompare(String(a.pubdate || "")); });
    else if (followFilters.sort === "score") list.sort(function (a, b) { return val(b, "score") - val(a, "score"); });
    else list.sort(function (a, b) { return val(b, followFilters.sort) - val(a, followFilters.sort); });
    return list;
  }
  function followCardHTML(c, section) {
    var codes = (c.shareCodes && c.shareCodes.length) ? c.shareCodes.map(function (x) { return '<span class="follow-code">' + esc(x) + '</span>'; }).join("") : '<span class="plan-note">蓝图码待确认</span>';
    var cover = c.cover ? '<img src="' + esc(c.cover) + '" alt="封面" loading="lazy">' : "封面待确认";
    var link = c.url ? '<a class="btn-ghost" href="' + esc(c.url) + '" target="_blank" rel="noopener noreferrer" data-follow-open="' + esc(c.id) + '">打开原文</a>' : '<button class="btn-ghost" type="button" disabled>链接待确认</button>';
    var btns = "";
    if (section === "candidate") btns = '<button class="btn-ghost" type="button" data-follow-state="check" data-follow-id="' + esc(c.id) + '">标记核对</button>' +
      '<button class="btn-ghost" type="button" data-follow-state="exclude" data-follow-id="' + esc(c.id) + '">排除</button>';
    else if (section === "checked") btns = '<button class="btn-ghost" type="button" data-follow-state="candidate" data-follow-id="' + esc(c.id) + '">退回候选</button>' +
      '<button class="btn-ghost" type="button" data-follow-state="exclude" data-follow-id="' + esc(c.id) + '">排除</button>';
    else btns = '<button class="btn-ghost" type="button" data-follow-state="candidate" data-follow-id="' + esc(c.id) + '">恢复候选</button>';
    return '<article class="follow-card" data-follow-card="' + esc(c.id) + '" data-follow-cat="' + esc(c.category || "") + '">' +
      '<div class="follow-cover">' + cover + '</div>' +
      '<div class="follow-body">' +
        '<h3 class="follow-title">' + esc(c.title || "标题待确认") + '</h3>' +
        '<div class="follow-meta"><span>UP 主：' + esc(c.author || "待确认") + '</span><span>平台：' + esc(c.platform || "B站") + '</span>' +
          '<span>发布时间：' + esc(c.pubdate || "待确认") + '</span><span>分类：' + esc(c.category || "待确认") + '</span>' +
          '<span>核验：' + esc(c.verifyStatus || "pending") + '</span>' +
          (c.attribution ? '<span>' + esc(c.attribution) + '</span>' : "") +
          (c.rejectionReason ? '<span>排除原因：' + esc(c.rejectionReason) + '</span>' : "") + '</div>' +
        '<div class="follow-codes">' + codes + '</div>' +
        '<p class="bp-note">' + esc(c.summary || "简介待确认") + '</p>' +
        '<div class="follow-hot">' + esc(followHotText(c)) + '</div>' +
      '</div>' +
      '<div class="follow-actions">' + link + btns + '</div>' +
      '</article>';
  }
  function renderFollow() {
    var view = document.getElementById("bp-follow-panel") || document.getElementById("view-follow");
    if (!view) return;
    ensureFollowStore();
    view.innerHTML = '<div class="inv-head"><h2>蓝图关注</h2><span class="arch-en">BLUEPRINT FOLLOW</span></div>' +
      '<p class="plan-note">按 UP 主关注蓝图更新：点作者名筛选；候选可标记核对或排除，在下方切换「候选 / 已核对 / 已排除」查看。筛选、排序和导入候选收在「更多筛选」里，平时不占版面。</p>' +
      '<div class="follow-box">' +
        '<div class="bp-sec">关注作者</div>' +
        '<div class="follow-authors">' + (followAuthors.length ? followAuthors.map(function (a) {
          return '<span class="follow-author' + (followFilters.author === a ? " is-active" : "") + '">' +
            '<button class="follow-author-btn" type="button" data-follow-author="' + esc(a) + '">' + esc(a) + '</button>' +
            '<button class="follow-author-x" type="button" data-follow-remove="' + esc(a) + '" title="取消关注">×</button></span>';
        }).join("") : '<span class="plan-note">还没有关注 UP 主。在下方输入或点选 UP 主名称添加。</span>') + '</div>' +
        '<div class="follow-add"><input id="follow-input" type="text" autocomplete="off" placeholder="输入 UP 主名称添加关注" aria-label="添加关注作者" style="flex:1 1 160px;min-width:0;background:#0E1012;border:1px solid var(--line-strong);color:var(--text);font:12px var(--mono);padding:6px 8px">' +
          '<button class="btn-ghost" type="button" data-follow-action="add-author">添加关注</button></div><div id="follow-suggest" class="follow-suggest" hidden></div>' +
      '</div>' +
      '<div class="follow-tabs" role="tablist" aria-label="蓝图关注状态">' +
        '<button class="follow-tab-btn' + (followTab === "candidate" ? " is-active" : "") + '" type="button" data-follow-tab="candidate">候选 <span data-follow-count="candidate">0</span></button>' +
        '<button class="follow-tab-btn' + (followTab === "checked" ? " is-active" : "") + '" type="button" data-follow-tab="checked">已核对 <span data-follow-count="checked">0</span></button>' +
        '<button class="follow-tab-btn' + (followTab === "excluded" ? " is-active" : "") + '" type="button" data-follow-tab="excluded">已排除 <span data-follow-count="excluded">0</span></button>' +
        '<button class="follow-tab-btn' + (followTab === "all" ? " is-active" : "") + '" type="button" data-follow-tab="all">全部 <span data-follow-count="all">0</span></button>' +
        '<span id="follow-count" class="follow-count"></span>' +
      '</div>' +
      '<details class="follow-adv"><summary>更多筛选 / 搜索 / 排序 / 导入候选（高级）</summary><div class="follow-toolbar">' +
        '<select id="follow-filter-author" aria-label="作者筛选"><option value="all">全部作者</option>' + (function () { var seen = {}, arr = []; followAuthors.concat(followCandidates.map(function (c) { return c.author; }).filter(Boolean)).forEach(function (a) { if (a && !seen[a]) { seen[a] = 1; arr.push(a); } }); return arr.map(function (a) { return '<option value="' + esc(a) + '"' + (followFilters.author === a ? " selected" : "") + '>' + esc(a) + '</option>'; }).join(""); })() + '</select>' +
        '<select id="follow-filter-category" aria-label="分类筛选"><option value="all">全部分类</option>' + FOLLOW_CATEGORIES.map(function (c) { return '<option value="' + esc(c) + '"' + (followFilters.category === c ? " selected" : "") + '>' + esc(c) + '</option>'; }).join("") + '</select>' +
        '<select id="follow-sort" aria-label="排序"><option value="latest"' + (followFilters.sort === "latest" ? " selected" : "") + '>最新发布</option>' +
          '<option value="score"' + (followFilters.sort === "score" ? " selected" : "") + '>热度（score）</option>' +
          '<option value="play"' + (followFilters.sort === "play" ? " selected" : "") + '>播放量</option>' +
          '<option value="like"' + (followFilters.sort === "like" ? " selected" : "") + '>点赞</option>' +
          '<option value="favorite"' + (followFilters.sort === "favorite" ? " selected" : "") + '>收藏</option></select>' +
        '<input id="follow-search" type="search" placeholder="搜索标题 / UP 主 / 蓝图码…" aria-label="搜索关注候选" value="' + esc(followFilters.query) + '">' +
        '<label class="follow-import-label">导入候选数据<input type="file" id="follow-import" accept=".json"></label>' +
        '<button class="btn-ghost" type="button" data-follow-action="reset-authors">清空关注作者</button>' +
      '</div></details>' +
      '<div class="follow-section" id="follow-candidate"></div>' +
      '<div class="follow-section" id="follow-checked"></div>' +
      '<div class="follow-section" id="follow-excluded"></div>';
    renderFollowLists();
  }
  function renderFollowLists() {
    ensureFollowStore();
    var list = followFiltered();
    var ext = document.getElementById("follow-count");
    if (ext) ext.textContent = "共 " + list.length + " 条候选（当前筛选）";
    var groups = { candidate: [], checked: [], excluded: [] };
    list.forEach(function (c) { (groups[c.state] || groups.candidate).push(c); });
    ["candidate", "checked", "excluded"].forEach(function (key) {
      var box = document.getElementById("follow-" + key);
      if (!box) return;
      if (!groups[key].length) {
        box.innerHTML = '<p class="follow-empty">' + (key === "candidate" ? "暂无收录（整理中）。" : key === "checked" ? "暂无已核对条目。" : "暂无已排除条目。") + '</p>';
      } else {
        box.innerHTML = groups[key].map(function (c) { return followCardHTML(c, key); }).join("");
      }
      box.hidden = !(followTab === "all" || followTab === key);
      var cEl = document.querySelector('[data-follow-count="' + key + '"]'); if (cEl) cEl.textContent = String(groups[key].length);
    });
    var allEl = document.querySelector('[data-follow-count="all"]'); if (allEl) allEl.textContent = String(list.length);
    $$("#bp-follow-panel [data-follow-tab]").forEach(function (b) { b.classList.toggle("is-active", b.getAttribute("data-follow-tab") === followTab); });
  }
  function addFollowAuthor() {
    var inp = document.getElementById("follow-input");
    var name = (inp ? inp.value : "").trim();
    if (!name) { showToast("请输入 UP 主名称"); return; }
    ensureFollowStore();
    if (followAuthors.indexOf(name) >= 0) { showToast("已在关注列表中"); return; }
    followAuthors.push(name); saveFollowAuthors(); renderFollow();
    showToast("已添加关注：" + name);
  }
  function removeFollowAuthor(name) {
    ensureFollowStore();
    followAuthors = followAuthors.filter(function (a) { return a !== name; });
    if (followFilters.author === name) followFilters.author = "all";
    saveFollowAuthors(); renderFollow();
  }
  function importFollowCandidates(text) {
    try {
      var j = JSON.parse(text);
      var arr = Array.isArray(j) ? j : (j && Array.isArray(j.candidates) ? j.candidates : null);
      if (!arr) throw new Error("bad");
      ensureFollowStore();
      followCandidates = arr.map(function (c, i) { return normalizeCandidate(c, i); });
      saveFollowCandidates(); renderFollow();
      showToast("已导入 " + followCandidates.length + " 条候选（全部 pending）");
    } catch (e) {
      showToast("blueprint_candidates.json 解析失败", "error");
    }
  }

  document.addEventListener("input", function (ev) {
    var t = ev.target; if (!t || t.id !== "follow-input") return;
    var box = document.getElementById("follow-suggest"); if (!box) return;
    var list = followSuggestedAuthors(t.value);
    box.hidden = false;
    box.innerHTML = list.length ? '<span class="follow-suggest-label">点选 UP 主添加关注：</span>' + list.map(function (a) { return '<button type="button" class="follow-suggest-btn" data-follow-pick="' + esc(a) + '">' + esc(a) + '</button>'; }).join("") : '<span class="follow-suggest-label">没有匹配的 UP 主</span>';
  });
  document.addEventListener("focusin", function (ev) {
    var t = ev.target; if (!t || t.id !== "follow-input") return;
    var box = document.getElementById("follow-suggest"); if (!box) return;
    var list = followSuggestedAuthors(t.value);
    box.hidden = false;
    box.innerHTML = list.length ? '<span class="follow-suggest-label">点选 UP 主添加关注：</span>' + list.map(function (a) { return '<button type="button" class="follow-suggest-btn" data-follow-pick="' + esc(a) + '">' + esc(a) + '</button>'; }).join("") : '';
  });
  document.addEventListener("click", function (ev) {
    var t = ev.target; if (!t || !t.closest) return;
    var pick = t.closest("[data-follow-pick]");
    if (pick) { var inp = document.getElementById("follow-input"); var nm = pick.getAttribute("data-follow-pick") || ""; if (inp) inp.value = nm; addFollowAuthor(); var box = document.getElementById("follow-suggest"); if (box) box.hidden = true; t.preventDefault(); return; }
  }, true);
  /* ---------- BOX & 库存（view-inventory）---------- */
  var INVENTORY_CATEGORIES = [
    { id: "ore", name: "原矿", items: [
      { id: "ore_originium", name: "源石矿" }, { id: "ore_purple", name: "紫晶矿" },
      { id: "ore_blue", name: "蓝铁矿" }, { id: "ore_copper", name: "赤铜矿" }, { id: "ore_stone", name: "石料" } ] },
    { id: "craft", name: "基建加工品", items: [
      { id: "craft_shard", name: "源石碎片" }, { id: "craft_shell", name: "晶体外壳" },
      { id: "craft_fiber", name: "高晶纤维" }, { id: "craft_steel", name: "钢制零件" }, { id: "craft_precision", name: "精密零件" } ] },
    { id: "battery", name: "电池", items: [
      { id: "bat_low", name: "低容电池" }, { id: "bat_mid", name: "中容电池" },
      { id: "bat_high", name: "高容电池" }, { id: "bat_originium", name: "源石电池" } ] },
    { id: "gear", name: "装备原件", items: [
      { id: "gear_equip", name: "装备原件" }, { id: "gear_weapon", name: "武器原件" },
      { id: "gear_armor", name: "护甲原件" }, { id: "gear_part", name: "配件原件" } ] },
    { id: "bottle", name: "瓶类消耗品", items: [
      { id: "bottle_originium", name: "源石溶液" }, { id: "bottle_stable", name: "稳定溶液" },
      { id: "bottle_boost", name: "强化溶液" }, { id: "bottle_heal", name: "治疗喷剂" } ] },
    { id: "plant", name: "植物采集物", items: [
      { id: "plant_redleaf", name: "红矛叶" }, { id: "plant_bitter", name: "苦叶" },
      { id: "plant_sweetroot", name: "甜根" }, { id: "plant_fungus", name: "荧光菌" } ] },
    { id: "currency", name: "货币券类", items: [
      { id: "cur_valley", name: "谷地券" }, { id: "cur_wuling", name: "武陵券" },
      { id: "cur_credit", name: "信用点" }, { id: "cur_dispatch", name: "调度券" } ] },
    { id: "growth", name: "养成素材", items: [
      { id: "grow_exp", name: "干员经验" }, { id: "grow_skill", name: "技能手册" },
      { id: "grow_break", name: "突破晶体" }, { id: "grow_matrix", name: "基质培养皿" } ] }
  ];
  function setInvStatus(which, msg) {
    var el = document.getElementById(which === "box" ? "inv-box-status" : "inv-res-status");
    if (el) el.textContent = msg || "";
  }
  function invReadStore() {
    var raw = {};
    try { raw = JSON.parse(localStorage.getItem(INV_STORE_KEY) || "{}"); } catch (e) { raw = {}; }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) raw = {};
    var draft = {};
    INVENTORY_CATEGORIES.forEach(function (cat) {
      cat.items.forEach(function (it) {
        var v = raw[it.id];
        draft[it.id] = (typeof v === "number" && isFinite(v) && v >= 0) ? v : null;
      });
    });
    invDraft = draft; invLoaded = true;
  }
  function ensureInvDraft() { if (!invLoaded || !invDraft) invReadStore(); }
  function invValue(id) { ensureInvDraft(); return invDraft[id] === undefined ? null : invDraft[id]; }
  function inventoryObject() {
    ensureInvDraft();
    var out = {};
    INVENTORY_CATEGORIES.forEach(function (cat) {
      cat.items.forEach(function (it) { out[it.id] = invDraft[it.id] === undefined ? null : invDraft[it.id]; });
    });
    return out;
  }
  function saveInventory() {
    var obj = inventoryObject();
    try { localStorage.setItem(INV_STORE_KEY, JSON.stringify(obj)); } catch (e) {}
    var setN = 0, total = 0;
    Object.keys(obj).forEach(function (k) { total++; if (obj[k] !== null) setN++; });
    setInvStatus("res", "已保存库存：已录入 " + setN + " 项，未录入 " + (total - setN) + " 项（ef_inventory_data）");
    showToast("已保存库存");
  }
  function updateInvQty(t) {
    ensureInvDraft();
    var id = t.getAttribute("data-inv-id");
    var raw = t.value.trim();
    var num = null;
    if (raw !== "") {
      var n = Number(raw);
      if (isFinite(n) && n >= 0) num = n; else { t.value = ""; raw = ""; }
    }
    invDraft[id] = raw === "" ? null : num;
    t.classList.toggle("is-unset", raw === "");
    var row = t.closest(".inv-row");
    if (row) row.classList.toggle("is-unset", raw === "");
  }
  function applyInventoryFilter() {
    var root = document.getElementById("view-inventory");
    if (!root) return;
    $$("[data-inv-cat-btn]", root).forEach(function (b) {
      var on = b.getAttribute("data-inv-cat-btn") === invCat;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    var anyShown = false;
    $$(".inv-cat", root).forEach(function (sec) {
      var catOn = invCat === "all" || sec.getAttribute("data-inv-cat") === invCat;
      var any = false;
      $$(".inv-row", sec).forEach(function (row) {
        var name = (row.getAttribute("data-inv-name") || "").toLowerCase();
        var match = catOn && (!invQuery || name.indexOf(invQuery) >= 0);
        row.hidden = !match;
        if (match) any = true;
      });
      sec.hidden = !(catOn && any);
      if (catOn && any) anyShown = true;
    });
    var emptyEl = document.getElementById("inv-empty");
    if (emptyEl) emptyEl.hidden = anyShown;
  }
  /* ---------- 森空岛扫码同步（前端只调用后端代理，不直连 skland、不持久化凭证） ---------- */
  var SKLAND_PROXY_KEY = "ef_skland_proxy_base";
  function sklandProxyBase() {
    // 代理地址不再由用户界面维护；清掉旧版保存的本地覆盖（如已失效的 Vercel/本地地址），统一使用站长内置地址。
    try { localStorage.removeItem(SKLAND_PROXY_KEY); } catch (e) {}
    var val = (typeof window !== "undefined" && typeof window.__SKLAND_PROXY_BASE__ === "string") ? window.__SKLAND_PROXY_BASE__.trim() : "";
    return val.replace(/\/+$/, "");
  }
  function sklandApiBase() {
    var b = sklandProxyBase();
    if (!b) return "/api/skland";
    return /\/api\/skland$/.test(b) ? b : (b + "/api/skland");
  }
  function sklandConfigured() { return true; }
  function sklandSetStatus(msg, isErr) {
    var el = document.getElementById("skland-status");
    if (!el) el = document.getElementById("inv-box-status");
    if (el) { el.textContent = msg || ""; el.classList.toggle("is-err", !!isErr); }
  }
  function sklandPick(fields, keys) {
    for (var i = 0; i < keys.length; i++) {
      var v = fields[keys[i]];
      if (v !== undefined && v !== null && v !== "") return v;
    }
    return null;
  }
  function sklandShow(v) { return (v === undefined || v === null || v === "") ? "未知" : String(v); }
  function renderSidebarAccount() {
    updatePortalAuth();
    var el = document.getElementById("sidebar-account");
    if (!el) return;
    var mode = sklandAccountMode();
    var modeBtn = '<button class="side-account-btn sa-mode-btn" type="button" data-skland-mode="' + (mode === "shared" ? "separate" : "shared") + '">账户模式：' + (mode === "shared" ? "结合共用" : "分开登录") + ' · 点此切换</button>' + '';
    if (currentGame === "arknights") {
      if (sklandState.account) {
        el.innerHTML = '<div class="sa-state">已同步（明日方舟 · ' + (mode === "shared" ? "共用" : "独立") + '账号）</div><button class="side-account-btn" type="button" data-skland-action="start">森空岛已同步 · 无需重复同步</button>' + modeBtn;
      } else {
        el.innerHTML = '<div class="sa-state">' + (mode === "separate" ? '无账户，请登录' : '未登录') + '</div><button class="side-account-btn" type="button" data-skland-action="start">森空岛同步</button>' + modeBtn;
      }
      el.insertAdjacentHTML("afterbegin", siteAccountBarHTML());
      return;
    }
    var synced = !!sklandState.account;
    var count = 0;
    ownedFiles.forEach(function (f) { if (charByFile[f]) count++; });
    if (synced) {
      el.innerHTML = '<div class="sa-state">已同步（终末地 · ' + (mode === "shared" ? "共用" : "独立") + '账号）</div><button class="side-account-btn" type="button" data-skland-action="start">森空岛已同步 · 已拥有 ' + count + ' / 36</button>' + modeBtn;
    } else {
      el.innerHTML = '<div class="sa-state">' + (mode === "separate" ? '无账户，请登录' : '未登录') + '</div><button class="side-account-btn" type="button" data-skland-action="start">森空岛同步</button>' + modeBtn;
    }
    el.insertAdjacentHTML("afterbegin", siteAccountBarHTML());
  }
  var SITE_ACCOUNT_ENABLED = true; // 暂关闭站内账号/访客登录（Netlify 额度耗尽），恢复时改为 true
  var SITE_SESSION_KEY = "ef_site_session_v1";
  var SITE_SESSION_TTL = 30 * 24 * 3600 * 1000;
  var siteAuthPending = null;
  var siteAuthResetPending = null;
  var siteLocalAutoTried = false;
  function siteLocalAutoLogin() {
    if (!SITE_ACCOUNT_ENABLED || siteLoggedIn() || siteLocalAutoTried) return;
    var host = (location && location.hostname) || "";
    if (!(host === "127.0.0.1" || host === "localhost" || host === "::1")) return;
    siteLocalAutoTried = true;
    siteApi("/api/auth/login", { method: "POST", body: { email: "test@example.com", password: "123456" } }).then(function (r) {
      if (!r || !r.ok || !r.j || !r.j.token) return;
      siteSaveSession(r.j.token, r.j.account);
      try { renderSidebarAccount(); applyGuestGate(); if (state.view === "portal") renderPortal(); } catch (e) {}
    }).catch(function () {});
  }
  function siteLocalAllOwned() {
    try {
      var host = location.hostname || "";
      if (!(host === "127.0.0.1" || host === "localhost" || host === "::1")) return;
      if (!state || !state.data) return;
      if (!ownedFiles.length) {
        var files = (state.data.characters || []).map(function (c) { return c && c.file; }).filter(Boolean);
        if (files.length) { ownedFiles = files; saveOwned(); }
      }
      if (!ownedWeapons.length) {
        var wm = state.data.weapons || {};
        var names = Object.keys(wm).map(function (k) { return wm[k] && wm[k].name; }).filter(Boolean);
        if (!names.length && Array.isArray(state.data.weapons)) names = state.data.weapons.map(function (w) { return w && w.name; }).filter(Boolean);
        if (names.length) { ownedWeapons = names; saveOwnedWeapons(); }
      }
    } catch (e) {}
  }
  var ACCOUNT_CACHE_KEY = "ef_account_cache_v1";
  var ACCOUNT_DATA_KEYS = ["ef_remember_session", "ef_remember_session_ark", "ef_saved_profile", "ef_saved_profile_ark", "endfield_owned_ops", "endfield_owned_weapons", "endfield_plan_ops", "ark_box_v1", "ark_ops_v1", "ark_levels_v1", "ark_plan_v1", "ark_stock_v1", "ark_layout_v1", "ark_shifts_v1", "ark_schedule_v1", "ark_manual_v1", "ark_activity_store_v1", "ark_pull_version_v1", "ef_version_gain_v1", "ef_charid_map_v1", "ef_activity_collected_v1", "ef_riic_manual", "ef_skland_account_mode"];
  function accountEmailKey(acc) { return String((acc && (acc.email || acc.nick)) || "").trim().toLowerCase(); }
  function accountCacheRead() { try { var j = JSON.parse(localStorage.getItem(ACCOUNT_CACHE_KEY) || "{}"); return (j && typeof j === "object") ? j : {}; } catch (e) { return {}; } }
  function accountCacheWrite(all) { try { localStorage.setItem(ACCOUNT_CACHE_KEY, JSON.stringify(all)); } catch (e) {} }
  function accountSnapshotCurrent() {
    var snap = {};
    ACCOUNT_DATA_KEYS.forEach(function (k) { try { var v = localStorage.getItem(k); if (v != null) snap[k] = v; } catch (e) {} });
    return snap;
  }
  var cloudSnapTimer = null;
  function siteCloudPushSnapshot(force) {
    if (typeof siteLoggedIn !== "function" || !siteLoggedIn()) return;
    var sess = siteSession(); if (!sess || !sess.token) return;
    var payload = { siteToken: sess.token, data: { at: Date.now(), data: accountSnapshotCurrent() } };
    function send() { try { fetch(sklandProxyBase() + "/cloud-save", { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(payload), keepalive: true }).catch(function () {}); } catch (e) {} }
    if (force) { send(); return; }
    if (cloudSnapTimer) clearTimeout(cloudSnapTimer);
    cloudSnapTimer = setTimeout(send, 2500);
  }
  window.__EF_CLOUD_PUSH_SNAPSHOT__ = siteCloudPushSnapshot;
  function accountCacheSave(acc) {
    var k = accountEmailKey(acc); if (!k) return;
    var all = accountCacheRead(); all[k] = { at: Date.now(), data: accountSnapshotCurrent() }; accountCacheWrite(all);
  }
  function accountActiveClear() {
    ACCOUNT_DATA_KEYS.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
    try { ownedFiles = []; ownedWeapons = []; } catch (e) {}
    try { sklandState.account = null; sklandState.fields = {}; sklandState.chars = []; sklandState.weapons = []; sklandState.arknightsRoles = []; sklandState.sessionId = null; } catch (e) {}
    try { if (window.__ARK_APP__ && window.__ARK_APP__.state) window.__ARK_APP__.state.arkOps = null; } catch (e) {}
  }
  function accountCacheRestore(acc) {
    var k = accountEmailKey(acc); if (!k) return false;
    var all = accountCacheRead(); var entry = all[k];
    accountActiveClear();
    if (!entry || !entry.data) return false;
    Object.keys(entry.data).forEach(function (key) { try { localStorage.setItem(key, entry.data[key]); } catch (e) {} });
    try { ownedFiles = JSON.parse(localStorage.getItem(OWNED_KEY) || "[]") || []; } catch (e) { ownedFiles = []; }
    try { ownedWeapons = JSON.parse(localStorage.getItem(WEAPON_OWNED_KEY) || "[]") || []; } catch (e) { ownedWeapons = []; }
    try { sklandRestoreProfile(); } catch (e) {}
    try { if (window.__ARK_APP__ && window.__ARK_APP__.state) window.__ARK_APP__.state.arkOps = null; } catch (e) {}
    return true;
  }
  function accountCacheApplyUI() {
    try { renderSidebarAccount(); } catch (e) {}
    try { applyGuestGate(); } catch (e) {}
    try { if (state.view === "portal") renderPortal(); else if (state.view === "home") renderHome(); else if (state.view === "inventory") renderInventory(); else if (state.view === "riic") renderRiic(); else if (state.view === "gacha") renderGacha(); else if (state.view === "fun") renderEndfieldFun(); } catch (e) {}
    try { if (currentGame === "arknights" && window.__ARK_APP__) window.__ARK_APP__.render(); } catch (e) {}
  }
  function siteSwitchAccount(acc) {
    var cur = siteCurrentAccount();
    if (cur && accountEmailKey(cur) !== accountEmailKey(acc)) accountCacheSave(cur);
    if (!accountCacheRestore(acc)) {
      // 新账号本机无缓存：保持空账户状态，等待云端森空岛同步恢复
    }
    try { renderSidebarAccount(); applyGuestGate(); } catch (e) {}
  }
  function siteLogoutWithCache() {
    var cur = siteCurrentAccount(); if (cur) accountCacheSave(cur);
    accountActiveClear();
    siteClearSession();
    try { renderSidebarAccount(); applyGuestGate(); } catch (e) {}
    try { if (state.view === "portal") renderPortal(); else if (state.view === "home") renderHome(); else if (state.view === "inventory") renderInventory(); else if (state.view === "riic") renderRiic(); else if (state.view === "gacha") renderGacha(); } catch (e) {}
    try { if (currentGame === "arknights" && window.__ARK_APP__) window.__ARK_APP__.render(); } catch (e) {}
  }
  function siteSession() {
    try {
      var s = JSON.parse(localStorage.getItem(SITE_SESSION_KEY) || "null"); if (!s || !s.token || !s.account) return null;
      if (!s.exp) s.exp = (s.at || 0) + SITE_SESSION_TTL;
      if (s.exp <= Date.now()) { localStorage.removeItem(SITE_SESSION_KEY); return null; }
      return s;
    } catch (e) { return null; }
  }
  function siteLoggedIn() { var s = siteSession(); return !!(s && s.token && s.account && s.account.email); }
  function siteCurrentAccount() { var s = siteSession(); return s && s.account ? s.account : null; }
  function siteSaveSession(token, account) {
    var prev = siteCurrentAccount();
    var changedAccount = !prev || accountEmailKey(prev) !== accountEmailKey(account);
    if (prev && changedAccount) accountCacheSave(prev);
    try { var now = Date.now(); localStorage.setItem(SITE_SESSION_KEY, JSON.stringify({ token: token, account: account, at: now, exp: now + SITE_SESSION_TTL })); } catch (e) {}
    if (changedAccount) accountCacheRestore(account);
    setTimeout(function () { if (typeof sklandCloudPull === "function") sklandCloudPull(); try { accountCacheApplyUI(); } catch (e) {} try { siteCloudPushSnapshot(); } catch (e) {} }, 0);
  }
  function siteClearSession() { try { localStorage.removeItem(SITE_SESSION_KEY); } catch (e) {} }
  function siteApi(path, opts) {
    opts = opts || {}; var s = siteSession(); var payload = Object.assign({}, opts.body || {}, (s && s.token ? { token: s.token } : {}));
    var ctl = null; try { ctl = new AbortController(); } catch (e) {}
    var timer = ctl ? setTimeout(function () { try { ctl.abort(); } catch (e) {} }, Number(opts.timeoutMs) || 20000) : null;
    return fetch(sklandProxyBase() + path, { method: opts.method || "POST", headers: { "Content-Type": "text/plain" }, body: opts.method === "GET" && !Object.keys(payload).length ? undefined : JSON.stringify(payload), signal: ctl ? ctl.signal : undefined }).then(function (r) { if (timer) clearTimeout(timer); return r.text().then(function (t) { var j = null; try { j = JSON.parse(t); } catch (e) {} return { ok: r.ok, status: r.status, j: j || {} }; }); }).catch(function (e) { if (timer) clearTimeout(timer); return { ok: false, status: 0, j: { error: "请求失败：" + ((e && e.name === "AbortError") ? "请求超时，请检查网络后重试" : ((e && e.message) || e)) } }; });
  }
  function siteAccountBarHTML() {
    if (!SITE_ACCOUNT_ENABLED) return "";
    var acc = siteCurrentAccount();
    if (acc) return '<div class="sa-site"><div class="sa-state">站内账号：' + esc(acc.nick || acc.email) + (acc.emailVerified ? ' · 已验证' : '') + '</div><div class="sa-site-btns"><button class="side-account-btn" type="button" data-site-auth-open="logout">退出登录</button></div></div>';
    return '<div class="sa-site"><div class="sa-state">访客模式 · 仅可查看部分内容</div><div class="sa-site-btns"><button class="side-account-btn" type="button" data-site-auth-open="register">注册账号</button><button class="side-account-btn" type="button" data-site-auth-open="login">登录</button></div></div>';
  }
  var INVITE_STORE_KEY = "ef_invite_v1", INVITE_REWARD = 5;
  function inviteState() { try { var v = JSON.parse(localStorage.getItem(INVITE_STORE_KEY) || "null"); } catch (e) { v = null; } if (!v || !v.myCode) v = { myCode: "EFAI-" + Math.random().toString(36).slice(2, 8).toUpperCase(), codes: {}, rewards: {}, used: {} }; if (!v.codes[v.myCode]) v.codes[v.myCode] = INVITE_REWARD; return v; }
  function inviteSave(v) { try { localStorage.setItem(INVITE_STORE_KEY, JSON.stringify(v)); } catch (e) {} }
  function inviteMyCode() { var v = inviteState(); inviteSave(v); return v.myCode; }
  function inviteUrl() { var base = location.origin + location.pathname; return base + "?invite=" + encodeURIComponent(inviteMyCode()); }
  function inviteApply(code, newEmail) {
    code = String(code || "").trim().toUpperCase(); if (!code) return false;
    var v = inviteState(); var reward = v.codes[code]; if (!reward && /^EFAI-[A-Z0-9]{6}$/.test(code)) { reward = INVITE_REWARD; v.codes[code] = reward; } if (!reward) return false;
    if (v.used[code + "|" + (newEmail || "")]) return false;
    v.used[code + "|" + (newEmail || "")] = Date.now(); v.rewards[code] = (v.rewards[code] || 0) + reward; inviteSave(v); return true;
  }
  function inviteClaim() {
    var v = inviteState(); var amt = v.rewards[v.myCode] || 0; if (amt <= 0) { showToast("暂无可领取的邀请奖励"); return; }
    delete v.rewards[v.myCode]; inviteSave(v);
    aiPointsAdd(amt, "邀请好友奖励"); var p = aiPointsLoad(); p.paid = true; aiPointsSave(p); showToast("已领取邀请奖励积分 +" + amt); if (typeof aiRender === "function") aiRender(); openSettingsModal();
  }
  function inviteRefreshUI() { var el = document.getElementById("settings-invite-code"); if (el) el.value = inviteMyCode(); var v = inviteState(); var n = document.getElementById("settings-invite-reward"); if (n) n.textContent = String(v.rewards[v.myCode] || 0); }
  function siteAuthError(msg) {
    var el = document.getElementById("site-auth-msg");
    if (el) { el.textContent = msg || ""; el.hidden = !msg; }
    if (msg) showToast(msg);
  }
  function openSiteAuth(mode) {
    if (!SITE_ACCOUNT_ENABLED) { return; }
    if (mode === "logout") { var s0 = siteSession(); try { siteCloudPushSnapshot(true); } catch (e) {} siteApi("/api/auth/logout", { method: "POST", body: {} }).catch(function () {}); siteLogoutWithCache(); showToast("已退出站内账号，当前账号数据已缓存到本机"); return; }
    var m = document.getElementById("site-auth-modal"); if (!m) { m = document.createElement("div"); m.id = "site-auth-modal"; m.className = "modal"; document.body.appendChild(m); }
    var tab = mode === "login" ? "login" : (mode === "reset" ? "reset" : "register"); var pending = siteAuthPending; var rpending = siteAuthResetPending;
    var urlInvite = ""; try { urlInvite = new URLSearchParams(location.search || "").get("invite") || ""; } catch (e) {}
    var body = "";
    if (tab === "register") {
      if (!pending) body = '<div class="site-auth-form"><label>邮箱<input id="site-auth-email" type="email" placeholder="name@example.com" autocomplete="email"></label><label>昵称<input id="site-auth-nick" type="text" placeholder="显示昵称" autocomplete="nickname"></label><label>密码<input id="site-auth-pw" type="password" placeholder="至少 6 位" autocomplete="new-password"></label><label>邀请码（选填）<input id="site-auth-invite" type="text" placeholder="朋友的邀请码，填写正确邀请人获得积分" autocomplete="off"></label><button class="btn-ghost" type="button" data-site-auth-submit="register-request">发送邮箱验证码</button><p class="ark-note">发送验证码前必须填写邮箱、昵称、密码，并勾选同意《服务条款》和《隐私政策》。</p></div>';
      else body = '<div class="site-auth-form"><p class="ark-note">验证码已发送至 <b>' + esc(pending.email) + '</b>，请查收邮箱并在 10 分钟内输入。</p><label>邮箱验证码<input id="site-auth-code" type="text" inputmode="numeric" maxlength="6" placeholder="6 位数字验证码" autocomplete="one-time-code"></label><button class="btn-ghost" type="button" data-site-auth-submit="register-verify">验证并完成注册</button><button class="btn-ghost" type="button" data-site-auth-submit="register-resend">重新发送验证码</button></div>';
    } else if (tab === "reset") {
      if (!rpending) body = '<div class="site-auth-form"><p class="ark-note">输入注册邮箱，我们会发送重置密码验证码。</p><label>注册邮箱<input id="site-auth-reset-email" type="email" placeholder="name@example.com" autocomplete="email"></label><button class="btn-ghost" type="button" data-site-auth-submit="reset-request">发送重置验证码</button><button class="btn-ghost" type="button" data-site-auth-tab="login">返回登录</button></div>';
      else body = '<div class="site-auth-form"><p class="ark-note">重置验证码已发送至 <b>' + esc(rpending.email) + '</b>，请查收邮箱并在 10 分钟内输入。</p><label>重置验证码<input id="site-auth-reset-code" type="text" inputmode="numeric" maxlength="6" placeholder="6 位数字验证码" autocomplete="one-time-code"></label><label>新密码<input id="site-auth-reset-pw" type="password" placeholder="新密码至少 6 位" autocomplete="new-password"></label><button class="btn-ghost" type="button" data-site-auth-submit="reset-verify">重置密码并登录</button><button class="btn-ghost" type="button" data-site-auth-submit="reset-request">重新发送验证码</button><button class="btn-ghost" type="button" data-site-auth-tab="login">返回登录</button></div>';
    } else {
      body = '<div class="site-auth-form"><label>邮箱<input id="site-auth-email" type="email" placeholder="name@example.com" autocomplete="email"></label><label>密码<input id="site-auth-pw" type="password" placeholder="密码" autocomplete="current-password"></label><button class="btn-ghost" type="button" data-site-auth-submit="login">登录</button><button class="btn-ghost" type="button" data-site-auth-tab="reset">忘记密码？</button></div>';
    }
    m.innerHTML = '<div class="modal-box site-auth-box"><button class="modal-close" type="button" data-site-auth-close="1">关闭</button><h3>站内账号</h3><p class="plan-note">站内账号用于访问控制：注册需验证真实邮箱；登录后才能同步森空岛并查看完整内容。森空岛授权仍需另行扫码或导入凭证。</p>' +
      '<div class="story-tabs"><button class="btn-ghost' + (tab === "register" ? " is-active" : "") + '" type="button" data-site-auth-tab="register">注册</button><button class="btn-ghost' + (tab === "login" ? " is-active" : "") + '" type="button" data-site-auth-tab="login">登录</button></div>' + body + '<p id="site-auth-msg" class="ark-err site-auth-msg" hidden></p>' +
      '<label class="site-auth-agree"><input id="site-auth-agree" type="checkbox"> 我已阅读并同意 <button type="button" class="legal-link" data-legal-open="terms">《服务条款》</button> 和 <button type="button" class="legal-link" data-legal-open="privacy">《隐私政策》</button></label>' +
      '<p class="ark-note">不同意服务条款和隐私政策将无法注册和登录。邮箱验证码由 Brevo / Resend 邮件服务发送，10 分钟后失效。</p></div>';
    m.hidden = false; var invInp = document.getElementById("site-auth-invite"); if (invInp && !invInp.value) invInp.value = urlInvite;
  }
  var siteAuthBusy = false;
  function siteAuthSetBusy(on) {
    siteAuthBusy = !!on;
    var bs = document.querySelectorAll("#site-auth-modal [data-site-auth-submit]");
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i];
      b.disabled = !!on;
      b.classList.toggle("is-busy", !!on);
    }
  }
  function siteAuthApi(path, opts) { return siteApi(path, opts).then(function (r) { siteAuthSetBusy(false); return r; }, function (e) { siteAuthSetBusy(false); throw e; }); }
  function submitSiteAuth(mode) {
    if (siteAuthBusy) return;
    var agreeEl = document.getElementById("site-auth-agree"); if (!agreeEl || !agreeEl.checked) { showToast("请先勾选同意《服务条款》和《隐私政策》"); return; }
    var em = document.getElementById("site-auth-email"), nk = document.getElementById("site-auth-nick"), pw = document.getElementById("site-auth-pw"), cd = document.getElementById("site-auth-code");
    if (mode === "register-request" || mode === "register-resend") {
      var email = ((em && em.value) || "").trim().toLowerCase(); var nick = ((nk && nk.value) || "").trim(); var pwd = (pw && pw.value) || ""; var invEl = document.getElementById("site-auth-invite"); var invCode = (invEl && invEl.value) || "";
      if (mode === "register-resend" && siteAuthPending) { email = siteAuthPending.email; nick = siteAuthPending.nick; pwd = siteAuthPending.pw; }
      if (!nick) { siteAuthError("请填写昵称"); return; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { siteAuthError("请输入有效邮箱"); return; }
      if (pwd.length < 6) { siteAuthError("密码至少 6 位"); return; }
      if (!agreeEl || !agreeEl.checked) { siteAuthError("请先勾选同意《服务条款》和《隐私政策》"); return; }
      siteAuthError("");
      siteAuthPending = { email: email, nick: nick, pw: pwd, invite: invCode };
      siteAuthSetBusy(true); showToast("正在发送验证码…");
      siteAuthApi("/api/auth/register/request", { method: "POST", body: { email: email, nick: nick, password: pwd } }).then(function (r) {
        if (!r.ok) {
          if (r.status === 0) { openSiteAuth("register"); siteAuthError("请求网络异常；如果邮箱已收到验证码，可直接在下方输入"); return; }
          var em = r.j.error || "发送失败，请稍后重试"; if (r.j.code === "EMAIL_SEND_FAILED") em = "验证码邮件发送失败，请稍后重试或检查邮箱/发件配置"; siteAuthError(em); return;
        }
        openSiteAuth("register"); showToast("验证码已发送，请查收邮箱");
      }).catch(function () { openSiteAuth("register"); siteAuthError("请求网络异常；如果邮箱已收到验证码，可直接在下方输入"); });
      return;
    }
    if (mode === "register-verify") {
      var code = ((cd && cd.value) || "").trim(); if (!siteAuthPending || !/^\d{6}$/.test(code)) { siteAuthError("请输入 6 位邮箱验证码"); return; }
      siteAuthError("");
      siteAuthSetBusy(true); showToast("正在验证…");
      siteAuthApi("/api/auth/register/verify", { method: "POST", body: { email: siteAuthPending.email, code: code } }).then(function (r) {
        if (!r.ok) { siteAuthError(r.j.error || "验证失败，请检查验证码后重试"); return; }
        var invOk = false; try { invOk = inviteApply(siteAuthPending.invite, r.j.account.email); } catch (e) {}
        siteSaveSession(r.j.token, r.j.account); siteAuthPending = null; var m = document.getElementById("site-auth-modal"); if (m) m.hidden = true; renderSidebarAccount(); applyGuestGate(); if (state.view === "portal") renderPortal(); showToast("邮箱验证成功，已登录：" + (r.j.account.nick || r.j.account.email) + (invOk ? "；邀请码有效，邀请人获得 " + INVITE_REWARD + " 积分奖励" : ""));
      }).catch(function () { siteAuthError("请求失败：请检查网络或后端服务"); });
      return;
    }
    if (mode === "reset-request") {
      var remail = "";
      if (siteAuthResetPending) { remail = siteAuthResetPending.email; } else { var re = document.getElementById("site-auth-reset-email"); remail = ((re && re.value) || "").trim().toLowerCase(); }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(remail)) { siteAuthError("请输入有效邮箱"); return; }
      siteAuthError(""); siteAuthSetBusy(true); showToast("正在发送重置验证码…");
      siteAuthApi("/api/auth/reset/request", { method: "POST", body: { email: remail } }).then(function (r) {
        if (!r.ok) { siteAuthError(r.j.error || "发送失败，请稍后重试"); return; }
        siteAuthResetPending = { email: remail }; openSiteAuth("reset"); showToast("重置验证码已发送，请查收邮箱");
      }).catch(function () { siteAuthError("请求失败：请检查网络或后端服务"); });
      return;
    }
    if (mode === "reset-verify") {
      var rcode = ((document.getElementById("site-auth-reset-code") || {}).value || "").trim();
      var rpwd = ((document.getElementById("site-auth-reset-pw") || {}).value || "");
      if (!siteAuthResetPending || !/^\d{6}$/.test(rcode)) { siteAuthError("请输入 6 位重置验证码"); return; }
      if (rpwd.length < 6) { siteAuthError("新密码至少 6 位"); return; }
      siteAuthError(""); siteAuthSetBusy(true); showToast("正在重置密码…");
      siteAuthApi("/api/auth/reset/verify", { method: "POST", body: { email: siteAuthResetPending.email, code: rcode, password: rpwd } }).then(function (r) {
        if (!r.ok) { siteAuthError(r.j.error || "重置失败，请检查验证码后重试"); return; }
        siteAuthResetPending = null; siteSaveSession(r.j.token, r.j.account); var m = document.getElementById("site-auth-modal"); if (m) m.hidden = true; renderSidebarAccount(); applyGuestGate(); if (state.view === "portal") renderPortal(); showToast("密码已重置并登录：" + (r.j.account.nick || r.j.account.email));
      }).catch(function () { siteAuthError("请求失败：请检查网络或后端服务"); });
      return;
    }
    if (mode === "login") {
      var eml = ((em && em.value) || "").trim().toLowerCase(), pwl = (pw && pw.value) || "";
      if (!eml || !pwl) { siteAuthError("请输入邮箱和密码"); return; }
      siteAuthError("");
      siteAuthSetBusy(true); showToast("正在登录…");
      siteAuthApi("/api/auth/login", { method: "POST", body: { email: eml, password: pwl } }).then(function (r) {
        if (!r.ok) { siteAuthError((r.j.error || "登录失败") + "；如忘记密码可点击「忘记密码？」重置"); var modal = document.getElementById("site-auth-modal"); if (modal) modal.hidden = false; return; }
        siteSaveSession(r.j.token, r.j.account); var m = document.getElementById("site-auth-modal"); if (m) m.hidden = true; renderSidebarAccount(); applyGuestGate(); if (state.view === "portal") renderPortal(); showToast("已登录：" + (r.j.account.nick || r.j.account.email));
      }).catch(function () { siteAuthError("请求失败：请检查网络或后端服务"); });
      return;
    }
  }
  function siteRefreshMe() { if (!siteLoggedIn()) return; siteApi("/api/auth/me", { method: "POST", body: {} }).then(function (r) { if (r.ok && r.j.account) { var s = siteSession(); siteSaveSession(s.token, r.j.account); renderSidebarAccount(); applyGuestGate(); } else if (r.status === 401) { siteClearSession(); renderSidebarAccount(); applyGuestGate(); } }).catch(function () {}); }
  var GUEST_RESTRICTED = ["comps","riic","riicreport","blueprints","inventory","gacha","fun","charskills","encyclopedia","outpost","map","wiki","chars","arch","healthcheck"];
  function applyGuestGate() {
    var _localOpen = /^(127\.0\.0\.1|localhost|::1)$/.test(location.hostname || "");
    if (!SITE_ACCOUNT_ENABLED || _localOpen) {
      var vs0 = document.querySelectorAll("#main > .view"); for (var j0 = 0; j0 < vs0.length; j0++) { var v0 = vs0[j0]; var o0 = v0.querySelector(":scope > .guest-gate"); if (o0) o0.parentNode.removeChild(o0); v0.classList.remove("guest-lock"); }
      return;
    }
    var logged = siteLoggedIn() || !!(sklandState && sklandState.account);
    var views = document.querySelectorAll("#main > .view");
    for (var i = 0; i < views.length; i++) {
      var v = views[i]; var id = (v.id || "").replace(/^view-/, "");
      var old = v.querySelector(":scope > .guest-gate"); if (old) old.parentNode.removeChild(old);
      v.classList.remove("guest-lock");
      if (logged || v.hidden || id === "portal" || id === "home" || id === "ark-home") continue;
      v.classList.add("guest-lock");
      var g = document.createElement("div"); g.className = "guest-gate"; g.innerHTML = '<b>森空岛同步 / 站内账号</b><p>可直接扫码同步森空岛查看干员、抽卡与趣味数据；站内账号用于访问控制与云端同步。</p><div class="bp-actions"><button class="btn-ghost" type="button" data-skland-action="start">森空岛同步</button><button class="btn-ghost" type="button" data-site-auth-open="login">登录</button><button class="btn-ghost" type="button" data-site-auth-open="register">注册</button></div>';
      v.appendChild(g);
    }
  }
  window.__EF_APPLY_GUEST_GATE__ = applyGuestGate;
  window.__EF_OPEN_SITE_AUTH__ = openSiteAuth;
  window.__EF_SITE_LOGGED_IN__ = siteLoggedIn;
  window.__EF_SITE_ACCOUNT_ENABLED__ = SITE_ACCOUNT_ENABLED;
  function syncSponsorVisibility() {
    var home = false;
    ["view-portal", "view-home", "view-ark-home"].forEach(function (id) { var v = document.getElementById(id); if (v && !v.hidden) home = true; });
    document.body.classList.toggle("hide-sponsor", home);
  }
  setInterval(function () { try { syncSponsorVisibility(); } catch (e) {} try { applyGuestGate(); } catch (e) {} try { onboardCheck(); } catch (e) {} }, 500);
  function sklandPanelHTML() {
    var a = sklandState.account;
    var fixed = '<p class="plan-note">森空岛仅同步账号基础信息、干员与已装备武器；理智、材料、基质与资源库存接口不提供，不在同步范围</p>';
    if (!a) {
      return '<div class="skland-panel"><div class="bp-actions"><button class="btn-ghost" type="button" data-skland-action="start">森空岛同步（扫码 / 凭证）</button></div>' +
        '<p class="plan-note">请先启动或部署 skland-proxy 后端，或使用代码/凭证输入；也可改用手动勾选 / 文件导入 / 粘贴名单导入。</p>' + fixed + '</div>';
    }
    var f = sklandState.fields || {};
    var level = sklandPick(f, ["level", "accountLevel", "roleLevel", "lv"]);
    var sign = sklandPick(f, ["signature", "sign", "title", "titles"]);
    var sanityCur = sklandPick(f, ["sanity", "currentSanity", "sanityCurrent", "current_sanity", "ap", "currentAp"]);
    var sanityMax = sklandPick(f, ["sanityMax", "maxSanity", "sanityLimit", "sanity_max", "maxAp", "apMax"]);
    var sanityRec = sklandPick(f, ["recoverTime", "recoveryTime", "sanityRecoverTime", "nextRecover", "recoverCountdown", "sanityRecover"]);
    var story = sklandPick(f, ["chapter", "mainProgress", "storyProgress", "mainChapter", "progress"]);
    var baseLv = sklandPick(f, ["baseLevel", "endfieldLevel", "homeLevel", "buildingLevel"]);
    var createTime = sklandPick(f, ["createTime", "createdAt", "registerTime", "create_time"]);
    var used = { level: 1, signature: 1, sign: 1, title: 1, titles: 1, sanity: 1, currentSanity: 1, sanityCurrent: 1, current_sanity: 1, ap: 1, currentAp: 1,
      sanityMax: 1, maxSanity: 1, sanityLimit: 1, sanity_max: 1, maxAp: 1, apMax: 1, recoverTime: 1, recoveryTime: 1, sanityRecoverTime: 1, nextRecover: 1, recoverCountdown: 1, sanityRecover: 1,
      chapter: 1, mainProgress: 1, storyProgress: 1, mainChapter: 1, progress: 1, baseLevel: 1, endfieldLevel: 1, homeLevel: 1, buildingLevel: 1,
      createTime: 1, createdAt: 1, registerTime: 1, create_time: 1, nickname: 1, nickName: 1, roleName: 1, uid: 1, roleId: 1, hgUid: 1, server: 1, serverName: 1 };
    var extraRows = [];
    Object.keys(f).forEach(function (k) {
      if (used[k]) return;
      if (/cred|token|secret|cookie|auth|password|session/i.test(k)) return;
      var v = f[k];
      if (v === null || v === undefined || v === "") return;
      if (typeof v === "object") return;
      extraRows.push('<div><span>' + esc(k) + '：</span>' + esc(String(v)) + '</div>');
    });
    var sanityHtml;
    if (sanityCur !== null || sanityMax !== null) {
      sanityHtml = '<div><span>当前理智 / 上限：</span>' + esc(sklandShow(sanityCur)) + ' / ' + esc(sklandShow(sanityMax)) +
        (sanityRec !== null ? ' <span>恢复倒计时：</span>' + esc(String(sanityRec)) : '') + '</div>';
    } else {
      sanityHtml = '<div><span>理智信息：</span>接口不支持</div>';
    }
    var progressHtml = '';
    if (story !== null) progressHtml += '<div><span>主线 / 章节进度：</span>' + esc(String(story)) + '</div>';
    if (baseLv !== null) progressHtml += '<div><span>终末地基建等级：</span>' + esc(String(baseLv)) + '</div>';
    if (createTime !== null) progressHtml += '<div><span>账号创建时间：</span>' + esc(String(createTime)) + '</div>';
    if (!progressHtml) progressHtml = '<div><span>主线 / 章节进度：</span>接口不支持</div><div><span>终末地基建等级：</span>接口不支持</div><div><span>账号创建时间：</span>接口不支持</div>';
    return '<div class="skland-panel"><h3>森空岛账号</h3>' +
      '<div class="bp-sec">A. 账号信息</div><div class="skland-kv">' +
      '<div><span>昵称：</span>' + esc(sklandShow(a.nickname)) + '</div>' +
      '<div><span>UID：</span>' + esc(sklandShow(a.uid)) + '</div>' +
      '<div><span>服务器：</span>' + esc(sklandShow(a.server)) + '</div>' +
      '<div><span>账号等级：</span>' + esc(level === null ? "未知" : String(level)) + '</div>' +
      (sign !== null ? '<div><span>签名 / 称号：</span>' + esc(String(sign)) + '</div>' : '') +
      '<div><span>同步干员总数：</span>' + esc(String(a.charactersTotal || 0)) + '</div>' +
      '<div><span>同步武器总数：</span>' + esc(String(a.weaponsTotal || 0)) + '</div></div>' +
      '<div class="bp-sec">B. 资源与进度（接口支持才渲染）</div><div class="skland-kv">' + sanityHtml + progressHtml + extraRows.join("") + '</div>' +
      '<div class="bp-actions"><button class="btn-ghost" type="button" data-skland-action="resync">重新同步</button>' +
      '<button class="btn-ghost" type="button" data-skland-action="clear">清除同步信息</button></div>' + fixed + '</div>';
  }
  function sklandStopPoll() {
    if (sklandState.qrTimer) { clearTimeout(sklandState.qrTimer); sklandState.qrTimer = null; }
  }
  function sklandNewFlowSid() {
    var sid = "";
    try { if (window.crypto && typeof window.crypto.randomUUID === "function") sid = window.crypto.randomUUID(); } catch (e) {}
    if (!sid) sid = "s-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
    sklandState.flowSid = sid;
    try { sessionStorage.setItem("ef_skland_sid", sid); } catch (e) {}
    return sid;
  }
  function sklandApi(path, opts) {
    opts = opts || {};
    if (!sklandState.flowSid) { try { sklandState.flowSid = sessionStorage.getItem("ef_skland_sid") || ""; } catch (e) {} }
    if (!sklandState.flowSid) sklandNewFlowSid();
    var init = { method: opts.method || "GET", headers: { "Accept": "application/json", "X-Session-Id": sklandState.flowSid }, credentials: "omit" };
    if (opts.body !== undefined) { init.headers["Content-Type"] = "application/json"; init.body = JSON.stringify(opts.body); }
    var ctrl = null, timer = null;
    if (typeof AbortController !== "undefined") { ctrl = new AbortController(); init.signal = ctrl.signal; }
    if (ctrl) timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 30000);
    return fetch(sklandApiBase() + path, init).then(function (r) {
      if (timer) { clearTimeout(timer); timer = null; }
      return r.text().then(function (txt) {
        var j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) {}
        if (!r.ok || !j || j.error) {
          var msg = (j && j.error) || ("接口异常（HTTP " + r.status + "）");
          if (!(j && j.error) && (r.status === 502 || r.status === 504)) msg = "后端正在唤醒，请稍候重试";
          throw new Error(msg);
        }
        return j;
      });
    }).catch(function (e) {
      if (timer) { clearTimeout(timer); timer = null; }
      if (e && (e.name === "AbortError" || /timed? out|timeout/i.test(String(e.message || "")))) throw new Error("后端正在唤醒，请稍候重试");
      if (e && e.name === "TypeError" && /fetch|network/i.test(String(e.message || ""))) throw new Error("后端正在唤醒，请稍候重试");
      throw e;
    });
  }
  function openSklandModal() {
    var m = document.getElementById("skland-modal");
    if (!m) return;
    sklandStopPoll();
    sklandState.flowSid = "";
    m.innerHTML = '<div class="modal-box skland-modal-box">' +
      '<button class="modal-close" type="button" data-close="skland-modal">关闭</button>' +
      '<h3 id="skland-title">森空岛同步</h3>' +
      '<div class="skland-mode-row"><span>当前账户模式：<b>' + sklandAccountModeLabel() + '</b></span><button class="btn-ghost' + (sklandAccountMode() === "separate" ? " is-active" : "") + '" type="button" data-skland-mode="separate">分开登录</button><button class="btn-ghost' + (sklandAccountMode() === "shared" ? " is-active" : "") + '" type="button" data-skland-mode="shared">结合共用</button></div>' +
      '<p class="plan-note">分开登录：两个游戏各自保存森空岛账号；结合共用：在任一游戏登录后，另一个游戏也使用同一账号。' +
      '非官方工具：仅同步账号基础信息、干员与已装备武器；理智、材料、基质与资源库存接口不提供，不在同步范围。凭证仅用于获取当前账号 Box，不在浏览器持久保存。</p>' +
      '<label class="skland-agree"><input type="checkbox" id="skland-agree" autocomplete="off"> 我已阅读并同意 <button type="button" data-skland-legal="terms">《用户协议》</button> 与 <button type="button" data-skland-legal="privacy">《隐私政策》</button></label>' +
      '<p class="box-status" id="skland-status"></p>' +
      '<div class="bp-sec">扫码登录</div>' +
      '<div id="skland-qr-wrap" class="skland-qr">点击「生成二维码」后在此显示二维码</div>' +
      '<p class="skland-countdown" id="skland-countdown"></p>' +
      '<div class="bp-actions"><button class="btn-ghost is-locked" type="button" data-skland-modal-action="qr" aria-disabled="true">生成二维码</button>' +
      '<button class="btn-ghost is-locked" type="button" data-skland-modal-action="retry" aria-disabled="true">刷新二维码</button></div>' +
      '<div class="bp-sec">代码 / 凭证输入</div>' +
      '<label class="riic-row">粘贴森空岛 data.content（或完整代码）<textarea id="skland-cred" rows="2" autocomplete="off" spellcheck="false" style="flex:1 1 220px;background:#0E1012;border:1px solid var(--line-strong);color:var(--text);font-size:11px;padding:6px;box-sizing:border-box" placeholder="粘贴凭证代码"></textarea></label>' +
      '<p class="plan-note">支持 data.content 原始 JSON、单独 OAuth 代码或 cred,token 完整凭证；凭证等同于登录权限，仅提交给同步后端，不在浏览器持久保存。</p>' +
      '<div class="bp-actions"><button class="btn-ghost is-locked" type="button" data-skland-modal-action="import-cred" aria-disabled="true">导入凭证</button>' +
      '<button class="btn-ghost" type="button" data-skland-modal-action="cancel">取消</button></div>' +
      '</div>';
    m.hidden = false;
    sklandUpdateAgreeUI();
  }
  function sklandAgreed() {
    var cb = document.getElementById("skland-agree");
    return !!(cb && cb.checked);
  }
  function sklandUpdateAgreeUI() {
    var on = sklandAgreed();
    $$('#skland-modal [data-skland-modal-action="qr"], #skland-modal [data-skland-modal-action="retry"], #skland-modal [data-skland-modal-action="import-cred"]').forEach(function (b) {
      b.classList.toggle("is-locked", !on);
      b.setAttribute("aria-disabled", on ? "false" : "true");
    });
  }
  function sklandRequireAgree() {
    if (sklandAgreed()) return true;
    sklandSetStatus("请先阅读并同意《用户协议》与《隐私政策》。", false);
    return false;
  }
  function sklandOpenLegal(kind) {
    var m = document.getElementById("skland-legal-modal");
    if (!m) return;
    var isPrivacy = kind === "privacy";
    var title = isPrivacy ? "隐私政策" : "用户协议";
    var updated = "2026-12-25";
    var terms = '' +
      '<p class="plan-note">更新日期：' + updated + '　生效日期：' + updated + '</p>' +
      '<h4>一、协议主体与接受</h4>' +
      '<p class="plan-note">本《用户协议》是您（以下称“用户”或“您”）与本站（以下称“本站”或“我们”）之间就使用本站提供的明日方舟 / 明日方舟：终末地社区工具服务所订立的协议。本站为玩家自发的非官方社区工具，与鹰角网络、森空岛及其关联公司不存在隶属、代理、合作或授权关系，相关游戏名称、角色、图片、商标等权利归其各自权利人所有。</p>' +
      '<p class="plan-note">您在使用本站前应认真阅读本协议及《隐私政策》。您勾选同意、登录账号或继续使用本站服务，即视为已阅读并同意受本协议约束；如不同意，请停止使用登录同步功能，仍可使用无需登录的本地功能。</p>' +
      '<h4>二、服务内容与性质</h4>' +
      '<p class="plan-note">本站提供配队资料、基建排班、蓝图整理、抽卡分析、养成计算、公招与技能查询、活动信息、趣味数据等社区整理工具。本站为免费、按现状提供的非官方工具，不承诺服务不中断、无错误或数据绝对准确；游戏数据、攻略与计算结果仅供参考，请以游戏内实际显示和官方公告为准。</p>' +
      '<p class="plan-note">本站不提供游戏账号注册、充值、代练、账号交易或任何官方客服服务，也不要求您提供游戏账号密码。登录森空岛同步为可选功能，您也可以使用手动勾选、文件导入或本地记录方式使用相关工具。</p>' +
      '<h4>三、账号授权与凭证使用</h4>' +
      '<p class="plan-note">您只能对自己合法拥有或有权使用的森空岛账号进行授权。您理解并同意：森空岛凭证（cred、token、扫码授权、授权码等）等同于登录权限，请勿向他人泄露或在本站以外的非信任页面提交。</p>' +
      '<p class="plan-note">您通过扫码或凭证导入授权后，本站仅在您授权的范围内调用森空岛相关接口，读取您的明日方舟 / 终末地角色、练度、基建、抽卡、卫戍协议或战争回响等数据，用于在页面中展示和分析。本站不会要求、保存或使用您的账号密码，也不会替您进行游戏内操作或修改游戏数据。</p>' +
      '<p class="plan-note">您可随时在页面中断开森空岛会话、清除本地记录或停止使用相关功能。因您主动泄露凭证、向非官方页面提交凭证或设备被他人使用导致的损失，由您自行承担。</p>' +
      '<h4>四、用户使用规范</h4>' +
      '<p class="plan-note">您在使用本站时应遵守中华人民共和国法律法规、公序良俗及游戏运营方的用户协议，不得从事以下行为：</p>' +
      '<p class="plan-note">（1）利用本站从事违法违规、侵权、欺诈、赌博、传播恶意程序或其他损害他人合法权益的行为；</p>' +
      '<p class="plan-note">（2）未经授权访问、抓取、攻击、干扰本站或第三方服务，或对本站接口进行超出正常使用范围的自动化请求、批量注册、恶意刷量；</p>' +
      '<p class="plan-note">（3）冒用他人身份或账号，伪造、篡改、倒卖他人游戏数据或凭证，或将通过本站获取的数据用于商业转售；</p>' +
      '<p class="plan-note">（4）发布违法违规、侮辱诽谤、色情暴力、广告引流、侵犯隐私或其他不当内容（包括通过反馈中心提交的内容）；</p>' +
      '<p class="plan-note">（5）其他违反法律法规、公序良俗或第三方平台规则的行为。</p>' +
      '<h4>五、第三方服务与外部链接</h4>' +
      '<p class="plan-note">本站功能可能依赖或跳转至第三方服务，包括但不限于 GitHub Pages 静态托管、森空岛及其数据接口、第三方图片素材来源、外部攻略视频或社区链接等。第三方服务由相应主体独立运营，其服务内容、可用性、数据处理和规则适用其各自的协议与隐私政策，本站不对第三方服务作出保证。您访问外部链接时请自行判断风险。</p>' +
      '<h4>六、反馈与内容</h4>' +
      '<p class="plan-note">您通过反馈中心提交的内容会发送至站长邮箱用于处理问题和改进服务。请勿在反馈中填写账号凭证、密码、身份证件、住址等敏感个人信息；因您主动提交敏感信息造成的风险由您自行承担。对于违法违规、广告或恶意反馈，我们有权不予处理或删除。</p>' +
      '<h4>七、知识产权</h4>' +
      '<p class="plan-note">本站页面结构、程序代码、文字整理和原创图表等内容的权利归本站或相应创作者所有；游戏角色、武器、图标、名称、商标、剧情与官方素材的权利归鹰角网络或其他原权利人所有。本站引用社区素材仅用于玩家交流、查询和展示，不用于商业销售。您不得将本站内容用于侵权、冒充官方、商业转售或误导性宣传。</p>' +
      '<h4>八、免责声明</h4>' +
      '<p class="plan-note">本站数据来自公开游戏资料、社区整理、森空岛公开接口或您自行授权的数据，可能存在延迟、遗漏、错误或受第三方接口变更影响。排班、配队、材料期望、抽卡统计、精英化/专精参考花费等均为参考信息，不构成游戏官方结论或收益承诺。因使用或无法使用本站、依赖本站数据或第三方服务导致的直接或间接损失，本站不承担法律允许范围之外的责任。</p>' +
      '<p class="plan-note">本站可能因维护、升级、不可抗力、第三方接口或托管平台限制等原因变更、中止或终止部分或全部功能，敬请理解。</p>' +
      '<h4>九、协议变更与终止</h4>' +
      '<p class="plan-note">本站可根据法律法规、功能调整或第三方接口变化更新本协议，更新后会在页面公布并标注更新日期。若您继续使用本站服务，视为接受更新后的协议；若不同意，请停止使用相关功能。您违反本协议或法律法规的，本站有权限制或终止您使用相关功能，并保留依法追究责任的权利。</p>' +
      '<h4>十、法律适用与争议解决</h4>' +
      '<p class="plan-note">本协议的成立、生效、履行、解释及争议解决适用中华人民共和国大陆地区法律。因本协议或使用本站产生的争议，双方应先友好协商；协商不成的，任何一方可向有管辖权的人民法院提起诉讼。本协议部分条款无效或不可执行的，不影响其他条款的效力。</p>' +
      '<h4>十一、联系我们</h4>' +
      '<p class="plan-note">如您对本协议有疑问、异议或权利投诉，可通过反馈中心或邮箱 lotspint@outlook.com 联系本站。我们会在合理期限内核实并处理。</p>';
    var privacy = '' +
      '<p class="plan-note">更新日期：' + updated + '　生效日期：' + updated + '</p>' +
      '<h4>一、适用范围与基本原则</h4>' +
      '<p class="plan-note">本《隐私政策》适用于您使用本站提供的明日方舟 / 明日方舟：终末地社区工具服务。本站为玩家自发的非官方工具，与鹰角网络、森空岛无隶属关系。我们重视您的个人信息和账号安全，遵循合法、正当、必要、诚信和最小化原则处理信息；本政策说明我们实际收集、使用、保存和共享信息的方式，以及您享有的权利。</p>' +
      '<h4>二、我们收集的信息</h4>' +
      '<p class="plan-note">1. 您主动提供的信息：当您使用森空岛登录/同步时，您通过扫码、授权码或凭证导入方式提供的森空岛 OAuth 凭证、cred、token、设备标识、用户标识及授权范围内的游戏数据；当您使用反馈中心时填写的反馈类型、标题、内容、页面信息和可选联系方式。</p>' +
      '<p class="plan-note">2. 您授权的游戏数据：经您授权后，本站通过森空岛接口读取的明日方舟 / 终末地角色列表、等级、精英化、技能、武器、基建、抽卡、卫戍协议或战争回响等数据，仅用于向您展示、计算或生成分析结果。</p>' +
      '<p class="plan-note">3. 本地保存的信息：为保存您的使用偏好，本站会在您的浏览器 localStorage / sessionStorage 中保存主题设置、本地 Box 勾选、手动排班、界面状态、本地反馈记录、AI 助理 API 设置等。AI 助理的 API 设置由您自行填写并仅保存在本机浏览器，不提交给本站服务器。</p>' +
      '<p class="plan-note">4. 我们不会主动收集的信息：本站不会要求您提供游戏账号密码、手机号、身份证号、银行卡、通讯录、精确位置、相册或麦克风权限；除您主动在反馈中填写外，不收集您的真实姓名和联系方式。服务器或托管平台可能按网络服务常规记录访问时间、IP、浏览器类型、请求路径等基础日志，用于安全防护、故障排查和统计服务可用性。</p>' +
      '<h4>三、信息的使用目的</h4>' +
      '<p class="plan-note">我们仅在以下目的范围内使用信息：（1）完成森空岛授权并同步、展示您请求的游戏数据；（2）提供配队、基建、抽卡分析、养成计算、趣味数据等功能；（3）保存您的本机设置和反馈记录；（4）处理您的反馈、投诉与权利请求；（5）保障服务安全、防止滥用、排查故障和改善页面体验；（6）履行法律法规规定的义务。我们不会将您的个人信息用于广告精准推送或出售给第三方。</p>' +
      '<h4>四、信息的存储与期限</h4>' +
      '<p class="plan-note">森空岛凭证用于您授权的同步请求，由您配置的同步后端仅在实现同步所必需的期限内保存；您可随时断开会话、清除本地记录，或按本政策联系站长申请删除服务端保存的相关会话。反馈内容通过邮件发送至站长邮箱，在反馈处理完毕后按合理期限保存或删除。浏览器本地数据保存在您的设备中，您可通过浏览器站点数据清理功能删除。第三方接口返回的数据可能由森空岛按其自身规则存储，本站无法控制第三方的存储期限。</p>' +
      '<p class="plan-note">本站服务器及数据托管主要位于中华人民共和国境外或境内第三方云服务/静态托管平台（包括 GitHub Pages 等），因此您的信息可能涉及跨境传输；如您使用相关功能，即表示理解并同意为提供该功能所必需的处理。</p>' +
      '<h4>五、信息的共享、委托处理与公开披露</h4>' +
      '<p class="plan-note">我们不会出售您的个人信息。仅在以下情形共享或委托处理：（1）为实现登录同步，向您配置的同步后端及森空岛接口传输必要凭证与请求；（2）为提供页面托管、图片加载或邮件反馈，使用第三方服务（如静态托管、邮件表单服务 FormSubmit）代处理必要的技术信息；（3）根据法律法规、司法机关或行政机关的强制要求进行披露；（4）为保护本站、用户或公众的人身财产安全所必需。除上述情形外，未经您同意，我们不会向第三方提供您的个人信息。</p>' +
      '<h4>六、您的权利</h4>' +
      '<p class="plan-note">您有权依法查询、复制、更正、补充、删除您的个人信息，撤回授权同意，或注销/断开相关授权。您可以通过以下方式行使权利：（1）在页面中断开森空岛会话、清空本地 Box/排班/反馈记录；（2）清理浏览器 localStorage；（3）通过反馈中心或邮箱 lotspint@outlook.com 联系站长，提出查询、更正或删除请求。我们将在核实身份后于合理期限内处理；对于无法核实或法律法规另有规定的情形，我们可能无法满足您的请求并会说明理由。</p>' +
      '<h4>七、信息安全</h4>' +
      '<p class="plan-note">我们采取合理的技术和管理措施保护信息安全，包括仅在必要范围内使用凭证、避免在页面日志或 URL 中展示凭证、支持用户随时断开授权等。但互联网环境并非绝对安全，您应妥善保管森空岛凭证和 AI 助理 API Key，不要通过非信任网络或页面提交敏感信息；因您自身保管不当或第三方服务原因导致的风险，本站将尽合理努力协助处理。</p>' +
      '<h4>八、未成年人保护</h4>' +
      '<p class="plan-note">若您为未满十八周岁的未成年人，请在监护人指导下阅读本政策和《用户协议》，并在取得监护人同意后使用登录同步或反馈功能。我们不会主动收集未成年人的敏感个人信息；如发现误收集，将尽快删除。</p>' +
      '<h4>九、政策更新</h4>' +
      '<p class="plan-note">我们可能根据法律法规、功能调整或第三方接口变化更新本政策，更新后会在本页面公布并标注更新日期。重大变化将通过页面提示等合理方式通知；更新后您继续使用相关功能的，视为接受更新后的政策。</p>' +
      '<h4>十、联系我们</h4>' +
      '<p class="plan-note">如您对本政策或个人信息处理有疑问、意见、投诉或权利请求，请通过反馈中心或邮箱 lotspint@outlook.com 联系本站。我们将在合理期限内核实并回复。</p>';
    var body = isPrivacy ? privacy : terms;
    m.innerHTML = '<div class="modal-box skland-legal-box"><button class="modal-close" type="button" data-close="skland-legal-modal">关闭</button>' +
      '<h3 id="skland-legal-title">' + title + '</h3>' + body + '</div>';
    m.hidden = false;
  }
  function sklandTermsOk() { return true; }
  function sklandUpdateTermsButtons() {}
  function sklandImportCred() {
    if (!sklandRequireAgree()) return;
    if (!sklandConfigured()) { sklandSetStatus(sklandNeutralConnectMsg(), false); return; }
    var inp = document.getElementById("skland-cred");
    var cred = (inp && inp.value || "").trim();
    if (!cred) { sklandSetStatus("请粘贴森空岛凭证 data.content 或完整代码", false); return; }
    sklandNewFlowSid();
    sklandSetStatus("正在通过后端代理校验凭证…", false);
    if (currentGame === "arknights") {
      sklandApi("/ark-token", { method: "POST", body: { cred: cred } }).then(function (d) {
        if (inp) inp.value = "";
        if (d.rememberToken) sklandSaveRemember(d.rememberToken);
        if (!d.sessionId) throw new Error("后端未返回会话");
        sklandApplySyncData({ account: d.account || {}, arknightsRoles: d.arknightsRoles || [], fields: {} }, d.sessionId);
      }).catch(function (e) { if (inp) inp.value = ""; sklandFail(e); });
      return;
    }
    sklandApi("/token", { method: "POST", body: { cred: cred } }).then(function (d) {
      if (inp) inp.value = "";
      if (d.rememberToken) sklandSaveRemember(d.rememberToken);
      if (!d.sessionId) throw new Error("后端未返回会话");
      sklandApplySyncData(d, d.sessionId);
    }).catch(function (e) { if (inp) inp.value = ""; sklandFail(e); });
  }
  function sklandNeutralConnectMsg() { return "请先启动或部署 skland-proxy 后端，或使用代码/凭证输入；也可改用手动勾选 / 文件导入。"; }
  function sklandCountdownStart() {
    sklandState.qrExpiresAt = Date.now() + 120000;
    if (sklandState.cdTimer) clearInterval(sklandState.cdTimer);
    var tick = function () {
      var el = document.getElementById("skland-countdown");
      if (!el) return;
      var left = Math.max(0, Math.round((sklandState.qrExpiresAt - Date.now()) / 1000));
      el.textContent = "二维码倒计时：" + String(Math.floor(left / 60)).padStart(2, "0") + ":" + String(left % 60).padStart(2, "0");
    };
    tick();
    sklandState.cdTimer = setInterval(tick, 1000);
  }
  function sklandCountdownStop() {
    if (sklandState.cdTimer) { clearInterval(sklandState.cdTimer); sklandState.cdTimer = null; }
    var el = document.getElementById("skland-countdown");
    if (el) el.textContent = "";
  }
  function sklandStartQr() {
    // Skland 扫码/凭证同步不强制站内账号；站内账号仅用于积分/赞助等附加功能
    if (!sklandRequireAgree()) return;
    if (!sklandConfigured()) { sklandSetStatus(sklandNeutralConnectMsg(), false); var w0 = document.getElementById("skland-qr-wrap"); if (w0) w0.textContent = sklandNeutralConnectMsg(); return; }
    sklandNewFlowSid();
    sklandStopPoll();
    sklandCountdownStop();
    sklandState.sessionId = null;
    var wrap = document.getElementById("skland-qr-wrap");
    if (wrap) wrap.textContent = "正在生成二维码…";
    sklandSetStatus("正在生成二维码…", false);
    sklandApi("/qr/create", { method: "POST", body: {} }).then(function (d) {
      var ticket = d.ticket || "", qrUrl = d.qrUrl || d.qr_url || "", device = d.device || "";
      if (!ticket || !qrUrl) throw new Error("扫码接口不支持");
      sklandState.ticket = ticket; sklandState.device = device;
      wrap = document.getElementById("skland-qr-wrap");
      if (wrap) {
        var qrImg = "";
        if (/^data:image\//.test(qrUrl) || /^https?:\/\//.test(qrUrl)) {
          qrImg = '<img id="skland-qr-img" src="' + esc(qrUrl) + '" alt="森空岛登录二维码">';
        } else if (window.qrcode) {
          try {
            var qr = window.qrcode(0, "M"); qr.addData(qrUrl); qr.make();
            qrImg = '<img id="skland-qr-img" src="' + qr.createDataURL(6, 4) + '" alt="森空岛登录二维码">';
          } catch (e) { qrImg = ""; }
        }
        wrap.innerHTML = qrImg || '<span>二维码生成失败，请刷新重试</span>';
      }
      sklandSetStatus("请使用森空岛 App 扫码授权（等待扫码）", false);
      sklandCountdownStart();
      sklandPollQr(ticket, device);
    }).catch(function (e) {
      var msg = (e && e.message) || "";
      var wake = msg.indexOf("唤醒") >= 0;
      var noQr = msg.indexOf("扫码") >= 0 || msg.indexOf("Serverless") >= 0 || msg.indexOf("凭证输入") >= 0;
      var wrap2 = document.getElementById("skland-qr-wrap");
      if (wrap2) wrap2.innerHTML = '<span>' + (wake ? "后端正在唤醒，请稍候重试" : (noQr ? "当前部署不支持扫码，请使用代码/凭证输入" : sklandNeutralConnectMsg())) + '</span>';
      sklandSetStatus(wake ? "后端正在唤醒，请稍候重试" : (noQr ? msg : sklandNeutralConnectMsg()), false);
    });
  }
  function sklandPollQr(ticket, device) {
    sklandApi("/qr/check?ticket=" + encodeURIComponent(ticket) + "&device=" + encodeURIComponent(device)).then(function (d) {
      var modal = document.getElementById("skland-modal");
      if (!modal || modal.hidden) return;
      var st = String(d.status || "").toLowerCase();
      if (st === "confirmed") {
        if (d.box) { var b = d.box; b.sessionId = b.sessionId || sklandState.flowSid || ""; sklandApplySyncData(b, b.sessionId); return; }
        sklandSetStatus("已确认，正在换取会话…", false);
        var exchBody = { ticket: ticket };
        if (d.scanCode) exchBody.scanCode = d.scanCode;
        sklandApi("/auth/exchange", { method: "POST", body: exchBody }).then(function (a) {
          if (a.rememberToken) sklandSaveRemember(a.rememberToken);
          if (!a.sessionId) throw new Error("后端未返回会话");
          if (currentGame === "arknights") {
            return sklandApi("/ark-info", { method: "POST", body: { token: a.rememberToken || "" } }).then(function (info) {
              var ss = (info && info.summary) || {};
              sklandApplySyncData({ account: { nickname: ss.name || "", uid: "", server: "" }, arknightsRoles: [], fields: {} }, a.sessionId || "");
            }).catch(function () {
              sklandApplySyncData({ account: { nickname: "已同步", uid: "", server: "" }, arknightsRoles: [], fields: {} }, a.sessionId || "");
            });
          }
          return sklandApi("/box/fetch", { method: "POST", body: { sessionId: a.sessionId } }).then(function (box) {
            if (box && typeof box === "object") { box.sessionId = box.sessionId || a.sessionId; }
            sklandApplySyncData(box || {}, a.sessionId);
          });
        }).catch(function (e) { sklandFail(e); });
        return;
      }
      if (st === "scanned") sklandSetStatus("已扫码，请在森空岛 App 中确认授权", false);
      else if (st === "expired") { sklandSetStatus("二维码已过期，请点击刷新二维码", false); var w = document.getElementById("skland-qr-wrap"); if (w) w.innerHTML = '<span>二维码已过期，请刷新</span>'; return; }
      else if (st === "canceled") { sklandSetStatus("已取消扫码，请重新生成二维码", false); return; }
      else if (st === "failed" || st === "error") { sklandSetStatus("当前无法自动同步，请使用手动勾选 / 文件导入", false); return; }
      sklandState.qrTimer = setTimeout(function () { sklandPollQr(ticket, device); }, 2000);
    }).catch(function (e) {
      var msg = (e && e.message) || "";
      var remain = (sklandState.qrExpiresAt || 0) - Date.now();
      if (/会话不存在|过期|已失效/.test(msg)) {
        sklandSetStatus("扫码会话已失效，请点击刷新二维码重新生成", false);
        var w3 = document.getElementById("skland-qr-wrap"); if (w3) w3.innerHTML = '<span>扫码会话已失效，请刷新二维码</span>';
        sklandCountdownStop();
        return;
      }
      if (/查询或确认失败|确认失败|扫码状态查询/.test(msg)) {
        sklandSetStatus(msg + "；也可改用下方代码/凭证输入", false);
        sklandCountdownStop();
        return;
      }
      if (remain > 0) {
        sklandSetStatus("后端正在唤醒，请稍候重试", false);
        sklandState.qrTimer = setTimeout(function () { sklandPollQr(ticket, device); }, 3000);
      } else {
        var wrap2 = document.getElementById("skland-qr-wrap");
        if (wrap2) wrap2.innerHTML = '<span>' + sklandNeutralConnectMsg() + '</span>';
        sklandSetStatus(sklandNeutralConnectMsg(), false);
      }
    });
  }
  function sklandComplete(sid) {
    sklandSetStatus("授权成功，正在同步账号与持有清单…", false);
    sklandApi("/sync", { method: "POST", body: { sessionId: sid } }).then(function (d) {
      sklandApplySyncData(d, sid);
    }).catch(function (e) { sklandFail(e); });
  }
  var SKLAND_PROFILE_KEY = "ef_saved_profile";
  function sklandProfileKey() { return currentGame === "arknights" ? "ef_saved_profile_ark" : SKLAND_PROFILE_KEY; }
  function sklandSaveProfile() {
    try {
      if (!sklandState.account) return;
      var profileStr = JSON.stringify({
        account: sklandState.account,
        fields: sklandState.fields || {},
        arknightsRoles: sklandState.arknightsRoles || [],
        achieve: sklandState.achieve || null,
        savedAt: Date.now()
      });
      localStorage.setItem(sklandProfileKey(), profileStr);
      if (sklandAccountMode() === "shared") localStorage.setItem(currentGame === "arknights" ? "ef_saved_profile" : "ef_saved_profile_ark", profileStr);
    } catch (e) {}
  }
  function sklandRestoreProfile() {
    sklandState.account = null; sklandState.fields = {}; sklandState.arknightsRoles = []; sklandState.chars = []; sklandState.weapons = []; sklandState.sessionId = null;
    try {
      var raw = localStorage.getItem(sklandProfileKey());
      if (!raw && sklandAccountMode() === "shared") raw = localStorage.getItem(currentGame === "arknights" ? "ef_saved_profile" : "ef_saved_profile_ark");
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o || !o.account || typeof o.account !== "object") return;
      sklandState.account = o.account;
      sklandState.fields = (o.fields && typeof o.fields === "object") ? o.fields : {};
      sklandState.arknightsRoles = Array.isArray(o.arknightsRoles) ? o.arknightsRoles : [];
      sklandState.achieve = o.achieve && typeof o.achieve === "object" ? o.achieve : null;
    } catch (e) {}
  }
  function sklandApplySyncData(d, sid) {
    var acc = d.account || {};
    var chars = Array.isArray(d.characters) ? d.characters : [];
    var weapons = Array.isArray(d.weapons) ? d.weapons : [];
    var arkMode = currentGame === "arknights";
    var cm = matchNamesToFiles(chars);
    var wm = matchWeaponNames(weapons);
    if (!arkMode && !cm.files.length && !wm.names.length) throw new Error("后端返回的干员与武器均未能匹配本站数据");
    sklandState.preChars = ownedFiles.slice();
    sklandState.preWeapons = ownedWeapons.slice();
    sklandState.chars = cm.files;
    sklandState.weapons = wm.names;
    sklandState.sessionId = sid;
    sklandState.fields = (d.fields && typeof d.fields === "object" && !Array.isArray(d.fields)) ? d.fields : {};
    sklandState.arknightsRoles = Array.isArray(d.arknightsRoles) ? d.arknightsRoles : [];
    if (d.achieve && typeof d.achieve === "object") sklandState.achieve = d.achieve; else if (d.medals && typeof d.medals === "object") sklandState.achieve = d.medals;
    sklandState.account = {
      nickname: acc.nickname || acc.name || null,
      uid: acc.uid || acc.roleId || null,
      server: acc.server || acc.serverName || acc.serverId || null,
      charactersTotal: cm.files.length,
      weaponsTotal: wm.names.length
    };
    sklandSaveProfile();
    var cidMap = {};
    try { cidMap = JSON.parse(localStorage.getItem("ef_charid_map_v1") || "{}") || {}; } catch (e) { cidMap = {}; }
    (Array.isArray(d.operatorDetails) ? d.operatorDetails : []).forEach(function (op) {
      if (!op || !op.name) return;
      var ch = charIndex[op.name] || charByFile[op.name];
      if (!ch) return;
      if (op.charId) { ch.charId = String(op.charId); ch.id = String(op.charId); cidMap[op.name] = String(op.charId); }
      if (op.weapon) ch.weapon = op.weapon;
      if (typeof op.level === "number") ch.level = op.level;
      if (op.elite !== undefined && op.elite !== null) ch.elite = op.elite;
      if (Array.isArray(op.latestSpaceshipSkillNodes)) ch.latestSpaceshipSkillNodes = op.latestSpaceshipSkillNodes.slice();
      if (Array.isArray(op.riicSkills)) ch.riicSkills = op.riicSkills.slice();
      if (op.moodBase !== undefined && op.moodBase !== null) ch.moodBase = op.moodBase;
      if (op.facilityLevel !== undefined && op.facilityLevel !== null) ch.facilityLevel = op.facilityLevel;
      riicMeta[op.name] = { level: op.level, elite: op.elite, riicSkills: op.riicSkills, moodBase: op.moodBase, facilityLevel: op.facilityLevel };
    });
    try { localStorage.setItem("ef_charid_map_v1", JSON.stringify(cidMap)); } catch (e) {}
    if (d.facilityLevels && typeof d.facilityLevels === "object") riicFacilityLevels = d.facilityLevels;
    if (!arkMode) { ownedFiles = cm.files.slice(); ownedWeapons = wm.names.slice(); saveOwned(); saveOwnedWeapons(); }
    sklandStopPoll();
    var modal = document.getElementById("skland-modal");
    if (modal) { modal.hidden = true; modal.innerHTML = ""; }
    sklandCountdownStop();
    if (state.view === "home") renderHome();
    else if (state.view === "inventory") renderInventory();
    else if (state.view === "riic") renderRiic();
    else if (state.view === "riic-report") renderRiicReport();
    else if (state.view === "gacha") renderGacha();
    efWar.tried = false; efWar.error = ""; efWar.data = null;
    updateBoxBars(); renderSidebarAccount();
    if (currentGame === "arknights" && window.__ARK_APP__) { try { if (window.__ARK_APP__.state) { window.__ARK_APP__.state.funPersonalTried = false; window.__ARK_APP__.state.funPersonalError = ""; window.__ARK_APP__.state.funPersonal = null; window.__ARK_APP__.state.arkOps = null; window.__ARK_APP__.state.arkOpsTried = false; } } catch (e) {} window.__ARK_APP__.render(); renderSidebarAccount(); }
    showToast(arkMode ? "明日方舟森空岛账号已登录（独立保存，不影响终末地账号）" : "森空岛同步完成：干员 " + cm.files.length + "、武器 " + wm.names.length);
  }
  function sklandComplete(sid) {
    sklandSetStatus("授权成功，正在同步账号与持有清单…", false);
    sklandApi("/sync", { method: "POST", body: { sessionId: sid } }).then(function (d) {
      sklandApplySyncData(d, sid);
    }).catch(function (e) { sklandFail(e); });
  }
  function sklandFail(e) {
    sklandStopPoll(); sklandCountdownStop();
    var el = document.getElementById("skland-status");
    if (el) el.classList.remove("is-err");
    var msg = (e && e.message) || "";
    if (msg.indexOf("唤醒") >= 0) sklandSetStatus("后端正在唤醒，请稍候重试", false);
    else if (/换取会话失败|会话不存在|获取账号信息失败|未返回干员|会话已过期/.test(msg)) sklandSetStatus(msg, false);
    else sklandSetStatus(sklandNeutralConnectMsg(), false);
  }
  function clearSklandSync() {
    try { localStorage.removeItem(sklandProfileKey()); if (sklandAccountMode() === "shared") localStorage.removeItem(currentGame === "arknights" ? "ef_saved_profile" : "ef_saved_profile_ark"); } catch (e) {}
    var sid = sklandState.sessionId;
    var rt = sklandRememberToken();
    try { localStorage.removeItem(sklandRememberKey()); if (sklandAccountMode() === "shared") localStorage.removeItem(currentGame === "arknights" ? SKLAND_REMEMBER_KEY : "ef_remember_session_ark"); } catch (e) {}
    if (sid || rt) { try { sklandApi("/clear", { method: "POST", body: { sessionId: sid, rememberToken: rt } }).catch(function () {}); } catch (e) {} }
    if (sklandState.preChars) ownedFiles = sklandState.preChars.slice();
    if (sklandState.preWeapons) ownedWeapons = sklandState.preWeapons.slice();
    saveOwned(); saveOwnedWeapons();
    sklandStopPoll();
    sklandState = { sessionId: null, account: null, fields: {}, chars: [], weapons: [], preChars: null, preWeapons: null, qrTimer: null };
    if (state.view === "home") renderHome(); else if (state.view === "inventory") renderInventory(); else if (state.view === "riic") renderRiic(); else if (state.view === "gacha") renderGacha();
    updateBoxBars(); renderSidebarAccount();
    showToast("已清除同步信息，恢复手动操作状态");
  }
  function sklandClearModalOnClose() {
    sklandStopPoll();
    if (sklandState.account) {
      var sid = sklandState.sessionId;
      if (sid) { try { sklandApi("/clear", { method: "POST", body: { sessionId: sid } }).catch(function () {}); } catch (e) {} }
    }
  }

  var efWar = { data: null, loading: false, error: "", tried: false, seasonId: "", weekId: "", roleId: "", roleName: "" };
  function efWarTime(v) {
    var n = Number(v); if (!isFinite(n) || n <= 0) return "";
    var d = new Date(n < 1e12 ? n * 1000 : n);
    try { return d.toLocaleDateString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" }); } catch (e) { return ""; }
  }
  function efWarRating(stars, allPlus) {
    var n = Math.max(0, Math.min(9, Math.round(Number(stars) || 0)));
    if (n === 9 && allPlus) return "S+";
    if (n === 9) return "S";
    if (n >= 7) return "A"; if (n >= 5) return "B"; if (n >= 3) return "C"; if (n >= 1) return "D"; return "--";
  }
  function efWarDur(v) { var n = Number(v); if (!isFinite(n) || n <= 0) return ""; var m = Math.floor(n / 60), sec = Math.floor(n % 60); return m + "分" + (sec < 10 ? "0" : "") + sec + "秒"; }
  function efWarCn(name) {
    var n = String(name || "");
    var m = { "Season of Fervor": "警觉赛季", "Cycle of Fervor": "警觉轮换", "Defense File: Shield": "防卫记录：盾片", "Scars of Landbreaking": "毁灭记录：表象", "Beastly Schemes": "死兽鸣吼" };
    var out = n; Object.keys(m).forEach(function (k) { if (out.indexOf(k) >= 0) out = out.replace(k, m[k]); });
    out = out.replace(/\u2160/g, "I").replace(/\u2161/g, "II").replace(/\u2162/g, "III");
    return out;
  }
  function efWarApplyCached() {
    var w = sklandState && sklandState.fields && sklandState.fields.warEchoes;
    if (w && typeof w === "object" && Array.isArray(w.seasons) && w.seasons.length) {
      efWar.data = { warEchoes: w, role: { roleId: (sklandState.account && sklandState.account.uid) || "", name: (sklandState.account && sklandState.account.nickname) || "" } };
      efWar.error = ""; efWar.loading = false; efWar.tried = true;
      if (!efWar.seasonId) { var act = (w.activity && w.activity.seasonId) || (w.seasons.find(function (s) { return s.active; }) || w.seasons[0] || {}).id || ""; efWar.seasonId = String(act || ""); }
      return true;
    }
    return false;
  }
  function fetchEndfieldWar() {
    if (efWar.loading) return;
    var br = window.__SKLAND_BRIDGE__;
    if (!br || !br.loggedIn || !br.loggedIn() || !br.rememberToken || !br.rememberToken()) {
      efWar.error = "登录并同步森空岛后，可查看你的战争回响赛季与轮换战绩。"; efWar.tried = true; if (state.view === "fun") renderEndfieldFun(); return;
    }
    efWar.loading = true; efWar.error = ""; efWar.tried = true; if (state.view === "fun") renderEndfieldFun();
    var body = { token: br.rememberToken() };
    if (efWar.roleId) { body.roleId = efWar.roleId; }
    if (efWar.seasonId) body.seasonId = efWar.seasonId;
    fetch(sklandApiBase() + "/endfield-war-echoes", { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json", "X-Session-Id": (sklandState.flowSid || "efwar") }, body: JSON.stringify(body) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.ok === false) throw new Error(j.error || ("HTTP " + r.status)); return j; });
    }).then(function (j) {
      efWar.data = j; efWar.loading = false; efWar.roleId = (j.role && j.role.roleId) || efWar.roleId; efWar.roleName = (j.role && j.role.name) || efWar.roleName;
      var seasons = (j.warEchoes && j.warEchoes.seasons) || [];
      if (!seasons.some(function (x) { return String(x.id) === String(efWar.seasonId); })) {
        var now = Date.now(); var act = seasons.find(function (x) { var st = Number(x.startTs), en = Number(x.endTs); if (st < 1e12) st *= 1000; if (en < 1e12) en *= 1000; return st <= now && now <= en; });
        efWar.seasonId = String((act || seasons[seasons.length - 1] || {}).id || "");
        efWar.weekId = "";
      }
      if (seasons.length && !efWar.restored && sklandRememberToken()) {
        efWar.restored = true;
        sklandApi("/session/restore", { method: "POST", body: { token: sklandRememberToken(), game: "endfield" } }).then(function (d2) {
          var od = (d2 && d2.operatorDetails) || []; var mp = {};
          try { mp = JSON.parse(localStorage.getItem("ef_charid_map_v1") || "{}"); } catch (e3) {}
          od.forEach(function (op) { if (!op || !op.name) return; var cc = charIndex[op.name]; if (cc && op.charId) { cc.charId = String(op.charId); cc.id = String(op.charId); } if (op.charId) mp[op.name] = String(op.charId); if (cc && op.weapon) cc.weapon = op.weapon; });
          try { localStorage.setItem("ef_charid_map_v1", JSON.stringify(mp)); } catch (e3) {}
          if (state.view === "fun") renderEndfieldFun();
        }).catch(function () {});
      }
      if (state.view === "fun") renderEndfieldFun();
    }).catch(function (e) {
      efWar.loading = false;
      if (!efWarApplyCached()) { efWar.error = "读取战争回响数据失败：" + ((e && e.message) || e); }
      if (state.view === "fun") renderEndfieldFun();
    });
  }
  function efWarHTML() {
    var logged = !!(window.__SKLAND_BRIDGE__ && window.__SKLAND_BRIDGE__.loggedIn && window.__SKLAND_BRIDGE__.loggedIn());
    if (!efWar.tried && logged) setTimeout(function () { fetchEndfieldWar(); }, 30);
    if (efWar.loading) return '<div class="ark-card"><h3 class="home-sec">战争回响</h3><p class="fun-note">正在从森空岛读取你的战争回响战绩…</p></div>';
    if (efWar.error || !efWar.data) {
      return '<div class="ark-card"><h3 class="home-sec">战争回响</h3><p class="fun-note">' + esc(efWar.error || "登录并同步森空岛后，可查看你的战争回响赛季与轮换战绩。") + '</p><div class="ark-toolbar"><button class="btn-ghost" type="button" data-efwar-refresh="1">' + (logged ? "重新读取" : "登录后刷新") + '</button>' + (logged ? '' : '<button class="btn-ghost" type="button" data-skland-action="start">登录 / 同步森空岛</button>') + '</div></div>';
    }
    var we = efWar.data.warEchoes || {}; var seasons = we.seasons || [];
    var season = seasons.find(function (x) { return String(x.id) === String(efWar.seasonId); }) || seasons[seasons.length - 1] || null;
    var weeks = (season && season.weeks) || [];
    var week = weeks.find(function (x) { return String(x.id) === String(efWar.weekId); });
    if (!week && weeks.length) { var now = Date.now(); week = weeks.find(function (x) { var st = Number(x.startTs), en = Number(x.endTs); if (st < 1e12) st *= 1000; if (en < 1e12) en *= 1000; return st <= now && now <= en; }) || weeks[weeks.length - 1]; efWar.weekId = String(week.id || ""); }
    var seasonSel = '<select data-efwar-season>' + seasons.map(function (s) { return '<option value="' + esc(String(s.id || "")) + '"' + (season && String(s.id) === String(season.id) ? " selected" : "") + '>' + esc(efWarCn(s.name || s.id)) + '</option>'; }).join("") + '</select>';
    var weekSel = '<select data-efwar-week>' + weeks.map(function (w) { return '<option value="' + esc(String(w.id || "")) + '"' + (week && String(w.id) === String(week.id) ? " selected" : "") + '>' + esc(efWarCn(w.name || w.id)) + '</option>'; }).join("") + '</select>';
    function teamHTML(rec) {
      var arr = (rec && rec.chars) || [];
      if (!arr.length) return '<span class="fun-note">暂无编队记录</span>';
      return '<div class="fun-ops">' + arr.map(function (c) {
        var ch = null;
        var cname = String(c.name || c.charName || "").trim();
        if (cname && charIndex[cname]) ch = charIndex[cname];
        if (!ch && cname && state && state.data && Array.isArray(state.data.characters)) {
          var cnameLow = cname.toLowerCase();
          for (var ci = 0; ci < state.data.characters.length; ci++) {
            var cc = state.data.characters[ci]; if (!cc) continue;
            var cn = String(cc.name || "").trim(), cf = String(cc.file || "").trim().toLowerCase();
            if (cn === cname || (cf && cf === cnameLow)) { ch = cc; break; }
          }
        }
        var cid = String(c.charId || c.id || "").trim();
        if (!ch && cid) { for (var ck in charIndex) { var cx = charIndex[ck]; if (cx && String(cx.charId || cx.id || "").trim() === cid) { ch = cx; break; } } }
        var name = c.name || c.charName || (ch && ch.name) || cid || "未知干员";
        var ava = c.avatarUrl || (ch && (ch.avatarLocal || ch.avatar)) || "";
        var potRaw = c.potentialLevel != null ? c.potentialLevel : (c.potentialRank != null ? c.potentialRank : c.potential);
        var potTxt = (potRaw != null && isFinite(Number(potRaw))) ? ("潜能 " + Number(potRaw)) : "";
        var weapon = c.weapon || c.weaponName || (ch && ch.weapon) || "";
        var wobj = (weapon && typeof weaponMap !== "undefined") ? weaponMap[weapon] : null;
        var wicon = wobj ? (wobj.iconLocal || wobj.icon || "") : "";
        var wHtml = weapon ? '<span class="fun-war-weapon">' + (wicon ? '<img src="' + esc(wicon) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : '') + '<span>' + esc(weapon) + '</span></span>' : '<span class="fun-war-weapon is-empty"><span>武器未记录</span></span>';
        return '<span class="fun-op fun-war-op" title="' + esc((c.evolvePhase != null ? "精英" + c.evolvePhase + " " : "") + (potRaw != null ? "潜能" + potRaw + " " : "") + (weapon ? "武器：" + weapon : "")) + '">' + (ava ? '<img class="fun-war-ava" src="' + esc(ava) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : '<span class="fun-war-ava is-empty">' + esc(String(name || "?").slice(0, 1)) + '</span>') + '<span class="fun-war-name">' + esc(name) + '</span>' + '<em class="fun-war-meta">' + (c.level != null ? "Lv." + esc(c.level) : "Lv.—") + (potTxt ? " · " + esc(potTxt) : "") + '</em>' + wHtml + '</span>';
      }).join("") + '</div>';
    }
    function dungeonLine(label, d) {
      if (!d) return "";
      var stateTxt = d.isPass ? '<span class="fun-tag" style="border-color:var(--accent);color:var(--accent)">已通关</span>' : '<span class="fun-tag">未通关</span>';
      var dur = d.bestRecord && d.bestRecord.passTs ? efWarDur(d.bestRecord.passTs) : "";
      return '<div class="fun-war-diff"><div class="fun-war-diff-head"><b>' + esc(label) + '</b>' + stateTxt + (d.plusTask ? ' <span class="fun-tag">增辉</span>' : '') + (dur ? '<span class="fun-note">最佳用时 ' + esc(dur) + '</span>' : '') + '</div>' + (d.isPass && d.bestRecord ? teamHTML(d.bestRecord) : '') + (d.firstPassTs ? '<span class="fun-note">首通：' + esc(efWarTime(d.firstPassTs)) + '</span>' : '') + '</div>';
    }
    var groups = (week && week.dungeonGroups) || [];
    var chartRows = [], passCount = 0, totalCount = 0;
    groups.forEach(function (g) {
      ["normalDungeon", "hardDungeon", "cruelDungeon"].forEach(function (dk) {
        var d = g && g[dk]; if (!d) return; totalCount++;
        if (d.isPass) { passCount++; var sec = d.bestRecord && Number(d.bestRecord.passTs); if (isFinite(sec) && sec > 0) chartRows.push({ name: efWarCn(g.name || "关卡组") + " · " + (dk === "normalDungeon" ? "普通" : dk === "hardDungeon" ? "困难" : "残酷"), sec: sec }); }
      });
    });
    chartRows.sort(function (a, b) { return a.sec - b.sec; });
    var maxSec = Math.max.apply(null, chartRows.map(function (x) { return x.sec; }).concat([1]));
    var avgSec = chartRows.length ? chartRows.reduce(function (n, x) { return n + x.sec; }, 0) / chartRows.length : 0;
    var bestSec = chartRows.length ? chartRows[0].sec : 0;
    var chartHtml = '<div class="war-summary"><div class="war-stat"><em>已通关 / 关卡数</em><b>' + passCount + ' / ' + totalCount + '</b></div><div class="war-stat"><em>最佳用时</em><b>' + (bestSec ? esc(efWarDur(bestSec)) : "—") + '</b></div><div class="war-stat"><em>平均用时</em><b>' + (avgSec ? esc(efWarDur(avgSec)) : "—") + '</b></div><div class="war-stat"><em>记录队伍</em><b>' + (groups.reduce(function (n, g) { return n + ["normalDungeon", "hardDungeon", "cruelDungeon"].filter(function (dk) { var d = g && g[dk]; return d && d.isPass && d.bestRecord; }).length; }, 0)) + '</b></div></div>';
    if (chartRows.length) {
      chartHtml += '<div class="war-chart"><h4>各关卡最佳用时对比（越短越好）</h4>' + chartRows.slice(0, 10).map(function (x) {
        var pct = Math.max(4, Math.round(x.sec / maxSec * 100));
        return '<div class="war-bar-row"><span class="war-bar-name" title="' + esc(x.name) + '">' + esc(x.name) + '</span><span class="war-bar-track"><span class="war-bar-fill" style="width:' + pct + '%"></span></span><span class="war-bar-val">' + esc(efWarDur(x.sec)) + '</span></div>';
      }).join("") + '</div>';
    }
    var groupsHtml = groups.map(function (g) {
      return '<details class="fun-card"><summary><span class="fun-card-main"><b>' + esc(efWarCn(g.name || "关卡组")) + '</b><em>星级 ' + esc(g.star != null ? g.star : "—") + (g.plusTask ? ' · 增辉' : '') + '</em></span></summary><div class="fun-card-body">' + dungeonLine("普通", g.normalDungeon) + dungeonLine("困难", g.hardDungeon) + dungeonLine("残酷", g.cruelDungeon) + '</div></details>';
    }).join("");
    var ach = (we.achieves || []).map(function (a) { return '<span class="fun-tag">' + esc(a.name || "") + (a.star != null ? " ★" + esc(a.star) : "") + '</span>'; }).join("");
    return '<div class="ark-card"><h3 class="home-sec">战争回响</h3><div class="ark-toolbar"><label>赛季' + seasonSel + '</label><label>轮换' + weekSel + '</label><button class="btn-ghost" type="button" data-efwar-refresh="1">刷新</button></div>' + chartHtml +
      (season ? '<div class="fun-kv-grid"><span class="fun-kv"><em>当前赛季</em><b>' + esc(efWarCn(season.name || season.id)) + '</b></span><span class="fun-kv"><em>周期</em><b>' + esc(efWarTime(season.startTs)) + ' → ' + esc(efWarTime(season.endTs)) + '</b></span><span class="fun-kv"><em>赛季评级</em><b>' + esc(efWarRating(season.stars, season.allPlusTasks)) + '</b></span><span class="fun-kv"><em>星级</em><b>' + esc(season.stars != null ? season.stars : "—") + (season.allPlusTasks ? ' · 增辉全通' : '') + '</b></span></div>' : '<p class="fun-note">暂无赛季数据</p>') +
      (week ? '<div class="fun-kv-grid" style="margin-top:6px"><span class="fun-kv"><em>当前轮换</em><b>' + esc(efWarCn(week.name || week.id)) + '</b></span><span class="fun-kv"><em>轮换周期</em><b>' + esc(efWarTime(week.startTs)) + ' → ' + esc(efWarTime(week.endTs)) + '</b></span><span class="fun-kv"><em>轮换评级</em><b>' + esc(efWarRating(week.stars, week.allPlusTasks)) + '</b></span></div>' : '') +
      (ach ? '<div class="fun-block"><h4>荣誉</h4><div class="fun-tags">' + ach + '</div></div>' : '') +
      '<div class="fun-war-groups">' + (groupsHtml || '<p class="fun-note">该轮换暂无通关记录或数据</p>') + '</div>' +
      (efWar.data.source === "detail" ? '<p class="fun-note">详细战绩接口未返回具体轮换记录' + (efWar.data.warError ? '（' + esc(String(efWar.data.warError).slice(0, 60)) + '）' : '') + '，当前显示的是角色卡摘要；请重新同步森空岛后再试。</p>' : '') +
      (efWar.roleName ? '<p class="fun-note">角色：' + esc(efWar.roleName) + (efWar.roleId ? " · " + esc(efWar.roleId) : "") + '</p>' : '') + '</div>';
  }
  var OFFICIAL_MUSIC = {
    endfield: {
      title: "明日方舟：终末地", badge: "官方影像 / BGM", officialName: "明日方舟终末地（官方 B 站账号）", officialUrl: "https://space.bilibili.com/1265652806/video",
      note: "终末地官方暂未提供可独立播放的纯音频 OST 接口；这里嵌入官方账号公开的 PV / 影像（含官方 BGM），可直接在站内观看收听，也可跳转官方账号。",
      items: [
        { title: "《明日方舟：终末地》TGA2026 宣传 PV", bv: "BV1VeCWzJEgS", date: "2026-12-11", tag: "官方 PV" },
        { title: "《明日方舟：终末地》公测 PV：Back to Endfield", bv: "BV1XTkNB3Er9", date: "2026-01-16", tag: "公测 PV" },
        { title: "《明日方舟：终末地》干员影像-「群像：信号预联」", bv: "BV1yGyaz8EXM", date: "2026-11-21", tag: "干员影像" },
        { title: "「2027 终末回响专场演出-镌宇留声」先导预告", bv: "BV1GF17zKEiP", date: "2026-11-27", tag: "演出 / 音乐" }
      ]
    },
    arknights: {
      title: "明日方舟", badge: "塞壬唱片 / 官方 EP", officialName: "塞壬唱片-MSR 官网", officialUrl: "https://monster-siren.hypergryph.com/",
      note: "明日方舟官方音乐来自塞壬唱片-MSR；页面嵌入官方 B 站 EP 视频，并提供塞壬唱片官网入口。音频与版权归官方所有，不在本站搬运。",
      items: [
        { title: "《明日方舟》EP - December Will Shine", bv: "BV1T6S4zeEfK", date: "2026-12-24", tag: "官方 EP" },
        { title: "《明日方舟》EP - 午夜钟敲十三下", bv: "BV16f1izBEZq", date: "2026-12-02", tag: "官方 EP" },
        { title: "《明日方舟》EP - A Necessary Message", bv: "BV16fsf6PEBH", date: "2026-10-29", tag: "官方 EP" },
        { title: "《明日方舟》EP - Heavenly Me", bv: "BV18JGbzjEn4", date: "2025-05-01", tag: "官方 EP" },
        { title: "《明日方舟》EP - Mystic Light Quest", bv: "BV1Ky411q7QC", date: "2024-08-01", tag: "官方 EP" },
        { title: "《明日方舟》EP - 浸春芜", bv: "BV1F7421T7dr", date: "2024-02-01", tag: "官方 EP" }
      ]
    }
  };
  var musicViewGame = "endfield", musicViewIdx = 0;
  function renderMusicView(game) {
    musicViewGame = game === "arknights" ? "arknights" : "endfield";
    var d = OFFICIAL_MUSIC[musicViewGame];
    var root = document.getElementById("music-root"); if (!root) return;
    if (musicViewIdx >= d.items.length) musicViewIdx = 0;
    var cur = d.items[musicViewIdx];
    var list = d.items.map(function (x, i) {
      return '<button type="button" class="music-item' + (i === musicViewIdx ? " is-active" : "") + '" data-music-idx="' + i + '"><span class="music-tag">' + esc(x.tag) + '</span><b>' + esc(x.title) + '</b><em>' + esc(x.date) + '</em></button>';
    }).join("");
    root.innerHTML = '<div class="ark-head"><h2>音乐</h2><span class="arch-en">OFFICIAL MUSIC</span></div>' +
      '<p class="plan-note">' + esc(d.note) + '</p>' +
      '<div class="music-player-card"><div class="music-now"><span class="music-tag">' + esc(cur.tag) + '</span><b>' + esc(cur.title) + '</b><span>' + esc(cur.date) + '</span></div>' +
      '<div class="music-frame"><iframe id="music-frame" src="https://player.bilibili.com/player.html?bvid=' + esc(cur.bv) + '&page=1&high_quality=1&danmaku=0" title="' + esc(cur.title) + '" loading="lazy" allowfullscreen></iframe></div>' +
      '<div class="ark-toolbar"><a class="btn-ghost" href="https://www.bilibili.com/video/' + esc(cur.bv) + '/" target="_blank" rel="noopener noreferrer">在 B 站打开 ↗</a><a class="btn-ghost" href="' + esc(d.officialUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(d.officialName) + ' ↗</a></div></div>' +
      '<div class="music-list-head"><b>' + esc(d.title) + ' 官方音乐 / 影像</b><span>点击切换曲目</span></div><div class="music-list">' + list + '</div>' +
      '<p class="ark-note">视频嵌入自 Bilibili 官方账号；若嵌入播放受限，可点「在 B 站打开」观看。官方音乐版权归鹰角网络 / 塞壬唱片所有。</p>';
  }
  var voiceSel = { arknights: { char: "amiya", lang: "", idx: 0 }, endfield: { char: "perlica", lang: "zh", idx: 0 } };
  var voiceLoading = false, voiceAudioEl = null;
  function voiceEnsureAudio() { if (!voiceAudioEl) { voiceAudioEl = new Audio(); voiceAudioEl.preload = "auto"; window.__EF_VOICE_AUDIO__ = voiceAudioEl; } return voiceAudioEl; }
  function voiceLoadData(cb) {
    if (window.__EF_VOICE_DATA__) { cb(); return; }
    if (voiceLoading) return; voiceLoading = true;
    var sc = document.createElement("script"); sc.charset = "utf-8"; sc.src = window.__EF_DATA_URL__ ? window.__EF_DATA_URL__("arknights-voice-data.js") : "arknights-voice-data.js?v=20261226a";
    sc.onload = function () { voiceLoading = false; cb(); };
    sc.onerror = function () { voiceLoading = false; cb(); };
    document.body.appendChild(sc);
  }
  function renderVoicePage(root, game) {
    if (!root) return;
    game = game === "arknights" ? "arknights" : "endfield";
    if (!window.__EF_VOICE_DATA__) { root.innerHTML = '<div class="ark-card">正在加载角色语音数据…</div>'; voiceLoadData(function () { renderVoicePage(root, game); }); return; }
    var data = window.__EF_VOICE_DATA__; var g = (data[game] || {}); var chars = Object.keys(g); if (!chars.length) { root.innerHTML = '<div class="ark-card">暂无角色语音数据</div>'; return; }
    var st = voiceSel[game]; if (!st.lang) st.lang = greetLang();
    if (!g[st.char]) st.char = chars[0];
    var ch = g[st.char]; var items = ch.items || []; if (st.idx >= items.length) st.idx = 0;
    var tabs = chars.map(function (k) { return '<button class="btn-ghost' + (k === st.char ? " is-active" : "") + '" type="button" data-voice-char="' + esc(game + "|" + k) + '">' + esc(g[k].name) + '</button>'; }).join("");
    var langs = [["zh","中文"],["en","English"],["ja","日本語"],["ko","한국어"]];
    var langBtns = st.char === "amiya" ? langs.map(function (x) { return '<button class="btn-ghost' + (st.lang === x[0] ? " is-active" : "") + '" type="button" data-voice-lang="' + esc(game + "|" + x[0]) + '">' + x[1] + '</button>'; }).join("") : '';
    var list = items.map(function (it, i) {
      var aud = (it.audio && (it.audio[st.lang] || it.audio.zh)) || ""; var has = !!(it.audio && (it.audio[st.lang] || (st.char === "perlica" && it.audio.zh)));
      return '<button type="button" class="voice-item' + (i === st.idx ? " is-active" : "") + '" data-voice-item="' + esc(game + "|" + st.char + "|" + i) + '"><span class="voice-item-head"><b>' + esc(it.title) + '</b>' + (it.link ? '<em>外部视频</em>' : (has ? '<em>' + (it.audio[st.lang] ? "" : "中文") + '</em>' : '<em>暂无该语种</em>')) + '</span><span class="voice-item-text">' + esc(it.text) + '</span></button>';
    }).join("");
    var cur = items[st.idx] || {};
    root.innerHTML = '<div class="ark-head"><h2>角色语音</h2><span class="arch-en">CHARACTER VOICES</span></div>' +
      '<p class="plan-note">收录阿米娅 / 佩丽卡的非战斗状态语音（不含作战中、行动、部署等战斗语音）；点击状态即可播放对应官方 CV 语音。阿米娅支持中/英/日/韩四语，佩丽卡目前为中文官方语音。</p>' +
      '<div class="ark-toolbar"><span class="ark-muted">角色</span>' + tabs + '</div>' +
      (langBtns ? '<div class="ark-toolbar"><span class="ark-muted">语言</span>' + langBtns + '</div>' : '') +
      '<div class="voice-layout"><div class="voice-list">' + list + '</div><div class="voice-side"><div class="voice-now"><span class="voice-kicker">' + esc(ch.name) + (ch.cv && ch.cv[st.lang] ? ' · CV ' + ch.cv[st.lang] : '') + '</span><h3>' + esc(cur.title || "—") + '</h3><p>' + esc(cur.text || "") + '</p><div class="voice-status" id="voice-page-status">点击左侧状态播放语音</div>' + (cur.link ? '<a class="btn-ghost" href="' + esc(cur.link) + '" target="_blank" rel="noopener noreferrer">在 B 站打开完整语音合集 ↗</a>' : '') + '</div>' + (ch.note ? '<p class="ark-note">' + esc(ch.note) + '</p>' : '') + '</div></div>';
    if (cur.link && !(cur.audio && cur.audio[st.lang])) { /* no auto audio */ }
  }
  function playVoiceItem(game, char, idx) {
    var data = window.__EF_VOICE_DATA__; if (!data) return;
    var g = data[game] || {}; var ch = g[char]; if (!ch) return;
    var it = (ch.items || [])[idx]; if (!it) return;
    var st = voiceSel[game]; st.char = char; st.idx = idx;
    var root = document.getElementById(game === "arknights" ? "ark-root-voice" : "voice-root");
    var status = document.getElementById("voice-page-status");
    if (it.link && !(it.audio && (it.audio[st.lang] || it.audio.zh))) { try { window.open(it.link, "_blank", "noopener"); } catch (e) {} if (status) status.textContent = "已打开外部语音合集"; return; }
    var src = it.audio && (it.audio[st.lang] || it.audio.zh); if (!src) { if (status) status.textContent = "该语种暂无官方语音"; return; }
    try { if (window.__EF_BGM_PAUSE__) window.__EF_BGM_PAUSE__(); } catch (e) {}
    try { if (typeof greetAudio !== "undefined" && greetAudio) { greetAudio.pause(); greetAudio.currentTime = 0; greetPlaying = false; } } catch (e) {}
    var a = voiceEnsureAudio(); a.onended = function () { var el = document.getElementById("voice-page-status"); if (el) el.textContent = "播放完毕"; };
    a.ontimeupdate = null;
    a.src = src; a.currentTime = 0;
    if (typeof it.start === "number") a.currentTime = it.start;
    if (typeof it.end === "number") a.ontimeupdate = function () { if (a.currentTime >= it.end) { try { a.pause(); } catch (e) {} a.ontimeupdate = null; var el = document.getElementById("voice-page-status"); if (el) el.textContent = "播放完毕"; } };
    if (status) status.textContent = "正在播放：" + it.title;
    var pr = a.play(); if (pr && pr.catch) pr.catch(function () { if (status) status.textContent = "浏览器拦截了播放，请再点一次状态"; });
  }
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var vc = t.closest("[data-voice-char]"); if (vc) { var p = String(vc.getAttribute("data-voice-char")).split("|"); voiceSel[p[0]].char = p[1]; voiceSel[p[0]].idx = 0; renderVoicePage(document.getElementById(p[0] === "arknights" ? "ark-root-voice" : "voice-root"), p[0]); return; }
    var vl = t.closest("[data-voice-lang]"); if (vl) { var q = String(vl.getAttribute("data-voice-lang")).split("|"); voiceSel[q[0]].lang = q[1]; renderVoicePage(document.getElementById(q[0] === "arknights" ? "ark-root-voice" : "voice-root"), q[0]); return; }
    var vi = t.closest("[data-voice-item]"); if (vi) { var r = String(vi.getAttribute("data-voice-item")).split("|"); voiceSel[r[0]].idx = Number(r[2]) || 0; var rootEl = document.getElementById(r[0] === "arknights" ? "ark-root-voice" : "voice-root"); renderVoicePage(rootEl, r[0]); playVoiceItem(r[0], r[1], Number(r[2]) || 0); return; }
  });
  var OUTPOST_SETTLEMENTS = [{"id":"stm_hongs_1","region":"武陵","name":"联合科考基地","levels":[{"level":1,"levelUpExp":250000},{"level":2,"levelUpExp":1450000},{"level":3,"levelUpExp":3000000},{"level":4,"levelUpExp":0}]},{"id":"stm_tundra_2","region":"四号谷地","name":"基建前站","levels":[{"level":1,"levelUpExp":75000},{"level":2,"levelUpExp":378000},{"level":3,"levelUpExp":1566000},{"level":4,"levelUpExp":0}]},{"id":"stm_hongs_2","region":"武陵","name":"心脏修缮站","levels":[{"level":1,"levelUpExp":320000},{"level":2,"levelUpExp":800000},{"level":3,"levelUpExp":1800000},{"level":4,"levelUpExp":0}]},{"id":"stm_tundra_3","region":"四号谷地","name":"灾后恢复前哨","levels":[{"level":1,"levelUpExp":49000},{"level":2,"levelUpExp":326000},{"level":3,"levelUpExp":1408000},{"level":4,"levelUpExp":0}]},{"id":"stm_hongs_3","region":"武陵","name":"盈天台建设站","levels":[{"level":1,"levelUpExp":280000},{"level":2,"levelUpExp":660000},{"level":3,"levelUpExp":1600000},{"level":4,"levelUpExp":0}]},{"id":"stm_tundra_1","region":"四号谷地","name":"难民暂居处","levels":[{"level":1,"levelUpExp":12000},{"level":2,"levelUpExp":163000},{"level":3,"levelUpExp":917000},{"level":4,"levelUpExp":0}]}];
  var outpostSettlement = "all", outpostLevel = "all";
  function outpostRegion(c) { return c.domain === "domain_2" ? "武陵" : "四号谷地"; }
  function outpostCostLabel(r) { return r >= 4 ? "高" : r >= 3 ? "中" : "低"; }
  function outpostIconSVG(name) {
    var bat = /电池/.test(name); var tier = /高/.test(name) ? 3 : /低/.test(name) ? 1 : 2;
    var wl = /武陵/.test(name); var col = wl ? (tier === 3 ? "#7FE3D4" : tier === 2 ? "#5BB8AD" : "#3E8C84") : (tier === 3 ? "#FFD54A" : tier === 2 ? "#B9C4D0" : "#D08A5A");
    var inner;
    if (bat) {
      inner = '<rect x="8" y="13" width="29" height="23" rx="4" fill="#1B2026" stroke="' + col + '" stroke-width="3"/><rect x="37" y="20" width="5" height="9" rx="1.5" fill="' + col + '"/>' +
        '<rect x="12" y="18" width="6" height="13" rx="1.5" fill="' + col + '"/>' + (tier >= 2 ? '<rect x="20" y="18" width="6" height="13" rx="1.5" fill="' + col + '"/>' : '') + (tier >= 3 ? '<rect x="28" y="18" width="5" height="13" rx="1.5" fill="' + col + '"/>' : '');
    } else {
      inner = '<path d="M24 7l14 8v16l-14 9-14-9V15z" fill="#1B2026" stroke="' + col + '" stroke-width="3"/><path d="M24 14l8 5v10l-8 5-8-5V19z" fill="' + col + '" opacity=".75"/>';
    }
    return '<svg class="outpost-ico" viewBox="0 0 48 48" aria-hidden="true"><title>' + esc(name) + '</title>' + inner + '</svg>';
  }
  function outpostCleanWiki(x) { return String(x || "").replace(/\{\{Color\|([^|}]+)\|[^}]*\}\}/g, "$1").replace(/\{\{[^}]*\}\}/g, "").replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, "$2").replace(/\[\[([^\]]+)\]\]/g, "$1").replace(/<[^>]+>/g, "").trim(); }
  function outpostData() { return window.__OUTPOST_DATA__ || null; }
  var OUTPOST_TERM_CN = { "Rhodes Island": "罗德岛", "Endfield Industries": "终末地工业", "Hongshan Academy of Sciences (HAS)": "宏山科学院", "Hongshan Academy of Sciences": "宏山科学院", "Cabal of Tranquility": "寂语修会", "United Workers' Syndicates of Talos II": "塔罗斯II联合工人联合会", "United Workers' Syndicates of Talos-II": "塔罗斯II联合工人联合会", "Creative": "创造", "Charity": "慈善", "Nature": "自然", "Technology": "科技", "Culture": "文化", "Originium Arts": "源石技艺", "Agility": "敏捷", "Team Management": "团队管理", "Epiphany": "灵感", "Situational Analysis": "形势分析", "Combat Technique": "战斗技巧", "Constitution": "体质" };
  var OUTPOST_PROP_CN = { "Improvisation Expert": "即兴专家", "Mastery of Pen and Blade": "文武双全", "Engineering Control": "工程管控", "Xiranite Scripting": "息壤术式", "Rapid Currents": "湍流迅行", "Turn Scrap to Treasure": "变废为宝", "SAR Response": "搜救响应", "Humanistic Spirit": "人文精神", "Active Defense": "主动防御", "Nature's Overwatch": "自然守望", "Arts Proficiency": "技艺精通", "Infrastructure Technology": "基建技术", "People-Centric Construction": "以人为本建设", "Strategic Position": "战略位置", "Skilled Diplomat": "外交能手", "Industrial Inspiration": "工业灵感", "Sample Gathering": "样本采集", "Survival Knowledge": "生存知识" };
  function outpostTermCN(x) { x = String(x || "").trim(); return OUTPOST_TERM_CN[x] || x; }
  function outpostEligible(op) {
    var D = outpostData(); if (!D || !op || !op.props) return [];
    var out = [];
    (D.characters || []).forEach(function (c) {
      var reasons = [];
      function add(label, hay) { if (hay && reasons.indexOf(label) < 0) reasons.push(label); }
      op.props.forEach(function (p) {
        if (p.faction) { String(p.faction).split(/;|\//).map(function (x) { return x.trim().toLowerCase(); }).forEach(function (f) { if (f && c.faction && f === String(c.faction).toLowerCase()) add("阵营：" + outpostTermCN(c.faction), true); }); }
        if (p.hobby) { String(p.hobby).split(/;|\//).map(function (x) { return x.trim().toLowerCase(); }).forEach(function (h) { if (h && (c.hobby || []).some(function (x) { return String(x).toLowerCase() === h; })) add("爱好：" + outpostTermCN(p.hobby), true); }); }
        if (p.expertise) { String(p.expertise).split(/;|\//).map(function (x) { return x.trim().toLowerCase(); }).forEach(function (e) { if (e && (c.exp || []).some(function (x) { return String(x).toLowerCase() === e; })) add("专长：" + outpostTermCN(p.expertise), true); }); }
      });
      if (reasons.length) out.push({ name: c.name, avatar: c.avatar || "", reasons: reasons });
    });
    return out;
  }
  function outpostGoodsHTML(op) {
    var D = outpostData(); if (!D || !op.tiers) return '';
    var html = '';
    op.tiers.forEach(function (arr, idx) {
      if (!arr || !arr.length) return;
      html += '<div class="outpost-tier"><div class="outpost-tier-label">据点 ' + (idx + 1) + ' 级可兑换</div><div class="outpost-goods">' + arr.map(function (en) {
        var it = (D.items || {})[en] || {}; var cn = it.cn || en; var icon = it.icon || '';
        return '<span class="outpost-good" title="' + esc(en) + '">' + (icon ? '<img loading="lazy" src="' + esc(icon) + '" alt="' + esc(cn) + '" onerror="this.style.display=\'none\'">' : '') + '<b>' + esc(cn) + '</b></span>';
      }).join("") + '</div></div>';
    });
    return html;
  }
  function outpostOperatorHTML(op) {
    var D = outpostData(); var elig = outpostEligible(op);
    var props = (op.props || []).map(function (p) {
      var crit = [];
      if (p.faction) crit.push("阵营：" + String(p.faction).split(/;|\//).map(function (x) { return outpostTermCN(outpostCleanWiki(x)); }).join(" / "));
      if (p.hobby) crit.push("爱好：" + outpostTermCN(outpostCleanWiki(p.hobby)));
      if (p.expertise) crit.push("专长：" + outpostTermCN(outpostCleanWiki(p.expertise)));
      return '<div class="outpost-prop"><b>' + esc(OUTPOST_PROP_CN[p.name] || p.name || "") + '</b><span>' + esc(crit.join(" · ")) + '</span><em>每获得 1 点据点发展值 / 调度券，有 20% 概率额外 +1</em></div>';
    }).join("");
    var ops = elig.length
      ? '<div class="outpost-ops">' + elig.map(function (x) { return '<span class="outpost-op" title="' + esc(x.reasons.join("；")) + '">' + (x.avatar ? '<img loading="lazy" src="' + esc(x.avatar) + '" alt="" onerror="this.style.display=\'none\'">' : '') + '<b>' + esc(x.name) + '</b><em>' + esc(x.reasons[0]) + '</em></span>'; }).join("") + '</div><p class="ark-note">以上干员满足任一据点加成条件，派驻后可使贸易获得的据点发展值 / 调度券有 20% 概率额外 +1；具体以游戏内为准。</p>'
      : '<p class="ark-note">未在当前本地干员库中找到满足条件的干员，请按上方条件选择。</p>';
    return '<div class="outpost-assign"><h4>最适合派驻的干员</h4>' + (ops || '') + '<div class="outpost-props">' + props + '</div></div>';
  }
  function renderOutpostView() {
    var root = document.getElementById("outpost-root"); if (!root) return;
    var lv = outpostLevel || "all", sid = outpostSettlement || "all";
    var D = outpostData();
    if (!D) { root.innerHTML = '<div class="ark-head"><h2>据点升级</h2><span class="arch-en">OUTPOST TRADING</span></div><div class="ark-card">正在加载据点资源数据…</div>'; var sc = document.createElement("script"); sc.charset = "utf-8"; sc.src = window.__EF_DATA_URL__ ? window.__EF_DATA_URL__("outpost-data.js") : "outpost-data.js?v=20261227a"; sc.onload = function () { renderOutpostView(); }; document.body.appendChild(sc); return; }
    var byId = {}; (D.outposts || []).forEach(function (o) { byId[o.id] = o; });
    var settlements = OUTPOST_SETTLEMENTS.filter(function (c) { return sid === "all" || c.id === sid; });
    var cards = [];
    settlements.forEach(function (st) {
      var wiki = byId[st.id] || {};
      st.levels.forEach(function (L) {
        if (L.level >= 4 || !L.levelUpExp) return;
        if (lv !== "all" && String(L.level) !== String(lv)) return;
        var pros = String(wiki.prosperity || "").split(";").map(function (x) { return x.trim(); });
        var prod = String(wiki.production || "").split(";").map(function (x) { return x.trim(); });
        var cap = String(wiki.capacity || "").split(";").map(function (x) { return x.trim(); });
        cards.push('<article class="outpost-card"><div class="outpost-photo-wrap">' + (wiki.image ? '<img class="outpost-photo" loading="lazy" src="' + esc(wiki.image) + '" alt="' + esc(st.name) + '" onerror="this.parentNode.style.display=\'none\'">' : '') + '</div>' +
          '<div class="outpost-head"><div><span class="outpost-lv">' + esc(st.region) + ' · ' + esc(st.name) + '</span><h3>' + L.level + ' 级 → ' + (L.level + 1) + ' 级</h3><span class="outpost-type">升级所需据点发展值：' + L.levelUpExp.toLocaleString("en-US") + '</span><span class="outpost-type">每小时调度券：' + esc(prod[L.level] || "—") + ' · 容量：' + esc(cap[L.level] || "—") + '</span></div></div>' +
          '<div class="outpost-goods-all"><h4>全部资源交换</h4>' + outpostGoodsHTML(wiki) + '</div>' +
          outpostOperatorHTML(wiki) +
          '<p class="ark-note">数据来源：endfield.wiki.gg 据点 / 物品 / 干员资料；资源图片为游戏图标本地镜像。</p></article>');
      });
    });
    var settleBtns = '<button class="btn-ghost' + (sid === "all" ? " is-active" : "") + '" type="button" data-outpost-settle="all">全部据点（6）</button>' + OUTPOST_SETTLEMENTS.map(function (c) { return '<button class="btn-ghost' + (sid === c.id ? " is-active" : "") + '" type="button" data-outpost-settle="' + esc(c.id) + '">' + esc(c.name) + '</button>'; }).join("");
    root.innerHTML = '<div class="ark-head"><h2>据点升级</h2><span class="arch-en">OUTPOST TRADING</span></div>' +
      '<p class="plan-note">当前版本共 <b>6 个据点</b>：四号谷地 3 个（难民暂居处 / 基建前站 / 灾后恢复前哨），武陵 3 个（联合科考基地 / 心脏修缮站 / 盈天台建设站）。每个据点分 1→2、2→3、3→4 级；下方列出全部可交换资源、真实物品图标、据点图片与最适合派驻的干员。</p>' +
      '<div class="ark-toolbar"><span class="ark-muted">据点</span>' + settleBtns + '</div>' +
      '<div class="ark-toolbar"><span class="ark-muted">等级</span><button class="btn-ghost' + (lv === "all" ? " is-active" : "") + '" type="button" data-outpost-lv="all">全部</button><button class="btn-ghost' + (lv === "1" ? " is-active" : "") + '" type="button" data-outpost-lv="1">1→2</button><button class="btn-ghost' + (lv === "2" ? " is-active" : "") + '" type="button" data-outpost-lv="2">2→3</button><button class="btn-ghost' + (lv === "3" ? " is-active" : "") + '" type="button" data-outpost-lv="3">3→4</button></div>' +
      '<div class="outpost-grid">' + (cards.length ? cards.join("") : '<div class="ark-card">当前筛选没有可升级的据点（4 级为满级）。</div>') + '</div>' +
      '<p class="ark-note">数据来源：endfield.wiki.gg（Outpost / Item / Operator infobox），资源图标与据点图片已本地缓存；据点加成与干员条件以游戏内实际为准。</p>';
  }
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var lvBtn = t.closest("[data-outpost-lv]"); if (lvBtn) { outpostLevel = lvBtn.getAttribute("data-outpost-lv") || "all"; renderOutpostView(); return; }
    var stBtn = t.closest("[data-outpost-settle]"); if (stBtn) { outpostSettlement = stBtn.getAttribute("data-outpost-settle") || "all"; renderOutpostView(); return; }
  });
  var encyTab = "enemies", encyQ = "", encyLimit = 60, encyLoading = false;
  function loadEncyclopediaData(force, cb) {
    if (window.__EF_ENCYCLOPEDIA__ && !force) { if (cb) cb(); return; }
    if (encyLoading) return; encyLoading = true;
    var sc = document.createElement("script"); sc.charset = "utf-8"; sc.src = window.__EF_DATA_URL__ ? window.__EF_DATA_URL__("endfield-encyclopedia-data.js") : ("endfield-encyclopedia-data.js?v=20261226c" + (force ? "&t=" + Date.now() : ""));
    sc.onload = function () { encyLoading = false; if (cb) cb(); else if (state.view === "encyclopedia") renderEncyclopediaView(); };
    sc.onerror = function () { encyLoading = false; if (state.view === "encyclopedia") renderEncyclopediaView(); };
    document.body.appendChild(sc);
  }
  function renderEncyclopediaView() {
    var root = document.getElementById("encyclopedia-root"); if (!root) return;
    if (!window.__EF_ENCYCLOPEDIA__) { loadEncyclopediaData(false); root.innerHTML = '<div class="ark-card">正在加载终末地百科全书数据…</div>'; return; }
    var data = window.__EF_ENCYCLOPEDIA__; var tab = encyTab === "devices" ? "devices" : "enemies";
    var all = (data[tab] || []); var q = (encyQ || "").trim().toLowerCase();
    var list = all.filter(function (x) { return !q || (x.name + " " + (x.desc || "")).toLowerCase().indexOf(q) >= 0; });
    var shown = list.slice(0, encyLimit || 60);
    var cards = shown.map(function (x, i) { return '<button class="ency-card" type="button" data-ency-item="' + tab + '|' + all.indexOf(x) + '"><div class="ency-img"><img loading="lazy" src="' + esc(window.__EF_IMG_PROXY__ ? window.__EF_IMG_PROXY__(x.img) : x.img) + '" alt="' + esc(x.name) + '" onerror="this.style.display=\'none\'"></div><div class="ency-body"><b>' + esc(x.name) + '</b><p>' + esc((x.desc || "").slice(0, 110)) + '</p></div></button>'; }).join("");
    root.innerHTML = '<div class="ark-head"><h2>百科全书</h2><span class="arch-en">ENDFIELD · ENCYCLOPEDIA</span></div>' +
      '<p class="plan-note">终末地敌人与设备图鉴，图片来源 BWIKI 终末地 Wiki「敌对图鉴 / 设备图鉴」；数据随云端定时同步，点击卡片查看大图与详细信息。</p>' +
      '<div class="ark-toolbar"><button class="btn-ghost' + (tab === "enemies" ? " is-active" : "") + '" type="button" data-ency-tab="enemies">敌人图鉴（' + ((data.enemies || []).length) + '）</button><button class="btn-ghost' + (tab === "devices" ? " is-active" : "") + '" type="button" data-ency-tab="devices">设备图鉴（' + ((data.devices || []).length) + '）</button><button class="btn-ghost" type="button" data-ency-refresh="1">刷新图鉴</button></div>' +
      '<div class="ark-toolbar"><input type="search" data-ency-q placeholder="搜索敌人 / 设备名称或描述…" value="' + esc(encyQ || "") + '"><span class="ark-muted">显示 ' + Math.min(encyLimit || 60, list.length) + ' / ' + list.length + ' · 来源更新 ' + esc(data.generated || "") + '</span></div>' +
      '<div class="ency-grid">' + (cards || '<div class="ark-card">没有匹配的条目</div>') + '</div>' +
      (list.length > (encyLimit || 60) ? '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ency-more="1">加载更多（剩余 ' + (list.length - (encyLimit || 60)) + '）</button></div>' : '') +
      '<p class="ark-note">来源：' + esc(data.source || "") + ' · ' + esc(data.url || "") + '。图片版权归鹰角网络 / 原 Wiki 所有，本站仅作索引展示。</p>';
  }
  function openEncyModal(item) {
    var m = document.getElementById("ency-modal"); if (!m) { m = document.createElement("div"); m.id = "ency-modal"; m.className = "modal"; document.body.appendChild(m); }
    m.innerHTML = '<div class="modal-box ency-modal-box"><button class="modal-close" type="button" data-ency-close="1">关闭</button><h3>' + esc(item.name) + '</h3><div class="ency-big"><img src="' + esc(item.img) + '" alt="' + esc(item.name) + '" onerror="this.style.display=\'none\'"></div><div class="ency-desc">' + esc(item.desc || "") + '</div><div class="ark-toolbar">' + (item.link ? '<a class="btn-ghost" href="' + esc(item.link) + '" target="_blank" rel="noopener noreferrer">查看 Wiki 原页面 ↗</a>' : '') + '</div></div>';
    m.hidden = false;
  }
  document.addEventListener("click", function (e) {
    var nt = e.target; if (!nt || !nt.closest) return;
    if (!nt.closest("#ai-modal, #feedback-modal") && nt.closest(".nav-item, .game-btn, [data-nav], [data-ark-view], [data-home-go], #docs-entry, [data-sponsor-open], [data-changelog-open], [data-settings-open], [data-onboarding-open], [data-outpost-settle], [data-outpost-lv], [data-portal-game], [data-side-target]")) {
      ["ai-modal", "feedback-modal"].forEach(function (mid) { var mm = document.getElementById(mid); if (mm && !mm.hidden) mm.hidden = true; });
      var fbm = document.getElementById("feedback-modal"); if (fbm) fbm.innerHTML = "";
    }
  }, true);
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var et = t.closest("[data-ency-tab]"); if (et) { encyTab = et.getAttribute("data-ency-tab") === "devices" ? "devices" : "enemies"; encyLimit = 60; renderEncyclopediaView(); return; }
    var er = t.closest("[data-ency-refresh]"); if (er) { loadEncyclopediaData(true); renderEncyclopediaView(); return; }
    var em = t.closest("[data-ency-more]"); if (em) { encyLimit = (Number(encyLimit) || 60) + 60; renderEncyclopediaView(); return; }
    var ei = t.closest("[data-ency-item]"); if (ei) { var p = String(ei.getAttribute("data-ency-item")).split("|"); var list = (window.__EF_ENCYCLOPEDIA__ || {})[p[0]] || []; var it = list[Number(p[1]) || 0]; if (it) openEncyModal(it); return; }
    if (t.closest("[data-ency-close]")) { var mm = document.getElementById("ency-modal"); if (mm) mm.hidden = true; return; }
  });
  document.addEventListener("change", function (e) {
    var t = e.target; if (!t || !t.matches || !t.matches("[data-ency-q]")) return;
    clearTimeout(encyLoadTimer); var v = t.value; encyLoadTimer = setTimeout(function () { encyQ = v; encyLimit = 60; renderEncyclopediaView(); }, 220);
  });
  var encyLoadTimer = null;
  var charSkillQ = "";
  document.addEventListener("input", function (e) { if (e.target && e.target.matches && e.target.matches("[data-charskill-q]")) { charSkillQ = e.target.value || ""; renderCharSkillsView(); } });
  var silFilter = "all";
  function silThumb(src) {
    var s = String(src || ""); var name = s.split("/").pop().replace(/\.[^.]+$/, "");
    return "images/silhouette/thumbs/" + name + ".jpg";
  }
  function silElementInfo(el) {
    var m = { physical: ["物理", "物理"], heat: ["火", "灼热"], electric: ["电", "电磁"], cryo: ["冰", "寒冷"], natura: ["自然", "自然"] };
    var x = m[el] || null; return x ? { key: el, img: "images/icons/element/" + el + ".png", text: x[0], full: x[1] } : null;
  }
  function efElementIcon(el, withText, cls) {
    var m = { physical: ["物理", "物理"], heat: ["火", "灼热"], electric: ["电", "电磁"], cryo: ["冰", "寒冷"], natura: ["自然", "自然"] };
    var x = m[el]; if (!x) return "";
    return '<span class="ef-element' + (cls ? " " + cls : "") + '" title="' + esc(x[1]) + '"><img class="ef-el-ico" src="images/icons/element/' + esc(el) + '.png" alt="' + esc(x[0]) + '" loading="lazy">' + (withText ? esc(x[0]) : "") + '</span>';
  }
  var EF_CLASS_ICON = { "近卫": "guard", "术师": "caster", "先锋": "vanguard", "重装": "defender", "辅助": "supporter", "突击": "assault" };
  function efClassIcon(cls, withText) {
    var key = EF_CLASS_ICON[cls]; if (!key) return withText ? esc(cls) : "";
    return '<span class="ef-class" title="' + esc(cls) + '"><img class="ef-cls-ico" src="images/icons/class/' + key + '.png" alt="' + esc(cls) + '" loading="lazy">' + (withText ? esc(cls) : "") + '</span>';
  }
  function renderSilhouetteView() {
    var root = document.getElementById("silhouette-root"); if (!root) return;
    if (!window.__EF_SILHOUETTES__) {
      root.innerHTML = '<div class="ark-head"><h2>角色剪影</h2></div><div class="ark-card">正在加载角色剪影数据…</div>';
      if (!window.__EF_SIL_WAIT__) { window.__EF_SIL_WAIT__ = setInterval(function () { if (window.__EF_SILHOUETTES__) { clearInterval(window.__EF_SIL_WAIT__); window.__EF_SIL_WAIT__ = null; if (state.view === "silhouette") renderSilhouetteView(); } }, 150); }
      return;
    }
    var D = window.__EF_SILHOUETTES__ || { chars: [] }; var list = D.chars || [];
    var charMap = {}; ((state.data && state.data.characters) || []).forEach(function (c) { if (c && c.name) charMap[c.name] = c; });
    var rar = {}; list.forEach(function (c) { var m = charMap[c.name] || charMap[c.name.replace(/·.*/, "")]; if (m && m.rarity) rar[c.name] = String(m.rarity); });
    var tiers = ["all", "6", "5", "4"];
    var shown = list.filter(function (c) { return silFilter === "all" || rar[c.name] === silFilter; });
    root.innerHTML = '<div class="ark-head"><h2>角色剪影</h2><span class="arch-en">ENDFIELD · POTENTIAL ILLUSTRATIONS</span></div>' +
      '<p class="plan-note">收录终末地干员 3 个潜能阶段的官方插图（潜能 1 / 潜能 3 / 潜能 5，图片来自 官方资料 官方素材库）；点击图片可放大查看。2.0 前瞻新干员以「前瞻」标记，正式上线后去掉标记。</p>' +
      '<div class="ark-toolbar sil-filters">' + tiers.map(function (t) { return '<button class="btn-ghost' + (silFilter === t ? " is-active" : "") + '" type="button" data-sil-filter="' + t + '">' + (t === "all" ? "全部" : t + "★") + '</button>'; }).join("") + '<span class="ark-muted">共 ' + shown.length + ' 名干员 · ' + shown.reduce(function (n, c) { return n + (c.images || []).length; }, 0) + ' 张潜能图</span></div>' +
      '<div class="sil-grid">' + shown.map(function (c) {
        var m = charMap[c.name] || charMap[c.name.replace(/·.*/, "")] || {};
        var cls = m.class || m.profession || c.cls || ""; var rarity = m.rarity || rar[c.name] || c.rarity || "";
        var imgs = c.images || [];
        return '<article class="sil-card' + (c.preview ? " is-preview" : "") + '" data-sil-name="' + esc(c.name) + '">' + (c.preview ? '<span class="sil-preview">前瞻</span>' : '') + '<div class="sil-main"><img class="sil-main-img" src="' + esc(imgs[0] || "") + '" alt="' + esc(c.name) + '" loading="lazy" decoding="async" data-sil-open="1"></div>' +
          '<div class="sil-body"><div class="sil-title"><b>' + esc(c.name) + '</b>' + (rarity ? '<span>' + esc(rarity) + '★</span>' : '') + (cls ? '<em>' + efClassIcon(cls, true) + '</em>' : '') + (function () { var ei = silElementInfo(c.element || m.element || ""); return ei ? '<span class="sil-element" title="' + esc(ei.full) + '"><img class="sil-el-ico" src="' + esc(ei.img) + '" alt="' + esc(ei.text) + '" loading="lazy">' + esc(ei.text) + '</span>' : ""; })() + '</div>' +
          '<div class="sil-thumbs">' + imgs.map(function (src, i) { return '<button class="sil-thumb' + (i === 0 ? " is-active" : "") + '" type="button" data-sil-thumb="' + esc(src) + '"><img src="' + esc(silThumb(src)) + '" alt="潜能图 ' + (i + 1) + '" loading="lazy" decoding="async"><span>潜能图 ' + ["I", "II", "III", "IV", "V"][i] + '</span></button>'; }).join("") + '</div></div></article>';
      }).join("") + '</div>' +
      '<div class="sil-empty" hidden>暂无符合条件的角色剪影</div>';
  }
  function version20Cards() {
    return [
      { tag: "主线 / 地图", title: "白垩洲新篇章", desc: "2.0 主线新增白垩洲区域，开放白垩洲新章；支持「主线先行解锁：白垩洲」跳过前置剧情抢先体验。", img: "images/banners/endfield-current.jpg", note: "前瞻整理，具体开放时间与条件以官方公告为准" },
      { tag: "探索地图", title: "罗德岛陆行舰 + 首波四张新地图", desc: "首波更新新增包含罗德岛陆行舰在内的四张新探索地图，管理员与佩丽卡同行探索罗德岛陆行舰。", img: "images/banners/endfield-current.jpg", note: "地图名称、区域与点位以正式版本为准" },
      { tag: "新干员", title: "华法琳 / 南契", desc: "2.0 前瞻公开新干员：华法琳、南契（另有新角色情报持续公开中）。", img: "images/version20/warfarine.png", img2: "images/version20/nanqi.png", note: "干员立绘来自社区公开资料，以游戏内实装为准" },
      { tag: "基建", title: "基建玩法大改 · 经营向改版", desc: "2.0 基建玩法更新，向经营向改版，新增/调整设施与生产循环。", img: "images/banners/endfield-current.jpg", note: "具体改动以官方前瞻与上线版本为准" },
      { tag: "新玩法", title: "肉鸽玩法「破碎协议」", desc: "2.0 新增肉鸽玩法「破碎协议」相关前瞻内容；具体规则与开放时间待官方公布。", img: "images/banners/endfield-current.jpg", note: "前瞻信息，可能随版本调整" }
    ];
  }
  function version20SectionHTML() {
    var cards = version20Cards();
    return '<div class="v20-grid">' + cards.map(function (c) {
        return '<article class="v20-card"><div class="v20-media">' + (c.img2 ? '<img src="' + esc(c.img2) + '" alt="' + esc(c.title) + '" loading="lazy">' : '') + '<img src="' + esc(c.img) + '" alt="' + esc(c.title) + '" loading="lazy"></div><div class="v20-body"><span class="v20-tag">' + esc(c.tag) + '</span><h3>' + esc(c.title) + '</h3><p>' + esc(c.desc) + '</p><em>' + esc(c.note) + '</em></div></article>';
      }).join("") + '</div>';
  }
  function version20OfficialHTML() {
    var imgs = [];
    for (var i = 1; i <= 9; i++) imgs.push("images/version20/official/p" + i + ".jpg");
    return '<div class="v20-official"><div class="v20-official-head"><h3>官方资源汇总</h3><span class="ark-muted">官方 B 站动态 · 共 9 张长图（本地图片）</span></div>' +
      '<p class="ark-note">来源：官方 B 站动态「新版本资源汇总」；图片已保存到本站，点击缩略图或展开下方长图直接查看。</p>' +
      '<div class="v20-official-grid">' + imgs.map(function (src, i) { var th = src.replace("official/p", "official/thumbs/p"); return '<button class="v20-official-thumb" type="button" data-v20-img="' + esc(src) + '"><img src="' + esc(th) + '" alt="官方资源汇总 第 ' + (i + 1) + ' 页" loading="eager" decoding="async"><span>第 ' + (i + 1) + ' 页</span></button>'; }).join("") + '</div>' +
      '<details class="v20-official-full"><summary>展开全部 9 张官方资源汇总长图</summary>' + imgs.map(function (src, i) { return '<img class="v20-full-img" src="' + esc(src) + '" alt="官方资源汇总 第 ' + (i + 1) + ' 页" loading="lazy" decoding="async" data-v20-img="' + esc(src) + '">'; }).join("") + '</details></div>';
  }
  function renderVersion20View() {
    var root = document.getElementById("version20-root"); if (!root) return;
    root.innerHTML = '<div class="ark-head"><h2>2.0 内容汇总</h2><span class="arch-en">ENDFIELD 2.0 · OVERVIEW</span></div>' +
      '<p class="plan-note">整理目前公开的《明日方舟：终末地》2.0 版本前瞻信息：新主线白垩洲、罗德岛陆行舰与首波四张新地图、新干员华法琳/南契、基建经营向改版、肉鸽玩法「破碎协议」等。以下为前瞻整理，最终以官方公告与游戏内实装为准。</p>' + version20SectionHTML() +
      '<p class="ark-note">信息来源：2.0 前瞻公开报道 / 官方预告整理；图片用于说明版本内容，版权归官方与原作者所有。</p>';
  }
  var CC_PVS = [
    { key: "dimo", season: "危机合约 #5「涤墨作战」", year: "2026-06-20", bv: "BV1ArjW6nE1V", tag: "当期 / 最新", title: "《明日方舟》危机合约新赛季「涤墨作战」宣传PV" },
    { key: "arc", season: "危机合约 #4「弧光作战」", year: "2025-08-09", bv: "BV1vAtvzLEdx", tag: "往期", title: "《明日方舟》危机合约新赛季「弧光作战」宣传PV" },
    { key: "sins", season: "危机合约 #3「净罪作战」", year: "2025-02", search: "明日方舟 危机合约 净罪作战 宣传PV", tag: "往期", title: "《明日方舟》危机合约第3赛季「净罪作战」宣传PV" },
    { key: "deep", season: "危机合约「渊默行动」", year: "2022", search: "明日方舟 危机合约 渊默行动 宣传PV", tag: "往期", title: "《明日方舟》危机合约「渊默行动」宣传PV" },
    { key: "dawn", season: "危机合约「寻昼行动」", year: "2022", search: "明日方舟 危机合约 寻昼行动 宣传PV", tag: "往期", title: "《明日方舟》危机合约「寻昼行动」宣传PV" },
    { key: "base", season: "危机合约「起源行动」", year: "2023", search: "明日方舟 危机合约 起源行动 宣传PV", tag: "往期", title: "《明日方舟》危机合约「起源行动」宣传PV" },
    { key: "pyrite", season: "危机合约「燃灰行动」", year: "2020", search: "明日方舟 危机合约 燃灰行动 宣传PV", tag: "往期", title: "《明日方舟》危机合约「燃灰行动」宣传PV" },
    { key: "blade", season: "危机合约「利刃行动」", year: "2020", search: "明日方舟 危机合约 利刃行动 宣传PV", tag: "往期", title: "《明日方舟》危机合约「利刃行动」宣传PV" }
  ];
  var CC_MUSIC = {
    arknights: [
      { id: "3397872556", name: "Battleplan Obliteration · 涤墨作战", season: "涤墨作战" },
      { id: "2736706230", name: "BATTLEPLAN ARCLIGHT · 弧光作战", season: "弧光作战" },
      { id: "2672191019", name: "Battleplan Extinguished Sins · 净罪作战", season: "净罪作战" },
      { id: "1948689820", name: "Operation Deepness · 渊默行动", season: "渊默行动" },
      { id: "1922637266", name: "Operation Dawnseeker · 寻昼行动", season: "寻昼行动" },
      { id: "2028327810", name: "Operation Basepoint · 起源行动", season: "起源行动" },
      { id: "2101701627", name: "Battleplan Pyrolysis · 浊燃作战", season: "浊燃作战" },
      { id: "1832396783", name: "Operation Pyrite · 燃灰行动", season: "燃灰行动" },
      { id: "1832392174", name: "Operation Blade · 利刃行动", season: "利刃行动" },
      { id: "1893260974", name: "Operation Lead Seal · 铅封行动", season: "铅封行动" },
      { id: "1893265830", name: "Operation Spectrum · 光谱行动", season: "光谱行动" },
      { id: "1893260973", name: "Operation Wild Scales · 蛮鳞行动", season: "蛮鳞行动" },
      { id: "1896204871", name: "Operation Pine Soot · 松烟行动", season: "松烟行动" },
      { id: "1998382834", name: "Operation Fake Waves · 赝波行动", season: "赝波行动" }
    ],
    endfield: [
      { id: "3458274623", name: "靛蓝色躁动 · 危机合约·浸蓝测试作战 主界面主题曲", season: "浸蓝测试作战" },
      { id: "3394949131", name: "旧火重燃 · 危机合约·重燃测试作战 主界面主题曲", season: "重燃测试作战" }
    ]
  };
  window.__EF_CC_GAME__ = window.__EF_CC_GAME__ || "endfield";
  function ccMusicList(game) { return CC_MUSIC[game === "arknights" ? "arknights" : "endfield"] || CC_MUSIC.endfield; }
  function ccMusicKey(game) { return "ef_cc_music_" + (game === "arknights" ? "arknights" : "endfield") + "_v1"; }
  function ccMusicState(game) { game = game || window.__EF_CC_GAME__ || "endfield"; try { return localStorage.getItem(ccMusicKey(game)) || ccMusicList(game)[0].id; } catch (e) { return ccMusicList(game)[0].id; } }
  function ccMusicEl() { return document.getElementById("cc-music-audio"); }
  function ccMusicTrack(game, id) { var list = ccMusicList(game); return list.filter(function (x) { return x.id === String(id); })[0] || list[0]; }
  function ccMusicPlay(game) {
    game = game || window.__EF_CC_GAME__ || "endfield";
    var a = ccMusicEl(); if (!a) return; var id = ccMusicState(game); var tr = ccMusicTrack(game, id);
    var url = "https://music.163.com/song/media/outer/url?id=" + id + ".mp3";
    if (a.getAttribute("data-track") !== game + ":" + id) { a.pause(); a.src = url; a.setAttribute("data-track", game + ":" + id); a.load(); }
    try { ["ark-bgm", "ark-wei-bgm"].forEach(function (k) { var el = document.getElementById(k); if (el && !el.paused) el.pause(); }); } catch (e) {}
    ccMusicSetStatus("正在加载：" + tr.name + (game === "endfield" ? "（终末地）" : "（明日方舟）"));
    try {
      var p = a.play();
      var okTxt = "正在播放：" + tr.name + (game === "endfield" ? "（终末地）" : "（明日方舟）");
      if (p && p.then) p.then(function () { ccMusicSetStatus(okTxt); }).catch(function () { ccMusicSetStatus("浏览器拦截了自动播放，请点击「播放 / 暂停」"); });
      else ccMusicSetStatus(okTxt);
    } catch (e) { ccMusicSetStatus("浏览器拦截了自动播放，请点击「播放 / 暂停」"); }
  }
  function ccMusicSetStatus(txt) { document.querySelectorAll("[data-cc-music-status]").forEach(function (el) { el.textContent = txt || ""; }); }
  function ccMusicStop() { var a = ccMusicEl(); if (a) { try { a.pause(); } catch (e) {} } }
  window.__EF_CC_MUSIC__ = { play: ccMusicPlay, stop: ccMusicStop, sync: function (game) {
    game = game || window.__EF_CC_GAME__ || "endfield"; window.__EF_CC_GAME__ = game;
    var a = ccMusicEl(); if (!a) return;
    if (!a.getAttribute("data-cc-bound")) { a.setAttribute("data-cc-bound", "1"); a.addEventListener("error", function () { ccMusicSetStatus("音乐加载失败，请切换其他曲目或重试"); }); }
    var id = ccMusicState(game);
    if (a.getAttribute("data-track") !== game + ":" + id) { a.pause(); a.src = "https://music.163.com/song/media/outer/url?id=" + id + ".mp3"; a.setAttribute("data-track", game + ":" + id); a.load(); }
    ccMusicPlay(game);
  } };
  window.__EF_CC_PANEL__ = function (game) {
    var cc = (window.__EF_CC_DATA__ && window.__EF_CC_DATA__[game === "arknights" ? "arknightsCC" : "endfieldCC"]) || {};
    var isArk = game === "arknights";
    var pvHtml = CC_PVS.map(function (x) {
      if (isArk) {
        if (x.bv) return '<div class="cc-pv-card"><div class="cc-pv-cover"><iframe class="cc-pv-frame" src="https://player.bilibili.com/player.html?bvid=' + x.bv + '&page=1&high_quality=1&autoplay=0" allowfullscreen loading="lazy"></iframe></div><div class="cc-pv-body"><span class="v20-tag">' + esc(x.tag) + ' · ' + esc(x.year) + '</span><b>' + esc(x.title) + '</b><a class="btn-ghost" href="https://www.bilibili.com/video/' + x.bv + '/" target="_blank" rel="noopener noreferrer">在 B 站打开 ↗</a></div></div>';
        return '<div class="cc-pv-card cc-pv-link"><div class="cc-pv-body"><span class="v20-tag">' + esc(x.tag) + ' · ' + esc(x.year) + '</span><b>' + esc(x.title) + '</b><p class="ark-note">该赛季早期 PV 暂未收录直链，可前往 B 站查看官方宣传 PV。</p><a class="btn-ghost" href="https://search.bilibili.com/all?keyword=' + encodeURIComponent(x.search || x.title) + '" target="_blank" rel="noopener noreferrer">B 站查看 PV ↗</a></div></div>';
      }
      return "";
    }).join("");
    var pvSection = isArk ? ('<h3 class="home-sec">危机合约宣传 PV · 往期与当期</h3><div class="cc-pv-grid">' + pvHtml + '</div>') : '<div class="cc-info"><h4>宣传 PV</h4><p>终末地官方暂未发布危机合约独立宣传 PV；开启后可在此补充当期 PV 与音乐。</p></div>';
    var mGame = isArk ? "arknights" : "endfield";
    var musicOpts = ccMusicList(mGame).map(function (x) { return '<option value="' + esc(x.id) + '"' + (ccMusicState(mGame) === String(x.id) ? " selected" : "") + '>' + esc(x.name) + '</option>'; }).join("");
    var music = '<div class="cc-music-panel"><h4>' + (isArk ? "明日方舟 · 危机合约音乐（可自选）" : "终末地 · 危机合约音乐（可自选）") + '</h4><div class="ark-toolbar"><select data-cc-music-select data-cc-music-game="' + mGame + '" aria-label="选择危机合约音乐">' + musicOpts + '</select><button class="btn-ghost" type="button" data-cc-music-toggle="1">▶ 播放 / 暂停</button><span class="ark-muted" data-cc-music-status>进入危机合约时自动播放所选音乐</span></div>' + (isArk ? '<p class="ark-note">当前使用明日方舟危机合约赛季主题曲。</p>' : '<p class="ark-note">仅收录终末地危机合约「浸蓝测试作战」「重燃测试作战」主界面主题曲，不包含战斗曲。</p>') + '</div>';
    return '<div class="cc-panel"><span class="cc-status' + (cc.active ? " is-on" : "") + '">' + (cc.active ? "进行中" + (cc.season ? " · " + esc(cc.season) : "") : "当前未开启") + '</span>' +
      '<p class="plan-note">' + (isArk ? '明日方舟危机合约板块：往期与当期宣传 PV、危机合约音乐（可自选）、玩法说明与官方入口。' : '终末地危机合约板块：当前赛季、开放时间、地图与词条信息；正式开启后在此展示赛季数据与攻略入口。') + '</p>' +
      '<div class="ark-toolbar"><a class="btn-ghost" href="' + esc((cc.pvUrl && String(cc.pvUrl).trim()) || ("https://search.bilibili.com/all?keyword=" + encodeURIComponent((isArk ? "明日方舟" : "明日方舟终末地") + " 危机合约"))) + '" target="_blank" rel="noopener noreferrer">查看官方最新公告 / PV ↗</a></div></div>' +
      pvSection + music +
      '<div class="cc-grid"><div class="cc-info"><h4>玩法说明</h4><ul>' + (isArk ? '<li>危机合约通过选择合约词条提升关卡难度，完成挑战获取合约赏金与奖励。</li><li>不同词条会改变敌人属性、地形与打法，需要针对当期合约配置队伍。</li><li>可结合「角色技能」「专精规划」「练卡建议」准备当期干员。</li>' : '<li>危机合约是终末地的高难挑战玩法，需要针对词条与敌人配置调整队伍。</li><li>不同词条会叠加难度与评分，完成挑战可获得对应奖励。</li><li>建议先查看当期词条与敌人，再选择配队与装备。</li>') + '</ul></div>' +
      '<div class="cc-info"><h4>当前状态</h4><ul><li>' + (cc.active ? '当前危机合约已开启：' + esc(cc.season || "进行中") : '当前数据源未标记进行中的危机合约，因此显示未开启。') + '</li><li>开启后侧边栏「危机合约」会金色高亮。</li><li>进入本页面会自动播放所选危机合约音乐，可随时切换曲目或暂停。</li></ul></div></div>';
  };
  function updateCcHighlight() {
    try {
      var d = state.data || {}; var onE = !!(d.endfieldCC && d.endfieldCC.active); var onA = !!(d.arknightsCC && d.arknightsCC.active);
      document.querySelectorAll('#site-nav [data-nav="cc"]').forEach(function (b) { b.classList.toggle("cc-live", onE); });
      document.querySelectorAll('#ark-nav [data-ark-view="cc"]').forEach(function (b) { b.classList.toggle("cc-live", onA); });
    } catch (e) {}
  }
  window.__EF_CC_HIGHLIGHT__ = updateCcHighlight;
  function renderEndfieldCCView() {
    var root = document.getElementById("cc-root"); if (!root) return;
    window.__EF_CC_GAME__ = "endfield";
    root.innerHTML = '<div class="ark-head"><h2>危机合约</h2><span class="arch-en">ENDFIELD · CONTINGENCY CONTRACT</span></div>' + window.__EF_CC_PANEL__("endfield");
    try { window.__EF_CC_MUSIC__.sync("endfield"); } catch (e) {}
  }
  var ARCHIVE_WORLD = [
    { id: "taro", cat: "世界观", title: "塔卫二 · 世界概览", summary: "塔卫二是终末地故事发生的核心舞台，遍布裂隙、遗迹、矿区与聚落。", body: "塔卫二是《明日方舟：终末地》故事展开的核心世界。\n\n塔卫二上分布着不同的地区、聚落、矿脉、裂隙与遗迹，也存在高风险的禁区与未知区域。管理员与终末地工业的干员们在此执行探索、建设、调查与战斗任务。\n\n本档案为站点整理的世界观入口，具体设定与剧情以游戏内档案与官方公告为准。" },
    { id: "endfield-industries", cat: "组织", title: "终末地工业", summary: "负责建设、探索与开拓的组织，管理员与干员们行动的基地。", body: "终末地工业是在塔卫二开展探索与建设的组织。\n\n终末地工业承担基地建设、资源采集、区域开拓与应对未知威胁等任务；帝江号是其重要的移动基地与行动平台。\n\n管理员作为终末地工业的重要角色，与干员们共同开展行动。" },
    { id: "dijiang", cat: "组织", title: "帝江号", summary: "终末地工业的重要基地与行动平台。", body: "帝江号是终末地工业相关的重要设施与行动平台，承担干员派遣、基建与后勤支持等功能。\n\n站内「基建排班（帝江号）」工具用于整理帝江号的设施与干员排班方案。" },
    { id: "baiezhou", cat: "地区", title: "白垩洲", summary: "2.0 版本开放的新区域与新主线舞台。", body: "白垩洲是《明日方舟：终末地》2.0 版本「苍白的终结者」开放的新区域与主线舞台。\n\n2.0 支持「主线先行解锁：白垩洲」，可跳过前置剧情抢先体验。具体剧情、地图与开放条件以官方公告和游戏内实装为准。" },
    { id: "rhodes", cat: "地区", title: "罗德岛陆行舰", summary: "2.0 首波新增探索地图之一，与明日方舟世界观产生直接关联。", body: "罗德岛陆行舰是《明日方舟：终末地》2.0 版本新增的探索地图之一。\n\n2.0 首波新增包含罗德岛在内的四张新探索地图，管理员与佩丽卡同行探索罗德岛陆行舰。具体地图内容以正式版本为准。" },
    { id: "war-echoes", cat: "玩法", title: "战争回响", summary: "赛季制高难挑战，按轮换记录关卡与最佳队伍。", body: "战争回响是终末地的赛季制挑战玩法。\n\n赛季内按轮换开放多个关卡组，每组包含普通、困难、残酷等难度；通关后记录最佳用时与出战队伍。\n\n站内「战场回响 → 战争回响」通过森空岛同步展示你的赛季、轮换、关卡记录、队伍干员、等级、潜能与武器。" },
    { id: "cc", cat: "玩法", title: "危机合约", summary: "双方游戏均收录的高难挑战玩法板块。", body: "危机合约是通过选择不同词条与条件挑战高难关卡的玩法。\n\n终末地与明日方舟均在站内设置了危机合约板块，用于展示赛季状态、规则说明与官方信息入口。" },
    { id: "v20", cat: "版本", title: "2.0「苍白的终结者」", summary: "2.0 版本前瞻：白垩洲、罗德岛、新干员与基建改版等。", body: "《明日方舟：终末地》2.0 全面革新版本「苍白的终结者」：\n\n- 新主线与区域「白垩洲」；\n- 罗德岛陆行舰与首波四张新探索地图；\n- 新干员华法琳、南契；\n- 基建经营向改版；\n- 常驻肉鸽玩法「破碎协议」；\n- 主线先行解锁与周年福利。\n\n具体内容以官方公告与正式版本为准。" }
  ];
  var archiveFilter = "all", archiveQuery = "";
  function archiveDocs() {
    var out = [];
    ((state.data && state.data.characters) || []).forEach(function (c) {
      if (!c || !c.name) return;
      var el = silElementInfo(c.element || ""); var cls = c.class || "";
      var off = (window.__ENDFIELD_ARCHIVE__ && window.__ENDFIELD_ARCHIVE__[c.name]) || null;
      var officialArc = off && (off.archive || off.intro) ? String(off.archive || off.intro).trim() : "";
      var body = officialArc
        ? "【基础情报】\n" + (c.rarity || "") + "★ " + (cls || "") + (el ? " · " + el.full : "") + "\n\n【干员档案 · 官方 Wiki 原文】\n" + officialArc + (off && off.intro && off.archive ? "\n\n【干员简介】\n" + off.intro : "")
        : "【基础情报】\n" + (c.rarity || "") + "★ " + (cls || "") + (el ? " · " + el.full : "") + "\n\n【档案记录】\n" + (c.lore || "暂无档案记录") + "\n\n【核心机制】\n" + (c.coreMechanic || "暂无记录") + "\n\n【技能优先级】\n" + (c.skillPriority || "暂无记录") + "\n\n【获取方式】\n" + (c.obtain || "以游戏内为准");
      out.push({ id: "op-" + (c.file || c.name), cat: "干员档案", title: c.name + " · 干员档案", avatar: c.avatarLocal || c.avatar || "", summary: (c.rarity ? c.rarity + "★ " : "") + cls + (el ? " · " + el.full : "") + " · " + (officialArc ? "终末地 Wiki 官方干员档案原文" : (c.lore || "").slice(0, 80)), body: body });
    });
    return out;
  }
  function efMedalNorm(v) { return String(v == null ? "" : v).replace(/[“”"「」『』·\s]/g, "").toLowerCase(); }
  function efMedalOwnedKeys() {
    var acc = sklandState.achieve || null; var list = acc && Array.isArray(acc.achieveMedals) ? acc.achieveMedals : (Array.isArray(acc && acc.medals) ? acc.medals : []);
    var keys = {}; list.forEach(function (m) { if (!m) return; ["achieveId", "id", "medalId", "name", "medalName", "title"].forEach(function (k) { var v = m[k]; if (v) keys[efMedalNorm(v)] = 1; }); });
    return { keys: keys, count: (acc && acc.count != null ? Number(acc.count) : list.length) || 0, has: list.length > 0 || !!acc };
  }
  var efPoolSim = { poolId: "", history: [], total: 0, pity: 0, stats: { "6": 0, "5": 0, "4": 0, "3": 0 } };
  try { var _ps = JSON.parse(localStorage.getItem("ef_gacha_sim_v1") || "null"); if (_ps && typeof _ps === "object") efPoolSim = Object.assign(efPoolSim, _ps); } catch (e) {}
  function efPoolSave() { try { localStorage.setItem("ef_gacha_sim_v1", JSON.stringify(efPoolSim)); } catch (e) {} }
  var efVideoCat = "all", efVideoQ = "", efVideoLimit = 60;
  function efCleanText(t) { return String(t == null ? "" : t).replace(/\uFFFD/g, "").replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim(); }
  function showEfVideoSuggestions(q) {
    var box = document.getElementById("ef-video-suggest"); if (!box) return;
    var D = window.__ENDFIELD_VIDEOS__; var all = (D && D.items) || []; q = efCleanText(q).toLowerCase();
    if (!q) { box.hidden = true; box.innerHTML = ""; return; }
    var hits = all.filter(function (x) { return (efCleanText(x.name) + " " + efCleanText(x.category) + " " + efCleanText(x.chapter) + " " + efCleanText(x.episode) + " " + efCleanText(x.quest)).toLowerCase().indexOf(q) >= 0; }).slice(0, 3);
    if (!hits.length) { box.hidden = false; box.innerHTML = '<div class="ef-vs-empty">没有相关影片</div>'; return; }
    box.hidden = false;
    box.innerHTML = hits.map(function (x) { return '<button class="ef-vs-item" type="button" data-ef-video-suggest-id="' + esc(x.id) + '"><b>' + esc(efCleanText(x.name)) + '</b><span>' + esc([x.category, x.chapter, x.duration ? Math.round(x.duration) + "s" : ""].filter(Boolean).join(" · ")) + '</span></button>'; }).join("");
  }
  window.__EF_EF_VIDEO_SUGGEST__ = showEfVideoSuggestions;
  function renderEndfieldVideosView() {
    var root = document.getElementById("video-root"); if (!root) return;
    if (!window.__ENDFIELD_VIDEOS__ && window.__EF_LOAD_DATA__) window.__EF_LOAD_DATA__("endfield-videos-data.js", function () { if (state.view === "video") renderEndfieldVideosView(); });
    var D = window.__ENDFIELD_VIDEOS__; if (!D) { root.innerHTML = '<div class="ark-head"><h2>影片</h2></div><div class="ark-card">影片数据加载中…</div>'; return; }
    var all = D.items || [];
    var cats = []; all.forEach(function (x) { var c = x.category || "其他"; if (cats.indexOf(c) < 0) cats.push(c); });
    cats.sort(function (a, b) { return all.filter(function (x) { return x.category === b; }).length - all.filter(function (x) { return x.category === a; }).length; });
    if (efVideoCat !== "all" && cats.indexOf(efVideoCat) < 0) efVideoCat = "all";
    var q = String(efVideoQ || "").trim().toLowerCase();
    var list = all.filter(function (x) { if (efVideoCat !== "all" && (x.category || "其他") !== efVideoCat) return false; if (q && ((x.name || "") + " " + (x.category || "") + " " + (x.chapter || "") + " " + (x.episode || "")).toLowerCase().indexOf(q) < 0) return false; return true; });
    var limit = Number(efVideoLimit) || 60; var shown = list.slice(0, limit);
    var cards = shown.map(function (v) {
      var dur = v.duration ? Math.round(v.duration) + "s" : "";
      return '<button class="ef-cut-card" type="button" data-ef-video-id="' + esc(v.id) + '"><span class="ef-cut-play">▶</span><b>' + esc(v.name || "") + '</b><em>' + esc([v.category, v.chapter, v.episode, dur].filter(Boolean).join(" · ")) + '</em></button>';
    }).join("");
    root.innerHTML = '<div class="ark-head"><h2>影片</h2><span class="arch-en">ENDFIELD · VIDEOS</span></div><p class="plan-note">终末地 wiki 影片库：收录剧情过场、引导、演示等全部 ' + all.length + ' 段官方影片；与 fz.wiki 影片页内容一致，点击卡片播放原视频。</p>' +
      '<div class="ark-toolbar"><div class="ef-video-search-wrap"><input type="search" data-ef-video-q placeholder="搜索影片名称 / 分类 / 章节…" value="' + esc(efVideoQ) + '" autocomplete="off"><div class="ef-video-suggest" id="ef-video-suggest" hidden></div></div><button class="btn-ghost" type="button" data-ef-video-search-btn="1">确定</button><span class="ark-muted">匹配 ' + list.length + ' 段</span></div>' +
      '<div class="ef-video-cats">' + '<button class="btn-ghost' + (efVideoCat === "all" ? " is-active" : "") + '" type="button" data-ef-video-cat="all">全部 ' + all.length + '</button>' + cats.map(function (c) { return '<button class="btn-ghost' + (efVideoCat === c ? " is-active" : "") + '" type="button" data-ef-video-cat="' + esc(c) + '">' + esc(c) + ' ' + all.filter(function (x) { return (x.category || "其他") === c; }).length + '</button>'; }).join("") + '</div>' +
      '<div class="ef-video-grid">' + (cards || '<div class="ark-card">没有匹配的影片</div>') + '</div>' +
      (list.length > limit ? '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ef-video-more="1">加载更多（剩余 ' + (list.length - limit) + '）</button></div>' : '') +
      '<p class="ark-note">影片来源：fz.wiki 影片 · 共 ' + all.length + ' 段。</p>';
  }
  function renderEndfieldSkinsView() {
    var root = document.getElementById("skins-root"); if (!root) return;
    var D = window.__ENDFIELD_SKIN_VIDEOS__ || { items: [] };
    var items = D.items || [];
    var cards = items.map(function (v, i) {
      return '<article class="ef-skin-video-card"><div class="ef-skin-video-cover"><img loading="lazy" src="' + esc(v.pic || "") + '" alt="' + esc(v.title || "") + '" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add(\'is-noimg\')"><button class="fz-btn-gold ef-skin-play" type="button" data-ef-skin-play="' + esc(v.bvid || "") + '">▶ 播放干员皮肤展示视频</button></div>' +
        '<div class="ef-skin-video-info"><span class="v20-tag">官方皮肤展示视频</span><h3>' + esc(v.title || "") + '</h3><p>' + esc(v.desc || "") + '</p><div class="ef-skin-video-meta">' + esc(v.author || "") + (v.pubdate ? ' · ' + esc(v.pubdate) : '') + (v.duration ? ' · ' + esc(v.duration) : '') + ' · <a href="' + esc(v.url || ("https://www.bilibili.com/video/" + (v.bvid || "") + "/")) + '" target="_blank" rel="noopener noreferrer">在 B 站打开 ↗</a></div></div>' +
        '<div class="ef-skin-video-frame" data-ef-skin-frame></div></article>';
    }).join("");
    root.innerHTML = '<div class="ark-head"><h2>皮肤</h2><span class="arch-en">ENDFIELD · SKIN SHOWCASE</span></div>' +
      '<p class="plan-note">终末地干员皮肤展示视频：收录官方 B 站账号「明日方舟终末地」发布的干员皮肤 / 装扮展示视频，点击播放即可观看。</p>' +
      '<div class="ef-skin-video-list">' + (cards || '<div class="ark-card">暂未收录官方干员皮肤展示视频</div>') + '</div>' +
      '<p class="ark-note">来源：Bilibili 官方账号「明日方舟终末地」 · 共 ' + items.length + ' 个干员皮肤展示视频。</p>';
  }
  var efComicState = { q: "", limit: 90 };
  function efComicData(game) { return game === "arknights" ? window.__ARK_COMIC__ : window.__ENDFIELD_COMIC__; }
  function efComicClean(s) { return String(s == null ? "" : s).replace(/[\u200b-\u200f\u202a-\u202e]/g, "").trim(); }
  window.__EF_COMIC_HTML__ = function (game) {
    var D = efComicData(game); if (!D) return '<div class="ark-card">漫画数据加载中…</div>';
    var isArk = game === "arknights";
    var eps = D.episodes || []; var total = eps.length; var q = efComicState.q.trim().toLowerCase();
    var list = eps.map(function (e, i) { return { e: e, no: total - i }; }).filter(function (x) { if (!q) return true; return ((x.e.title || "") + " " + (x.e.shortTitle || "") + " 第" + x.no + "话").toLowerCase().indexOf(q) >= 0; });
    var limit = Number(efComicState.limit) || 90; var shown = list.slice(0, limit);
    var cards = shown.map(function (x) {
      var idx = total - x.no; var d = x.e.displayTime ? new Date(x.e.displayTime * 1000) : null; var ds = d ? (d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0")) : "";
      return '<button class="comic-ep-card" type="button" data-comic-ep="' + idx + '" data-comic-game="' + game + '"><em>' + (isArk ? "第 " + x.no + " 话" : "第 " + x.no + " 话") + '</em><b>' + esc(efComicClean(x.e.shortTitle || x.e.title || "")) + '</b><span>' + esc(efComicClean(x.e.title || "")) + (ds ? " · " + esc(ds) : "") + '</span></button>';
    }).join("");
    var title = isArk ? "123罗德岛" : "加油吧！终末地";
    var sub = isArk ? "123罗德岛！？" : "加油吧！终末地";
    return '<div class="ark-head"><h2>' + esc(title) + '</h2><span class="arch-en">' + (isArk ? "123 RHODES ISLAND" : "GO! ENDFIELD") + '</span></div><p class="plan-note">' + esc(D.introduction || "") + ' 官方四格漫画，共 ' + total + ' 话；点击任意一话进入漫画阅读。</p>' +
      '<div class="comic-banner"><div class="comic-cover"><img src="' + esc(D.cover || "") + '" alt="' + esc(sub) + '" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'"></div><div class="comic-meta"><span class="v20-tag">' + (isArk ? "官方漫画" : "官方四格") + '</span><h1>' + esc(sub) + '</h1><p>' + esc(D.subtitle || "") + '</p><p class="ark-note">作者：鹰角网络 · 共 ' + total + ' 话 · ' + (isArk ? "泰拉记事社" : "塔卫二记事社") + '</p><div class="comic-actions"><button class="fz-btn-gold" type="button" data-comic-ep="0" data-comic-game="' + game + '">开始阅读</button><a class="fz-btn-line" href="https://comic.hypergryph.com/' + (isArk ? "terra-historicus" : "talos-ii-historicus") + '/comic/' + esc(D.comicId || "") + '" target="_blank" rel="noopener noreferrer">前往官方漫画页 ↗</a></div></div></div>' +
      '<div class="ark-toolbar"><input type="search" data-comic-q placeholder="搜索话数 / 标题…" value="' + esc(efComicState.q) + '" autocomplete="off"><span class="ark-muted">共 ' + list.length + ' 话</span></div>' +
      '<div class="comic-grid">' + (cards || '<div class="ark-card">没有匹配的漫画</div>') + '</div>' +
      (list.length > limit ? '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-comic-more="1">加载更多（剩余 ' + (list.length - limit) + ' 话）</button></div>' : '');
  };
  function renderEndfieldComicView() {
    var root = document.getElementById("comic-root"); if (!root) return;
    if (!window.__ENDFIELD_COMIC__ && window.__EF_LOAD_DATA__) window.__EF_LOAD_DATA__("endfield-comic-data.js", function () { if (state.view === "comic") renderEndfieldComicView(); });
    efComicState.limit = efComicState.limit || 90;
    root.innerHTML = window.__EF_COMIC_HTML__("endfield");
  }
  window.__EF_COMIC_RENDER_ROOT__ = function (game) { var isArk = game === "arknights"; var root = document.getElementById(isArk ? "ark-root-comic" : "comic-root"); if (!root) return; if (isArk) { efComicState.limit = efComicState.limit || 90; root.innerHTML = window.__EF_COMIC_HTML__("arknights"); } else renderEndfieldComicView(); };
  window.__EF_COMIC_OPEN__ = function (game, idx) {
    var D = efComicData(game); if (!D) return; var eps = D.episodes || []; var i = Math.max(0, Math.min(eps.length - 1, Number(idx) || 0)); var ep = eps[i]; if (!ep) return;
    var old = document.getElementById("comic-reader"); if (old) old.remove();
    var ov = document.createElement("div"); ov.id = "comic-reader"; ov.className = "comic-reader is-" + game;
    var no = eps.length - i; var total = eps.length;
    ov.innerHTML = '<div class="comic-reader-bar"><button class="comic-reader-close" type="button" data-comic-close="1">✕ 关闭</button><div class="comic-reader-title"><span>' + esc(game === "arknights" ? "123罗德岛！？" : "加油吧！终末地") + '</span><b>第 ' + no + ' 话 · ' + esc(efComicClean(ep.shortTitle || ep.title || "")) + '</b></div><div class="comic-reader-nav"><button class="btn-ghost" type="button" data-comic-prev="' + (i + 1) + '"' + (i + 1 >= total ? " disabled" : "") + '>‹ 上一话</button><button class="btn-ghost" type="button" data-comic-next="' + (i - 1) + '"' + (i - 1 < 0 ? " disabled" : "") + '>下一话 ›</button></div></div><div class="comic-reader-pages" data-comic-pages="1"><div class="comic-loading">正在加载漫画…</div></div>';
    ov.setAttribute("data-comic-current", String(i)); ov.setAttribute("data-comic-game", game);
    document.body.appendChild(ov); document.documentElement.classList.add("comic-open");
    window.__EF_COMIC_LOAD_PAGES__(game, i);
  };
  window.__EF_COMIC_LOAD_PAGES__ = function (game, idx) {
    var ov = document.getElementById("comic-reader"); if (!ov) return; var wrap = ov.querySelector("[data-comic-pages]"); if (!wrap) return;
    var D = efComicData(game); var eps = (D && D.episodes) || []; var ep = eps[idx]; if (!ep) return;
    var cid = D.comicId; var token = String(Date.now()) + Math.random(); wrap.__token = token;
    wrap.innerHTML = '<div class="comic-loading">正在加载漫画…</div>';
    fetch("/api/comic?id=" + encodeURIComponent(cid) + "&episode=" + encodeURIComponent(ep.cid)).then(function (r) { return r.json(); }).then(function (j) {
      var data = j && j.data; if (!data || !Array.isArray(data.pageInfos)) throw new Error((j && j.msg) || "漫画信息读取失败");
      var n = data.pageInfos.length; wrap.innerHTML = "";
      var done = 0;
      function addPage(p, n2) {
        return fetch("/api/comic?id=" + encodeURIComponent(cid) + "&episode=" + encodeURIComponent(ep.cid) + "&page=" + (p + 1)).then(function (r) { return r.json(); }).then(function (pj) {
          if (wrap.__token !== token) return;
          var url = pj && pj.data && pj.data.url; if (!url) return;
          var img = document.createElement("img"); img.className = "comic-page-img"; img.loading = "lazy"; img.referrerPolicy = "no-referrer"; img.src = url; img.alt = "第 " + (eps.length - idx) + " 话 第 " + (p + 1) + " 页";
          wrap.appendChild(img); done++;
        }).catch(function () {});
      }
      var ps = []; for (var p = 0; p < n; p++) ps.push(addPage(p, n));
      Promise.all(ps).then(function () { if (wrap.__token === token && !wrap.querySelector("img")) wrap.innerHTML = '<div class="comic-loading">漫画图片加载失败，请稍后重试</div>'; });
    }).catch(function (e) { if (wrap.__token === token) wrap.innerHTML = '<div class="comic-loading">' + esc((e && e.message) || "漫画加载失败") + '</div>'; });
  };
  function efOpusCollection(kind) {
    var D = kind === "endfieldArchive" ? window.__ENDFIELD_ARCHIVE_POSTS__ : kind === "endfieldSkins" ? window.__ENDFIELD_SKIN_POSTS__ : kind === "arkSkins" ? window.__ARK_SKIN_POSTS__ : kind === "arkOperators" ? window.__ARK_OPERATOR_POSTS__ : kind === "arkIs" ? window.__ARK_IS_POSTS__ : null;
    return (D && D.items) || [];
  }
  function efOpusFind(id) { var kinds = ["endfieldArchive", "endfieldSkins", "arkSkins", "arkOperators", "arkIs"]; for (var i = 0; i < kinds.length; i++) { var x = efOpusCollection(kinds[i]).filter(function (p) { return String(p.id) === String(id); })[0]; if (x) return x; } return null; }
  window.__EF_OPUS_SECTION_HTML__ = function (kind, title, en, note) {
    var items = efOpusCollection(kind); if (!items.length) return "";
    var seen = {}; items = items.filter(function (x) { if (!x || !x.id || seen[x.id]) return false; seen[x.id] = 1; return true; });
    var cards = items.map(function (x) {
      var img = (x.images || [])[0] || "";
      var preview = String(x.text || "").replace(/\s+/g, " ").trim();
      return '<button class="opus-card" type="button" data-opus-open="' + esc(x.id) + '">' + (img ? '<span class="opus-thumb"><img loading="lazy" src="' + esc(img) + '" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.style.display=\'none\'"></span>' : '<span class="opus-thumb is-text">' + esc((x.title || "动态").slice(0, 2)) + '</span>') + '<span class="opus-info"><em>' + esc(x.author || "官方动态") + (x.date ? " · " + esc(x.date.slice(0, 10)) : "") + '</em><b>' + esc(x.title || "") + '</b><span>' + esc(preview.slice(0, 70)) + '</span></span></button>';
    }).join("");
    return '<section class="opus-section"><div class="fz-sec-head"><h2>' + esc(title) + ' <small>' + esc(en || "") + '</small></h2><span class="ark-muted">共 ' + items.length + ' 条官方动态 · 点击查看原文与配图</span></div>' + (note ? '<p class="plan-note">' + esc(note) + '</p>' : '') + '<div class="opus-grid">' + cards + '</div></section>';
  };
  window.__EF_OPEN_OPUS__ = function (id) {
    var x = efOpusFind(id); if (!x) return;
    var old = document.getElementById("opus-reader"); if (old) old.remove();
    var ov = document.createElement("div"); ov.id = "opus-reader"; ov.className = "opus-reader";
    var blocks = (x.blocks || []).map(function (b) {
      if (b.t === "img") return '<img class="opus-img" loading="lazy" src="' + esc(b.src) + '" alt="' + esc(x.title || "官方配图") + '" referrerpolicy="no-referrer" onclick="if(window.__EF_ZOOM_IMAGE__)window.__EF_ZOOM_IMAGE__(this.src,this.alt)">';
      return '<p class="opus-par">' + esc(b.x || "").replace(/\n/g, "<br>") + '</p>';
    }).join("");
    if (!blocks && x.text) blocks = '<p class="opus-par">' + esc(x.text).replace(/\n/g, "<br>") + '</p>';
    ov.innerHTML = '<div class="opus-reader-head"><button class="opus-close" type="button" data-opus-close="1">✕ 关闭</button><div class="opus-reader-title"><b>' + esc(x.title || "官方动态") + '</b><span>' + esc(x.author || "") + (x.date ? " · " + esc(x.date) : "") + '</span></div><a class="btn-ghost" href="' + esc(x.url || "#") + '" target="_blank" rel="noopener noreferrer">在 B 站查看原文 ↗</a></div><div class="opus-reader-body">' + blocks + '</div>';
    document.body.appendChild(ov); document.documentElement.classList.add("opus-open");
  };
  function efGachaSimHTML() {
    var cur = window.__EF_POOL_CURRENT__ || {}; var total = efPoolSim.total || 0; var pity = efPoolSim.pity || 0;
    var bg = efPoolImage(cur); var titleArt = (cur.art && cur.art.topUiUrl) || "";
    var tab = window.__EF_SIM_TAB__ || "main";
    var hist = (efPoolSim.history || []).slice(0, 60).map(function (h) { var r = Number(h.r || 3); return '<div class="gacha-hist-row r' + r + '"><span class="gacha-hist-ava">' + (h.avatar ? '<img loading="lazy" src="' + esc(h.avatar) + '" alt="" onerror="this.style.display=\'none\'">' : '<em>' + esc((h.name || "?").slice(0, 1)) + '</em>') + '</span><span class="gacha-hist-info"><b>' + esc(h.name || "?") + '</b><em>' + r + '★ · ' + esc(h.pool || "") + '</em></span><span class="gacha-hist-star r' + r + '">' + r + '★</span></div>'; }).join("");
    var main = '<div class="ef-sim-stage" style="background-image:url(\'' + esc(bg) + '\')"><div class="ef-sim-shade"></div><div class="ef-sim-top"><span class="ef-sim-kicker">//</span><div><b>干员寻访</b><span>卡池模拟器</span></div></div><button class="ef-sim-close" type="button" data-ef-sim-close="1">✕</button><select class="ef-sim-pool-sel" data-ef-sim-pool-select title="切换全部卡池">' + (function () { var E = (window.__ENDFIELD_GACHA_POOLS__ && window.__ENDFIELD_GACHA_POOLS__.entries) || []; var gs = []; E.forEach(function (x) { var g = x.typeGroup || "其他"; if (gs.indexOf(g) < 0) gs.push(g); }); return gs.map(function (g) { return '<optgroup label="' + esc(g) + '">' + E.filter(function (x) { return (x.typeGroup || "其他") === g; }).map(function (x) { return '<option value="' + esc(x.poolId) + '"' + (x.poolId === cur.poolId ? ' selected' : '') + '>' + esc(x.name || x.poolId) + '</option>'; }).join("") + '</optgroup>'; }).join(""); })() + '</select><div class="ef-sim-title">' + (titleArt ? '<img src="' + esc(titleArt) + '" alt="' + esc(cur.name || "") + '" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">' : '') + '<h2>' + esc(cur.name || "当前卡池") + '</h2><p>指定干员获得概率提升</p></div><div class="ef-sim-pity"><div><b>' + Math.max(0, 80 - pity) + '</b><span>次内必得 6★</span></div><div><b>' + Math.max(0, Math.ceil((10 - (total % 10)) % 10 || 10)) + '</b><span>次内必得 5★+</span></div><div><b>120</b><span>次内必得当期 UP</span></div></div><div class="ef-sim-actions"><button class="ef-sim-pull" type="button" data-ef-sim-pull="1"><em>×1</em><b>寻访一次</b></button><button class="ef-sim-pull" type="button" data-ef-sim-pull="10"><em>×10</em><b>寻访十次</b></button></div><div class="ef-sim-free">30 次寻访后可免费 10 次 <span>（本地模拟）</span></div><div class="ef-sim-bottom"><button type="button" class="ef-sim-tab' + (tab === "detail" ? " is-active" : "") + '" data-ef-sim-tab="detail">寻访详情</button><button type="button" class="ef-sim-tab' + (tab === "history" ? " is-active" : "") + '" data-ef-sim-tab="history">寻访记录</button><span>本池模拟已寻访 ' + total + ' 次</span></div></div>';
    if (tab === "detail") return '<div class="ef-sim-panel"><div class="ef-sim-panel-head"><b>寻访详情</b><button type="button" data-ef-sim-tab="main">返回</button></div><p>6★ 基础概率 0.8%，80 次内必得 6★；5★ 8%；4★ 50%；3★ 剩余概率。</p><p>当期 UP 干员：' + esc(efUpText(cur.upNames) || "—") + '；120 次内必得当期 UP（本地模拟参考）。</p><p>模拟器仅在本机计算，不消耗游戏资源，实际结果以游戏内为准。</p></div>';
    if (tab === "history") return '<div class="ef-sim-panel"><div class="ef-sim-panel-head"><b>寻访记录</b><button type="button" data-ef-sim-tab="main">返回</button></div><div class="gacha-history">' + (hist ? '<div class="gacha-hist-list">' + hist + '</div>' : '<span class="ark-muted">暂无寻访记录</span>') + '</div></div>';
    return main;
  }
  window.__EF_REFRESH_GACHA_SIM__ = function () { var d = document.getElementById("ef-gacha-sim"); if (!d) return; d.innerHTML = '<div class="ef-sim-dialog">' + efGachaSimHTML() + '</div>'; };
  window.__EF_OPEN_GACHA_SIM__ = function () {
    var old = document.getElementById("ef-gacha-sim"); if (old) old.remove();
    var d = document.createElement("div"); d.id = "ef-gacha-sim"; d.className = "ef-sim-overlay";
    d.innerHTML = '<div class="ef-sim-dialog">' + efGachaSimHTML() + '</div>';
    document.body.appendChild(d); document.documentElement.classList.add("ef-sim-open");
  };
  window.__EF_PLAY_GACHA_ANIM__ = function (game, banner, results, done) {
    var old = document.getElementById("gacha-anim"); if (old) old.remove();
    var isArk = game === "arknights"; var arr = results || [];
    var maxR = 3; (results || []).forEach(function (x) { var rr = Number(x.r || x.rarity || 3); if (rr > maxR) maxR = rr; });
    var ov = document.createElement("div"); ov.id = "gacha-anim"; ov.className = "gacha-anim " + (isArk ? "is-ark" : "is-ef") + " ga-top-r" + maxR;
    var cards = arr.map(function (x, i) { var r = Number(x.r || x.rarity || 3); return '<div class="ga-card r' + r + '" style="animation-delay:' + (isArk ? (0.35 + i * 0.08) : (i * 0.06)) + 's"><div class="ga-stars">' + new Array(r + 1).join("★") + '</div>' + (x.avatar ? '<img src="' + esc(x.avatar) + '" alt="">' : '<span class="ga-ico">' + (r >= 5 ? "✦" : "◆") + '</span>') + '<b>' + esc(x.name || (r + "★")) + '</b><em>' + (isArk ? "明日方舟" : "终末地") + ' · ' + r + '★</em></div>'; }).join("");
    ov.innerHTML = (isArk ? '<div class="ga-ark-rays"></div><div class="ga-ark-flash"></div><div class="ga-ark-logo"><img src="images/game-arknights.png" alt=""><div><b>ARKNIGHTS</b><span>RHODES ISLAND</span></div></div>' : '') + '<div class="ga-burst"></div><div class="ga-bg" style="background-image:url(\'' + esc(banner.image || "") + '\')"></div><div class="ga-rings"><i></i><i></i><i></i></div><div class="ga-head"><span>' + (isArk ? "ARKNIGHTS · GACHA" : "ENDFIELD · GACHA") + '</span><div class="ga-banner">' + (banner.icon ? '<img src="' + esc(banner.icon) + '" alt="">' : '') + '<div><b>' + esc(banner.name || "当期卡池") + '</b><em>UP：' + esc(banner.up || "—") + '</em></div></div></div><div class="ga-cards">' + cards + '</div><button class="ga-skip" type="button">跳过 / 继续</button>';
    document.body.appendChild(ov);
    var closed = false, timer = setTimeout(finish, 2600);
    function finish() { if (closed) return; closed = true; clearTimeout(timer); ov.classList.add("is-closing"); setTimeout(function () { try { ov.remove(); } catch (e) {} try { if (typeof done === "function") done(); } catch (e) {} }, 260); }
    ov.addEventListener("click", finish);
  };
  function efUpText(v) {
    if (Array.isArray(v)) return v.map(function (x) { return typeof x === "string" ? x : (x && (x.name || x.title || x.label)) || ""; }).filter(Boolean).join("、");
    if (v && typeof v === "object") return v.name || v.title || v.label || "";
    return String(v == null ? "" : v);
  }
  function efPoolScheduleText(e) {
    if (!e) return "";
    var s = e.schedule;
    if (s && typeof s === "object") { var o = String(s.open || "").slice(0, 10), c = String(s.close || "").slice(0, 10); return (o || c) ? (o + " ~ " + c) : (e.permanent ? "常驻" : "限时"); }
    if (typeof s === "string" && s) return s;
    return e.permanent ? "常驻" : "限时";
  }
  function renderEndfieldPoolView() {
    var root = document.getElementById("pool-root"); if (!root) return;
    if (!window.__ENDFIELD_GACHA_POOLS__ && window.__EF_LOAD_DATA__) window.__EF_LOAD_DATA__("endfield-gacha-data.js", function () { if (state.view === "pool") renderEndfieldPoolView(); });
    var D = window.__ENDFIELD_GACHA_POOLS__ || { entries: [] }; var entries = D.entries || [];
    if (!entries.length) { root.innerHTML = '<div class="ark-head"><h2>卡池</h2></div><div class="ark-card">卡池数据暂无</div>'; return; }
    var _picked = false; try { _picked = localStorage.getItem("ef_pool_picked_v1") === "1"; } catch (e) {}
    function efCurrentPoolId() {
      var now = Date.now(); var chars = entries.filter(function (e) { return /特许寻访|角色|干员/.test((e.typeGroup || "") + " " + (e.typeLabel || "")); });
      var active = chars.filter(function (e) { var o = e.schedule && Date.parse(e.schedule.open || ""); var c = e.schedule && Date.parse(e.schedule.close || ""); return o && c && o <= now && now <= c; });
      if (active.length) return active[0].poolId;
      chars.sort(function (a, b) { return Date.parse((b.schedule || {}).open || 0) - Date.parse((a.schedule || {}).open || 0); });
      return (chars[0] || entries[0]).poolId;
    }
    if (!efPoolSim.poolId || !entries.some(function (e) { return e.poolId === efPoolSim.poolId; }) || !_picked) efPoolSim.poolId = efCurrentPoolId();
    var filter = window.__EF_POOL_FILTER__ || "all";
    var groups = []; entries.forEach(function (e) { if (e.typeGroup && groups.indexOf(e.typeGroup) < 0) groups.push(e.typeGroup); });
    var shown = entries.filter(function (e) { return filter === "all" || e.typeGroup === filter; });
    var cur = entries.filter(function (e) { return e.poolId === efPoolSim.poolId; })[0] || entries[0];
    window.__EF_POOL_CURRENT__ = cur;
    var cards = shown.map(function (e) {
      return '<button class="gacha-card' + (e.poolId === efPoolSim.poolId ? " is-active" : "") + '" type="button" data-ef-pool-select="' + esc(e.poolId) + '">' +
        (e.backgroundUrl ? '<img class="gacha-bg" loading="lazy" src="' + esc(e.backgroundUrl) + '" alt="" onerror="this.style.display=\'none\'">' : '') +
        '<span class="gacha-shade"></span><span class="gacha-kind">' + esc(e.kindLabel || "") + ' · ' + esc(e.typeLabel || "") + '</span>' +
        (e.iconUrl ? '<img class="gacha-ico" loading="lazy" src="' + esc(e.iconUrl) + '" alt="' + esc(e.name || "") + '" onerror="this.style.display=\'none\'">' : '') +
        '<span class="gacha-name">' + esc(e.name || "") + '</span><span class="gacha-up">UP：' + esc(e.upNames || "—") + '</span>' + (e.rarity ? '<span class="gacha-rar">' + esc(String(e.rarity)) + '★</span>' : '') + '</button>';
    }).join("");
    var hist = (efPoolSim.history || []).slice(0, 40).map(function (h) { return '<span class="gacha-pill r' + (h.r || 3) + '">' + esc(h.name || "") + ' ' + (h.r || 3) + '★</span>'; }).join("");
    var GROUP_ORDER = ["特许寻访", "特殊寻访", "重构寻访", "基础寻访", "启程寻访", "武库申领", "重构申领"];
    var allGroups = []; entries.forEach(function (e) { var g = e.typeGroup || "其他"; if (allGroups.indexOf(g) < 0) allGroups.push(g); });
    allGroups.sort(function (a, b) { var ia = GROUP_ORDER.indexOf(a), ib = GROUP_ORDER.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
    if (filter !== "all") allGroups = allGroups.filter(function (g) { return g === filter; });
    var nowMs = Date.now();
    function efPoolStatus(e) {
      var sc = e && e.schedule; if (!sc || typeof sc !== "object") return e && e.permanent ? "长期开放" : "限时";
      var o = Date.parse(sc.open || ""), c = Date.parse(sc.close || "");
      if (o && c && o <= nowMs && nowMs <= c) return "进行中";
      if (c && c < nowMs) return "已结束";
      if (o && o > nowMs) return "即将开启";
      return e.permanent ? "长期开放" : "限时";
    }
    function efPoolGroupHTML(g, ni) {
      var list = entries.filter(function (e) { return (e.typeGroup || "其他") === g; }).sort(function (a, b) { return Date.parse((b.schedule || {}).open || 0) - Date.parse((a.schedule || {}).open || 0); });
      if (!list.length) return "";
      var active = list.filter(function (e) { var sc = e.schedule; if (!sc || typeof sc !== "object") return false; var o = Date.parse(sc.open || ""), c = Date.parse(sc.close || ""); return o && c && o <= nowMs && nowMs <= c; });
      var feat = active[0] || list[0]; var hist = list.filter(function (e) { return e.poolId !== feat.poolId; });
      var img = efPoolImage(feat);
      var status = efPoolStatus(feat); var isSel = feat.poolId === efPoolSim.poolId;
      var historyHtml = hist.length ? '<details class="ef-pool-history"><summary>历期寻访（' + hist.length + '）</summary><div class="ef-pool-history-list">' + hist.map(function (e) { var st = efPoolStatus(e); return '<button class="ef-pool-hist-item' + (e.poolId === efPoolSim.poolId ? ' is-active' : '') + '" type="button" data-ef-pool-select="' + esc(e.poolId) + '"><span>' + esc(e.name || "") + '</span><em>' + esc(st) + (e.schedule && e.schedule.open ? ' · ' + esc(String(e.schedule.open).slice(0, 10)) : '') + '</em></button>'; }).join("") + '</div></details>' : '';
      return '<section class="ef-pool-group"><div class="ef-pool-group-head"><h3><em>0' + ni + '</em> ' + esc(g) + '</h3><span>' + list.length + ' 个卡池</span></div>' +
        '<div class="ef-pool-feature' + (isSel ? ' is-active' : '') + '">' + (img ? '<div class="ef-pool-feature-art"><img loading="lazy" src="' + esc(img) + '" alt="' + esc(feat.name || "") + '" referrerpolicy="no-referrer" onerror="this.parentNode.style.display=\'none\'"></div>' : '') + '<div class="ef-pool-feature-info"><span class="ef-pool-badge">' + esc(status) + '</span><h4>' + esc(feat.name || "") + '</h4><p>UP：' + esc(efUpText(feat.upNames) || "—") + '</p><p class="ark-muted">' + esc(efPoolScheduleText(feat)) + '</p><button class="btn' + (isSel ? ' is-active' : '') + '" type="button" data-ef-pool-select="' + esc(feat.poolId) + '">' + (isSel ? '当前模拟卡池' : '选择此卡池模拟') + '</button></div></div>' + historyHtml + '</section>';
    }
    var poolGroupsHtml = allGroups.map(function (g, i) { return efPoolGroupHTML(g, i + 1); }).join("");
    if (!poolGroupsHtml) poolGroupsHtml = '<div class="ark-card">没有匹配的卡池</div>';
    var simHtml = '<section class="fz-section"><div class="fz-sec-head"><h2>抽卡模拟 <small>SIMULATOR</small></h2></div><div class="fz-side-card gacha-sim">' + (efPoolImage(cur) ? '<img class="gacha-current-art is-sim" src="' + esc(efPoolImage(cur)) + '" alt="' + esc(cur.name || "") + '" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">' : '') + '<div class="gacha-sim-head"><b>' + esc(cur.name || "") + '</b><span>UP：' + esc(efUpText(cur.upNames) || "—") + '</span></div><div class="gacha-sim-stats"><div><b>' + efPoolSim.total + '</b><span>累计抽数</span></div><div><b>' + efPoolSim.pity + ' / 80</b><span>距离 6★ 保底</span></div><div><b>' + (efPoolSim.stats["6"] || 0) + '</b><span>6★</span></div><div><b>' + (efPoolSim.stats["5"] || 0) + '</b><span>5★</span></div><div><b>' + (efPoolSim.stats["4"] || 0) + '</b><span>4★</span></div></div><div class="ark-toolbar"><button class="btn-ghost" type="button" data-ef-sim-open="1">打开卡池模拟器</button><button class="btn-ghost" type="button" data-ef-pull-reset="1">重置模拟</button><span class="ark-muted">6★ 0.8% / 80 抽保底 / 5★ 8% / 4★ 50%（参考）</span></div><div class="gacha-history">' + (hist ? '<div class="gacha-hist-list">' + hist + '</div>' : '<span class="ark-muted">暂无抽卡记录</span>') + '</div></div></section>';
    root.innerHTML = '<div class="ark-head"><h2>卡池</h2><span class="arch-en">ENDFIELD · GACHA</span></div><p class="plan-note">终末地卡池汇总与抽卡模拟：卡池资料来自 官方资料 卡池页；模拟器仅在本地计算，概率参数为参考值，实际以游戏内公示为准。</p>' +
      '<div class="fz-hero"><div class="fz-hero-main"><span class="fz-kicker">ENDFIELD ARCHIVE · GACHA</span><h1>终末地卡池</h1><p>收录 ' + entries.length + ' 个角色/武器寻访与回归卡池；按特许/特殊/重构/基础/启程/武库/重构申领分组，展示当期与历期寻访。</p><div class="ark-toolbar"><button class="btn-ghost' + (filter === "all" ? " is-active" : "") + '" type="button" data-ef-pool-filter="all">全部卡池</button>' + groups.map(function (g) { return '<button class="btn-ghost' + (filter === g ? " is-active" : "") + '" type="button" data-ef-pool-filter="' + esc(g) + '">' + esc(g) + '</button>'; }).join("") + '</div></div><button class="fz-btn-gold ef-hero-sim-btn" type="button" data-ef-sim-open="1">进入寻访 · 抽卡</button></div>' +
      simHtml + '<section class="fz-section"><div class="fz-sec-head"><h2>卡池情报 <small>HEADHUNT ARCHIVE</small></h2></div><div class="ef-pool-groups">' + poolGroupsHtml + '</div></section>' +
      '<p class="ark-note">卡池数据：官方资料 卡池页（' + entries.length + ' 个）；模拟为本地随机数，不消耗任何游戏资源，不代表游戏内真实结果。</p>';
  }
  function efPoolImage(e) {
    if (!e) return "";
    if (e.art && e.art.coverUrl) return e.art.coverUrl;
    if (/武器|申领/.test((e.kindLabel || "") + (e.typeGroup || "") + (e.typeLabel || ""))) return e.iconUrl || e.backgroundUrl || "";
    return e.backgroundUrl || e.iconUrl || "";
  }
  window.__EF_POOL_PULL__ = function (n) {
    var D = window.__ENDFIELD_GACHA_POOLS__ || { entries: [] }; var cur = (D.entries || []).filter(function (e) { return e.poolId === efPoolSim.poolId; })[0] || {};
    var ups = efUpText(cur.upNames).split(/[、,，/]/).map(function (x) { return x.trim(); }).filter(Boolean);
    var isWeapon = /武器|申领/.test((cur.kindLabel || "") + (cur.typeGroup || "") + (cur.typeLabel || ""));
    var chars = (state.data && state.data.characters) || [];
    var charByR = { "6": [], "5": [], "4": [], "3": [] };
    chars.forEach(function (c) { var r = String(c.rarity || "").replace(/[^0-9]/g, ""); if (!charByR[r]) charByR[r] = []; charByR[r].push({ name: c.name, avatar: c.avatarLocal || c.avatar || "" }); });
    var weapons = Object.keys((state.data && state.data.weapons) || {}).map(function (k) { var w = state.data.weapons[k]; return { name: k, avatar: (w && (w.iconLocal || w.icon)) || "" }; });
    function pick(arr) { return arr.length ? arr[Math.floor(Math.random() * arr.length)] : null; }
    var upChar = null; for (var ui = 0; ui < ups.length; ui++) { var found = chars.filter(function (c) { return c.name === ups[ui]; })[0]; if (found) { upChar = { name: found.name, avatar: found.avatarLocal || found.avatar || "" }; break; } }
    var upWeapon = null; for (var wi = 0; wi < ups.length; wi++) { if (weapons.some(function (w) { return w.name === ups[wi]; })) { var wv = weapons.filter(function (w) { return w.name === ups[wi]; })[0]; upWeapon = wv; break; } }
    var hist = efPoolSim.history || []; efPoolSim.stats = efPoolSim.stats || { "6": 0, "5": 0, "4": 0, "3": 0 };
    var _drawn = [];
    for (var i = 0; i < n; i++) {
      efPoolSim.total = (efPoolSim.total || 0) + 1; efPoolSim.pity = (efPoolSim.pity || 0) + 1;
      var r = Math.random() * 100, rarity = 3, got = null;
      if (efPoolSim.pity >= 80 || r < 0.8) {
        rarity = 6; efPoolSim.pity = 0;
        var upMet = Math.random() < 0.5;
        got = isWeapon ? ((upMet && upWeapon) || pick(weapons) || { name: "6★武器", avatar: "" }) : ((upMet && upChar) || pick(charByR["6"]) || upChar || { name: "6★干员", avatar: "" });
      } else if (r < 8.8) {
        rarity = 5;
        got = isWeapon ? (pick(weapons) || { name: "5★武器", avatar: "" }) : (pick(charByR["5"]) || pick(charByR["6"]) || { name: "5★干员", avatar: "" });
      } else if (r < 58.8) {
        rarity = 4;
        got = isWeapon ? (pick(weapons) || { name: "4★武器", avatar: "" }) : (pick(charByR["4"]) || pick(charByR["5"]) || { name: "4★干员", avatar: "" });
      } else {
        rarity = 3;
        got = isWeapon ? (pick(weapons) || { name: "3★武器", avatar: "" }) : (pick(charByR["3"]) || (function () { if (charByR["4"].length) { rarity = 4; return pick(charByR["4"]); } return { name: "3★干员", avatar: "" }; })());
      }
      efPoolSim.stats[String(rarity)] = (efPoolSim.stats[String(rarity)] || 0) + 1;
      var _entry = { r: rarity, name: got.name, avatar: got.avatar || "", pool: cur.name || "", ts: Date.now() };
      hist.unshift(_entry); _drawn.push(_entry);
    }
    efPoolSim.history = hist.slice(0, 120); efPoolSave(); return _drawn;
  };
  function renderEndfieldNewsView() {
    if (typeof window.__EF_RENDER_GAME_NEWS__ === "function") window.__EF_RENDER_GAME_NEWS__("endfield", "news-root", window.__EF_GAME_NEWS_SELECTED__ || "");
  }
  var efStoryTab = "chapters";
  function efStoryQuestLink(q) { return "https://www.官方资料/wiki/" + encodeURI(String(q.title || q.name || "")); }
  function renderEndfieldStoryView() {
    var root = document.getElementById("story-root"); if (!root) return;
    var D = window.__ENDFIELD_STORY__; if (!D) { root.innerHTML = '<div class="ark-head"><h2>剧情</h2></div><div class="ark-card">剧情任务数据加载中…</div>'; return; }
    var q = String(window.__EF_STORY_Q__ || "").trim().toLowerCase();
    var tab = efStoryTab;
    var allQ = [];
    (D.chapters || []).forEach(function (c) { (c.processes || []).forEach(function (p) { (p.quests || []).forEach(function (x) { allQ.push({ q: x, cat: c.label || "", sub: p.name || "" }); }); }); });
    (D.chronicles || []).forEach(function (c) { (c.quests || []).forEach(function (x) { allQ.push({ q: x, cat: "角色纪事", sub: c.title || c.episodeName || "" }); }); });
    (D.groups || []).forEach(function (g) { (g.subgroups || []).forEach(function (sg) { (sg.quests || []).forEach(function (x) { allQ.push({ q: x, cat: g.label || "", sub: sg.label || "" }); }); }); });
    function hit(x) { return !q || ((x.name || "") + " " + (x.description || "") + " " + (x.title || "")).toLowerCase().indexOf(q) >= 0; }
    function questCard(x, cat, sub) {
      return '<button class="ef-story-quest" type="button" data-ef-story-open="' + esc(x.title || x.name || "") + '" data-ef-story-name="' + esc(x.name || "") + '" data-ef-story-desc="' + esc(x.description || "") + '" data-ef-story-cat="' + esc(cat || "") + '" data-ef-story-sub="' + esc(sub || "") + '"><b>' + esc(x.name || "") + '</b>' + (x.description ? '<span>' + esc(String(x.description).slice(0, 140)) + '</span>' : '') + '</button>';
    }
    var body = "";
    if (tab === "chapters") {
      body = (D.chapters || []).map(function (c) {
        var procs = (c.processes || []).map(function (p) {
          var qs = (p.quests || []).filter(hit); if (!qs.length) return "";
          return '<div class="ef-story-proc"><h3>' + esc((p.num ? "进程" + p.num + " · " : "") + (p.name || "")) + ' <small>' + qs.length + '</small></h3><div class="ef-story-quests">' + qs.map(function (x) { return questCard(x, c.label || "", p.name || ""); }).join("") + '</div></div>';
        }).join("");
        if (!procs) return "";
        return '<section class="fz-section"><div class="fz-sec-head"><h2>' + esc(c.label || "") + ' <small>CHAPTER</small></h2></div>' + procs + '</section>';
      }).join("");
    } else if (tab === "chronicles") {
      body = (D.chronicles || []).map(function (c, i) {
        var qs = (c.quests || []).filter(hit); if (!qs.length) return "";
        return '<section class="fz-section"><div class="fz-sec-head"><h2>' + esc(c.title || c.episodeName || ("角色纪事 " + (i + 1))) + ' <small>' + esc(c.operator || "") + '</small></h2></div><div class="ef-story-quests">' + qs.map(function (x) { return questCard(x, "角色纪事", c.title || ""); }).join("") + '</div></section>';
      }).join("");
    } else {
      body = (D.groups || []).map(function (g) {
        var subs = (g.subgroups || []).map(function (sg) {
          var qs = (sg.quests || []).filter(hit); if (!qs.length) return "";
          return '<div class="ef-story-proc"><h3>' + esc(sg.label || "") + ' <small>' + qs.length + '</small></h3><div class="ef-story-quests">' + qs.map(function (x) { return questCard(x, g.label || "", sg.label || ""); }).join("") + '</div></div>';
        }).join("");
        if (!subs) return "";
        return '<section class="fz-section"><div class="fz-sec-head"><h2>' + esc(g.label || "") + ' <small>QUESTS</small></h2></div>' + subs + '</section>';
      }).join("");
    }
    var matched = allQ.filter(function (x) { return hit(x.q); }).length;
    var stats = [["任务", allQ.length], ["主线", allQ.filter(function (x) { return (D.chapters || []).some(function (c) { return (c.processes || []).some(function (p) { return (p.quests || []).indexOf(x.q) >= 0; }); }); }).length], ["角色纪事", (D.chronicles || []).reduce(function (n, c) { return n + (c.quests || []).length; }, 0)], ["其他任务", (D.groups || []).reduce(function (n, g) { return n + (g.subgroups || []).reduce(function (m, s) { return m + (s.quests || []).length; }, 0); }, 0)]];
    root.innerHTML = '<div class="ark-head"><h2>剧情</h2><span class="arch-en">ENDFIELD · STORY</span></div><p class="plan-note">终末地剧情任务汇总：主线章节、角色纪事、世界/工业/支线/周常/活动任务全部按 官方资料 任务门户整理，共 ' + allQ.length + ' 个任务；点击任务查看简介并跳转原页。</p>' +
      '<div class="fz-hero"><div class="fz-hero-main"><span class="fz-kicker">ENDFIELD ARCHIVE · STORY</span><h1>终末地剧情</h1><p>按章节、进程与任务类型汇总全部 ' + allQ.length + ' 个剧情任务；支持搜索。</p><div class="fz-hero-btns"><button class="fz-btn-gold" type="button" data-ef-story-tab="chapters">主线章节</button><button class="fz-btn-line" type="button" data-ef-story-tab="flat">其他任务</button></div></div><div class="fz-hero-side"><div class="fz-side-card fz-stats"><h3>任务总览</h3><div class="fz-stat-grid">' + stats.map(function (x) { return '<div><b>' + x[1] + '</b><span>' + esc(x[0]) + '</span></div>'; }).join("") + '</div></div></div></div>' +
      '<section class="fz-section story-official-videos"><div class="fz-sec-head"><h2>剧情过场动画 <small>OFFICIAL CUTSCENE · ' + efCutsceneList().length + '</small></h2><span class="fz-more-link">点击卡片播放</span></div><div class="ef-cut-grid">' + efCutsceneList().map(function (v) { return '<button class="ef-cut-card" type="button" data-ef-cutscene-id="' + esc(v.id) + '"><span class="ef-cut-play">▶</span><b>' + esc(v.name || "") + '</b><em>' + esc([v.chapter, v.episode, (v.duration ? Math.round(v.duration) + "s" : "")].filter(Boolean).join(" · ")) + '</em></button>'; }).join("") + '</div></section>' +
      '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ef-story-play="1">▶ 播放官方过场</button><div class="story-tabs"><button class="btn-ghost' + (tab === "chapters" ? " is-active" : "") + '" type="button" data-ef-story-tab="chapters">主线章节</button><button class="btn-ghost' + (tab === "chronicles" ? " is-active" : "") + '" type="button" data-ef-story-tab="chronicles">角色纪事</button><button class="btn-ghost' + (tab === "flat" ? " is-active" : "") + '" type="button" data-ef-story-tab="flat">其他任务</button></div><input type="search" data-ef-story-q placeholder="搜索任务名称 / 描述…" value="' + esc(window.__EF_STORY_Q__ || "") + '"><span class="ark-muted">匹配 ' + matched + ' 个</span></div>' +
      (body || '<div class="ark-card">没有匹配的剧情任务</div>') +
      '<p class="ark-note">数据来源：官方资料 任务门户（408 个任务：主线 95 / 角色纪事 38 / 世界 62 / 工业 39 / 支线 58 / 周常 6 / 活动 37 / 其他 73）。</p>';
  }
  function openEfStoryModal(el) {
    var name = el.getAttribute("data-ef-story-name") || "", desc = el.getAttribute("data-ef-story-desc") || "", title = el.getAttribute("data-ef-story-open") || name, cat = el.getAttribute("data-ef-story-cat") || "", sub = el.getAttribute("data-ef-story-sub") || "";
    var m = document.getElementById("ef-story-modal"); if (!m) { m = document.createElement("div"); m.id = "ef-story-modal"; m.className = "modal"; document.body.appendChild(m); }
    m.innerHTML = '<div class="modal-box ef-medal-modal-box"><button class="modal-close" type="button" data-ef-story-close="1">关闭</button><div class="ef-medal-detail-head"><div class="medal-ico is-big"><span>剧</span></div><div><span class="v20-tag">' + esc(cat) + (sub ? " · " + esc(sub) : "") + '</span><h3>' + esc(name) + '</h3></div></div><div class="ef-medal-desc"><b>任务简介</b><p>' + esc(desc || "暂无简介") + '</p></div></div>';
    m.hidden = false;
  }
  function renderEndfieldMedalsView() {
    var root = document.getElementById("medals-root"); if (!root) return;
    if (!window.__ENDFIELD_MEDALS__ && window.__EF_LOAD_DATA__) window.__EF_LOAD_DATA__("endfield-medals-data.js", function () { if (state.view === "medals") renderEndfieldMedalsView(); });
    var D = window.__ENDFIELD_MEDALS__ || { medals: [] }; var all = D.medals || [];
    var own = efMedalOwnedKeys();
    var cat = (window.__EF_MEDAL_CAT__ || "all"), q = String(window.__EF_MEDAL_Q__ || "").trim().toLowerCase();
    var cats = []; all.forEach(function (m) { if (m.categoryName && cats.indexOf(m.categoryName) < 0) cats.push(m.categoryName); });
    var list = all.filter(function (m) {
      if (cat !== "all" && m.categoryName !== cat) return false;
      if (q && ((m.name || "") + " " + (m.desc || "") + " " + (m.groupName || "") + " " + (m.categoryName || "")).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    function isOwned(m) { var ids = [m.achieveId, m.id, m.name, m.title]; return ids.some(function (x) { return x && own.keys[efMedalNorm(x)]; }); }
    var ownedShown = all.filter(isOwned).length;
    var cards = list.map(function (m, i) {
      var on = isOwned(m);
      return '<button class="medal-card ef-medal-card' + (on ? " is-owned" : "") + '" type="button" data-ef-medal-open="' + esc(m.name) + '"><div class="medal-ico">' + (m.icon ? '<img loading="lazy" src="' + esc(m.icon) + '" alt="' + esc(m.name) + '" onerror="this.style.display=\'none\'">' : '<span>章</span>') + '</div><div class="medal-body"><em>' + esc(m.categoryName || "") + ' · ' + esc(m.groupName || "") + '</em><b>' + esc(m.name || "") + '</b><p>' + esc(m.desc || "") + '</p>' + (on ? '<span class="medal-owned-tag">已拥有</span>' : '') + '</div></button>';
    }).join("");
    var head = '<div class="ark-head"><h2>蚀刻章</h2><span class="arch-en">ENDFIELD · MEDALS</span></div><p class="plan-note">终末地蚀刻章汇总：总览 190 枚官方蚀刻章（来自 官方资料 蚀刻章资料），已拥有状态由森空岛 achieve.achieveMedals 实时抓取匹配；金色边框表示已拥有，点击任意蚀刻章查看详细内容。</p>';
    var syncBox = own.has
      ? '<div class="ark-mastery-summary"><div class="ark-card"><span>蚀刻章总数</span><b>' + all.length + '</b><em>官方资料 汇总</em></div><div class="ark-card"><span>森空岛已拥有</span><b>' + esc(String(own.count)) + '</b><em>匹配到 ' + ownedShown + ' 枚</em></div><div class="ark-card"><span>当前筛选</span><b>' + list.length + '</b><em>' + esc(cat === "all" ? "全部" : cat) + '</em></div></div>'
      : '<div class="ark-card"><b>尚未同步森空岛</b>：已加载 190 枚蚀刻章总览；同步森空岛后会自动高亮你已拥有的蚀刻章。</div><div class="ark-toolbar"><button class="btn-ghost" type="button" data-skland-action="start">森空岛同步</button></div>';
    root.innerHTML = head + syncBox +
      '<div class="ark-toolbar"><input type="search" data-ef-medal-q placeholder="搜索蚀刻章名称 / 描述…" value="' + esc(window.__EF_MEDAL_Q__ || "") + '"><select data-ef-medal-cat><option value="all">全部类别</option>' + cats.map(function (c) { return '<option value="' + esc(c) + '"' + (cat === c ? " selected" : "") + '>' + esc(c) + '</option>'; }).join("") + '</select><button class="btn-ghost" type="button" data-ef-medal-refresh>刷新森空岛</button></div>' +
      '<div class="medal-grid ef-medal-grid">' + (cards || '<div class="ark-card">没有匹配的蚀刻章</div>') + '</div>' +
      '<p class="ark-note">来源：官方资料 蚀刻章总览（190 枚）；拥有状态：森空岛；未同步时仅显示总览。点击卡片查看内容。</p>';
  }
  function openEfMedalModal(name) {
    var D = window.__ENDFIELD_MEDALS__ || { medals: [] }; var m = (D.medals || []).filter(function (x) { return x.name === name; })[0]; if (!m) return;
    var own = efMedalOwnedKeys(); var on = [m.achieveId, m.id, m.name, m.title].some(function (x) { return x && own.keys[efMedalNorm(x)]; });
    var modal = document.getElementById("ef-medal-modal"); if (!modal) { modal = document.createElement("div"); modal.id = "ef-medal-modal"; modal.className = "modal"; document.body.appendChild(modal); }
    modal.innerHTML = '<div class="modal-box ef-medal-modal-box"><button class="modal-close" type="button" data-ef-medal-close="1">关闭</button><div class="ef-medal-detail-head"><div class="medal-ico is-big">' + (m.icon ? '<img src="' + esc(m.icon) + '" alt="' + esc(m.name) + '">' : '<span>章</span>') + '</div><div><span class="v20-tag">' + esc(m.categoryName || "") + ' · ' + esc(m.groupName || "") + '</span><h3>' + esc(m.name || "") + '</h3><p class="ark-note">' + esc(m.plateable || "") + (on ? ' · 已拥有' : ' · 未拥有/未同步') + '</p></div></div><div class="ef-medal-desc"><b>简介</b><p>' + esc(m.desc || "暂无简介") + '</p></div><div class="ef-medal-content"><b>蚀刻章内容</b><pre>' + esc(m.detail || "暂无更多内容") + '</pre></div></div>';
    modal.hidden = false;
  }
  function renderEndfieldArchivesView() {
    var root = document.getElementById("archives-root"); if (!root) return;
    if (!window.__ENDFIELD_ARCHIVE__ && window.__EF_LOAD_DATA__) window.__EF_LOAD_DATA__("endfield-archive-data.js", function () { if (state.view === "archives") renderEndfieldArchivesView(); });
    var docs = archiveDocs(); var cats = ["all", "干员档案"];
    var q = archiveQuery.trim().toLowerCase();
    var shown = docs.filter(function (d) { if (archiveFilter !== "all" && d.cat !== archiveFilter) return false; if (q && (d.title + " " + d.summary + " " + d.body + " " + d.cat).toLowerCase().indexOf(q) < 0) return false; return true; });
    root.innerHTML = '<div class="ark-head"><h2>档案库</h2><span class="arch-en">ENDFIELD · ARCHIVES</span></div><p class="plan-note">终末地档案库：仅收录干员档案与官方档案动态。点击即可阅读；支持搜索。</p>' +
      (window.__EF_OPUS_SECTION_HTML__ ? window.__EF_OPUS_SECTION_HTML__("endfieldArchive", "官方档案动态", "OFFICIAL ARCHIVE POSTS", "收录官方 B 站账号发布的档案、干员回顾、剧情回顾与世界观资料；与站内档案内容去重。") : '') +
      '<div class="arc-toolbar"><input id="archive-search" type="search" placeholder="搜索档案标题 / 内容…" value="' + esc(archiveQuery) + '">' + cats.map(function (c) { return '<button class="btn-ghost' + (archiveFilter === c ? " is-active" : "") + '" type="button" data-archive-cat="' + c + '">' + (c === "all" ? "全部" : c) + '</button>'; }).join("") + '<span class="ark-muted">共 ' + shown.length + ' 篇</span></div>' +
      '<div class="arc-grid">' + shown.map(function (d) { return '<article class="arc-card" data-archive-id="' + esc(d.id) + '" role="button" tabindex="0">' + (d.avatar ? '<span class="arc-ava"><img loading="lazy" src="' + esc(d.avatar) + '" alt="' + esc(d.title) + '" onerror="this.style.display=\'none\'"></span>' : '') + '<div class="arc-card-main"><em>' + esc(d.cat) + '</em><b>' + esc(d.title) + '</b><p>' + esc(d.summary) + '</p></div></article>'; }).join("") + '</div>' + (!shown.length ? '<div class="ark-card">没有匹配的档案</div>' : '');
    var si = document.getElementById("archive-search"); if (si) si.oninput = function () { archiveQuery = si.value || ""; var pos = si.selectionStart; renderEndfieldArchivesView(); var si2 = document.getElementById("archive-search"); if (si2) { si2.focus(); try { si2.setSelectionRange(pos, pos); } catch (e) {} } };
  }
  function openArchiveDoc(id) {
    var d = archiveDocs().filter(function (x) { return x.id === id; })[0]; if (!d) return;
    var m = document.getElementById("archive-modal");
    if (!m) { m = document.createElement("div"); m.id = "archive-modal"; m.className = "modal"; document.body.appendChild(m); }
    m.innerHTML = '<div class="modal-box"><button class="modal-close" type="button" data-archive-close="1">关闭</button>' + (d.avatar ? '<div class="arc-modal-head"><img src="' + esc(d.avatar) + '" alt="' + esc(d.title) + '" onerror="this.style.display=\'none\'"><div><h3>' + esc(d.title) + '</h3><p class="ark-note">' + esc(d.cat) + ' · 终末地档案库</p></div></div>' : '<h3>' + esc(d.title) + '</h3><p class="ark-note">' + esc(d.cat) + ' · 终末地档案库</p>') + '<div class="arc-reader">' + esc(d.body) + '</div></div>';
    m.hidden = false;
  }
  function operatorDemoHTML(game, name) {
    var D = window.__OPERATOR_DEMOS__ && window.__OPERATOR_DEMOS__[game === "arknights" ? "arknights" : "endfield"];
    var d = D && D[name];
    if (!d || !d.bvid) return '<div class="op-demo is-empty"><div class="op-demo-head"><b>官方演示视频</b></div><span class="ark-muted">暂无官方演示视频</span></div>';
    var cls = game === "arknights" ? "is-horizontal" : "is-vertical";
    var pic = d.pic ? (String(d.pic).indexOf("//") === 0 ? "https:" + d.pic : d.pic) : "";
    return '<div class="op-demo"><div class="op-demo-head"><b>官方演示视频</b><button class="btn-ghost op-demo-btn" type="button" data-op-demo-play="' + esc(d.bvid) + '" data-op-demo-cls="' + cls + '">▶ 播放官方演示</button><a href="https://www.bilibili.com/video/' + esc(d.bvid) + '/" target="_blank" rel="noopener noreferrer">在 B 站打开 ↗</a></div>' + (pic ? '<img class="op-demo-probe" src="' + esc(pic) + '" alt="" referrerpolicy="no-referrer" onload="window.__EF_DEMO_ORIENT__&&window.__EF_DEMO_ORIENT__(this)" onerror="this.style.display=\'none\'">' : '') + '<div class="op-demo-frame ' + cls + '" data-op-demo-frame></div></div>';
  }
  window.__EF_DEMO_ORIENT__ = function (pic) {
    if (!pic || !pic.naturalWidth || !pic.naturalHeight) return;
    var box = pic.closest(".op-demo"); if (!box) return;
    var vert = pic.naturalHeight > pic.naturalWidth * 1.05; var cls = vert ? "is-vertical" : "is-horizontal";
    var fr = box.querySelector("[data-op-demo-frame]"); if (fr) { fr.classList.toggle("is-vertical", vert); fr.classList.toggle("is-horizontal", !vert); }
    var btn = box.querySelector("[data-op-demo-play]"); if (btn) btn.setAttribute("data-op-demo-cls", cls);
  };
  window.__EF_OPERATOR_DEMO_HTML__ = operatorDemoHTML;
  function renderCharSkillsView() {
    var root = document.getElementById("charskills-root"); if (!root) return;
    if (!window.__EF_SKILLS__) {
      root.innerHTML = '<div class="ark-head"><h2>干员技能</h2></div><div class="ark-card">正在加载干员技能数据…</div>';
      if (window.__EF_LOAD_DATA__) window.__EF_LOAD_DATA__("endfield-skills-data.js", function () { if (state.view === "charskills") renderCharSkillsView(); });
      return;
    }
    var data = window.__EF_SKILLS__.chars || {};
    var chars = (state.data && state.data.characters) || [];
    var byName = {}; chars.forEach(function (c) { byName[c.name] = c; });
    byName["女管理员"] = byName["管理员"] || { name: "管理员·女", rarity: "6", class: "近卫", element: "physical" };
    byName["男管理员"] = byName["管理员"] || { name: "管理员·男", rarity: "6", class: "近卫", element: "physical" };
    var q = (charSkillQ || "").trim().toLowerCase();
    var names = Object.keys(data).filter(function (n) {
      if (!q) return true; var text = n + " " + (data[n] || []).map(function (sk) { return sk.name + " " + sk.type + " " + sk.desc; }).join(" ");
      return text.toLowerCase().indexOf(q) >= 0;
    });
    names = names.map(function (n, i) { return { n: n, i: i, isNew: !!(byName[n] && byName[n].isNew) }; }).sort(function (a, b) { return (b.isNew - a.isNew) || (a.i - b.i); }).map(function (x) { return x.n; });
    var cards = names.map(function (n) {
      var c = byName[n] || { name: n }; var img = c.file ? ('images/characters/' + c.file + '.png') : (n.indexOf("女管理员") >= 0 ? "images/characters/Endmin.png" : n.indexOf("男管理员") >= 0 ? "images/characters/Endmin.png" : "");
      if (n === "女管理员" || n === "男管理员") img = "images/characters/" + (n === "女管理员" ? "Endmin" : "Endmin") + ".png";
      var skills = (data[n] || []).map(function (sk, i) {
        return '<button class="ef-skill-btn" type="button" data-ef-skill-op="' + esc(n) + '" data-ef-skill-idx="' + i + '"><img class="ef-skill-ico" src="' + esc(sk.icon) + '" alt="' + esc(sk.name) + '" loading="lazy" onerror="this.style.visibility=\'hidden\'"><span><b>' + esc(sk.name) + '</b><em>' + esc(sk.type || "技能") + '</em></span></button>';
      }).join("");
      return '<article class="charskill-card"><div class="charskill-head">' + (img ? '<div class="acq-img"><img loading="lazy" src="' + esc(img) + '" alt="' + esc(n) + '" onerror="this.style.display=\'none\'"></div>' : '') + '<div><b>' + esc(n) + '</b><span>' + esc(c.rarity || "") + '★ · ' + efClassIcon(c.class || "", true) + (c.element ? ' · ' + efElementIcon(c.element, true) : '') + '</span></div></div>' +
        
        '<div class="ef-skill-grid">' + skills + '</div>' + '</article>';
    }).join("");
    root.innerHTML = '<div class="ark-head"><h2>干员技能</h2><span class="arch-en">OPERATOR SKILLS</span></div>' +
      '<p class="plan-note">收录终末地干员完整战斗技能（普通攻击 / 战技 / 连携技 / 终结技），技能图标来自 官方资料 官方素材；点击技能查看完整说明。</p>' +
      '<div class="ark-toolbar"><input type="search" data-charskill-q placeholder="搜索干员 / 技能名 / 技能效果…" value="' + esc(charSkillQ || "") + '"><span class="ark-muted">共 ' + names.length + ' 名干员 · ' + names.reduce(function (n, x) { return n + (data[x] || []).length; }, 0) + ' 个技能</span></div>' +
      '<div class="charskill-grid">' + (cards || '<div class="ark-card">没有匹配的干员技能</div>') + '</div>';
  }
  function efOpShowcase(op) {
    var d = (window.__OPERATOR_DEMOS__ && window.__OPERATOR_DEMOS__.endfield && window.__OPERATOR_DEMOS__.endfield[op]) || {};
    var list = (d.showcase || []).filter(function (x) { return !!x; });
    if (!list.length) return '';
    return '<div class="op-skill-gifs"><div class="op-skill-gifs-head"><b>官方角色演示</b><span>共 ' + list.length + ' 段 · 取自官方演示视频</span></div><div class="op-skill-gifs-row is-landscape">' + list.map(function (g, i) {
      return '<figure class="skill-demo-fig is-landscape"><img loading="lazy" src="' + esc(g) + '" alt="' + esc(op) + ' 官方演示 ' + (i + 1) + '" onclick="if(window.__EF_ZOOM_IMAGE__)window.__EF_ZOOM_IMAGE__(this.src,this.alt)"><figcaption>演示 ' + (i + 1) + '/' + list.length + '</figcaption></figure>';
    }).join('') + '</div></div>';
  }
  function openEfSkillModal(op, idx) {
    var data = window.__EF_SKILLS__ && window.__EF_SKILLS__.chars || {}; var sk = (data[op] || [])[Number(idx)]; if (!sk) return;
    var m = document.getElementById("ef-skill-modal"); if (!m) { m = document.createElement("div"); m.id = "ef-skill-modal"; m.className = "modal"; document.body.appendChild(m); }
    var _demo = (window.__OPERATOR_DEMOS__ && window.__OPERATOR_DEMOS__.endfield && window.__OPERATOR_DEMOS__.endfield[op]) || {};
    var _imgSkillOn = !(typeof window.__EF_IMG_OK__ === "function" && !window.__EF_IMG_OK__("skill"));
    var sgList = _imgSkillOn ? (((_demo.skillByType || {})[sk.type]) || []).slice(0, 2) : [];

    m.innerHTML = '<div class="modal-box ef-skill-modal-box"><button class="modal-close" type="button" data-ef-skill-close="1">关闭</button><div class="ef-skill-detail-head"><img class="ef-skill-detail-ico" src="' + esc(sk.icon) + '" alt="' + esc(sk.name) + '"><div><span class="v20-tag">' + esc(sk.type || "技能") + '</span><h3>' + esc(sk.name) + '</h3><p class="ark-note">' + esc(op) + '</p></div></div><div class="ef-skill-detail-desc">' + esc(sk.desc || "暂无技能说明") + '</div>' +
      (sgList.length ? '<div class="skill-demo-gif"><b>官方「' + esc(sk.type || "技能") + '」演示动图</b>' + sgList.map(function (g, gi) { return '<figure class="skill-demo-fig"><img src="' + esc(g) + '" alt="' + esc(sk.name) + ' 官方演示" loading="lazy" onclick="if(window.__EF_ZOOM_IMAGE__)window.__EF_ZOOM_IMAGE__(this.src,this.alt)"><figcaption>官方「' + esc(sk.type || "技能") + '」演示 ' + (gi + 1) + '/' + sgList.length + ' · 点击放大</figcaption></figure>'; }).join("") + '</div>' : '<p class="ark-note skill-demo-empty">暂无与该技能类型对应的官方演示动图</p>') +
      '<p class="ark-note">技能图标与说明来自 官方资料 官方资料。</p></div>';
    m.hidden = false;
  }
  var IMG_PREF_CATS = [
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
  var NEWBIE_KEY = "ef_newbie_tutorial_v2";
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
  var newbieStep = 0;
  var newbieTargetEl = null;
  function newbieSeen() { try { return localStorage.getItem(NEWBIE_KEY) === "1"; } catch (e) { return false; } }
  function newbieMarkSeen() { try { localStorage.setItem(NEWBIE_KEY, "1"); } catch (e) {} }
  function newbieAvatar(who) { return who === "amiya" ? "images/game-arknights.png" : "images/game-endfield.png"; }
  function newbieWho() {
    if (document.body.classList.contains("portal-home")) return (newbieStep % 2 === 0) ? "amiya" : "perlica";
    var g = (typeof currentGame !== "undefined" && currentGame) ? currentGame : (document.body.dataset.game || "");
    return g === "arknights" ? "amiya" : "perlica";
  }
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
  function newbieScrollTarget() {
    var steps = newbieSteps(); var st = steps[newbieStep] || steps[0];
    if (!st || !st.target) return;
    var t = newbieFindTarget(st.target);
    if (!t) return;
    try {
      var r = t.getBoundingClientRect();
      if (r.top < 72 || r.bottom > window.innerHeight - 24) {
        t.scrollIntoView({ block: "center", inline: "nearest" });
      }
    } catch (e) {}
  }
  function positionNewbie() {
    var m = document.getElementById("newbie-modal"); if (!m || m.hidden) return;
    var steps = newbieSteps(); var st = steps[newbieStep] || steps[0];
    var card = m.querySelector(".newbie-card"); var hl = m.querySelector(".newbie-highlight");
    if (!card || !hl) return;
    var vw = window.innerWidth, vh = window.innerHeight;
    var mobile = vw <= 680;
    var t = newbieFindTarget(st.target || "");
    m.classList.toggle("no-target", !t);
    // 先把目标滚进可视区域，避免教程跑到屏幕外
    if (t) {
      var r0 = t.getBoundingClientRect();
      if (r0.top < 72 || r0.bottom > vh - 24) {
        try { t.scrollIntoView({ block: "center", inline: "nearest" }); } catch (e) {}
      }
    }
    if (t) {
      var r = t.getBoundingClientRect();
      var inView = r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
      var pad = 6;
      if (inView && !mobile) {
        var x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad);
        var w = Math.min(vw - 8, r.width + pad * 2), h = Math.min(vh - 8, r.height + pad * 2);
        hl.style.display = "block";
        hl.style.left = x + "px"; hl.style.top = y + "px"; hl.style.width = w + "px"; hl.style.height = h + "px";
        hl.style.boxShadow = "0 0 0 9999px rgba(4,6,10,.74), 0 0 0 2px rgba(216,191,0,.85)";
      } else {
        hl.style.display = "none";
      }
      if (!mobile && inView) {
        var cw = Math.min(380, vw - 20), ch = card.offsetHeight || 240;
        var left = r.left + r.width / 2 - cw / 2;
        if (r.left < 230 && vw > 760) left = r.right + 16;
        left = Math.min(Math.max(10, left), vw - cw - 10);
        var top = r.bottom + 14;
        if (top + ch > vh - 10) top = r.top - ch - 14;
        top = Math.max(10, Math.min(top, vh - ch - 10));
        left = Math.max(10, Math.min(left, vw - cw - 10));
        card.style.left = left + "px"; card.style.top = top + "px"; card.style.right = "auto"; card.style.bottom = "auto";
        card.style.transform = "none";
      } else if (!mobile) {
        card.style.left = "50%"; card.style.top = "50%"; card.style.right = "auto"; card.style.bottom = "auto";
        card.style.transform = "translate(-50%,-50%)";
      } else {
        // 手机端固定为底部弹层，始终可见
        card.style.left = "50%"; card.style.top = "auto"; card.style.right = "auto"; card.style.bottom = "14px";
        card.style.transform = "translateX(-50%)";
      }
    } else {
      hl.style.display = "none";
      if (mobile) {
        card.style.left = "50%"; card.style.top = "auto"; card.style.right = "auto"; card.style.bottom = "14px";
        card.style.transform = "translateX(-50%)";
      } else {
        card.style.left = "50%"; card.style.top = "50%"; card.style.transform = "translate(-50%,-50%)"; card.style.right = "auto"; card.style.bottom = "auto";
      }
    }
  }
  function renderNewbieStep() {
    var m = document.getElementById("newbie-modal"); if (!m) return;
    var steps = newbieSteps(); var st = steps[newbieStep] || steps[0];
    var who = newbieWho(); var sname = who === "amiya" ? "阿米娅" : "佩里卡";
    var dots = steps.map(function (x, i) { return '<i class="' + (i === newbieStep ? "is-on" : "") + '"></i>'; }).join("");
    m.innerHTML = '<div class="newbie-mask"></div><div class="newbie-highlight"></div><div class="newbie-card">' +
      '<button class="modal-close" type="button" data-newbie-close="1">关闭</button>' +
      '<div class="newbie-head"><span class="newbie-kicker">新手指引</span><b>' + (newbieStep + 1) + ' / ' + steps.length + '</b></div>' +
      '<div class="newbie-speaker"><img src="' + newbieAvatar(who) + '" alt="' + esc(sname) + '"><div><span>' + esc(sname) + '</span><small>' + (who === "amiya" ? "罗德岛 · 阿米娅" : "终末地 · 佩里卡") + '</small></div></div>' +
      '<p class="newbie-text">' + esc(st.text) + '</p>' +
      '<div class="newbie-dots">' + dots + '</div>' +
      '<div class="newbie-actions">' +
        '<button class="btn-ghost" type="button" data-newbie-prev="1"' + (newbieStep === 0 ? ' disabled' : '') + '>上一步</button>' +
        '<button class="btn-ghost" type="button" data-newbie-close="1">跳过教程</button>' +
        (newbieStep >= steps.length - 1 ? '<button class="fz-btn-gold" type="button" data-newbie-finish="1">开始使用</button>' : '<button class="fz-btn-gold" type="button" data-newbie-next="1">下一步</button>') +
      '</div></div>';
    m.hidden = false;
    newbieScrollTarget();
    positionNewbie();
    setTimeout(positionNewbie, 60);
    setTimeout(positionNewbie, 220);
  }
  function openNewbieTutorial(step) {
    var _steps = newbieSteps();
    newbieStep = Math.max(0, Math.min(_steps.length - 1, Number(step) || 0));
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
  function portalAuthHTML() { return ""; }
  function updatePortalAuth() { var el = document.getElementById("portal-auth-slot"); if (el) el.innerHTML = portalAuthHTML(); }
  function siteShare(label) {
    var title = (label || "明日方舟 × 终末地 工具站") + " · 明日方舟 × 终末地工具站";
    var url = (location.hostname === "gggg2456.github.io") ? "https://arknights-endfield-tools-n1kb.netlify.app/" + location.search + location.hash : String(location.origin + location.pathname + location.search + location.hash);
    var copied = function () { showToast("链接已复制，可发送给好友分享"); };
    var textareaCopy = function () {
      try {
        var ta = document.createElement("textarea"); ta.value = url; ta.style.position = "fixed"; ta.style.left = "-9999px"; document.body.appendChild(ta); ta.select(); var ok = document.execCommand("copy"); ta.remove();
        if (ok) { copied(); return true; }
      } catch (e) {}
      return false;
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(copied, function () {
        if (navigator.share) { navigator.share({ title: title, text: "明日方舟 × 终末地工具站", url: url }).catch(function () { if (!textareaCopy()) showToast("复制失败，请手动复制地址栏链接"); }); }
        else if (!textareaCopy()) showToast("复制失败，请手动复制地址栏链接");
      });
    } else if (navigator.share) {
      navigator.share({ title: title, text: "明日方舟 × 终末地工具站", url: url }).catch(function () { if (!textareaCopy()) showToast("复制失败，请手动复制地址栏链接"); });
    } else if (!textareaCopy()) showToast("复制失败，请手动复制地址栏链接");
  }
  function shareUrl() { return "https://arknights-endfield-tools-n1kb.netlify.app/"; }
  function shareQrUrl(u) { return "https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=8&data=" + encodeURIComponent(u); }
  function shareLoadImage(url) {
    return new Promise(function (resolve) { var img = new Image(); img.crossOrigin = "anonymous"; var t = setTimeout(function () { resolve(null); }, 6000); img.onload = function () { clearTimeout(t); resolve(img); }; img.onerror = function () { clearTimeout(t); resolve(null); }; img.src = url; });
  }
  function shareBuildCanvas(card) {
    var W = 1080, H = 1500;
    var cv = document.createElement("canvas"); cv.width = W; cv.height = H; var c = cv.getContext("2d");
    var bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#12151b"); bg.addColorStop(1, "#08090c"); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.fillStyle = "#c8f560"; c.fillRect(0, 0, W, 14);
    c.fillStyle = "#c8f560"; c.font = "700 26px Consolas, monospace"; c.fillText(card.kicker || "ARKNIGHTS · ENDFIELD TOOLBOX", 72, 92);
    c.fillStyle = "#f2f5ea"; c.font = "800 66px 'Microsoft YaHei', 'PingFang SC', sans-serif"; c.fillText(card.title || "工具站", 72, 186);
    c.fillStyle = "#aab2a0"; c.font = "28px 'Microsoft YaHei', 'PingFang SC', sans-serif"; c.fillText(card.subtitle || "", 72, 240);
    var y = 310;
    if (card.stats && card.stats.length) {
      var cols = Math.min(3, card.stats.length);
      var bw = (W - 144 - (cols - 1) * 22) / cols, bh = 142;
      card.stats.forEach(function (st, i) {
        var col = i % cols, row = Math.floor(i / cols); var x = 72 + col * (bw + 22), yy = y + row * (bh + 18);
        c.fillStyle = "#171b22"; c.fillRect(x, yy, bw, bh); c.strokeStyle = "#333b45"; c.strokeRect(x + .5, yy + .5, bw - 1, bh - 1);
        c.fillStyle = "#b0b9a8"; c.font = "22px 'Microsoft YaHei', sans-serif"; c.fillText(String(st[0]), x + 18, yy + 36);
        c.fillStyle = "#c8f560"; c.font = "700 48px Consolas, monospace"; var val = String(st[1] == null ? "—" : st[1]); if (c.measureText(val).width > bw - 30) c.font = "700 32px Consolas, monospace"; c.fillText(val, x + 18, yy + 104);
      });
      y += Math.ceil(card.stats.length / cols) * (bh + 18) + 10;
    }
    c.font = "31px 'Microsoft YaHei', 'PingFang SC', sans-serif";
    (card.lines || []).slice(0, 12).forEach(function (ln) {
      if (y > H - 390) return;
      c.fillStyle = "#4d5660"; c.fillRect(72, y - 24, 5, 32); c.fillStyle = "#eef2e6"; var txt = String(ln);
      if (c.measureText(txt).width > W - 430) { while (txt.length > 4 && c.measureText(txt + "…").width > W - 430) txt = txt.slice(0, -1); txt += "…"; }
      c.fillText(txt, 94, y); y += 48;
    });
    c.fillStyle = "#252b33"; c.fillRect(72, H - 360, W - 144, 2);
    c.fillStyle = "#c3ccb9"; c.font = "28px 'Microsoft YaHei', sans-serif"; c.fillText("扫码或打开链接查看完整数据", 72, H - 260); c.fillStyle = "#c8f560"; c.font = "700 30px Consolas, monospace"; c.fillText(card.url || shareUrl(), 72, H - 200);
    c.fillStyle = "#8a9380"; c.font = "22px 'Microsoft YaHei', sans-serif"; c.fillText("数据来自森空岛 / 本地工具站 · 仅展示真实同步数据", 72, H - 135);
    return shareLoadImage(shareQrUrl(card.url || shareUrl())).then(function (qrimg) {
      if (qrimg) c.drawImage(qrimg, W - 350, H - 430, 280, 280); else { c.strokeStyle = "#c8f560"; c.strokeRect(W - 350, H - 430, 280, 280); c.fillStyle = "#c8f560"; c.font = "22px sans-serif"; c.fillText("二维码", W - 280, H - 280); }
      return cv.toDataURL("image/png");
    });
  }
  function openShareCardModal(card) {
    var m = document.getElementById("share-card-modal");
    if (!m) { m = document.createElement("div"); m.id = "share-card-modal"; m.className = "modal"; m.innerHTML = '<div class="modal-box share-card-box"><button class="modal-close" type="button" data-share-card-close="1">关闭</button><h3>一图流分享</h3><p class="ark-note">截图或下载图片，分享卡片包含站点链接和二维码。</p><div class="share-card-preview"><img id="share-card-img" alt="分享图"></div><div class="ark-toolbar"><a id="share-card-download" class="btn-ghost" download="share-card.png">下载图片</a><button class="btn-ghost" type="button" data-ef-share="分享">复制链接</button></div></div>'; document.body.appendChild(m); }
    m.hidden = false; var img = document.getElementById("share-card-img"); if (img) { img.removeAttribute("src"); img.alt = "正在生成分享图…"; }
    shareBuildCanvas(card).then(function (url) { if (img) { img.src = url; img.alt = "分享图"; } var dl = document.getElementById("share-card-download"); if (dl) { dl.href = url; dl.setAttribute("download", "toolbox-share-" + Date.now() + ".png"); } }).catch(function () { showToast("生成分享图失败"); });
  }
  function openShareCard(kind) {
    if (kind === "gacha") {
      var d = GACHA_UIS.data; if (!d || !d.summary || !d.summary.total) { showToast("暂无抽卡数据，先同步森空岛后再分享"); return; }
      var s = d.summary, p = d.profile || {};
      var poolAgg = {}; (s.history || []).forEach(function (r) { var k = r.poolName || "未知卡池"; if (!poolAgg[k]) poolAgg[k] = { total: 0, six: 0, last: 0, rows: [] }; poolAgg[k].total++; poolAgg[k].rows.push(r); if (Number(r.rarity) >= 6) poolAgg[k].six++; if ((r.ts || 0) > poolAgg[k].last) poolAgg[k].last = r.ts || 0; });
      var poolNames = Object.keys(poolAgg).sort(function (a, b) { return poolAgg[b].last - poolAgg[a].last; }).slice(0, 4).map(function (k) { var rep = gachaPoolRep(GACHA_UIS.game, poolAgg[k].rows); return k + (rep ? " · " + rep : "") + "（" + poolAgg[k].total + " 抽 / 六星 " + poolAgg[k].six + "）"; });
      var recent = (s.history || []).filter(function (r) { return Number(r.rarity) >= 6; }).slice(0, 5).map(function (r) { return "★6 " + r.name + (r.isNew ? " · New" : "") + (r.gap ? " · " + r.gap + " 抽" : ""); });
      var pg = gachaPityGroups(GACHA_UIS.game, s.history || []); var pityLines = Object.keys(pg).sort(function (a, b) { var order = { "限定": 1, "标准": 2, "中坚": 3, "复刻": 2, "武器": 3, "其他": 9 }; return (order[a] || 9) - (order[b] || 9); }).map(function (g) { var x = pg[g]; var mx = GACHA_UIS.game === "arknights" ? 99 : 80; var pr = GACHA_UIS.game === "arknights" ? (x.since < 50 ? 2 : Math.min(100, 2 + (x.since - 49) * 2)) + "%" : x.six + " 个六星"; return g + "保底：" + x.since + " / " + mx + " 抽" + (GACHA_UIS.game === "arknights" ? "（当前概率 " + pr + "）" : ""); });
      openShareCardModal({ kicker: (GACHA_UIS.game === "arknights" ? "ARKNIGHTS" : "ENDFIELD") + " · GACHA ANALYSIS", title: "抽卡分析一图流", subtitle: (p.name || "我的账号") + (p.uid ? " · UID " + p.uid : ""), stats: [["总抽取", s.total], ["六星数量", s.six], ["六星出率", (s.rate == null ? 0 : s.rate) + "%"], ["平均出货", s.avg == null ? "—" : s.avg + " 抽"], ["五星数量", s.five], ["卡池数", Object.keys(s.pools || {}).length]], lines: pityLines.concat(poolNames.slice(0, 3), recent.slice(0, 3)), url: shareUrl() });
      return;
    }
    if (kind === "fun-endfield") {
      var w = efWar && efWar.data && efWar.data.warEchoes; if (!w) { try { w = sklandState.fields && sklandState.fields.warEchoes; } catch (e) {} }
      if (!w || !Array.isArray(w.seasons) || !w.seasons.length) { showToast("暂无战争回响数据，先同步森空岛后再分享"); return; }
      var seasons = w.seasons; var season = seasons.find(function (x) { return String(x.id) === String(efWar.seasonId); }) || seasons.find(function (x) { return x.active; }) || seasons[seasons.length - 1];
      var weeks = (season && season.weeks) || []; var week = weeks.find(function (x) { return String(x.id) === String(efWar.weekId); }) || weeks[0] || {};
      var groups = (week.dungeonGroups || []).slice(0, 6).map(function (g) { var pass = (g.normalDungeon && g.normalDungeon.isPass) || (g.hardDungeon && g.hardDungeon.isPass) || (g.cruelDungeon && g.cruelDungeon.isPass); return (g.name || "关卡") + " · 星级 " + (g.star == null ? "—" : g.star) + (pass ? " · 已通关" : ""); });
      openShareCardModal({ kicker: "ENDFIELD · WAR ECHOES", title: "战争回响一图流", subtitle: thisSeason(season, week), stats: [["赛季评级", efWarRating(season.stars, season.allPlusTasks)], ["轮换评级", efWarRating(week.stars, week.allPlusTasks)], ["赛季数", seasons.length], ["轮换数", weeks.length]], lines: groups, url: shareUrl() });
      return;
    }
    if (kind === "fun-ark") {
      var A = window.__ARK_APP__ && window.__ARK_APP__.state; var F = window.__ARK_FUN__ || {}; var p = A && A.funPersonal;
      if (p && p.records) {
        var recs = p.records || []; var success = recs.filter(function (r) { return r.completeState === true || r.completeState === 1; }).length; var best = recs.reduce(function (m, r) { var t = Number(r.trophyAfter != null ? r.trophyAfter : r.trophyBefore); return isFinite(t) && t > m ? t : m; }, 0);
        openShareCardModal({ kicker: "ARKNIGHTS · AUTO CHESS", title: "卫戍协议一图流", subtitle: (p.name || "") + (p.uid ? " · UID " + p.uid : ""), stats: [["总对战", recs.length], ["成功", success], ["最高奖杯", best], ["称号", (p.career && p.career.normalTitles || []).length]], lines: recs.slice(0, 8).map(function (r) { return (r.completeState === 1 ? "成功" : "中断") + " · " + (r.modeType || "") + " · 奖杯 " + (r.trophyAfter != null ? r.trophyAfter : "—"); }), url: shareUrl() });
      } else {
        openShareCardModal({ kicker: "ARKNIGHTS · AUTO CHESS", title: "卫戍协议资料一图流", subtitle: "公开资料", stats: [["干员", (F.chars || []).length], ["道具", (F.items || []).length], ["策略", (F.strategies || []).length], ["盟约", (F.bonds || []).length]], lines: [], url: shareUrl() });
      }
      return;
    }
    showToast("暂无可分享数据");
  }
  function thisSeason(season, week) { var s = (season && (season.name || season.id)) || ""; var wk = (week && (week.name || week.id)) || ""; return [s, wk].filter(Boolean).join(" · "); }
  window.__EF_OPEN_SHARE_CARD__ = openShareCard;
  window.__EF_SHARE__ = siteShare;
  window.__EF_CENTER_PORTAL__ = function () {
    var view = document.getElementById("view-portal"); if (!view) return;
    var vw = document.documentElement && document.documentElement.clientWidth ? document.documentElement.clientWidth : window.innerWidth;
    if (vw <= 900) { view.style.maxWidth = "none"; return; }
    var hdr = document.getElementById("fz-header"); var hh = hdr ? hdr.getBoundingClientRect().height : 59;
    view.style.maxWidth = "960px";
    var pr = document.getElementById("portal-root"); if (!pr) return;
    var cH = pr.getBoundingClientRect().height;
    var avH = window.innerHeight - hh;
    var g = Math.max(12, Math.min((avH - cH) / 2, (vw - 980) / 2));
    var W = Math.round(vw - g * 2);
    view.style.maxWidth = Math.max(960, W) + "px";
  };
  function renderPortal() {
    if (state.data) { try { if (!document.querySelector("#roster-block table")) renderRoster(state.data); if (!document.querySelector("#cc-block .cc-card")) renderCC(state.data); renderChangelog(state.data); updateBoxBars(); } catch (e) {} }
    document.body.classList.add("portal-home");
    try {
      var ph = document.querySelector(".site-head"); if (ph) {
        var pbe = ph.querySelector(".brand-en"); if (pbe) pbe.textContent = "Arknights · Endfield";
        var ph1 = ph.querySelector("h1"); if (ph1) ph1.textContent = "明日方舟 × 终末地 · 工具站";
        var pl = ph.querySelector(".lede"); if (pl) pl.textContent = "明日方舟与明日方舟：终末地的双游戏工具站：配队、基建排班、养成规划、抽卡分析、关卡资料、百科全书与趣味数据。";
        var pmc = document.getElementById("meta-count"); if (pmc) pmc.textContent = "双游戏工具站";
        var pmu = document.getElementById("meta-updated"); if (pmu) pmu.textContent = "数据持续更新";
        var pms = document.getElementById("meta-source"); if (pms) pms.textContent = "森空岛 / PRTS / 社区资料";
      }
    } catch (e) {}
    bgmRefreshUI();
    var root = document.getElementById("portal-root"); if (!root) return;
    root.innerHTML = '<div class="portal-hero"><span class="portal-kicker">ARKNIGHTS · ENDFIELD TOOLBOX</span><h1>明日方舟 × 明日方舟：终末地</h1><p>明日方舟 × 终末地双游戏工具站：终末地配队、帝江号自动排班、基建蓝图、据点升级、角色技能、百科全书、地图与战争回响；明日方舟基建计算、养成规划、公招、基建技能、关卡、剧情地图、插图册、皮肤、材料收益与卫戍协议。</p><div class="portal-share"><button class="btn-ghost" type="button" data-ef-share="主界面">分享本站</button></div></div>' +
      '<div class="portal-games">' +
        '<button class="portal-game-card is-ef" type="button" data-portal-game="endfield"><span class="portal-game-ico"><img src="images/game-endfield.png?v=3" alt="" width="56" height="56"></span><span class="portal-game-main"><em>ENDFIELD</em><b>明日方舟：终末地</b><span>配队 / 帝江号自动排班 / 基建蓝图 / 据点升级 / 角色技能 / 百科全书 / 地图 / 战争回响</span><i>进入终末地 →</i></span></button>' +
        '<button class="portal-game-card is-ak" type="button" data-portal-game="arknights"><span class="portal-game-ico"><img src="images/game-arknights.png?v=3" alt="" width="56" height="56"></span><span class="portal-game-main"><em>ARKNIGHTS</em><b>明日方舟</b><span>基建排班 / 养成规划 / 公招 / 角色技能 / 关卡 / 泰拉纪年剧情地图 / 插图册 / 皮肤 / 材料收益 / 卫戍协议</span><i>进入明日方舟 →</i></span></button>' +
      '</div>' +
      '<div class="portal-greet-lang" id="portal-greet-lang"></div>';
    refreshGreetUI();
    showCurrentBroadcastSoon();
    if (typeof window.__EF_CENTER_PORTAL__ === "function") setTimeout(window.__EF_CENTER_PORTAL__, 0);
    maybeShowNewbie();
  }
  var EF_MAP_SOURCES = {
    official: { key: "official", badge: "官方", title: "森空岛 · 终末地地图工具", host: "game.skland.com", url: "https://game.skland.com/map/endfield?header=0", desc: "官方地图工具：整合游戏地图中的资源设施位置信息，支持按资源查询、筛选和定位。" },
    third: { key: "third", badge: "第三方", title: "ZMDMAP · 终末地地图", host: "zmdmap.com", url: "https://www.zmdmap.com/", desc: "第三方互动地图：查询宝箱、醚质、调查点、修复点、故障机器人等收集点位与资源位置。" }
  };
  function renderMapView() {
    var root = document.getElementById("map-root"); if (!root) return;
    var cur = state.mapSource || ""; if (!cur) { try { cur = localStorage.getItem("ef_map_source") || ""; } catch (er) {} }
    if (!EF_MAP_SOURCES[cur]) cur = "official"; state.mapSource = cur;
    var m = EF_MAP_SOURCES[cur];
    var srcBtns = Object.keys(EF_MAP_SOURCES).map(function (k) {
      var x = EF_MAP_SOURCES[k];
      return '<button type="button" class="map-source-btn' + (cur === k ? " is-active" : "") + '" data-map-source="' + k + '"><span class="map-source-badge">' + esc(x.badge) + '</span><b>' + esc(x.title) + '</b><em>' + esc(x.host) + '</em></button>';
    }).join("");
    root.innerHTML = '<div class="ark-head"><h2>地图</h2><span class="arch-en">ENDFIELD · MAP LINKS</span></div>' +
      '<p class="plan-note">选择地图来源（官方 / 第三方，<b>一次只能选一个</b>）；下方只显示所选来源的入口链接，切换会替换当前来源。</p>' +
      '<div class="map-source-row">' + srcBtns + '</div>' +
      '<div class="map-open-card"><div class="map-open-head"><span class="map-source-badge">' + esc(m.badge) + '</span><h3>' + esc(m.title) + '</h3><span class="map-open-host">' + esc(m.host) + '</span></div>' +
      '<p class="plan-note">' + esc(m.desc) + '</p>' +
      '<div class="map-open-url">' + esc(m.url) + '</div>' +
      '<div class="ark-toolbar"><a class="btn map-open-btn" href="' + esc(m.url) + '" target="_blank" rel="noopener noreferrer">打开所选地图 ↗</a><button class="btn-ghost" type="button" data-map-copy="1">复制地图链接</button></div>' +
      '<p class="ark-note">当前仅显示「' + esc(m.badge) + '」来源；外部地图网站由对应方独立运营，打开后请遵守其使用规则，位置信息以游戏内实际为准。</p></div>';
  }
  function renderEndfieldFun() {
    var root = document.getElementById("fun-root"); if (!root) return;
    root.innerHTML = '<div class="ark-head"><h2>战场回响</h2><span class="arch-en">ENDFIELD · WAR ECHOES</span></div>' +
      '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-share-card="fun-endfield">分享一图流</button></div>' +
      '<p class="plan-note">本专区仅收录战争回响：登录并同步森空岛后，可查看自己的赛季评级、轮换战绩、荣誉与通关编队。</p>' +
      efWarHTML() +
      '<p class="ark-note">战争回响战绩来自森空岛同步；未登录时不会显示或编造个人数据。</p>';
  }
  var EF_VG_DEFAULT = [
    { key: "login", name: "登录 / 版本登录奖励", draws: 37, note: "当前版本登录奖励参考，可修改" },
    { key: "daily", name: "日活 / 每日任务", draws: 0, note: "按版本天数填写" },
    { key: "pass", name: "通行证", draws: 0, note: "通行证奖励抽数" },
    { key: "events", name: "版本活动 / 新玩法", draws: 0, note: "活动、新玩法奖励" },
    { key: "comp", name: "前瞻 / 更新补偿 / 问卷 / 签到", draws: 0, note: "各类补偿与签到" },
    { key: "quest", name: "新版本任务 / 地图探索 / 基建升级", draws: 0, note: "版本任务与探索奖励" },
    { key: "monthly", name: "大小月卡（可选）", draws: 0, note: "购买月卡后填写" },
    { key: "other", name: "其他", draws: 0, note: "其他来源" }
  ];
  function efVgState() {
    var rows = EF_VG_DEFAULT.map(function (x) { return { key: x.key, name: x.name, note: x.note, draws: x.draws }; });
    try { var saved = JSON.parse(localStorage.getItem("ef_version_gain_v1") || "null"); if (saved) rows.forEach(function (x) { if (saved[x.key] != null) x.draws = Number(saved[x.key]) || 0; }); } catch (e) {}
    return rows;
  }
  function efVgSave(rows) { try { var o = {}; rows.forEach(function (x) { o[x.key] = Number(x.draws) || 0; }); localStorage.setItem("ef_version_gain_v1", JSON.stringify(o)); } catch (e) {} }
  function efVgTotal(rows) { return rows.reduce(function (n, x) { return n + (Number(x.draws) || 0); }, 0); }
  function efVgHTML() {
    var rows = efVgState(); var total = efVgTotal(rows);
    var trs = rows.map(function (x) { return '<tr><td><b>' + esc(x.name) + '</b><em class="ark-muted">' + esc(x.note) + '</em></td><td><b>' + esc(String(x.draws)) + ' 抽</b></td></tr>'; }).join("");
    return '<h3 class="home-sec">该版本可获得多少抽</h3><p class="plan-note">当前版本可获得抽数由本站整理官方已公开奖励，不需要手动填写；未公开的日活、通行证、版本活动、补偿、任务、探索、基建与月卡等不会编造，待官方公开后更新。</p><div class="ark-table-wrap"><table class="ark-table ef-vg-table"><thead><tr><th>来源</th><th>可获得抽数</th></tr></thead><tbody>' + trs + '</tbody></table></div><div class="ark-version-total" id="ef-vg-result"><b>该版本自动统计 ' + total + ' 抽</b><span>数据由本站按官方已公开奖励自动整理，不需要手动填写；未公开部分不编造。</span><em>当前已确认：登录即领 37 抽（2.0 官方）；其余来源待官方公开后由数据更新自动补充。</em></div>';
  }
  function renderGacha() {
    var root = document.getElementById("gacha-root");
    if (!root) return;
    var head = '<div class="inv-head"><h2>抽卡分析</h2><span class="arch-en">GACHA ANALYSIS</span></div><p class="plan-note">数据来自森空岛同步：统计六星数、出率、各卡池分布与当前保底进度；不上传抽卡记录。</p>' + efVgHTML();
    var logged = !!sklandState.account && !!sklandRememberToken();
    if (!sklandState.account) {
      if (sklandRememberToken()) {
        root.innerHTML = head + '<div class="ark-card">正在恢复森空岛登录信息…</div>';
        sklandTryAutoRestore();
      } else {
        root.innerHTML = head + '<div class="ark-card">尚未完成森空岛同步：抽卡分析需要读取你的真实抽卡记录。</div><div class="bp-actions"><button class="btn-ghost" type="button" data-skland-action="start">森空岛同步（扫码 / 凭证）</button></div>';
      }
      return;
    }
    if (!logged) {
      root.innerHTML = head + '<div class="ark-card">森空岛授权已过期，请重新同步森空岛后再查看抽卡记录。</div><div class="bp-actions"><button class="btn-ghost" type="button" data-skland-action="start">重新同步森空岛</button></div>';
      return;
    }
    root.innerHTML = head + '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-share-card="gacha">分享一图流</button><button class="btn-ghost" type="button" data-gacha-refresh>刷新抽卡数据</button><span class="ark-muted">账号：' + esc(sklandState.account.nickname || "") + '</span></div><div id="gacha-body" class="ark-card">正在从森空岛读取抽卡记录…</div>';
    loadGachaSummary("endfield");
  }
  function loadGachaSummary(game) {
    var body = document.getElementById("gacha-body");
    if (body) body.textContent = "正在从森空岛读取抽卡记录…";
    var tok = sklandRememberToken();
    if (!tok) { if (body) body.textContent = "请先登录账户"; return; }
    sklandApi("/gacha", { method: "POST", body: { game: game, token: tok } }).then(function (d) {
      var el = document.getElementById("gacha-body"); if (!el) return;
      if (game === "arknights") {
        if (typeof window.__ARK_SET_GACHA__ === "function") window.__ARK_SET_GACHA__(d);
        window.__EF_RENDER_GACHA__("ark-gacha-result", "arknights", d);
        return;
      }
      window.__EF_RENDER_GACHA__("gacha-body", "endfield", d);
    }).catch(function (e) {
      var msg = (e && e.message) || "读取失败";
      var el = document.getElementById("gacha-body"); if (el) el.textContent = msg;
      if (typeof window.__ARK_SET_GACHA_ERROR__ === "function" && game === "arknights") window.__ARK_SET_GACHA_ERROR__(msg);
    });
  }
  var GACHA_UIS = { root: "", game: "", data: null, pool: "all", showFive: true };
  function gachaGameLabel(game) { return game === "arknights" ? "明日方舟" : "明日方舟：终末地"; }
  function gachaPoolGroup(game, name) {
    var n = String(name || "");
    if (game === "arknights") {
      if (/限定|庆典|感谢|春节|夏日|特别/.test(n)) return "限定";
      if (/中坚/.test(n)) return "中坚";
      if (/标准|常驻|通用|普通|主线/.test(n)) return "标准";
      return "其他";
    }
    if (/武器|锻/.test(n)) return "武器";
    if (/复刻/.test(n)) return "复刻";
    if (/限定|庆典/.test(n)) return "限定";
    if (/常驻|标准/.test(n)) return "常驻";
    return "其他";
  }
  function gachaDate(ts) {
    if (!ts) return "—"; var d = new Date(Number(ts) < 1e12 ? Number(ts) * 1000 : Number(ts));
    try { return d.toLocaleDateString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" }); } catch (e) { return "—"; }
  }
  function gachaPityGroups(game, hist) {
    var map = {};
    (hist || []).slice().sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); }).forEach(function (r) {
      var g = gachaPoolGroup(game, r.poolName); if (!map[g]) map[g] = { total: 0, since: 0, six: 0 };
      map[g].total++; if (Number(r.rarity) >= 6) { map[g].six++; map[g].since = 0; } else map[g].since++;
    });
    if (game === "arknights") ["限定", "标准", "中坚"].forEach(function (g) { if (!map[g]) map[g] = { total: 0, since: 0, six: 0 }; });
    return map;
  }
  function gachaPityHTML(game, hist) {
    var map = gachaPityGroups(game, hist); var keys = Object.keys(map).sort(function (a, b) { var order = { "限定": 1, "标准": 2, "中坚": 3, "复刻": 2, "武器": 3, "其他": 9 }; return (order[a] || 9) - (order[b] || 9); });
    var cards = keys.map(function (g) {
      var x = map[g]; var max = game === "arknights" ? 99 : 80; var pct = Math.max(0, Math.min(100, Math.round(x.since / max * 100)));
      var extra = "";
      if (game === "arknights") { var prob = x.since < 50 ? 2 : Math.min(100, 2 + (x.since - 49) * 2); extra = "当前概率 " + prob + "% · 六星出率 " + (x.total ? (x.six / x.total * 100).toFixed(1) : "0") + "%"; }
      else { extra = "已抽 " + x.total + " · 六星 " + x.six; }
      return '<div class="gacha-pity-card"><div class="gacha-pity-head"><b>' + esc(g) + (game === "arknights" ? "已垫" : "") + '</b><span>' + x.since + ' / ' + max + '</span></div><div class="gacha-progress"><i style="width:' + pct + '%"></i></div><em>' + esc(extra) + '</em></div>';
    }).join("");
    return '<div class="gacha-pity-grid">' + cards + '</div>';
  }
  function gachaGroupStatsHTML(game, hist) {
    var map = {}; (hist || []).forEach(function (r) { var g = gachaPoolGroup(game, r.poolName); if (!map[g]) map[g] = { total: 0, six: 0, last: 0, rows: [] }; map[g].total++; map[g].rows.push(r); if (Number(r.rarity) >= 6) map[g].six++; if ((r.ts || 0) > map[g].last) map[g].last = r.ts || 0; });
    var keys = Object.keys(map).sort(function (a, b) { return (map[b].last || 0) - (map[a].last || 0); });
    return '<div class="gacha-group-stats">' + keys.map(function (g) { var x = map[g]; var rate = x.total ? (x.six / x.total * 100).toFixed(2) : "0"; var avg = x.six ? (x.total / x.six).toFixed(1) : "—"; var rep = gachaPoolRep(game, x.rows); return '<div class="gacha-group-stat"><div class="gacha-group-top"><b>' + esc(g) + '</b>' + gachaRepHTML(game, rep) + '</div><span>已抽 ' + x.total + ' · 六星 ' + x.six + '</span><em>出率 ' + rate + '% · 平均 ' + avg + ' 抽/六星 · 最近 ' + esc(gachaDate(x.last)) + '</em></div>'; }).join("") + '</div>';
  }
  function gachaAvatarSrc(game, name) {
    var src = "";
    try {
      if (game === "arknights") {
        var ops = (window.__ARK_DATA__ && window.__ARK_DATA__.operators) || [];
        for (var i = 0; i < ops.length; i++) { if (ops[i] && ops[i].name === name) { src = ops[i].avatar || ops[i].avatarLocal || ""; break; } }
      } else {
        var c = (typeof charIndex !== "undefined" && name) ? charIndex[name] : null;
        if (c) src = c.avatarLocal || c.avatar || "";
        if (!src) { var w = (typeof weaponMap !== "undefined" && name) ? weaponMap[name] : null; if (w) src = w.iconLocal || w.icon || ""; }
      }
    } catch (e) {}
    return src;
  }
  function gachaRowAvatar(game, r) {
    var src = gachaAvatarSrc(game, r.name);
    if (!src) return '<span class="gacha-ava is-empty">' + esc(String(r.name || "?").slice(0, 1)) + '</span>';
    return '<img class="gacha-ava" src="' + esc(src) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">';
  }
  function gachaPoolRep(game, rows) {
    rows = rows || []; var poolName = String((rows[0] && rows[0].poolName) || "");
    var localNames = [];
    try {
      if (game === "arknights") localNames = ((window.__ARK_DATA__ && window.__ARK_DATA__.operators) || []).map(function (o) { return o.name; });
      else localNames = (typeof charIndex !== "undefined") ? Object.keys(charIndex) : [];
    } catch (e) {}
    for (var i = 0; i < localNames.length; i++) { if (localNames[i] && poolName.indexOf(localNames[i]) >= 0) return localNames[i]; }
    var cnt = {}; rows.forEach(function (r) { if (Number(r.rarity) >= 6 && r.name) cnt[r.name] = (cnt[r.name] || 0) + 1; });
    var keys = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; });
    return keys[0] || "";
  }
  function gachaRepHTML(game, name, cls) {
    if (!name) return '';
    var src = gachaAvatarSrc(game, name);
    return '<span class="' + (cls || "gacha-pool-rep") + '">' + (src ? '<img src="' + esc(src) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : '<i>' + esc(name.slice(0, 1)) + '</i>') + '<b>' + esc(name) + '</b></span>';
  }
  function gachaResultHTML(game, data) {
    var st = GACHA_UIS; st.game = game; st.data = data;
    var s = (data && data.summary) || {}; var profile = (data && data.profile) || {}; var hist = Array.isArray(s.history) ? s.history : [];
    var head = '<div class="gacha-profile"><div><span class="gacha-en">' + esc(gachaGameLabel(game)) + ' · GACHA ANALYSIS</span><h2>抽卡分析</h2><p>' + esc(profile.name || "") + (profile.uid ? ' · UID ' + esc(String(profile.uid)) : "") + (profile.server ? ' · ' + esc(String(profile.server)) : '') + '</p></div></div>';
    if (!s.total) {
      return head + '<div class="ark-card gacha-empty"><b>暂无抽卡记录</b><p class="ark-note">森空岛接口没有返回可展示的抽卡记录。请确认已重新扫码同步森空岛；本站不会生成或展示虚拟抽卡数据。</p></div>';
    }
    var groups = {};
    hist.forEach(function (r) { var g = gachaPoolGroup(game, r.poolName); if (!groups[g]) groups[g] = { total: 0, six: 0, five: 0, first: r.ts, last: r.ts, pools: {} }; var gg = groups[g]; gg.total++; if (Number(r.rarity) >= 6) gg.six++; if (Number(r.rarity) === 5) gg.five++; gg.pools[r.poolName || "未知卡池"] = (gg.pools[r.poolName || "未知卡池"] || 0) + 1; if (!gg.first || r.ts < gg.first) gg.first = r.ts; if (!gg.last || r.ts > gg.last) gg.last = r.ts; });
    var groupKeys = Object.keys(groups).sort(function (a, b) { return (groups[b].last || 0) - (groups[a].last || 0); });
    var tabs = '<button class="gacha-tab' + (st.pool === "all" ? " is-active" : "") + '" type="button" data-gacha-pool="all">全部 <b>' + esc(String(s.total || 0)) + '</b></button>' + groupKeys.map(function (g) { return '<button class="gacha-tab' + (st.pool === g ? " is-active" : "") + '" type="button" data-gacha-pool="' + esc(g) + '">' + esc(g) + ' <b>' + esc(String(groups[g].total)) + '</b></button>'; }).join("");
    var stats = '<div class="gacha-stats">' +
      '<div class="gacha-stat"><span>总抽取</span><b>' + esc(String(s.total || 0)) + '</b><em>抽</em></div>' +
      '<div class="gacha-stat"><span>六星数量</span><b>' + esc(String(s.six || 0)) + '</b><em>出率 ' + esc(String(s.rate == null ? "0" : s.rate)) + '%</em></div>' +
      '<div class="gacha-stat"><span>平均出货</span><b>' + esc(s.avg == null ? "—" : String(s.avg)) + '</b><em>抽 / 六星</em></div>' +
      '<div class="gacha-stat"><span>五星数量</span><b>' + esc(String(s.five || 0)) + '</b><em>已记录</em></div>' +
      '<div class="gacha-stat"><span>当前保底</span><b>' + esc(String(s.pity == null ? 0 : s.pity)) + '</b><em>抽未出六星</em></div>' +
      '<div class="gacha-stat"><span>卡池数</span><b>' + esc(String(groupKeys.length)) + '</b><em>已记录</em></div></div>';
    var filtered = hist.filter(function (r) {
      if (st.pool !== "all" && gachaPoolGroup(game, r.poolName) !== st.pool) return false;
      if (!st.showFive && (Number(r.rarity) === 5 || Number(r.rarity) < 5)) return false;
      return true;
    });
    var byPool = {};
    filtered.forEach(function (r) { var k = r.poolName || "未知卡池"; if (!byPool[k]) byPool[k] = { rows: [], six: 0, first: r.ts, last: r.ts }; var g = byPool[k]; g.rows.push(r); if (Number(r.rarity) >= 6) g.six++; if (!g.first || r.ts < g.first) g.first = r.ts; if (!g.last || r.ts > g.last) g.last = r.ts; });
    var poolKeys = Object.keys(byPool).sort(function (a, b) { return byPool[b].last - byPool[a].last; });
    var sections = poolKeys.map(function (k) {
      var gr = byPool[k]; var rows = gr.rows.slice().sort(function (a, b) { return b.ts - a.ts; }).map(function (r) {
        var rarity = Number(r.rarity) || 0; var tag = "";
        if (rarity >= 6) { var gap = Number(r.gap) || 0; tag = '<span class="gacha-gap">' + esc(String(gap)) + ' 抽</span>' + (gap >= 60 ? '<span class="gacha-badge is-bad">超非</span>' : gap > 0 && gap <= 10 ? '<span class="gacha-badge is-good">超欧</span>' : ""); }
        if (r.isNew) tag += '<span class="gacha-badge is-new">New</span>';
        return '<div class="gacha-row r' + rarity + '">' + gachaRowAvatar(game, r) + '<span class="gacha-rar">' + (rarity ? rarity + '★' : '—') + '</span><span class="gacha-name">' + esc(r.name || "—") + '</span>' + tag + '<span class="gacha-date">' + esc(gachaDate(r.ts)) + '</span></div>';
      }).join("");
      var rep = gachaPoolRep(game, gr.rows);
      return '<div class="gacha-pool-card"><div class="gacha-pool-head"><div class="gacha-pool-title">' + gachaRepHTML(game, rep, "gacha-pool-rep is-head") + '<b>' + esc(k) + '</b></div><span>' + esc(gachaDate(gr.first)) + ' ~ ' + esc(gachaDate(gr.last)) + ' · ' + gr.rows.length + ' 抽 · 六星 ' + gr.six + '</span></div>' + rows + '</div>';
    }).join("");
    if (!sections) sections = '<div class="ark-card gacha-empty"><b>没有符合筛选的记录</b><p class="ark-note">可以切换卡池或打开「展示五星」。</p></div>';
    var pity = Number(s.pity) || 0; var pct = Math.min(100, Math.round(pity / 99 * 100));
    return head + stats + '<div class="gacha-tabs">' + tabs + '</div>' +
      gachaPityHTML(game, hist) + gachaGroupStatsHTML(game, hist) +
      '<div class="gacha-toolbar"><label class="gacha-check"><input type="checkbox" data-gacha-five="1"' + (st.showFive ? " checked" : "") + '> 展示五星</label><span class="ark-muted">各卡池独立计算保底；' + (game === "arknights" ? '50 抽后每抽六星概率 +2%' : '保底进度按已抽记录统计') + '</span></div>' +
      '<div class="gacha-history">' + sections + '</div>' +
      '<p class="ark-note">数据来自森空岛官方接口，仅展示接口返回的真实记录；不同卡池独立保底，当前保底为全部记录合计的参考值；记录过期可能缺失，本站不保存原始抽卡记录。</p>';
  }
  window.__EF_RENDER_GACHA__ = function (rootId, game, data) {
    GACHA_UIS.root = rootId; GACHA_UIS.game = game; GACHA_UIS.data = data;
    var el = document.getElementById(rootId); if (el) el.innerHTML = gachaResultHTML(game, data);
  };
  document.addEventListener("click", function (e) {
    var leaveCc = e.target && e.target.closest ? e.target.closest("[data-portal-game], .game-btn, #back-portal, [data-nav='home'], [data-ark-view='home']") : null;
    if (leaveCc) { try { ccMusicStop(); } catch (er) {} }
    var ccMusicToggle = e.target && e.target.closest ? e.target.closest("[data-cc-music-toggle]") : null;
    if (ccMusicToggle) { var cma = document.getElementById("cc-music-audio"); if (cma && !cma.paused) { cma.pause(); ccMusicSetStatus("已暂停"); } else { ccMusicPlay(window.__EF_CC_GAME__); } return; }
    var ccMusicOpt = e.target && e.target.closest ? e.target.closest("[data-cc-music-select]") : null;
    if (ccMusicOpt) { var mg0 = ccMusicOpt.getAttribute("data-cc-music-game") || window.__EF_CC_GAME__; window.__EF_CC_GAME__ = mg0; try { localStorage.setItem(ccMusicKey(mg0), ccMusicOpt.value); } catch (e) {} ccMusicPlay(mg0); return; }
    var ccNav = e.target && e.target.closest ? e.target.closest("[data-nav], [data-ark-view]") : null;
    if (ccNav && !ccNav.matches("[data-nav='cc'], [data-ark-view='cc']")) { try { ccMusicStop(); } catch (e) {} }
    var efSkinPlay = e.target && e.target.closest ? e.target.closest("[data-ef-skin-play]") : null;
    if (efSkinPlay) { var sbv = efSkinPlay.getAttribute("data-ef-skin-play"); var scard = efSkinPlay.closest(".ef-skin-video-card"); var sframe = scard ? scard.querySelector("[data-ef-skin-frame]") : null; if (sframe && sbv) { scard.querySelector(".ef-skin-video-cover").hidden = true; sframe.innerHTML = '<iframe src="https://player.bilibili.com/player.html?isOutside=true&bvid=' + encodeURIComponent(sbv) + '&p=1&page=1&high_quality=1&danmaku=0&autoplay=1" allow="autoplay; fullscreen" allowfullscreen referrerpolicy="no-referrer"></iframe>'; } return; }
    var opDemo = e.target && e.target.closest ? e.target.closest("[data-op-demo-play]") : null;
    if (opDemo) { var dvb = opDemo.getAttribute("data-op-demo-play"); var dcls = opDemo.getAttribute("data-op-demo-cls") || "is-horizontal"; var df = opDemo.closest(".op-demo").querySelector("[data-op-demo-frame]"); if (df && dvb) { df.innerHTML = '<iframe src="https://player.bilibili.com/player.html?isOutside=true&bvid=' + encodeURIComponent(dvb) + '&p=1&page=1&high_quality=1&danmaku=0&autoplay=1" allow="autoplay; fullscreen" allowfullscreen referrerpolicy="no-referrer"></iframe>'; opDemo.textContent = "正在播放官方演示"; opDemo.disabled = true; } return; }
    var efSk = e.target && e.target.closest ? e.target.closest("[data-ef-skill-op]") : null;
    if (efSk) { openEfSkillModal(efSk.getAttribute("data-ef-skill-op"), efSk.getAttribute("data-ef-skill-idx")); return; }
    if (e.target && e.target.closest && e.target.closest("[data-ef-skill-close]")) { var esm = document.getElementById("ef-skill-modal"); if (esm) esm.hidden = true; return; }
    var arCat = e.target && e.target.closest ? e.target.closest("[data-archive-cat]") : null;
    if (arCat) { archiveFilter = arCat.getAttribute("data-archive-cat") || "all"; renderEndfieldArchivesView(); return; }
    var arCard = e.target && e.target.closest ? e.target.closest("[data-archive-id]") : null;
    if (arCard) { openArchiveDoc(arCard.getAttribute("data-archive-id")); return; }
    if (e.target && e.target.closest && e.target.closest("[data-archive-close]")) { var am = document.getElementById("archive-modal"); if (am) am.hidden = true; return; }
    var pvBtn = e.target && e.target.closest ? e.target.closest("[data-pv-play]") : null;
    if (pvBtn) { var bv = pvBtn.getAttribute("data-pv-play") || ""; var card = pvBtn.closest(".home-pv-card"); var cover = card ? card.querySelector(".home-pv-cover") : null; if (cover && bv) { cover.innerHTML = '<iframe class="home-pv-frame" src="https://player.bilibili.com/player.html?bvid=' + encodeURIComponent(bv) + '&page=1&high_quality=1&autoplay=1" allowfullscreen loading="lazy"></iframe>'; } return; }
    var v20b = e.target && e.target.closest ? e.target.closest("[data-v20-img]") : null;
    if (v20b) {
      var vm = document.getElementById("v20-modal");
      if (!vm) { vm = document.createElement("div"); vm.id = "v20-modal"; vm.className = "modal"; vm.innerHTML = '<div class="modal-box v20-modal-box"><button class="modal-close" type="button" data-v20-close="1">关闭</button><img id="v20-modal-img" alt="官方资源汇总"></div>'; document.body.appendChild(vm); }
      var vimg = document.getElementById("v20-modal-img"); if (vimg) vimg.src = v20b.getAttribute("data-v20-img") || ""; vm.hidden = false; return;
    }
    if (e.target && e.target.closest && e.target.closest("[data-v20-close]")) { var vm2 = document.getElementById("v20-modal"); if (vm2) vm2.hidden = true; return; }
    var sf = e.target && e.target.closest ? e.target.closest("[data-sil-filter]") : null;
    if (sf) { silFilter = sf.getAttribute("data-sil-filter") || "all"; renderSilhouetteView(); return; }
    var stb = e.target && e.target.closest ? e.target.closest("[data-sil-thumb]") : null;
    if (stb) { var card = stb.closest(".sil-card"); if (card) { var mainimg = card.querySelector(".sil-main-img"); if (mainimg) mainimg.src = stb.getAttribute("data-sil-thumb") || ""; card.querySelectorAll(".sil-thumb").forEach(function (b) { b.classList.toggle("is-active", b === stb); }); } return; }
    var so = e.target && e.target.closest ? e.target.closest("[data-sil-open]") : null;
    if (so) { var simg = so.closest(".sil-card") ? so.closest(".sil-card").querySelector(".sil-main-img") : so; if (simg && simg.src) { var sm = document.getElementById("sil-modal"); if (!sm) { sm = document.createElement("div"); sm.id = "sil-modal"; sm.className = "modal"; sm.innerHTML = '<div class="modal-box sil-modal-box"><button class="modal-close" type="button" data-sil-close="1">关闭</button><img id="sil-modal-img" alt="角色剪影"></div>'; document.body.appendChild(sm); } var mm = document.getElementById("sil-modal-img"); if (mm) mm.src = simg.src; sm.hidden = false; } return; }
    if (e.target && e.target.closest && e.target.closest("[data-sil-close]")) { var sm2 = document.getElementById("sil-modal"); if (sm2) sm2.hidden = true; return; }
    var sc = e.target && e.target.closest ? e.target.closest("[data-share-card]") : null;
    if (sc) { openShareCard(sc.getAttribute("data-share-card")); return; }
    if (e.target && e.target.closest && e.target.closest("[data-share-card-close]")) { var smc = document.getElementById("share-card-modal"); if (smc) smc.hidden = true; return; }
    var sh = e.target && e.target.closest ? e.target.closest("[data-ef-share]") : null;
    if (sh) { siteShare(sh.getAttribute("data-ef-share")); return; }
    var b = e.target && e.target.closest ? e.target.closest("[data-gacha-pool]") : null;
    if (b) { GACHA_UIS.pool = b.getAttribute("data-gacha-pool") || "all"; var el = document.getElementById(GACHA_UIS.root); if (el) el.innerHTML = gachaResultHTML(GACHA_UIS.game, GACHA_UIS.data); return; }
  });
  document.addEventListener("change", function (e) {
    if (e.target && e.target.matches && e.target.matches("[data-ef-sim-pool-select]")) {
      efPoolSim.poolId = e.target.value || efPoolSim.poolId;
      try { localStorage.setItem("ef_pool_picked_v1", "1"); } catch (er) {}
      efPoolSave();
      var PE = (window.__ENDFIELD_GACHA_POOLS__ && window.__ENDFIELD_GACHA_POOLS__.entries) || [];
      window.__EF_POOL_CURRENT__ = PE.filter(function (x) { return x.poolId === efPoolSim.poolId; })[0] || window.__EF_POOL_CURRENT__;
      window.__EF_REFRESH_GACHA_SIM__();
      if (state.view === "pool") renderEndfieldPoolView();
      return;
    }
    var c = e.target && e.target.closest ? e.target.closest("[data-gacha-five]") : null;
    if (c) { GACHA_UIS.showFive = !!c.checked; var el = document.getElementById(GACHA_UIS.root); if (el) el.innerHTML = gachaResultHTML(GACHA_UIS.game, GACHA_UIS.data); }
  });
  function gachaSummaryHTML(s) {
    var pools = s.pools || {}; var sixPools = s.sixPools || {};
    var rows = Object.keys(pools).sort(function (a, b) { return pools[b] - pools[a]; }).map(function (k) { return '<tr><td>' + esc(k) + '</td><td>' + pools[k] + '</td><td>' + (sixPools[k] || 0) + '</td></tr>'; }).join("");
    return '<div class="ark-table-wrap"><table class="ark-table"><thead><tr><th>统计项</th><th>结果</th></tr></thead><tbody>' +
      '<tr><td>已记录抽数</td><td>' + esc(String(s.total == null ? "待补" : s.total)) + '</td></tr>' +
      '<tr><td>六星数量</td><td>' + esc(String(s.six == null ? "待补" : s.six)) + '</td></tr>' +
      '<tr><td>六星出率</td><td>' + esc(String(s.rate == null ? "待补" : s.rate + "%")) + '</td></tr>' +
      '<tr><td>平均出货抽数</td><td>' + esc(String(s.avg == null ? "待补" : s.avg)) + '</td></tr>' +
      '<tr><td>当前保底进度</td><td>' + esc(s.pity == null ? "待补" : ("已连续 " + s.pity + " 抽未出六星")) + '</td></tr>' +
      '<tr><td>UP 分布</td><td>' + esc(s.upNote || "接口抽卡记录不含 UP 标记，UP 分布待补") + '</td></tr></tbody></table></div>' +
      (rows ? '<h3 class="home-sec">卡池分布（已记录）</h3><div class="ark-table-wrap"><table class="ark-table"><thead><tr><th>卡池</th><th>抽数</th><th>六星</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '') +
      '<p class="ark-note">抽卡数据来自森空岛官方寻访记录接口；只显示接口仍能返回的记录，已过期的历史抽卡可能缺失；不保存/不上传原始记录。</p>';
  }
  function renderInventory() {
    var view = document.getElementById("view-inventory");
    if (!view || !state.data) return;
    ensureInvDraft();
    var chars = state.data.characters || [];
    var ownedChars = chars.filter(function (ch) { return isOwnedFile(ch.file); });
    var weapons = weaponNamesFromData();
    var boxPane = '<div class="inv-pane" data-inv-pane="box">' +
      '<p class="box-guide">BOX &amp; 库存仅作为持有清单：干员与武器用于配队筛选。<b>资源库存、养成资源计算、材料规划功能已移除。</b></p>' +
      '<div id="skland-panel">' + sklandPanelHTML() + '</div>' +
      '<div class="inv-sec">持有干员（' + ownedFiles.length + ' / ' + chars.length + '）</div>' +
      '<div class="inv-box-grid">' + chars.map(function (ch) {
        var own = isOwnedFile(ch.file);
        return '<label class="' + (own ? "is-owned" : "") + '"><input type="checkbox" class="inv-box-check" data-file="' + esc(ch.file) +
          '"' + (own ? " checked" : "") + '>' + esc(ch.name) + '</label>';
      }).join("") + '</div>' +
      '<div class="inv-bar inv-paste-row"><textarea id="inv-box-paste" rows="2" placeholder="粘贴名单导入：干员名用逗号或换行分隔"></textarea>' +
        '<button class="btn-ghost" type="button" data-inv-action="paste">按名单勾选</button></div>' +
      '<div class="inv-sec">持有武器（' + ownedWeapons.length + ' / ' + weapons.length + '）</div>' +
      '<details class="inv-weapon-box"><summary>展开 / 收起武器清单</summary>' +
        '<input id="inv-weapon-search" class="inv-search" type="search" placeholder="搜索武器名称…" aria-label="搜索武器名称" value="' + esc(invWeaponQuery) + '">' +
        '<div class="inv-weapon-grid" id="inv-weapon-grid">' + weapons.map(function (wn) {
          var own = isOwnedWeaponList(wn);
          return '<label class="' + (own ? "is-owned" : "") + '" data-weapon-label="' + esc(wn) + '"><input type="checkbox" class="inv-weapon-check" data-weapon-name="' + esc(wn) + '"' +
            (own ? " checked" : "") + '>' + esc(wn) + '</label>';
        }).join("") + '</div></details>' +
      '<div class="inv-bar">' +
        '<label class="inv-file-label">文件导入<input type="file" id="inv-box-file" accept=".json,.txt,.csv"></label>' +
        '<button class="btn-ghost" type="button" data-inv-action="download-sample">下载示例文件</button>' +
        '<button class="btn-ghost" type="button" data-inv-action="export-box">导出 Box</button>' +
        '<button class="btn-ghost" type="button" data-inv-action="clear-box">清空</button>' +
        '<button class="btn-ghost" type="button" data-inv-action="plan">角色计划 (' + planFiles.length + ')</button>' +
      '</div>' +
      '<p class="box-status" id="inv-box-status"></p>' +
    '</div>';
    view.innerHTML = '<div class="inv-head"><h2>BOX &amp; 库存</h2><span class="arch-en">BOX &amp; INVENTORY</span></div>' + boxPane;
  }
  function handleInventoryBoxFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var r = applyBoxImportText(reader.result || "");
      if (!r.ok) { setInvStatus("box", "未识别到本站干员或武器，请检查格式或改用手动勾选"); return; }
      refreshAfterOwned(); renderInventory();
      setInvStatus("box", "已从文件导入 " + r.chars + " 名干员、" + r.weapons + " 把武器（忽略 " + r.charsIgnored + " 个干员项、" + r.weaponsIgnored + " 个武器项）");
    };
    reader.onerror = function () { setInvStatus("box", "文件读取失败，请重试或改用手动勾选"); };
    reader.readAsText(file, "utf-8");
  }
  function pasteInventoryBoxNames() {
    var ta = document.getElementById("inv-box-paste");
    var tokens = parseBoxText(ta ? ta.value : "");
    if (!tokens.length) { setInvStatus("box", "请先粘贴干员名单（逗号或换行分隔）"); return; }
    var m = matchNamesToFiles(tokens);
    if (!m.files.length) { setInvStatus("box", "未识别到本站干员，请检查格式或改用手动勾选"); return; }
    ownedFiles = ownedFiles.slice();
    m.files.forEach(function (f) { if (ownedFiles.indexOf(f) < 0) ownedFiles.push(f); });
    saveOwned(); renderInventory();
    setInvStatus("box", "已匹配 " + m.files.length + " 名干员，Box 已更新（忽略 " + m.ignored + " 项）");
  }
  function importInventoryText(text) {
    try {
      var j = JSON.parse(text);
      var obj = (j && typeof j === "object" && j.items && typeof j.items === "object") ? j.items : j;
      if (!obj || typeof obj !== "object" || Array.isArray(obj)) throw new Error("bad");
      ensureInvDraft();
      var setN = 0;
      INVENTORY_CATEGORIES.forEach(function (cat) {
        cat.items.forEach(function (it) {
          var v = Object.prototype.hasOwnProperty.call(obj, it.id) ? obj[it.id] : null;
          if (typeof v === "number" && isFinite(v) && v >= 0) { invDraft[it.id] = v; setN++; }
          else invDraft[it.id] = null;
        });
      });
      invLoaded = true;
      try { localStorage.setItem(INV_STORE_KEY, JSON.stringify(inventoryObject())); } catch (e) {}
      renderInventory();
      setInvStatus("res", "已导入库存 JSON：已录入 " + setN + " 项，其余为未录入");
    } catch (e) {
      setInvStatus("res", "库存 JSON 解析失败，请检查文件格式");
    }
  }
  function exportInventory() {
    var payload = { version: (state.data && state.data.version) || "latest", exportedAt: new Date().toISOString(), items: inventoryObject() };
    try {
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = "endfield-inventory.json"; a.style.display = "none";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    } catch (e) {}
    showToast("已导出库存（endfield-inventory.json）");
    setInvStatus("res", "已导出库存（endfield-inventory.json）");
  }

  /* ---------- 全部角色页 ---------- */
  var FILTERS = [
    ["all", "全部"], ["physical", "物理"], ["natura", "自然"], ["cryo", "冰"],
    ["electric", "电"], ["heat", "火"], ["rossi-mix", "混伤"], ["new", "NEW"]
  ];
  var STAR_FILTERS = [["all", "全部星级"], ["6", "6星"], ["5", "5星"], ["4", "4星"]];
  var CLASS_FILTERS = [["all", "全部职业"], ["近卫", "近卫"], ["术师", "术师"], ["先锋", "先锋"],
    ["重装", "重装"], ["辅助", "辅助"], ["突击", "突击"]];
  var CHAR_WLABEL = { signature: "专武", other: "最优平替", transition: "过渡", battlepass: "通行证" };

  function charField(k, v) {
    return '<div class="char-field"><span class="ck">' + esc(k) + '</span>' +
      '<span class="cv">' + (v ? esc(v) : '<span class="r-tbd">待补</span>') + '</span></div>';
  }

  function charCardHTML(ch) {
    var el = ch.element || "physical";
    var tags = (ch.tags || []).map(function (t) { return '<span>' + esc(t) + '</span>'; }).join("");
    var archLabel = (state.data.elements && state.data.elements[el] ? elLabel(el) : el) + " · " + (ch.archetype || "");
    var wgroups = [];
    var wb = resolveWeapons(ch.weapons);
    ["signature", "other", "transition", "battlepass"].forEach(function (b) {
      var list = wb[b] || [];
      if (!list.length) return;
      wgroups.push('<div class="wgroup" data-w="' + b + '"><span class="wlabel">' + CHAR_WLABEL[b] + '</span>' +
        '<div class="wlist">' + list.map(weaponButtonHTML).join("") + '</div></div>');
    });
    var compBtns = (ch.comps || []).map(function (label) {
      var archName = label.split("·")[0];
      var arch = (state.data.archetypes || []).filter(function (a) { return a.name === archName; })[0];
      if (!arch) return '<span class="r-tbd">' + esc(label) + '</span>';
      return '<button class="comp-link" type="button" data-goto-arch="' + esc(arch.id) + '">' + esc(label) + '</button>';
    }).join("") || '<span class="r-tbd">暂无关联配队</span>';

    var owned = isOwnedFile(ch.file);
    return '<article class="charcard ' + (owned ? "is-owned" : "is-unowned") + '" data-name="' + esc(ch.name) +
      '" data-file="' + esc(ch.file || "") + '" data-rarity="' + esc(ch.rarity || "") + '" data-class="' + esc(ch.class || "") +
      '" data-new="' + (ch.isNew ? "1" : "0") +
      '" data-archs="' + esc((ch.archIds || []).join(",")) + '" data-tags="' + esc((ch.tags || []).join(",")) + '" data-filters="' +
      esc((ch.archIds || []).concat(ch.isNew ? ["new"] : []).join(",")) + '">' +
      '<button class="char-head" type="button" aria-expanded="false">' +
        '<span class="ava char-ava" data-el="' + esc(el) + '">' +
          '<img src="' + esc(relSrc(ch.avatarLocal || ("images/characters/" + (ch.file || "") + ".png"))) + '" alt="' + esc(ch.name) +
          '" width="64" height="64" data-raw="' + esc(ch.avatar || "") + '" data-stage="0">' +
          '<span class="op-fb" aria-hidden="true">' + esc(firstChar(ch.name)) + '</span>' +
          '<span class="owned-tag"' + (owned ? ' hidden' : '') + '>未拥有</span>' +
        '</span>' +
        '<span class="char-main">' +
          '<span class="char-name">' + esc(ch.name) +
            '<span class="rarity">' + esc(ch.rarity || "—") + '星</span>' +
            '<span class="cclass">' + efClassIcon(ch.class || "", true) + '</span></span>' +
          '<span class="char-el" data-el="' + esc(el) + '"><i></i>' + esc(archLabel) + '</span>' +
          '<span class="char-tags">' + tags + '</span>' +
        '</span>' +
        (ch.isNew ? '<span class="char-new">NEW</span>' : '<span class="char-chev" aria-hidden="true">＋</span>') +
      '</button>' +
      '<div class="char-body" hidden>' +
        '<p class="char-lore">' + esc(ch.lore || "") + '</p>' +
        '<div class="char-fields">' +
          charField("主能力", ch.mainStat) +
          charField("副能力", ch.subStat) +
          charField("核心机制", ch.coreMechanic) +
          charField("技能专精优先级", ch.skillPriority) +
          charField("获取方式", ch.obtain) +
          charField("平替提示", ch.substitute) +
          charField("精英化关键材料", ch.keyMaterial) +
        '</div>' +
        '<div class="char-checks">' +
          '<label><input type="checkbox" class="char-own-check" data-file="' + esc(ch.file || "") + '"' + (owned ? " checked" : "") + '> 已拥有</label>' +
          '<label><input type="checkbox" class="char-plan-check" data-file="' + esc(ch.file || "") + '"' + (planFiles.indexOf(ch.file) >= 0 ? " checked" : "") + '> 加入角色计划</label>' +
        '</div>' +
        '<div><div class="char-sec">关联配队</div><div class="char-comps">' + compBtns + '</div></div>' +
        '<div><div class="char-sec">武器</div><div class="char-weapons">' +
          (wgroups.length ? wgroups.join("") : '<p class="wempty">武器待补</p>') +
        '</div></div>' +
      '</div>' +
      '</article>';
  }

  function allCharTags() {
    var seen = {}, out = [];
    ((state.data && state.data.characters) || []).forEach(function (c) {
      (c.tags || []).forEach(function (t) { if (t && !seen[t]) { seen[t] = 1; out.push(t); } });
    });
    if (out.some(function (t) { return t.indexOf("附着") >= 0; }) && out.indexOf("挂附着") < 0) out.push("挂附着");
    return out;
  }
  function applyCharFilter(f) {
    if (f !== undefined) charFilter = f;
    var q = "";
    var si = $("#char-search");
    if (si) q = (si.value || "").trim().toLowerCase();
    $$("#view-chars .chip[data-filter]").forEach(function (b) {
      var on = b.getAttribute("data-filter") === charFilter;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $$("#view-chars .chip[data-star]").forEach(function (b) {
      var on = b.getAttribute("data-star") === charStar;
      b.classList.toggle("is-active", on); b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $$("#view-chars .chip[data-class]").forEach(function (b) {
      var on = b.getAttribute("data-class") === charClass;
      b.classList.toggle("is-active", on); b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $$("#view-chars .chip[data-char-tag]").forEach(function (b) {
      var on = charTags.indexOf(b.getAttribute("data-char-tag")) >= 0;
      b.classList.toggle("is-active", on); b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $$("#view-chars .charcard").forEach(function (c) {
      var list = (c.getAttribute("data-filters") || "").split(",");
      var match = (charFilter === "all" || list.indexOf(charFilter) >= 0);
      if (charStar !== "all" && c.getAttribute("data-rarity") !== charStar) match = false;
      if (charClass !== "all" && c.getAttribute("data-class") !== charClass) match = false;
      if (q && (c.getAttribute("data-name") || "").toLowerCase().indexOf(q) < 0) match = false;
      if (onlyOwned && !isOwnedFile(c.getAttribute("data-file"))) match = false;
      if (charTags.length) {
        var ctags = (c.getAttribute("data-tags") || "").split(",");
        if (!charTags.some(function (t) { return t === "挂附着" ? ctags.some(function (x) { return x.indexOf("附着") >= 0; }) : ctags.indexOf(t) >= 0; })) match = false;
      }
      c.hidden = !match;
    });
  }

  function openChars() {
    var view = $("#view-chars");
    var chars = (state.data && state.data.characters) || [];
    view.innerHTML =
      '<div class="boxbar">' + boxBarHTML("chars") + '</div>' +
      '<div class="arch-head">' +
        '<button class="back" type="button">← 流派总览</button>' +
        '<div class="arch-title"><h2>全部角色</h2><span class="arch-en">ALL OPERATORS</span></div>' +
        '<p class="arch-sub">全干员档案：主副能力、核心机制、技能专精优先级、获取方式、平替与武器速查。点卡片展开。</p>' +
      '</div>' +
      '<p class="char-notes">技能优先级为职业通用建议，具体以角色机制为准。</p>' +
      '<nav class="chips" aria-label="角色筛选">' +
        FILTERS.map(function (f) {
          return '<button class="chip" type="button" data-filter="' + f[0] + '" aria-pressed="false">' + f[1] + '</button>';
        }).join("") +
      '</nav>' +
      '<div class="char-tools">' +
        '<input id="char-search" class="char-search" type="search" placeholder="搜索干员名…" aria-label="搜索干员名" autocomplete="off">' +
        '<nav class="chips subchips" aria-label="星级筛选">' + STAR_FILTERS.map(function (f) {
          return '<button class="chip" type="button" data-star="' + f[0] + '" aria-pressed="false">' + f[1] + '</button>';
        }).join("") + '</nav>' +
        '<nav class="chips subchips" aria-label="职业筛选">' + CLASS_FILTERS.map(function (f) {
          return '<button class="chip" type="button" data-class="' + f[0] + '" aria-pressed="false">' + f[1] + '</button>';
        }).join("") + '</nav>' +
      '</div>' +
      '<nav class="chips subchips char-tag-filters" aria-label="功能标签筛选">' +
        '<span class="char-notes">功能标签（可多选，任一命中；与其他筛选叠加）：</span>' +
        allCharTags().map(function (tag) {
          return '<button class="chip" type="button" data-char-tag="' + esc(tag) + '" aria-pressed="false">' + esc(tag) + '</button>';
        }).join("") +
        '<button class="chip" type="button" data-char-tag-clear="1">清除标签</button>' +
      '</nav>' +
      '<div class="chars-grid" id="chars-grid">' + chars.map(charCardHTML).join("") + '</div>';

    wireIcons(view);
    var back = $(".back", view);
    if (back) back.addEventListener("click", goHome);
    $$(".char-head", view).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var card = btn.closest(".charcard");
        var body = card ? card.querySelector(".char-body") : null;
        if (!body) return;
        var open = btn.getAttribute("aria-expanded") === "true";
        btn.setAttribute("aria-expanded", open ? "false" : "true");
        body.hidden = open;
        if (card) card.classList.toggle("open", !open);
      });
    });
    $$(".chip[data-filter]", view).forEach(function (b) {
      b.addEventListener("click", function () { applyCharFilter(b.getAttribute("data-filter")); });
    });
    $$(".chip[data-star]", view).forEach(function (b) {
      b.addEventListener("click", function () { charStar = b.getAttribute("data-star"); applyCharFilter(); });
    });
    $$(".chip[data-class]", view).forEach(function (b) {
      b.addEventListener("click", function () { charClass = b.getAttribute("data-class"); applyCharFilter(); });
    });
    var si = $("#char-search", view);
    if (si) si.addEventListener("input", function () { charQuery = si.value; applyCharFilter(); });
    charStar = "all"; charClass = "all"; charQuery = ""; charTags = [];
    applyCharFilter("all");
    switchView("chars");
    document.title = "全部角色 · 终末地 配队";
  }

  /* ---------- 武器基质弹窗（属性 + 地点，不弹地图） ---------- */
  function openWeaponModal(name) {
    var m = $("#weapon-modal");
    var rec = weaponLookup(name);
    if (!verifyOK(rec.verification)) {
      m.innerHTML = '<div class="modal-box"><button class="modal-close" type="button" data-close="weapon-modal">关闭</button><h3 id="weapon-title">武器基质 · ' + esc(name) + '</h3><p class="mx-tbd">该武器尚未通过多方核验，暂不上项目（需至少 2 个独立来源确认）。</p></div>';
      m.hidden = false; return;
    }
    var st = rec.stats || null;
    var locs = rec.locations || [];
    var hasAny = !!(st || locs.length);
    function statRow(k, v) {
      return '<div class="mx-row"><span class="mx-k">' + k + '</span>' +
        '<span class="mx-v' + (v ? '' : ' mx-tbd') + '">' + (v ? esc(v) : '属性待确认') + '</span></div>';
    }
    var body =
      '<div class="mx-grid">' +
        statRow("基础属性", st && st.base) +
        statRow("附加属性", st && st.sub) +
        statRow("技能属性", st && st.skill) +
      '</div>' +
      '<div class="mx-sec">刷取地点</div>' +
      (locs.length
        ? '<div class="mx-locs">' + locs.map(function (l) {
            return '<span class="loc">' + esc(l) + '</span>';
          }).join("") + '</div>'
        : '<p class="mx-tbd">刷取地点待确认</p>') +
      (hasAny ? '' : '<p class="modal-note">该武器基质刷取地点待确认</p>') +
      (rec.priority ? '<p class="mx-note mx-priority">词条优先：' + esc(rec.priority) + '</p>' : "") +
      '<p class="mx-note">使用谷地刻写券可定向锁定词条</p>' +
      '<p class="mx-note">' + verifyBadgeHTML(rec.verification, "武器/基质多方核验") + '</p>';
    m.innerHTML = '<div class="modal-box">' +
      '<button class="modal-close" type="button" data-close="weapon-modal">关闭</button>' +
      '<h3 id="weapon-title">武器基质 · ' + esc(name) + '</h3>' + body + '</div>';
    m.hidden = false;
  }

  /* ---------- 更新记录（只显示最新一条） ---------- */
  function renderChangelog(data) {
    var box = $("#changelog");
    if (!box) return;
    var list = data.changelog || [];
    if (!list.length) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = '<details class="chg-details"><summary>更新记录</summary>' + list.map(function (c) {
      return '<p>' + esc((c.date || "") + "：" + (c.text || "")) + '</p>';
    }).join("") + '</details><span class="chg-text" hidden>' + esc((list[0].date || "") + "：" + (list[0].text || "")) + '</span>';
  }

  /* ---------- 弹窗 ---------- */
  function closeModal(id) {
    var m = document.getElementById(id);
    if (!m) return;
    if (id === "skland-modal") sklandClearModalOnClose();
    if (id === "box-modal") { boxSim = false; simFiles = null; }
    m.hidden = true;
    m.innerHTML = "";
  }

  /* ---------- 一图流海报 ---------- */
  function posterHTML(comp, archName) {
    var notes = (comp.notes || []).slice(0, 4).map(function (n) {
      return '<li>' + esc(n) + '</li>';
    }).join("");
    return '<div class="poster">' +
      '<div class="poster-top"><span class="poster-brand">ENDFIELD</span>' +
        '<span class="poster-ver">配队速查</span></div>' +
      '<div class="poster-title">' + esc(comp.name) + '</div>' +
      '<div class="poster-sub">' + esc((archName || "") + (comp.tagline ? " · " + comp.tagline : "")) + '</div>' +
      '<div class="poster-ops">' + opCardsHTML(comp) + '</div>' +
      (notes ? '<ul class="poster-notes">' + notes + '</ul>' : "") +
      '<div class="poster-foot"><span>' + esc(comp.source || "配队资料") + '</span>' +
        '<span>' + esc((state.data && state.data.version) || "latest") + ' · 配队速查 · 非官方</span></div>' +
      '</div>';
  }

  function posterWideHTML(comp, archName) {
    var ops = (comp.ops || []).map(resolveOp);
    var rows = ops.map(function (op) {
      if (op.kind === "flex") {
        return '<div class="pw-op"><span class="pw-ava"><span class="op-fb" style="display:grid">+</span></span>' +
          '<span class="pw-name">' + esc(op.name) + '</span><span class="pw-weapons">自由位</span>' +
          '<span class="pw-equip">按需补位</span></div>';
      }
      var wnames = [];
      ["signature", "other", "transition", "battlepass"].forEach(function (b) {
        ((op.weapons || {})[b] || []).forEach(function (w) { wnames.push(w.name); });
      });
      var eqNames = (op.equipment || []).map(function (p) { return p.name; });
      return '<div class="pw-op">' +
        '<span class="pw-ava" data-el="' + esc(op.element || "physical") + '">' +
          '<img src="' + esc(relSrc(op.avatarLocal || op.avatar || "")) + '" alt="" width="36" height="36" data-raw="" data-stage="0">' +
          '<span class="op-fb" aria-hidden="true">' + esc(firstChar(op.name)) + '</span></span>' +
        '<span class="pw-name">' + esc(op.name) + '</span>' +
        '<span class="pw-weapons" title="' + esc(wnames.join(" / ")) + '">' + esc(wnames.join(" / ") || "武器待补") + '</span>' +
        '<span class="pw-equip" title="' + esc(eqNames.join(" / ")) + '">' + esc(eqNames.join(" / ") || "装备待补") + '</span>' +
        '</div>';
    }).join("");
    return '<div class="poster-wide">' +
      '<div class="pw-top"><span class="pw-brand">ENDFIELD</span><span class="pw-ver">队伍速览</span></div>' +
      '<div class="pw-title"><strong>' + esc(comp.name) + '</strong><span>' +
        esc((archName || "") + (comp.tagline ? " · " + comp.tagline : "")) + '</span></div>' +
      '<div class="pw-ops">' + rows + '</div>' +
      '<div class="pw-foot"><span>' + esc(comp.source || "配队资料") + '</span>' +
        '<span>' + esc((state.data && state.data.lastUpdated) || "") + ' · 版本 ' +
        esc((state.data && state.data.version) || "latest") + ' · 非官方</span></div>' +
      '</div>';
  }

  function generatePoster(compId, mode) {
    var entry = compIndex[compId];
    if (!entry) return;
    if (!window.html2canvas) {
      var hs = document.createElement("script"); hs.charset = "utf-8"; hs.src = "vendor/html2canvas.min.js"; hs.onload = function () { generatePoster(compId, mode); }; hs.onerror = function () { showToast("截图组件加载失败"); }; document.body.appendChild(hs); return;
    }
    var wide = mode === "wide";
    var stage = $("#poster-stage");
    stage.innerHTML = wide ? posterWideHTML(entry.comp, entry.archName) : posterHTML(entry.comp, entry.archName);
    var node = stage.firstElementChild;

    var fail = function (err) {
      stage.innerHTML = "";
      var m = $("#poster-modal");
      m.innerHTML = '<div class="modal-box">' +
        '<button class="modal-close" type="button" data-close="poster-modal">关闭</button>' +
        '<div class="poster-fail">截图生成失败，请直接截屏。' +
        '<br><span style="opacity:.65;font-size:11px">' + esc((err && err.message) || "") + '</span></div>' +
        '</div>';
      m.hidden = false;
    };

    if (!window.html2canvas) { fail(new Error("html2canvas 未加载")); return; }

    var h = wide ? 420 : Math.max(1000, Math.round(node.getBoundingClientRect().height));
    window.html2canvas(node, {
      width: 750, height: h, scale: 1, backgroundColor: "#0C0D0F",
      logging: false, useCORS: true, allowTaint: false
    }).then(function (canvas) {
      var url;
      try {
        url = canvas.toDataURL("image/png");
      } catch (e) { fail(e); return; }
      stage.innerHTML = "";
      var m = $("#poster-modal");
      m.innerHTML = '<div class="poster-box">' +
        '<button class="modal-close" type="button" data-close="poster-modal">关闭</button>' +
        '<img id="poster-img" src="' + url + '" alt="' + (wide ? "队伍速览图" : "一图流海报") + '" width="750" height="' + h + '">' +
        '<div class="poster-actions">' +
          '<a class="modal-link" download="' + esc(compId) + (wide ? '-overview.png' : '-poster.png') + '" href="' + url + '">下载 PNG</a>' +
        '</div></div>';
      m.hidden = false;
    }).catch(fail);
  }

  document.addEventListener("click", function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    if (t.closest("[data-ai-open]")) { aiOpen(); return; }
    if (t.closest("[data-ai-voice]")) { var aimV = document.getElementById("ai-modal"); if (aimV) aimV.hidden = true; if (aiIsArk()) { if (window.__ARK_APP__) window.__ARK_APP__.show("voice"); } else { switchView("voice", function () { renderVoicePage(document.getElementById("voice-root"), "endfield"); document.title = "语音 · 终末地"; }, "voice"); } return; }
    if (t.closest("[data-ai-close]")) { var aim0 = document.getElementById("ai-modal"); if (aim0) aim0.hidden = true; return; }
    if (t.closest("[data-ai-save]")) { var b0 = document.getElementById("ai-base"), k0 = document.getElementById("ai-key"), m0 = document.getElementById("ai-model"); var cfg0 = { base: (b0 ? b0.value : "").trim(), key: (k0 ? k0.value : "").trim(), model: (m0 ? m0.value : "").trim() }; aiSaveConfig(cfg0); var st0 = document.getElementById("ai-cfg-status"); if (st0) st0.textContent = cfg0.key ? "已配置" : "未配置"; return; }
    if (t.closest("[data-ai-send]")) { aiSend(); return; }
    if (t.closest("[data-ai-redeem]")) { var rc = document.getElementById("ai-redeem-code"); aiRedeem(rc ? rc.value : ""); return; }
    if (t.closest("[data-ai-checkin]")) { aiPointsCheckin(); return; }
    if (t.closest("[data-ai-persona-save]")) { var pa = document.getElementById("ai-persona"); aiSaveCustomPersona(pa ? pa.value : ""); showToast("助理人设已保存"); aiRender(); return; }
    if (t.closest("[data-ai-persona-reset]")) { aiSaveCustomPersona(""); showToast("已恢复默认人设"); aiRender(); return; }
    if (t.closest("[data-ai-clear]")) { aiHistory = []; aiRender(); return; }
    if (t.closest("[data-feedback-open]")) { openFeedbackModal(); return; }
    if (t.closest("[data-feedback-close]")) { var fm0 = document.getElementById("feedback-modal"); if (fm0) fm0.hidden = true; return; }
    var fbDel = t.closest("[data-feedback-del]"); if (fbDel) { var idx = Number(fbDel.getAttribute("data-feedback-del")); var rr = feedbackRead(); rr.splice(idx, 1); feedbackWrite(rr); feedbackRender(); return; }
    if (t.closest("[data-feedback-copy]")) {
      var fbt = document.getElementById("fb-title"), fbc = document.getElementById("fb-content"), fbs = document.getElementById("fb-type"), fbct = document.getElementById("fb-contact");
      var txt = "[" + (fbs ? fbs.value : "反馈") + "] " + ((fbt && fbt.value) || "") + "\n页面：" + feedbackCtx() + "\n" + ((fbc && fbc.value) || "") + (((fbct && fbct.value)) ? "\n联系方式：" + fbct.value : "");
      try { navigator.clipboard.writeText(txt).then(function () { var st = document.getElementById("fb-status"); if (st) st.textContent = "已复制反馈文本"; }, function () {}); } catch (e) {}
      return;
    }
    if (t.closest("[data-feedback-submit]")) {
      var ft = (document.getElementById("fb-title") || {}).value || ""; var fc = (document.getElementById("fb-content") || {}).value || "";
      var fty = (document.getElementById("fb-type") || {}).value || "功能建议"; var fco = (document.getElementById("fb-contact") || {}).value || "";
      var stEl = document.getElementById("fb-status");
      if (!ft.trim() || !fc.trim()) { if (stEl) stEl.textContent = "请填写标题和详细内容"; return; }
      var rec = { type: fty, title: ft.trim(), content: fc.trim(), contact: fco.trim(), page: feedbackCtx(), time: new Date().toLocaleString("zh-CN") };
      var arr = feedbackRead(); arr.unshift(rec); feedbackWrite(arr);
      if (stEl) stEl.textContent = "正在发送反馈到站长邮箱…";
      feedbackSend(rec).then(function (msg) {
        if (stEl) stEl.textContent = msg || "已发送到站长邮箱，感谢反馈。";
        var fbt2 = document.getElementById("fb-title"), fbc2 = document.getElementById("fb-content"); if (fbt2) fbt2.value = ""; if (fbc2) fbc2.value = "";
        setTimeout(function () { feedbackRender(); var s2 = document.getElementById("fb-status"); if (s2) s2.textContent = msg || "已发送到站长邮箱，感谢反馈。"; }, 30);
      }).catch(function (e) {
        var mail = feedbackMailto(rec);
        if (stEl) stEl.innerHTML = '发送失败：' + esc((e && e.message) || "网络错误") + '。已保存到本机，可<button class="btn-ghost" type="button" data-feedback-copy>复制反馈文本</button>或 <a href="' + esc(mail) + '">用邮件发送给站长</a>。';
      });
      return;
    }
    var gtbtn = t.closest("[data-bp-guide-tab]"); if (gtbtn) { bpGuideTab = gtbtn.getAttribute("data-bp-guide-tab") === "activity" ? "activity" : "blueprint"; if (state.view === "blueprints") renderBlueprints(); return; }
    var qbtn = t.closest("[data-bp-quick]");
    if (qbtn) { var qv = qbtn.getAttribute("data-bp-quick") || "all"; if (qv === "defense") { bpDefenseOnly = true; bpZipOnly = false; if (state.view === "blueprints") renderBlueprints(); return; } if (qv === "zip") { bpZipOnly = true; bpDefenseOnly = false; if (state.view === "blueprints") renderBlueprints(); return; } bpDefenseOnly = false; bpZipOnly = false; bpFilters.query = ""; bpFilters.author = "all"; bpFilters.status = "all"; if (qv === "newbie") { bpFilters.category = "新手蓝图"; bpFilters.map = "all"; } else if (qv === "wuling") { bpFilters.category = "all"; bpFilters.map = "武陵"; } else if (qv === "rebuild") { bpFilters.category = "重建禁区阶段"; bpFilters.map = "all"; } else if (qv === "valley") { bpFilters.category = "all"; bpFilters.map = "四号谷地"; } else { bpFilters.category = "all"; bpFilters.map = "all"; } if (state.view === "blueprints") renderBlueprints(); return; }
    var ubtn = t.closest("[data-bp-up]");
    if (ubtn) { var uv = ubtn.getAttribute("data-bp-up") || "all"; bpFilters.author = uv; bpFilters.category = "all"; bpFilters.map = "all"; bpFilters.query = ""; if (state.view === "blueprints") renderBlueprints(); return; }
    var dfBtn = t.closest("[data-bp-defense-filter]"); if (dfBtn) { bpDefenseFilter = dfBtn.getAttribute("data-bp-defense-filter") || "all"; if (state.view === "blueprints") renderBlueprints(); return; }
    var navItem = t.closest("#site-nav [data-nav]");
    if (navItem) { openNavItem(navItem); return; }
    var ric2 = t.closest("[data-ric2]");
    if (ric2) {
      var act2 = ric2.getAttribute("data-ric2");
      if (act2 === "solve") { riic2RunSolve(false); return; }
      if (act2 === "demo") { riic2Demo = true; riic2Note = "已切换示例 Box（全部 36 名干员）"; riic2RunSolve(false); return; }
      if (act2 === "reschedule") { riic2Edit = false; riic2RunSolve(false, true); return; }
      if (act2 === "edit") { riic2Edit = !riic2Edit; renderRiic(); return; }
      if (act2 === "apply-edit") { riic2RunSolve(true); return; }
      if (act2 === "export") { if (riic2Mode === "manual") riic2ManualExport(); else riic2ExportJson(); return; }
      if (act2 === "sync") { openSklandModal(); return; }
      if (act2 === "save-manual") { riic2ManualSave(); showToast("已保存手动排班（ef_riic_manual）"); renderRiic(); return; }
      if (act2 === "clear-manual") { riic2Manual = {}; try { localStorage.removeItem("ef_riic_manual"); } catch (e) {} showToast("已清空手动排班"); renderRiic(); return; }
    }
    var riicModeBtn = t.closest("[data-ric2-mode]");
    if (riicModeBtn) { riic2Mode = riicModeBtn.getAttribute("data-ric2-mode") === "manual" ? "manual" : "auto"; renderRiic(); return; }
    var riicAct = t.closest("[data-riic-action]");
    if (riicAct) {
      var ra = riicAct.getAttribute("data-riic-action");
      if (ra === "sync") { openSklandModal(); return; }
      if (ra === "roster") { openRiicRosterModal(); return; }
      if (ra === "prod") { openRiicProdModal(); return; }
      if (ra === "gen") { openRiicGenModal(); return; }
      if (ra === "gen-run") { riicRunGenerate(); return; }
      if (ra === "report") { openRiicReport(); return; }
      if (ra === "back-riic") { openRiic(); return; }
      if (ra === "save") { riicSave(); showToast("排班已保存（ef_riic_schedule）"); return; }
      if (ra === "export") { riicExportJson(); return; }
      if (ra === "export-report-img") { exportRiicReportImage(); return; }
      if (ra === "roster-save") {
        var selected = $$("#riic-roster-modal .riic-roster-check:checked").map(function (x) { return x.getAttribute("data-name"); });
        riicEnsure();
        riicRoster = selected; riicSave();
        var rm = document.getElementById("riic-roster-modal"); if (rm) { rm.hidden = true; rm.innerHTML = ""; }
        renderRiic(); showToast("已保存排班名单（" + riicRoster.length + " 人）");
        return;
      }
      if (ra === "prod-save") {
        riicEnsure();
        var pv = function (id) { var e = document.getElementById(id); return e && e.value ? e.value : null; };
        riicSchedule.production = {
          operatorExp: pv("riic-prod-operatorExp"), weaponExp: pv("riic-prod-weaponExp"), goldItem: pv("riic-prod-goldItem"),
          cultureSlots: ($("#riic-prod-culture") || {}).value || null,
          assistOperators: $$("#riic-prod-modal .riic-assist-check:checked").map(function (x) { return x.value; })
        };
        riicSave();
        var pm = document.getElementById("riic-prod-modal"); if (pm) { pm.hidden = true; pm.innerHTML = ""; }
        renderRiic(); showToast("生产配置已保存（不计算产量）");
        return;
      }
    }
    var riicRm = t.closest("[data-riic-remove]");
    if (riicRm) {
      var parts = riicRm.getAttribute("data-riic-remove").split("|");
      var rf = riicFacility(parts[0]); var sk = parts[1] === "A" ? "shiftA" : "shiftB";
      if (rf) rf[sk] = (rf[sk] || []).filter(function (n) { return n !== parts[2]; });
      renderRiic(); return;
    }
    var riicTrustRm = t.closest("[data-riic-remove-trust]");
    if (riicTrustRm) {
      var cf = riicFacility("control");
      if (cf) cf.trustSlots = (cf.trustSlots || []).filter(function (n) { return n !== riicTrustRm.getAttribute("data-riic-remove-trust"); });
      renderRiic(); return;
    }
    var riicClear = t.closest("[data-riic-clear]");
    if (riicClear) {
      var cp = riicClear.getAttribute("data-riic-clear").split("|");
      var cf2 = riicFacility(cp[0]); if (cf2) cf2[cp[1] === "A" ? "shiftA" : "shiftB"] = [];
      renderRiic(); return;
    }
    var riicConfirm = t.closest("[data-riic-confirm]");
    if (riicConfirm) {
      if (riicConfirm.getAttribute("data-riic-confirm") === "yes" && riicPendingImport) {
        riicSchedule = riicPendingImport.schedule;
        if (riicPendingImport.roster) riicRoster = riicPendingImport.roster.filter(function (n) { return charIndex[n]; });
        riicPendingImport = null; riicRosterLoaded = true;
        riicEnsure(); riicSave(); renderRiic(); showToast("已导入排班（未自动保存，请确认后保存）");
      } else { riicPendingImport = null; var box = document.getElementById("riic-import-confirm"); if (box) box.innerHTML = ""; }
      return;
    }
    var invTabBtn = t.closest("[data-inv-tab]");
    if (invTabBtn) { invTab = invTabBtn.getAttribute("data-inv-tab"); renderInventory(); return; }
    var invCatBtn = t.closest("[data-inv-cat-btn]");
    if (invCatBtn) { invCat = invCatBtn.getAttribute("data-inv-cat-btn"); applyInventoryFilter(); return; }
    var followAct = t.closest("[data-follow-action]");
    if (followAct) {
      var fa = followAct.getAttribute("data-follow-action");
      if (fa === "add-author") { addFollowAuthor(); return; }
      if (fa === "reset-authors") { followAuthors = []; followFilters.author = "all"; saveFollowAuthors(); renderFollow(); return; }
    }
    var followAuth = t.closest("[data-follow-author]");
    if (followAuth) { followFilters.author = followAuth.getAttribute("data-follow-author"); renderFollow(); return; }
    var followRm = t.closest("[data-follow-remove]");
    if (followRm) { removeFollowAuthor(followRm.getAttribute("data-follow-remove")); return; }
    var followState = t.closest("[data-follow-state]");
    if (followState) {
      var fid = followState.getAttribute("data-follow-id");
      var stt = followState.getAttribute("data-follow-state");
      if (stt === "check") stt = "checked";
      if (stt === "exclude") stt = "excluded";
      ensureFollowStore();
      followCandidates.forEach(function (c) { if (c.id === fid) c.state = stt; });
      saveFollowCandidates(); renderFollowLists();
      return;
    }
    var bpExport = t.closest("[data-bp-export]");
    if (bpExport) { exportBlueprintJson(bpExport.getAttribute("data-bp-export")); return; }
    if (t.closest("[data-bp-live-refresh]")) { refreshBlueprintsLive(true); refreshGuidesLive(true); showToast("正在刷新最新蓝图与攻略…"); return; }
    var psel = t.closest("[data-ef-pool-select]"); if (psel) { efPoolSim.poolId = psel.getAttribute("data-ef-pool-select"); try { localStorage.setItem("ef_pool_picked_v1", "1"); } catch (e) {} efPoolSave(); if (state.view === "pool") renderEndfieldPoolView(); return; }
    var pfilter = t.closest("[data-ef-pool-filter]"); if (pfilter) { window.__EF_POOL_FILTER__ = pfilter.getAttribute("data-ef-pool-filter") || "all"; if (state.view === "pool") renderEndfieldPoolView(); return; }
    if (t.closest("[data-ef-sim-open]")) { window.__EF_OPEN_GACHA_SIM__(); return; }
    var simPoolSel = t.closest("[data-ef-sim-pool-select]"); if (simPoolSel) { efPoolSim.poolId = simPoolSel.value || efPoolSim.poolId; try { localStorage.setItem("ef_pool_picked_v1", "1"); } catch (e) {} efPoolSave(); var PE = (window.__ENDFIELD_GACHA_POOLS__ && window.__ENDFIELD_GACHA_POOLS__.entries) || []; window.__EF_POOL_CURRENT__ = PE.filter(function (x) { return x.poolId === efPoolSim.poolId; })[0] || window.__EF_POOL_CURRENT__; window.__EF_REFRESH_GACHA_SIM__(); if (state.view === "pool") renderEndfieldPoolView(); return; }
    if (t.closest("[data-ef-sim-close]")) { var sd = document.getElementById("ef-gacha-sim"); if (sd) sd.remove(); document.documentElement.classList.remove("ef-sim-open"); return; }
    var simTab = t.closest("[data-ef-sim-tab]"); if (simTab) { window.__EF_SIM_TAB__ = simTab.getAttribute("data-ef-sim-tab") || "main"; window.__EF_REFRESH_GACHA_SIM__(); return; }
    var simPull = t.closest("[data-ef-sim-pull]"); if (simPull) { var spn = Number(simPull.getAttribute("data-ef-sim-pull")) || 1; var sdrawn = window.__EF_POOL_PULL__(spn); var scur = window.__EF_POOL_CURRENT__ || {}; if (typeof window.__EF_PLAY_GACHA_ANIM__ === "function" && sdrawn) { window.__EF_PLAY_GACHA_ANIM__("endfield", { name: scur.name || "终末地卡池", up: efUpText(scur.upNames), image: efPoolImage(scur), icon: scur.iconUrl || "" }, sdrawn, function () { window.__EF_REFRESH_GACHA_SIM__(); if (state.view === "pool") renderEndfieldPoolView(); }); } return; }
    var pullBtn = t.closest("[data-ef-pull]"); if (pullBtn) { var _pn = Number(pullBtn.getAttribute("data-ef-pull")) || 1; var _drawn = window.__EF_POOL_PULL__(_pn); var _curP = window.__EF_POOL_CURRENT__ || {}; if (typeof window.__EF_PLAY_GACHA_ANIM__ === "function" && _drawn) { window.__EF_PLAY_GACHA_ANIM__("endfield", { name: _curP.name || "终末地卡池", up: efUpText(_curP.upNames), image: efPoolImage(_curP), icon: _curP.iconUrl || "" }, _drawn, function () { if (state.view === "pool") renderEndfieldPoolView(); }); } else if (state.view === "pool") renderEndfieldPoolView(); return; }
    if (t.closest("[data-ef-pull-reset]")) { efPoolSim.history = []; efPoolSim.total = 0; efPoolSim.pity = 0; efPoolSim.stats = { "6": 0, "5": 0, "4": 0, "3": 0 }; efPoolSave(); if (state.view === "pool") renderEndfieldPoolView(); return; }
    if (t.closest("[data-ef-story-play]")) { if (typeof window.__EF_PLAY_ENDFIELD_STORY_CUTSCENE__ === "function") window.__EF_PLAY_ENDFIELD_STORY_CUTSCENE__(null); return; }
    var efVidCat = t.closest("[data-ef-video-cat]"); if (efVidCat) { efVideoCat = efVidCat.getAttribute("data-ef-video-cat") || "all"; efVideoLimit = 60; if (state.view === "video") renderEndfieldVideosView(); return; }
    if (t.closest("[data-ef-video-more]")) { efVideoLimit = (Number(efVideoLimit) || 60) + 60; if (state.view === "video") renderEndfieldVideosView(); return; }
    var efVideoBtn = t.closest("[data-ef-video-id]"); if (efVideoBtn) { ev.preventDefault(); ev.stopPropagation(); var vidId = efVideoBtn.getAttribute("data-ef-video-id"); var V = window.__ENDFIELD_VIDEOS__; var vv = V && (V.items || []).filter(function (x) { return x.id === vidId; })[0]; if (vv) { var cutAudio = ""; try { var C = window.__ENDFIELD_CUTSCENES__; var cc = C && (C.items || []).filter(function (x) { return x.name === vv.name; })[0]; if (cc) cutAudio = cc.audio || ""; } catch (e) {} window.__EF_PLAY_EF_CUTSCENE_VIDEO__(Object.assign({}, vv, { audio: vv.audio || cutAudio }), null, false); } return; }
    var efVSearch = t.closest("[data-ef-video-search-btn]"); if (efVSearch) { var vqEl = document.querySelector("[data-ef-video-q]"); efVideoQ = vqEl ? vqEl.value : ""; efVideoLimit = 60; if (state.view === "video") renderEndfieldVideosView(); return; }
    var efVSug = t.closest("[data-ef-video-suggest-id]"); if (efVSug) { ev.preventDefault(); ev.stopPropagation(); var svid = efVSug.getAttribute("data-ef-video-suggest-id"); var V2 = window.__ENDFIELD_VIDEOS__; var sv = V2 && (V2.items || []).filter(function (x) { return x.id === svid; })[0]; if (sv) { var sa = ""; try { var C2 = window.__ENDFIELD_CUTSCENES__; var c2 = C2 && (C2.items || []).filter(function (x) { return x.name === sv.name; })[0]; if (c2) sa = c2.audio || ""; } catch (e) {} window.__EF_PLAY_EF_CUTSCENE_VIDEO__(Object.assign({}, sv, { audio: sv.audio || sa }), null, false); } return; }
    var opusOpen = t.closest("[data-opus-open]"); if (opusOpen) { ev.preventDefault(); ev.stopPropagation(); window.__EF_OPEN_OPUS__(opusOpen.getAttribute("data-opus-open")); return; }
    if (t.closest("[data-opus-close]")) { var or = document.getElementById("opus-reader"); if (or) or.remove(); document.documentElement.classList.remove("opus-open"); return; }
    var comEp = t.closest("[data-comic-ep]"); if (comEp) { ev.preventDefault(); window.__EF_COMIC_OPEN__(comEp.getAttribute("data-comic-game") || "endfield", Number(comEp.getAttribute("data-comic-ep")) || 0); return; }
    if (t.closest("[data-comic-close]")) { var cro = document.getElementById("comic-reader"); if (cro) cro.remove(); document.documentElement.classList.remove("comic-open"); return; }
    var comPrev = t.closest("[data-comic-prev]"); if (comPrev && !comPrev.disabled) { var cg = (document.getElementById("comic-reader") || {}).getAttribute("data-comic-game") || "endfield"; window.__EF_COMIC_OPEN__(cg, Number(comPrev.getAttribute("data-comic-prev")) || 0); return; }
    var comNext = t.closest("[data-comic-next]"); if (comNext && !comNext.disabled) { var cg2 = (document.getElementById("comic-reader") || {}).getAttribute("data-comic-game") || "endfield"; window.__EF_COMIC_OPEN__(cg2, Number(comNext.getAttribute("data-comic-next")) || 0); return; }
    if (t.closest("[data-comic-more]")) { efComicState.limit = (Number(efComicState.limit) || 90) + 90; if (state.view === "comic") renderEndfieldComicView(); else if (window.__ARK_COMIC_RENDER__) window.__ARK_COMIC_RENDER__(); return; }
    var cutCard = t.closest("[data-ef-cutscene-id]"); if (cutCard) { ev.preventDefault(); ev.stopPropagation(); var cutId = cutCard.getAttribute("data-ef-cutscene-id"); var cutItem = efCutsceneList().filter(function (x) { return x.id === cutId; })[0]; if (cutItem) window.__EF_PLAY_EF_CUTSCENE_VIDEO__(cutItem, null, false); return; }
    var stq = t.closest("[data-ef-story-open]"); if (stq) { openEfStoryModal(stq); return; }
    if (t.closest("[data-ef-story-close]")) { var esm = document.getElementById("ef-story-modal"); if (esm) esm.hidden = true; return; }
    var sttab = t.closest("[data-ef-story-tab]"); if (sttab) { efStoryTab = sttab.getAttribute("data-ef-story-tab") || "chapters"; if (state.view === "story") renderEndfieldStoryView(); return; }
    if (t.closest("[data-ef-medal-open]")) { openEfMedalModal(t.closest("[data-ef-medal-open]").getAttribute("data-ef-medal-open")); return; }
    if (t.closest("[data-ef-medal-close]")) { var emm = document.getElementById("ef-medal-modal"); if (emm) emm.hidden = true; return; }
    if (t.closest("[data-ef-medal-refresh]")) { try { sklandTryAutoRestore(); showToast("正在刷新森空岛蚀刻章…"); } catch (e) {} return; }
    if (t.closest('[data-skland-action="refresh"]')) { try { sklandTryAutoRestore(); showToast("正在刷新森空岛数据…"); } catch (e) {} return; }
    if (t.closest("[data-bp-scan]")) { bpScanModal(); return; }
    if (t.closest("[data-bp-scan-close]")) { var bsm = document.getElementById("bp-scan-modal"); if (bsm) bsm.hidden = true; return; }
    if (t.closest("[data-bp-scan-run]")) { var bsi = document.getElementById("bp-scan-preview"); if (bsi && bsi.src) bpScanRecognize(bsi); return; }
    if (t.closest("[data-bp-share]")) {
      var shown = bpFiltered(); var lines = shown.slice(0, 8).map(function (b) { return (b.region || b.map || "") + " · " + (b.title || "").slice(0, 40) + " · " + ((b.blueprintCodes || b.shareCodes || [])[0] || "见视频"); });
      if (typeof openShareCardModal === "function") openShareCardModal({ kicker: "ENDFIELD · BLUEPRINTS", title: "基建蓝图库一图流", subtitle: "共 " + shown.length + " 条蓝图 · 实时更新", stats: [["蓝图条目", shown.length], ["有码条目", shown.filter(function (b) { return (b.blueprintCodes || b.shareCodes || []).length; }).length]], lines: lines, url: shareUrl() });
      else showToast("一图流分享暂不可用");
      return;
    }
    var bpViewBtn = t.closest("[data-bp-view]");
    if (bpViewBtn) {
      bpView = bpViewBtn.getAttribute("data-bp-view");
      renderBlueprints();
      return;
    }
    var bpVideo = t.closest("[data-bp-video]");
    if (bpVideo) { return; }
    var bpCopy = t.closest("[data-bp-copy]");
    if (bpCopy) {
      var copyCode = bpCopy.getAttribute("data-bp-copy") || "";
      var copyDone = function () { showToast("已复制蓝图码：" + copyCode); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(copyCode).then(copyDone, function () {
          try { var ta = document.createElement("textarea"); ta.value = copyCode; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); } catch (e) {}
          copyDone();
        });
      } else {
        try { var ta2 = document.createElement("textarea"); ta2.value = copyCode; document.body.appendChild(ta2); ta2.select(); document.execCommand("copy"); ta2.remove(); } catch (e) {}
        copyDone();
      }
      return;
    }
    var bpOpen = t.closest("[data-bp-open]");
    if (bpOpen) { openBlueprintModal(bpOpen.getAttribute("data-bp-open")); return; }
    var wikiClear = t.closest("[data-wiki-clear]");
    if (wikiClear) { wikiFilters = { rarity: "all", cls: "all", room: "all", tag: "all", q: "" }; renderWiki(); return; }
    var helpOpen = t.closest("[data-help-open]");
    if (helpOpen) { openHelpModal(); return; }
    var charTagBtn = t.closest("[data-char-tag]");
    if (charTagBtn) {
      var tg = charTagBtn.getAttribute("data-char-tag");
      var idx = charTags.indexOf(tg);
      if (idx >= 0) charTags.splice(idx, 1); else charTags.push(tg);
      applyCharFilter(); return;
    }
    if (t.closest("[data-char-tag-clear]")) { charTags = []; applyCharFilter(); return; }
    var gsItem = t.closest("[data-gs-type]");
    if (gsItem) { runGlobalSearchAction(gsItem.getAttribute("data-gs-type"), gsItem.getAttribute("data-gs-id"), gsItem.getAttribute("data-gs-label")); return; }
    if (t.closest("[data-skland-refresh]")) {
      if (SITE_ACCOUNT_ENABLED && !siteLoggedIn()) { openSiteAuth("register"); showToast("请先注册并登录站内账号，再同步森空岛"); return; }
      sklandHomeRefreshTried = true; sklandRefreshHomeInfo(); return;
    }
    if (t.closest("[data-gacha-refresh]")) { renderGacha(); return; }
    if (t.closest("[data-efwar-refresh]")) { efWar.tried = false; fetchEndfieldWar(); return; }
    var gameBtn = t.closest(".game-btn[data-game]");
    if (gameBtn) { setGame(gameBtn.getAttribute("data-game")); return; }
    if (t.closest("#nav-toggle")) {
      var sb = document.getElementById("admin-sidebar"), ov = document.getElementById("nav-overlay");
      var open = sb && sb.classList.toggle("is-open");
      if (ov) ov.classList.toggle("is-open", !!open);
      t.setAttribute("aria-expanded", open ? "true" : "false");
      t.textContent = open ? "✕ 关闭" : "☰ 导航";
      return;
    }
    if (t.closest("#back-portal")) {
      try { var _sbp = document.getElementById("admin-sidebar"), _ovp = document.getElementById("nav-overlay"), _ntp = document.getElementById("nav-toggle"); if (_sbp) _sbp.classList.remove("is-open"); if (_ovp) _ovp.classList.remove("is-open"); if (_ntp) { _ntp.setAttribute("aria-expanded", "false"); _ntp.textContent = "☰ 导航"; } document.body.classList.remove("nav-open"); } catch (e) {}
      try { if (window.__ARK_APP__) window.__ARK_APP__.hide(); } catch (e) {}
      currentGame = "endfield";
      switchView("portal", function () { renderPortal(); document.title = TITLE; }, "portal");
      return;
    }
    if (t.closest("#side-close")) {
      var sbc = document.getElementById("admin-sidebar"), ovc = document.getElementById("nav-overlay"), ntc = document.getElementById("nav-toggle");
      if (sbc) sbc.classList.remove("is-open"); if (ovc) ovc.classList.remove("is-open"); if (ntc) { ntc.setAttribute("aria-expanded", "false"); ntc.textContent = "☰ 导航"; }
      document.body.classList.remove("nav-open");
      return;
    }
    if (t.closest("#nav-overlay")) {
      var sb2 = document.getElementById("admin-sidebar"), ov2 = document.getElementById("nav-overlay");
      if (sb2) sb2.classList.remove("is-open");
      if (ov2) ov2.classList.remove("is-open");
      var nt = document.getElementById("nav-toggle"); if (nt) { nt.setAttribute("aria-expanded", "false"); nt.textContent = "☰ 导航"; }
      return;
    }
    var sideTarget = t.closest("[data-side-target]");
    if (sideTarget) {
      var stv = sideTarget.getAttribute("data-side-target");
      if (stv === "riic") { openRiic(); return; }
      if (stv === "comps") { openComps("all"); return; }
      if (stv === "home") { goHome(); return; }
      var snb = document.querySelector('#site-nav [data-view="' + stv + '"]');
      if (snb) openNavItem(snb);
      return;
    }
    var homeStyle = t.closest("[data-home-style]");
    if (homeStyle) { openComps(homeStyle.getAttribute("data-home-style")); return; }
    if (t.closest("[data-settings-open]")) { openSettingsModal(); return; }
    var annAll = t.closest("[data-home-ann-all]"); if (annAll) { openHomeAnnModal(annAll.getAttribute("data-home-ann-all"), "all"); return; }
    var annTab = t.closest("[data-home-ann-tab]"); if (annTab) { var at = String(annTab.getAttribute("data-home-ann-tab") || "all|all").split("|"); openHomeAnnModal(at[0], at[1]); return; }
    if (t.closest("[data-home-ann-close]")) { var annM = document.getElementById("home-ann-modal"); if (annM) annM.hidden = true; return; }
    var annOpen = t.closest("[data-ann-open]"); if (annOpen) { var ao = String(annOpen.getAttribute("data-ann-open") || "").split("|"); var hm0 = document.getElementById("home-ann-modal"); if (hm0) hm0.hidden = true; if (typeof window.__EF_OPEN_GAME_NEWS__ === "function") window.__EF_OPEN_GAME_NEWS__(ao[0], ao.slice(1).join("|")); return; }
    var gnSel = t.closest("[data-gn-select]"); if (gnSel) { var gp = String(gnSel.getAttribute("data-gn-select") || "").split("|"); window.__EF_RENDER_GAME_NEWS__(gp[0], gp[2] || "news-root", gp[1]); return; }
    if (t.closest("[data-newbie-open]")) { var nbm = document.getElementById("settings-modal"); if (nbm) nbm.hidden = true; openNewbieTutorial(0); return; }
    if (t.closest("[data-newbie-close]")) { closeNewbieTutorial(); return; }
    if (t.closest("[data-newbie-next]")) { var _ns = newbieSteps(); newbieStep = Math.min(_ns.length - 1, newbieStep + 1); renderNewbieStep(); return; }
    if (t.closest("[data-newbie-prev]")) { newbieStep = Math.max(0, newbieStep - 1); renderNewbieStep(); return; }
    if (t.closest("[data-newbie-finish]")) { closeNewbieTutorial(); return; }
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
    }
    if (t.closest("[data-settings-close]")) { var stm = document.getElementById("settings-modal"); if (stm) stm.hidden = true; return; }
    if (t.closest("[data-bgm-toggle]")) { var bc = document.getElementById("bgm-ctl"); if (bc) bc.classList.toggle("bgm-collapsed"); return; }
    if (t.closest("[data-download-app]")) { window.__EF_OPEN_DOWNLOAD__(); return; }
    if (t.closest("[data-app-dl-close]")) { var adp = document.getElementById("app-download-page"); if (adp) adp.remove(); document.body.classList.remove("app-dl-open"); document.documentElement.classList.remove("app-dl-open"); return; }
    if (t.closest("[data-app-dl-github]")) { downloadAppZip(); return; }
    if (t.closest("[data-app-dl-quark]")) { if (APP_DOWNLOAD_LINKS.quark) { var aq = document.createElement("a"); aq.href = APP_DOWNLOAD_LINKS.quark; aq.target = "_blank"; aq.rel = "noopener"; document.body.appendChild(aq); aq.click(); setTimeout(function () { try { aq.remove(); } catch (e) {} }, 400); } return; }
    if (t.closest("[data-dl-tip-close]")) { var tipEl = document.getElementById("fz-dl-tip"); if (tipEl) tipEl.remove(); try { localStorage.setItem("ef_dl_prompt_dismissed_v1", "1"); } catch (e) {} return; }
    if (t.closest("[data-settings-account-save]")) {
      var nickEl = document.getElementById("settings-account-nick"); var nickVal = nickEl ? nickEl.value.trim() : "";
      if (!nickVal) { showToast("请填写昵称"); return; }
      var sSess = siteSession(); if (!sSess || !sSess.token) { showToast("请先登录站内账号"); return; }
      siteApi("/api/auth/profile", { method: "POST", body: { nick: nickVal } }).then(function (r) {
        if (!r.ok) { showToast((r.j && r.j.error) || "保存失败，请稍后重试"); return; }
        siteSaveSession(sSess.token, r.j.account || Object.assign({}, sSess.account, { nick: nickVal }));
        renderSidebarAccount(); openSettingsModal(); showToast("昵称已更新");
      });
      return;
    }
    var stAi = t.closest("[data-settings-ai-fab]"); if (stAi) { try { localStorage.setItem("ef_ai_fab_enabled_v1", stAi.getAttribute("data-settings-ai-fab") === "off" ? "0" : "1"); } catch (e) {} applyAiFabPref(); openSettingsModal(); return; }
    var stTheme = t.closest("[data-settings-theme]"); if (stTheme) { try { localStorage.setItem("ef_theme", stTheme.getAttribute("data-settings-theme")); } catch (e) {} if (typeof applyTheme === "function") applyTheme(); openSettingsModal(); return; }
    var stUiLang = t.closest("[data-settings-ui-lang]"); if (stUiLang) { try { localStorage.setItem("ef_ui_lang_v1", stUiLang.getAttribute("data-settings-ui-lang") === "en" ? "en" : "zh"); } catch (e) {} applyUiLang(true); openSettingsModal(); return; }
    var stLang = t.closest("[data-settings-lang]"); if (stLang) { try { localStorage.setItem("ef_doc_lang_v1", stLang.getAttribute("data-settings-lang") === "en" ? "en" : "zh"); } catch (e) {} openSettingsModal(); return; }
    var stOb = t.closest("[data-settings-onboard]"); if (stOb) { var act = stOb.getAttribute("data-settings-onboard"); var stm2 = document.getElementById("settings-modal"); if (stm2) stm2.hidden = true; if (act === "reset") { onboardState.dismissed = false; onboardState.done = {}; onboardState.docsRead = false; onboardSave(); } openOnboarding(); return; }
    if (t.closest("[data-settings-copy-invite]")) { var ic = inviteMyCode(); try { navigator.clipboard.writeText(ic); } catch (e) {} showToast("邀请码已复制：" + ic); return; }
    if (t.closest("[data-settings-invite-link]")) { try { navigator.clipboard.writeText(inviteUrl()); } catch (e) {} showToast("邀请链接已复制"); return; }
    if (t.closest("[data-settings-invite-claim]")) { inviteClaim(); return; }
    var stLink = t.closest("[data-settings-link]"); if (stLink) { var lk = stLink.getAttribute("data-settings-link"); var stm3 = document.getElementById("settings-modal"); if (stm3) stm3.hidden = true; if (lk === "docs") openDocsPage(); else if (lk === "sponsor") openSponsorModal(); else if (lk === "changelog") openChangelogModal(); else openLegalModal(lk); return; }
    if (t.closest("[data-settings-clear]")) { if (!confirm("确定清除本机站点数据并刷新吗？此操作不可撤销。")) return; try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} try { if (window.indexedDB && indexedDB.deleteDatabase) indexedDB.deleteDatabase("ef_music_db"); } catch (e) {} location.reload(); return; }
    if (t.closest("[data-sponsor-notice-close]")) { var snm = document.getElementById("sponsor-notice-modal"); if (snm) snm.hidden = true; return; }
    if (t.closest("[data-sponsor-open]")) { openSponsorModal(); return; }
    if (t.closest("[data-sponsor-close]")) { closeSponsorPage(); return; }
    if (t.closest("[data-return-ai]")) { closeSponsorPage(); aiOpen(); return; }
    if (t.closest("[data-sponsor-redeem]")) { var sr = document.getElementById("sponsor-redeem-code"); aiRedeem(sr ? sr.value : ""); return; }
    if (t.closest("[data-sponsor-clear-orders]")) { showToast("暂无未支付订单"); return; }
    if (t.closest("[data-onboarding-open]")) { openOnboarding(); return; }
    if (t.closest("[data-onboard-close]")) { var om = document.getElementById("onboarding-modal"); if (om) om.hidden = true; return; }
    if (t.closest("[data-onboard-confirm]")) { onboardConfirm(); return; }
    if (t.closest("[data-onboard-dismiss]")) { onboardState.dismissed = true; onboardSave(); var om2 = document.getElementById("onboarding-modal"); if (om2) om2.hidden = true; updateOnboardEntry(); showToast("已永久关闭入门任务"); return; }
    if (t.closest("[data-onboard-reset]")) { onboardState.dismissed = false; onboardState.done = {}; onboardState.docsRead = false; onboardState.current = 0; onboardSave(); var dm = document.getElementById("docs-modal"); if (dm) dm.hidden = true; openOnboarding(); showToast("已重新开启入门任务"); return; }
    if (t.closest("[data-docs-page]")) { openDocsPage(); return; }
    if (t.closest("[data-docs-page-close]")) { closeDocsPage(); return; }
    if (t.closest("[data-changelog-open]")) { openChangelogModal(); return; }
    if (t.closest("[data-changelog-close]")) { var chm = document.getElementById("changelog-modal"); if (chm) chm.hidden = true; return; }
    if (t.closest("[data-docs-open]")) { openDocsPage(); return; }
    if (t.closest("[data-docs-close]")) { closeDocsPage(); return; }
    if (t.closest("[data-legal-open]")) { openLegalModal(t.closest("[data-legal-open]").getAttribute("data-legal-open")); return; }
    if (t.closest("[data-legal-close]")) { var lm = document.getElementById("legal-modal"); if (lm) lm.hidden = true; return; }
    var dlg = t.closest("[data-doc-lang]"); if (dlg) { try { localStorage.setItem(DOC_LANG_KEY, dlg.getAttribute("data-doc-lang") === "en" ? "en" : "zh"); } catch (e) {} var kind = dlg.getAttribute("data-doc-kind") || "docs"; if (kind.indexOf("legal:") === 0) openLegalModal(kind.split(":")[1]); else openDocsPage(); return; }
    var sao = t.closest("[data-site-auth-open]"); if (sao) { openSiteAuth(sao.getAttribute("data-site-auth-open")); return; }
    if (t.closest("[data-site-auth-close]")) { var sam = document.getElementById("site-auth-modal"); if (sam) sam.hidden = true; return; }
    var sat = t.closest("[data-site-auth-tab]"); if (sat) { var tb = sat.getAttribute("data-site-auth-tab"); var em = document.getElementById("site-auth-email"), nk = document.getElementById("site-auth-nick"), pw = document.getElementById("site-auth-pw"); var vals = [em ? em.value : "", nk ? nk.value : "", pw ? pw.value : ""]; openSiteAuth(tb); var em2 = document.getElementById("site-auth-email"), nk2 = document.getElementById("site-auth-nick"), pw2 = document.getElementById("site-auth-pw"); if (em2) em2.value = vals[0]; if (nk2) nk2.value = vals[1]; if (pw2) pw2.value = vals[2]; return; }
    var sas = t.closest("[data-site-auth-submit]"); if (sas) { if (sas.disabled) return; submitSiteAuth(sas.getAttribute("data-site-auth-submit")); return; }
    if (t.closest("[data-side-invite]")) { var invUrl = inviteUrl(); var doneInv = function () { showToast("邀请链接已复制（含你的邀请码），发送给好友即可"); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(invUrl).then(doneInv, function () { showToast("复制失败，请手动复制地址栏"); }); else { showToast("请手动复制地址栏链接分享给好友"); } return; }
    if (t.closest("[data-home-search]")) { var gsInp = document.getElementById("global-search"); if (gsInp) { var sb0 = document.getElementById("admin-sidebar"), ov0 = document.getElementById("nav-overlay"); if (sb0 && sb0.classList.contains("is-open")) { sb0.classList.remove("is-open"); if (ov0) ov0.classList.remove("is-open"); } gsInp.focus(); gsInp.scrollIntoView({ block: "center" }); } return; }
    var featChar = t.closest("[data-home-featured-char]"); if (featChar) { var fcn = featChar.getAttribute("data-home-featured-char") || ""; switchView("chars", function () { openChars(); charFilter = "all"; charStar = "all"; charClass = "all"; charTags = []; charQuery = fcn; applyCharFilter(); var si = document.getElementById("char-search"); if (si) si.value = fcn; }, "chars"); return; }
    var homeGo = t.closest("[data-home-go]");
    if (homeGo) {
      var gv = homeGo.getAttribute("data-home-go");
      if (gv === "comps") { openComps("all"); return; }
      if (gv === "news" && typeof renderEndfieldNewsView === "function") { window.__EF_PAGE_ANIM_BYPASS__ = true; try { switchView("news", renderEndfieldNewsView, "news"); } finally { window.__EF_PAGE_ANIM_BYPASS__ = false; } return; }
      if (gv === "chars" && typeof openChars === "function") { switchView("chars", openChars, "chars"); return; }
      if (gv === "archives" && typeof renderEndfieldArchivesView === "function") { switchView("archives", renderEndfieldArchivesView, "archives"); return; }
      var navBtn = document.querySelector('#site-nav [data-view="' + gv + '"]');
      if (navBtn) openNavItem(navBtn);
      return;
    }
    var cmode = t.closest("[data-comps-mode]"); if (cmode) { compsMode = cmode.getAttribute("data-comps-mode") === "box" ? "box" : "main"; renderComps(); return; }
    var cbox = t.closest("[data-comps-goto-box]"); if (cbox) { switchView("inventory", function () { renderInventory(); document.title = "BOX & 库存 · 终末地"; }, "inventory"); return; }
    var carch = t.closest("[data-comps-open-arch]"); if (carch) { openArch(carch.getAttribute("data-comps-open-arch")); return; }
    if (t.closest("[data-comps-clear-style]")) { compsStyle = "all"; if (location.hash.indexOf("#comps") === 0) { try { history.replaceState(null, "", "#comps"); } catch (e) {} } renderComps(); return; }
    var sklandModeBtn = t.closest("[data-skland-mode]");
    if (sklandModeBtn) {
      var nm = sklandModeBtn.getAttribute("data-skland-mode") === "shared" ? "shared" : "separate";
      try { localStorage.setItem("ef_skland_account_mode", nm); } catch (e) {}
      if (nm === "shared") {
        try {
          var curTok = sklandRememberToken(); if (curTok) { localStorage.setItem(currentGame === "arknights" ? SKLAND_REMEMBER_KEY : "ef_remember_session_ark", curTok); }
          var curProf = localStorage.getItem(sklandProfileKey()); if (curProf) localStorage.setItem(currentGame === "arknights" ? "ef_saved_profile" : "ef_saved_profile_ark", curProf);
        } catch (e) {}
      }
      renderSidebarAccount();
      var modalOpen = document.getElementById("skland-modal"); if (modalOpen && !modalOpen.hidden) openSklandModal();
      if (currentGame === "arknights" && window.__ARK_APP__) window.__ARK_APP__.render();
      showToast(nm === "shared" ? "已切换为结合共用：两个游戏共用同一森空岛账号" : "已切换为分开登录：两个游戏分别保存账号");
      return;
    }

    var sklandAct = t.closest("[data-skland-action]");
    // Skland 同步不强制站内账号
    if (sklandAct) {
      var sa = sklandAct.getAttribute("data-skland-action");
      if (sa === "start" || sa === "resync" || sa === "login") { openSklandModal(); return; }
      if (sa === "clear" || sa === "disconnect") { clearSklandSync(); if (sa === "disconnect") showToast("已断开森空岛连接"); return; }
    }
    var legalBtn = t.closest("[data-skland-legal]");
    if (legalBtn) { sklandOpenLegal(legalBtn.getAttribute("data-skland-legal")); return; }
    var sklandModalAct = t.closest("[data-skland-modal-action]");
    if (sklandModalAct) {
      var sma = sklandModalAct.getAttribute("data-skland-modal-action");
      if (sma === "qr" || sma === "retry") { sklandStartQr(); return; }
      if (sma === "import-cred") { sklandImportCred(); return; }
      if (sma === "cancel") { closeModal("skland-modal"); return; }
    }
    var invBtn = t.closest("[data-inv-action]");
    if (invBtn) {
      var ia = invBtn.getAttribute("data-inv-action");
      if (ia === "paste") { pasteInventoryBoxNames(); return; }
      if (ia === "download-sample") { downloadBoxSample(); return; }
      if (ia === "export-box") { exportBox(); setInvStatus("box", "已导出 Box（endfield-box.json）"); return; }
      if (ia === "clear-box") {
        try { sklandStopPoll(); sklandCountdownStop(); sklandState.account = null; sklandState.chars = []; sklandState.weapons = []; sklandState.fields = {}; sklandState.operatorDetails = {}; sklandState.sessionId = null; } catch (e) {}
        try { if (sklandProxyBase()) sklandApi("/clear", { method: "POST", body: { sessionId: "" } }).catch(function () {}); } catch (e) {}
        ownedFiles = []; ownedWeapons = []; saveOwned(); saveOwnedWeapons();
        if (sklandState.account) {
          var sid = sklandState.sessionId;
          if (sid) { try { sklandApi("/clear", { method: "POST", body: { sessionId: sid } }).catch(function () {}); } catch (e) {} }
        }
        sklandStopPoll();
        sklandState = { sessionId: null, account: null, fields: {}, chars: [], weapons: [], preChars: null, preWeapons: null, qrTimer: null };
        renderInventory(); renderSidebarAccount(); var gm=$("#box-modal"); if (gm && !gm.hidden) renderBoxModal("manual"); setInvStatus("box", "已清空 Box（干员与武器）");
        return;
      }
      if (ia === "plan") { renderPlanModal(); return; }
      if (ia === "save") { saveInventory(); return; }
      if (ia === "export-inv") { exportInventory(); return; }
    }
    var wp = t.closest("[data-weapon]");
    if (wp) { openWeaponModal(wp.getAttribute("data-weapon")); return; }
    var arch = t.closest("[data-goto-arch]");
    if (arch) { openArch(arch.getAttribute("data-goto-arch")); return; }
    var post = t.closest("[data-poster]");
    if (post) { generatePoster(post.getAttribute("data-poster"), "tall"); return; }
    var postW = t.closest("[data-poster-wide]");
    if (postW) { generatePoster(postW.getAttribute("data-poster-wide"), "wide"); return; }
    var boxBtn = t.closest("[data-box-action]");
    if (boxBtn) {
      var act = boxBtn.getAttribute("data-box-action");
      if (act === "manual") { openBoxModal("manual"); return; }
      if (act === "import") { openBoxModal("file"); return; }
      if (act === "export") { exportBox(); return; }
      if (act === "download-sample") { downloadBoxSample(); return; }
      if (act === "sim-apply") {
        if (!boxSim || !simFiles) return;
        ownedFiles = simFiles.slice(); saveOwned(); boxSim = false; simFiles = null;
        refreshAfterOwned(); renderBoxModal("manual"); setBoxStatus("已应用到我的 Box（已保存）", false);
        return;
      }
      if (act === "sim-exit") { boxSim = false; simFiles = null; renderBoxModal("manual"); setBoxStatus("已退出模拟，Box 未改动", false); return; }
      if (act === "plan") { renderPlanModal(); return; }
      if (act === "clear") {
        ownedFiles = []; saveOwned();
        refreshAfterOwned();
        var st = $("#box-status"); if (st) setBoxStatus("已清空我的 Box", false);
        showToast("已清空我的 Box");
        return;
      }
      if (act === "paste") { pasteBoxNames(); return; }
    }
    var eqTab = t.closest("[data-eq-tab]");
    if (eqTab) {
      var cardEl = eqTab.closest(".opcard");
      if (cardEl) {
        var opName = (cardEl.querySelector(".ava-name") || {}).textContent || cardEl.getAttribute("data-op") || "";
        opName = opName.trim();
        var ch = charIndex[opName];
        var vars = (ch && ch.equipmentVariants) || [];
        var idx = parseInt(eqTab.getAttribute("data-eq-tab"), 10) || 0;
        if (vars[idx]) {
          var grid = cardEl.querySelector("[data-eq-grid]");
          if (grid) grid.innerHTML = gearGridHTML(vars[idx].items);
          $$(".eq-tab", cardEl).forEach(function (b) {
            var on = b === eqTab;
            b.classList.toggle("is-active", on);
            b.setAttribute("aria-selected", on ? "true" : "false");
          });
        }
      }
      return;
    }
    var boxTab = t.closest("[data-box-tab]");
    if (boxTab) { renderBoxModal(boxTab.getAttribute("data-box-tab")); return; }
    var planRm = t.closest("[data-plan-remove]");
    if (planRm) {
      var pf = planRm.getAttribute("data-plan-remove");
      planFiles = planFiles.filter(function (f) { return f !== pf; });
      savePlan(); refreshPlanUI();
      if (!$("#plan-modal").hidden) renderPlanModal();
      return;
    }
    if (t.classList && t.classList.contains("modal")) { try { if (t.id === "skland-modal" && typeof sklandStopPoll === "function") sklandStopPoll(); } catch (e) {} t.hidden = true; return; }
    var close = t.closest("[data-close]");
    if (close) { closeModal(close.getAttribute("data-close")); return; }
    if (t.classList && t.classList.contains("modal")) closeModal(t.id);
  });

  document.addEventListener("change", function (ev) {
    var t = ev.target;
    if (!t) return;
    if (t.closest) {
      var msel = t.closest("[data-ric2-manual]");
      if (msel) {
        var parts = String(msel.getAttribute("data-ric2-manual") || "").split("|");
        if (parts.length === 3) { riic2ManualSet(parts[0], parts[1], Number(parts[2]) || 0, msel.value); riic2ManualSave(); }
        return;
      }
    }
    if (t.id === "box-sim-toggle") {
      boxSim = !!t.checked;
      simFiles = boxSim ? ownedFiles.slice() : null;
      renderBoxModal("manual");
      return;
    }
    if (t.id && t.id.indexOf("riic2-lv-") === 0) {
      var map = { "riic2-lv-center": "center", "riic2-lv-mfg1": "mfg1", "riic2-lv-mfg2": "mfg2", "riic2-lv-grow": "grow", "riic2-lv-guest": "guest" };
      var oo = riic2LoadOptions(); oo.levels[map[t.id]] = parseInt(t.value, 10) || 1; riic2SaveOptions(); return;
    }
    if (t.id === "riic2-mfg") { var oo2 = riic2LoadOptions(); oo2.mfg = t.value; riic2SaveOptions(); return; }
    if (t.id === "riic2-elite") { var oo3 = riic2LoadOptions(); oo3.elite = t.value; riic2SaveOptions(); return; }
    if (t.id === "riic2-priority") { var oo4 = riic2LoadOptions(); oo4.priorityMode = t.value; riic2SaveOptions(); return; }
    if (t.id && t.id.indexOf("riic2-grow-") === 0) {
      var idxG = Number(t.id.slice(-1)); var vals = [0,1,2];
      var oo5 = riic2LoadOptions(); var arr = [oo5.grow.晶植, oo5.grow.菌类, oo5.grow.矿物];
      arr[idxG] = Math.max(0, Math.min(9, parseInt(t.value, 10) || 0));
      var sum = arr[0] + arr[1] + arr[2];
      if (sum > 9) { arr[idxG] = Math.max(0, 9 - (arr[0] + arr[1] + arr[2] - arr[idxG])); }
      oo5.grow = { 晶植: arr[0], 菌类: arr[1], 矿物: arr[2] }; riic2SaveOptions(); return;
    }
    if (t.id === "skland-agree") {
      try { if (t.checked) sessionStorage.setItem("ef_skland_agreed", "1"); else sessionStorage.removeItem("ef_skland_agreed"); } catch (e) {}
      sklandUpdateAgreeUI();
      if (!t.checked) { sklandStopPoll(); sklandCountdownStop(); sklandSetStatus("请先阅读并同意《用户协议》与《隐私政策》。", false); }
      return;
    }
    if (t.id === "wiki-filter-rarity") { wikiFilters.rarity = t.value; renderWiki(); return; }
    if (t.id === "wiki-filter-class") { wikiFilters.cls = t.value; renderWiki(); return; }
    if (t.id === "wiki-filter-room") { wikiFilters.room = t.value; renderWiki(); return; }
    if (t.id === "wiki-filter-tag") { wikiFilters.tag = t.value; renderWiki(); return; }
    if (t.id === "wiki-search") { wikiFilters.q = t.value; renderWiki(); return; }
    if (t.id === "box-file") {
      handleBoxFile(t.files && t.files[0]);
      return;
    }
    if (t.matches && t.matches("[data-efwar-season]")) { efWar.seasonId = t.value; efWar.weekId = ""; efWar.tried = false; fetchEndfieldWar(); return; }
    if (t.matches && t.matches("[data-efwar-week]")) { efWar.weekId = t.value; renderEndfieldFun(); return; }
    if (t.id === "follow-filter-author") { followFilters.author = t.value; renderFollowLists(); return; }
    if (t.id === "follow-filter-category") { followFilters.category = t.value; renderFollowLists(); return; }
    if (t.id === "follow-sort") { followFilters.sort = t.value; renderFollowLists(); return; }
    if (t.id === "follow-import") {
      var ff = t.files && t.files[0];
      if (ff) { var fr = new FileReader(); fr.onload = function () { importFollowCandidates(fr.result || ""); }; fr.readAsText(ff, "utf-8"); }
      return;
    }
    if (t.id === "bp-filter-category") { bpFilters.category = t.value; renderBlueprintsList(); return; }
    if (t.id === "bp-sort") { bpSort = t.value; renderBlueprintsList(); return; }
    if (t.id === "bp-filter-map") { bpFilters.map = t.value; renderBlueprintsList(); return; }
    if (t.id === "bp-filter-status") { bpFilters.status = t.value; renderBlueprintsList(); return; }
    if (t.id === "bp-filter-version") { bpFilters.version = t.value; renderBlueprintsList(); return; }
    if (t.id === "bp-filter-type") { bpFilters.type = t.value; renderBlueprintsList(); return; }
    if (t.id === "bp-filter-author") { bpFilters.author = t.value; renderBlueprintsList(); return; }
    if (t.id === "inv-box-file") { handleInventoryBoxFile(t.files && t.files[0]); return; }
    if (t.id === "inv-import-inv") {
      var f = t.files && t.files[0];
      if (f) {
        var ir = new FileReader();
        ir.onload = function () { importInventoryText(ir.result || ""); };
        ir.onerror = function () { setInvStatus("res", "库存文件读取失败"); };
        ir.readAsText(f, "utf-8");
      }
      return;
    }
    if (t.classList && t.classList.contains("inv-box-check")) {
      var ifile = t.getAttribute("data-file");
      ownedFiles = ownedFiles.filter(function (x) { return x !== ifile; });
      if (t.checked) ownedFiles.push(ifile);
      saveOwned(); renderInventory();
      setInvStatus("box", "已更新 Box（endfield_owned_ops）");
      return;
    }
    if (t.classList && t.classList.contains("inv-weapon-check")) {
      var wn = t.getAttribute("data-weapon-name");
      ownedWeapons = ownedWeapons.filter(function (x) { return x !== wn; });
      if (t.checked) ownedWeapons.push(wn);
      saveOwnedWeapons(); renderInventory();
      setInvStatus("box", "已更新武器持有（endfield_owned_weapons）");
      return;
    }
    if (t.id === "skland-terms") { sklandUpdateTermsButtons(); return; }
    if (t.id === "riic-import-file") { riicHandleImportFile(t.files && t.files[0]); return; }
    if (t.classList && t.classList.contains("riic-add-select")) {
      var ap = t.getAttribute("data-riic-add").split(":"); var af = riicFacility(ap[0]);
      if (af && t.value) {
        var skey = ap[1] === "A" ? "shiftA" : "shiftB";
        if ((af.shiftA || []).concat(af.shiftB || []).indexOf(t.value) >= 0) { showToast("该设施内已安排该干员（重复）", "error"); }
        else if ((af[skey] || []).length >= af.slots) { showToast("超过设施人数上限（" + af.slots + "）", "error"); }
        else af[skey].push(t.value);
      }
      renderRiic(); return;
    }
    if (t.classList && t.classList.contains("riic-trust-select")) {
      var cf3 = riicFacility("control");
      if (cf3 && t.value && (cf3.trustSlots || []).indexOf(t.value) < 0) cf3.trustSlots.push(t.value);
      renderRiic(); return;
    }
    if (t.classList && t.classList.contains("riic-time")) {
      var tp = t.getAttribute("data-riic-time").split(":"); var tf = riicFacility(tp[0]);
      if (tf) tf[tp[1]] = t.value.trim();
      renderRiic(); return;
    }
    if (t.id === "only-owned") { onlyOwned = !!t.checked; applyCharFilter(charFilter); return; }
    if (t.classList && t.classList.contains("box-grid-check")) {
      var f = t.getAttribute("data-file");
      if (boxSim) {
        simFiles = (simFiles || ownedFiles.slice()).filter(function (x) { return x !== f; });
        if (t.checked) simFiles.push(f);
        if (t.parentNode) t.parentNode.classList.toggle("is-owned", t.checked);
        renderBoxSimPreview();
        return;
      }
      ownedFiles = ownedFiles.filter(function (x) { return x !== f; });
      if (t.checked) ownedFiles.push(f);
      saveOwned();
      if (t.parentNode) t.parentNode.classList.toggle("is-owned", t.checked);
      refreshAfterOwned();
      return;
    }
    if (t.classList && t.classList.contains("char-own-check")) {
      var f2 = t.getAttribute("data-file");
      ownedFiles = ownedFiles.filter(function (x) { return x !== f2; });
      if (t.checked) ownedFiles.push(f2);
      saveOwned();
      var host = t.closest(".charcard");
      if (host) {
        host.classList.toggle("is-owned", t.checked);
        host.classList.toggle("is-unowned", !t.checked);
        var tag = host.querySelector(".owned-tag");
        if (tag) tag.hidden = t.checked;
      }
      updateBoxBars();
      return;
    }
    if (t.classList && t.classList.contains("char-plan-check")) {
      var f3 = t.getAttribute("data-file");
      if (t.checked) {
        if (planFiles.indexOf(f3) < 0) {
          if (planFiles.length >= MAX_PLAN) {
            t.checked = false;
            showToast("最多选择 " + MAX_PLAN + " 名干员");
            return;
          }
          planFiles.push(f3);
        }
      } else {
        planFiles = planFiles.filter(function (x) { return x !== f3; });
      }
      savePlan(); refreshPlanUI();
      return;
    }
  });

  document.addEventListener("input", function (ev) {
    var t = ev.target;
    if (!t) return;
    if (t.classList && t.classList.contains("inv-qty")) updateInvQty(t);
    if (t.id === "inv-search") { invQuery = t.value.trim().toLowerCase(); applyInventoryFilter(); }
    if (t.id === "riic-roster-search") {
      var rq = t.value.trim().toLowerCase();
      Array.prototype.forEach.call(document.querySelectorAll("#riic-roster-modal .riic-roster-item[data-roster-name]"), function (lab) {
        lab.hidden = !!rq && lab.getAttribute("data-roster-name").toLowerCase().indexOf(rq) < 0;
      });
      return;
    }
    if (t.id === "inv-weapon-search") {
      invWeaponQuery = t.value;
      var q = t.value.trim().toLowerCase();
      Array.prototype.forEach.call(document.querySelectorAll("#inv-weapon-grid [data-weapon-label]"), function (lab) {
        lab.hidden = !!q && lab.getAttribute("data-weapon-label").toLowerCase().indexOf(q) < 0;
      });
    }
    if (t.id === "bp-search") { bpFilters.query = t.value; renderBlueprintsList(); }
    if (t.id === "global-search") { renderGlobalSearch(t.value); }
    if (t.id === "wiki-search") { wikiFilters.q = t.value; renderWiki(); }
    if (t.id === "follow-search") { followFilters.query = t.value; renderFollowLists(); }
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") {
      closeModal("poster-modal"); closeModal("weapon-modal"); closeModal("box-modal"); closeModal("plan-modal"); closeModal("blueprint-modal"); closeModal("skland-modal"); closeModal("help-modal"); closeModal("skland-legal-modal"); try { var _sb3 = document.getElementById("admin-sidebar"), _ov3 = document.getElementById("nav-overlay"), _nt3 = document.getElementById("nav-toggle"); if (_sb3) _sb3.classList.remove("is-open"); if (_ov3) _ov3.classList.remove("is-open"); if (_nt3) _nt3.setAttribute("aria-expanded", "false"); } catch (e) {} closeModal("riic-roster-modal"); closeModal("riic-prod-modal"); closeModal("riic-gen-modal");
      return;
    }
    var t = ev.target;
    if (t && t.closest && t.closest(".bp-card") && (ev.key === "Enter" || ev.key === " ")) {
      ev.preventDefault();
      openBlueprintModal(t.closest(".bp-card").getAttribute("data-bp-open"));
    }
    if (t && t.closest && t.closest(".ore-row") && (ev.key === "Enter" || ev.key === " ")) {
      ev.preventDefault();
    }
  });

  /* ---------- 基建排班（帝江号 · RIIC-Web / Arr_Solver 终末地求解器） ---------- */
  var riicMeta = {};
  var riicFacilityLevels = {};
  var RIIC2_OPT_KEY = "ef_riic_solver_options";
  var riic2Options = null;
  var riic2Result = null;
  var riic2Input = null;
  var riic2Edit = false;
  var riic2Mode = "auto";
  var riic2Manual = null;
  var riic2Demo = false;
  var riic2Busy = false;
  var riic2Error = "";
  var riic2Note = "";
  function riic2DefaultOptions() {
    return { mfg: "1干员1武器", levels: { center: 5, mfg1: 3, mfg2: 3, grow: 3, guest: 3 },
      priority: ["线索", "干员经验", "武器经验", "培养"], priorityMode: "default",
      elite: "auto", grow: { 晶植: 9, 菌类: 0, 矿物: 0 }, assist: false, budget: 30000, time: 1500 };
  }
  function riic2LoadOptions() {
    if (riic2Options) return riic2Options;
    var d = riic2DefaultOptions();
    try {
      var raw = JSON.parse(localStorage.getItem(RIIC2_OPT_KEY) || "null");
      if (raw && typeof raw === "object") {
        if (raw.mfg) d.mfg = raw.mfg;
        if (raw.levels) for (var k in d.levels) if (raw.levels[k] !== undefined) d.levels[k] = Number(raw.levels[k]) || d.levels[k];
        if (raw.elite !== undefined) d.elite = raw.elite;
        if (raw.priorityMode) d.priorityMode = raw.priorityMode;
        if (raw.grow) for (var gk in d.grow) if (raw.grow[gk] !== undefined) d.grow[gk] = Math.max(0, Math.min(9, Number(raw.grow[gk]) || 0));
      }
    } catch (e) {}
    riic2Options = d; return d;
  }
  function riic2SaveOptions() {
    try { localStorage.setItem(RIIC2_OPT_KEY, JSON.stringify(riic2LoadOptions())); } catch (e) {}
  }
  function riic2OwnedNames() {
    var out = [];
    ownedFiles.forEach(function (f) { var ch = charByFile[f]; if (ch && ch.name && out.indexOf(ch.name) < 0) out.push(ch.name); });
    return out;
  }
  function riic2Names() {
    var own = riic2OwnedNames();
    if (own.length && !riic2Demo) return own;
    return ((state.data && state.data.characters) || []).map(function (c) { return c.name; }).filter(Boolean);
  }
  function riic2Solve(action, input, assignments) {
    return new Promise(function (resolve, reject) {
      var worker;
      try { worker = new Worker("riic/worker.mjs", { type: "module" }); }
      catch (e) { reject(new Error("求解器加载失败：请通过 http(s) 访问页面")); return; }
      var done = false, id = Date.now() + Math.random();
      var timer = setTimeout(function () { if (!done) { done = true; try { worker.terminate(); } catch (e) {} reject(new Error("求解超时，请降低搜索预算或重试")); } }, 90000);
      worker.onmessage = function (ev) {
        var m = ev.data || {};
        if (m.id !== id || done) return;
        done = true; clearTimeout(timer); try { worker.terminate(); } catch (e) {}
        if (m.ok) resolve(m.result); else reject(new Error(m.error || "求解失败"));
      };
      worker.onerror = function (ev) {
        if (done) return; done = true; clearTimeout(timer); try { worker.terminate(); } catch (e) {}
        reject(new Error((ev && ev.message) || "求解器加载失败：请通过 http(s) 访问页面"));
      };
      worker.postMessage({ id: id, action: action, input: input, assignments: assignments });
    });
  }
  function riic2Priority(o) {
    var base = ["线索", "干员经验", "武器经验", "培养"];
    var mode = o.priorityMode || "default";
    if (mode === "default" || base.indexOf(mode) < 0) return base;
    return [mode].concat(base.filter(function (x) { return x !== mode; }));
  }
  function riic2LoadOptions() {
    return riic2LoadOptionsRaw();
  }
  function riic2LoadOptionsRaw() {
    return riic2LoadOptionsImpl();
  }
  function riic2LoadOptionsImpl() {
    var o = riic2LoadOptionsCached(); return o;
  }
  function riic2LoadOptionsCached() {
    return (function () { var o = riic2Options || riic2LoadOptionsInternal(); return o; })();
  }
  function riic2LoadOptionsInternal() {
    return riic2BuildOptionsState();
  }
  function riic2BuildOptionsState() {
    return _riic2OptionsInit();
  }
  function _riic2OptionsInit() {
    return riic2Options || (riic2Options = null), riic2OptionsLoadOnce();
  }
  function riic2OptionsLoadOnce() {
    var d = riic2DefaultOptions();
    if (riic2Options) return riic2Options;
    try {
      var raw = JSON.parse(localStorage.getItem(RIIC2_OPT_KEY) || "null");
      if (raw && typeof raw === "object") {
        if (raw.mfg) d.mfg = raw.mfg;
        if (raw.levels) for (var k in d.levels) if (raw.levels[k] !== undefined) d.levels[k] = Number(raw.levels[k]) || d.levels[k];
        if (raw.elite !== undefined) d.elite = raw.elite;
        if (raw.priorityMode) d.priorityMode = raw.priorityMode;
        if (raw.grow) for (var gk in d.grow) if (raw.grow[gk] !== undefined) d.grow[gk] = Math.max(0, Math.min(9, Number(raw.grow[gk]) || 0));
      }
    } catch (e) {}
    riic2Options = d; return d;
  }
  function riic2BuildInput() {
    var o = riic2LoadOptions();
    var names = riic2Names();
    return {
      operators: names.map(function (n) {
        var ch = charIndex[n] || {};
        var op = { name: n };
        if (o.elite === "auto") { op.elite = (typeof ch.elite === "number") ? ch.elite : 4; }
        else op.elite = Number(o.elite);
        if (Array.isArray(ch.latestSpaceshipSkillNodes)) op.latestSpaceshipSkillNodes = ch.latestSpaceshipSkillNodes.slice();
        return op;
      }),
      options: { mfg: o.mfg, levels: { center: o.levels.center, mfg1: o.levels.mfg1, mfg2: o.levels.mfg2, grow: o.levels.grow, guest: o.levels.guest },
        grow: { 晶植: o.grow.晶植, 菌类: o.grow.菌类, 矿物: o.grow.矿物 }, priority: riic2Priority(o), assist: false, budget: 200000, time: 5000 }
    };
  }
  function riic2RunSolve(manual) {
    if (riic2Busy) return;
    riic2Busy = true; riic2Error = ""; riic2Note = manual ? "正在校验微调方案…" : "正在求解推荐排班…";
    renderRiic();
    var input = manual && riic2Input ? riic2Input : riic2BuildInput();
    var assignments = null;
    if (manual) {
      assignments = [];
      var center = riic2Result && riic2Result.center;
      if (center) assignments.push({ key: "中枢", hour: center.hour, a: center.a || [], b: center.b || [] });
      (riic2Result.rooms || []).forEach(function (r) {
        var a = [], b = [];
        var nA = r.a ? r.a.length : 0, nB = r.b ? r.b.length : 0;
        for (var i = 0; i < Math.max(nA, 1); i++) {
          var sel = document.querySelector('[data-ric2-edit="' + r.key + '|A|' + i + '"]');
          if (sel) a.push(sel.value);
        }
        for (var j = 0; j < Math.max(nB, 1); j++) {
          var sel2 = document.querySelector('[data-ric2-edit="' + r.key + '|B|' + j + '"]');
          if (sel2) b.push(sel2.value);
        }
        assignments.push({ key: r.key, hour: r.hour, a: a.filter(Boolean), b: b.filter(Boolean) });
      });
    }
    riic2Solve(manual ? "manual" : "solve", input, assignments).then(function (res) {
      riic2Busy = false; riic2Input = input; riic2Result = res; riic2Edit = false;
      if (!manual) { try { var cmap2 = JSON.parse(localStorage.getItem(RIIC2_CACHE_KEY) || "{}"); cmap2[ck] = res; var keys = Object.keys(cmap2); if (keys.length > 4) delete cmap2[keys[0]]; localStorage.setItem(RIIC2_CACHE_KEY, JSON.stringify(cmap2)); } catch (e) {} }
      riic2Note = manual ? "微调方案已重新校验" : "推荐排班已生成（按房间技能优先匹配 + 最优搜索，结果仅供参考）";
      renderRiic();
    }).catch(function (err) {
      riic2Busy = false; riic2Error = "求解失败：" + ((err && err.message) || "未知错误"); riic2Note = "";
      renderRiic();
    });
  }
  function riic2Pct(v) { return (v === null || v === undefined || isNaN(v)) ? "—" : (v * 100).toFixed(1) + "%"; }
  function riic2Num(v) { return (v === null || v === undefined || isNaN(v)) ? "—" : Number(v).toFixed(2); }
  function riic2Mood(m) {
    if (!m) return "—";
    return "消耗 " + riic2Pct(m.consumption) + " / 恢复 " + riic2Pct(m.recovery) + (m.stable ? " · 稳定" : " · 不足");
  }
  function riic2EditSelect(key, shift, idx, name, roster) {
    var opts = ['<option value="">— 空 —</option>'].concat(roster.map(function (n) { return '<option value="' + esc(n) + '"' + (n === name ? " selected" : "") + '>' + esc(n) + '</option>'; }));
    return '<select data-ric2-edit="' + esc(key) + '|' + shift + '|' + idx + '">' + opts.join("") + '</select>';
  }
  function riic2RoomRows(rooms, roster) {
    var rows = "";
    (rooms || []).forEach(function (r) {
      var single = !!r.single;
      var shifts = [];
      if (riic2Edit) {
        var aHtml = [], bHtml = [];
        for (var i = 0; i < Math.max((r.a || []).length, 1); i++) aHtml.push(riic2EditSelect(r.key, "A", i, (r.a || [])[i] || "", roster));
        for (var j = 0; j < Math.max((r.b || []).length, 1); j++) bHtml.push(riic2EditSelect(r.key, "B", j, (r.b || [])[j] || "", roster));
        shifts.push({ label: "A 班（" + (r.hour || 24) + "h）", crew: aHtml.join(" "), bonus: r.bonusA, mood: r.moodA });
        if (!single) shifts.push({ label: "B 班（" + (24 - (r.hour || 24)) + "h）", crew: bHtml.join(" "), bonus: r.bonusB, mood: r.moodB });
      } else {
        shifts.push({ label: "A 班（" + (r.hour || 24) + "h）", crew: (r.a || []).join("、") || "空", bonus: r.bonusA, mood: r.moodA });
        if (!single) shifts.push({ label: "B 班（" + (24 - (r.hour || 24)) + "h）", crew: (r.b || []).join("、") || "空", bonus: r.bonusB, mood: r.moodB });
      }
      shifts.forEach(function (sh) {
        rows += '<tr data-ric2-room="' + esc(r.key) + '"><td>' + esc(r.key) + '</td><td>' + esc(r.category || "—") + '</td><td>' + esc(sh.label) + '</td>' +
          '<td>' + sh.crew + '</td><td>' + riic2Pct(sh.bonus) + '</td><td>' + riic2Num(r.value) + '</td><td>' + esc(riic2Mood(sh.mood)) + '</td></tr>';
      });
    });
    return rows;
  }
  function riic2ArkNope() {}
  function riic2ManualFacilities() { return [["center", "总控中枢"], ["mfg1", "制造舱1"], ["mfg2", "制造舱2"], ["grow", "培养舱"], ["guest", "会客室"]]; }
  function riic2ManualLoad() {
    if (riic2Manual && typeof riic2Manual === "object") return riic2Manual;
    try { var raw = localStorage.getItem("ef_riic_manual"); riic2Manual = raw ? JSON.parse(raw) : null; } catch (e) { riic2Manual = null; }
    if (!riic2Manual || typeof riic2Manual !== "object") riic2Manual = {};
    return riic2Manual;
  }
  function riic2ManualGet(key, shift) {
    var m = riic2ManualLoad(); var a = (m[key] && Array.isArray(m[key][shift])) ? m[key][shift] : [];
    return [a[0] || "", a[1] || ""];
  }
  function riic2ManualSet(key, shift, idx, val) {
    var m = riic2ManualLoad(); if (!m[key] || typeof m[key] !== "object") m[key] = {};
    var arr = Array.isArray(m[key][shift]) ? m[key][shift].slice() : ["", ""]; arr[idx] = val || "";
    m[key][shift] = arr;
  }
  function riic2ManualSave() { try { localStorage.setItem("ef_riic_manual", JSON.stringify(riic2ManualLoad())); } catch (e) {} }
  function riic2ManualSelect(key, shift, idx, roster) {
    var cur = riic2ManualGet(key, shift)[idx] || "";
    var opts = ['<option value="">— 空 —</option>'].concat(roster.map(function (n) { return '<option value="' + esc(n) + '"' + (n === cur ? " selected" : "") + '>' + esc(n) + '</option>'; }));
    return '<select data-ric2-manual="' + esc(key + "|" + shift + "|" + idx) + '">' + opts.join("") + '</select>';
  }
  function riic2ManualTable(roster) {
    var rows = "";
    riic2ManualFacilities().forEach(function (f) {
      ["A", "B"].forEach(function (shift) {
        rows += '<tr><td>' + esc(f[1]) + '</td><td>' + shift + ' 班</td><td>' + riic2ManualSelect(f[0], shift, 0, roster) + '</td><td>' + riic2ManualSelect(f[0], shift, 1, roster) + '</td></tr>';
      });
    });
    return '<div class="riic-table-wrap" style="overflow-x:auto"><table class="hometable" style="width:100%;min-width:520px;border-collapse:collapse;font-size:12px"><thead><tr><th>设施</th><th>班次</th><th>干员 1</th><th>干员 2</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }
  function riic2ManualExport() {
    try {
      var blob = new Blob([JSON.stringify({ mode: "manual", schedule: riic2ManualLoad() }, null, 2)], { type: "application/json" });
      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "endfield-riic-manual.json"; document.body.appendChild(a); a.click(); a.remove();
      showToast("已导出手动排班 JSON");
    } catch (e) { showToast("导出失败", "error"); }
  }
  function riic2HH(h) { var n = Math.max(0, Math.min(24, Math.round(Number(h) || 0))); return (n < 10 ? "0" : "") + n + ":00"; }
  function riic2Ava(name) {
    var c = (typeof charIndex !== "undefined") ? charIndex[name] : null;
    var src = c && (c.avatarLocal || c.avatar);
    if (src) return '<img class="riic-op-ava" src="' + esc(relSrc(src)) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">';
    return '<span class="riic-op-ava">' + esc((name || "?").slice(0, 1)) + '</span>';
  }
  function riic2CrewHTML(crew, key, shift, roster) {
    if (riic2Edit && key) {
      var arr = [];
      for (var i = 0; i < Math.max((crew || []).length, 1); i++) arr.push(riic2EditSelect(key, shift, i, (crew || [])[i] || "", roster));
      return arr.join(" ");
    }
    var list = (crew || []).filter(Boolean);
    if (!list.length) return '<span class="riic-op-ava is-fb">空</span>';
    return list.map(function (n) { return '<span class="riic-op">' + riic2Ava(n) + '<span>' + esc(n) + '</span></span>'; }).join("");
  }
  function riic2ShiftHTML(label, range, crew, bonus, mood, key, shift, roster, single) {
    var bar = single ? '<div class="riic-shift-bar"><i style="width:100%"></i></div>' : '<div class="riic-shift-bar"><i style="width:50%"></i><i class="b" style="width:50%"></i></div>';
    return '<div class="riic-shift"><div class="riic-shift-head"><span>' + esc(label) + ' · <span class="riic-shift-time">' + esc(range) + '</span></span>' +
      (bonus !== undefined && bonus !== null ? '<span class="riic-shift-bonus">加成 ' + riic2Pct(bonus) + '</span>' : '') + '</div>' +
      '<div class="riic-shift-crew">' + riic2CrewHTML(crew, key, shift, roster) + '</div>' +
      bar + '<div class="riic-shift-mood">' + esc(mood) + '</div></div>';
  }
  function riic2RoomCards(rooms, roster) {
    return (rooms || []).map(function (r) {
      var h = Math.max(1, Math.min(24, Number(r.hour) || 24));
      var single = !!r.single || h >= 24;
      var rangeA = "00:00-" + riic2HH(h), rangeB = riic2HH(h) + "-24:00";
      var aHTML = riic2ShiftHTML("A 班", rangeA, r.a, r.bonusA, riic2Mood(r.moodA), r.key, "A", roster, single);
      var bHTML = single ? "" : riic2ShiftHTML("B 班", rangeB, r.b, r.bonusB, riic2Mood(r.moodB), r.key, "B", roster, false);
      return '<article class="riic-room-card' + (r.key === "总控中枢" ? " room-center" : "") + '" data-ric2-room="' + esc(r.key) + '">' +
        '<div class="riic-room-head"><b>' + esc(r.key) + '</b><span>' + esc(r.category || "设施") + '</span></div>' +
        '<div class="riic-room-kpi"><span class="riic-kpi">综合产出 <b>' + riic2Num(r.value) + '</b></span>' +
        '<span class="riic-kpi">A 加成 <b>' + riic2Pct(r.bonusA) + '</b></span>' + (single ? '' : '<span class="riic-kpi">B 加成 <b>' + riic2Pct(r.bonusB) + '</b></span>') +
        '<span class="riic-kpi">班次 <b>' + esc(single ? "全天 24h" : (h + "h / " + (24 - h) + "h")) + '</b></span></div>' +
        aHTML + bHTML + '</article>';
    }).join("");
  }
  function riic2CenterCard(c, roster) {
    if (!c) return "";
    var h = Math.max(1, Math.min(24, Number(c.hour) || 24));
    var single = h >= 24;
    var aHTML = riic2ShiftHTML("A 班", "00:00-" + riic2HH(h), c.a, null, "恢复 A " + riic2Num(c.recoveryA), null, null, roster, single);
    var bHTML = single ? "" : riic2ShiftHTML("B 班", riic2HH(h) + "-24:00", c.b, null, "恢复 B " + riic2Num(c.recoveryB), null, null, roster, false);
    return '<article class="riic-room-card room-center" data-ric2-room="中枢"><div class="riic-room-head"><b>总控中枢</b><span>中枢</span></div>' +
      '<div class="riic-room-kpi"><span class="riic-kpi">全天轮换 <b>' + esc(single ? "24h" : (h + "h / " + (24 - h) + "h")) + '</b></span>' +
      '<span class="riic-kpi">恢复 A <b>' + riic2Num(c.recoveryA) + '</b></span>' + (single ? '' : '<span class="riic-kpi">恢复 B <b>' + riic2Num(c.recoveryB) + '</b></span>') + '</div>' + aHTML + bHTML + '</article>';
  }
  function renderRiic() {
    var view = document.getElementById("view-riic");
    if (!view) return;
    if (sklandState.account && !ownedFiles.length && !riic2Busy && sklandRememberToken()) { setTimeout(function () { sklandTryAutoRestore(); }, 0); }
    var o = riic2LoadOptions();
    var roster = riic2Names();
    var own = riic2OwnedNames();
    var lvSel = function (id, label, val, max) {
      var out = '<label>' + label + '<select id="' + id + '">';
      for (var i = 1; i <= max; i++) out += '<option value="' + i + '"' + (Number(val) === i ? " selected" : "") + '>' + i + ' 级</option>';
      return out + '</select></label>';
    };
    var html = '<div class="riic-head"><h2>自动排班</h2><span class="arch-en">终末地 · 帝江号基建</span></div>' +
      '<p class="riic-note">自动排班会优先按设施技能匹配名单中的干员，再用 RIIC-Web 求解器做最优搜索；同一配置会缓存结果快速展示，点「重新计算」可重新搜索。</p>' +
      '<div class="riic-toolbar" role="tablist" aria-label="排班方式"><button class="btn-ghost' + (riic2Mode === "auto" ? " is-active" : "") + '" type="button" role="tab" aria-selected="' + (riic2Mode === "auto" ? "true" : "false") + '" data-ric2-mode="auto">自动排班</button><button class="btn-ghost' + (riic2Mode === "manual" ? " is-active" : "") + '" type="button" role="tab" aria-selected="' + (riic2Mode === "manual" ? "true" : "false") + '" data-ric2-mode="manual">手动排班</button></div>';
    if (riic2Mode === "manual") {
      html += '<p class="riic-note">手动排班：自行选择各设施 A/B 班干员（每班最多 2 人），保存在本机；不会调用求解器计算效率。</p>' +
        riic2ManualTable(roster) +
        '<div class="riic-toolbar"><button class="btn-ghost" type="button" data-ric2="save-manual">保存手动排班</button><button class="btn-ghost" type="button" data-ric2="clear-manual">清空手动排班</button><button class="btn-ghost" type="button" data-ric2="export">导出手动排班 JSON</button>' + (sklandState.account ? '' : '<button class="btn-ghost" type="button" data-ric2="sync">森空岛同步</button>') + '</div>' +
        '<p class="riic-note">当前名单：<b>' + (riic2Demo ? "示例 Box" : "我的 Box") + '</b> · ' + roster.length + ' 名干员 · 手动排班已保存在 localStorage（ef_riic_manual）</p>';
      view.innerHTML = html; return;
    }
    var toolbar = '<div class="riic-toolbar">' +
        '<button class="btn-ghost" type="button" data-ric2="solve"' + (riic2Busy ? " disabled" : "") + '>自动排班</button>' +
        '<button class="btn-ghost" type="button" data-ric2="demo"' + (riic2Busy ? " disabled" : "") + '>使用示例 Box</button>' +
        '<button class="btn-ghost" type="button" data-ric2="reschedule"' + (riic2Busy || !riic2Result ? " disabled" : "") + '>重新计算</button>' +
        '<button class="btn-ghost" type="button" data-ric2="edit"' + (riic2Busy || !riic2Result ? " disabled" : "") + '>' + (riic2Edit ? "取消微调" : "微调") + '</button>' +
        (riic2Edit ? '<button class="btn-ghost" type="button" data-ric2="apply-edit"' + (riic2Busy ? " disabled" : "") + '>应用微调</button>' : '') +
        '<button class="btn-ghost" type="button" data-ric2="export"' + (!riic2Result ? " disabled" : "") + '>导出 JSON</button>' +
        (sklandState.account ? '' : '<button class="btn-ghost" type="button" data-ric2="sync">森空岛同步</button>') + '</div>';
    var config = '<div class="riic-toolbar riic2-config">' +
        lvSel("riic2-lv-center", "总控中枢", o.levels.center, 5) +
        lvSel("riic2-lv-mfg1", "制造舱1", o.levels.mfg1, 3) +
        lvSel("riic2-lv-mfg2", "制造舱2", o.levels.mfg2, 3) +
        lvSel("riic2-lv-grow", "培养舱", o.levels.grow, 3) +
        lvSel("riic2-lv-guest", "会客室", o.levels.guest, 3) +
        '<label>制造布局<select id="riic2-mfg"><option value="1干员1武器"' + (o.mfg === "1干员1武器" ? " selected" : "") + '>1干员1武器</option><option value="2干员"' + (o.mfg === "2干员" ? " selected" : "") + '>2干员</option><option value="2武器"' + (o.mfg === "2武器" ? " selected" : "") + '>2武器</option></select></label>' +
        '<label>精英化阶段<select id="riic2-elite"><option value="auto"' + (o.elite === "auto" ? " selected" : "") + '>跟随账号/Box（默认 E4）</option>' + [0,1,2,3,4].map(function (e) { return '<option value="' + e + '"' + (String(o.elite) === String(e) ? " selected" : "") + '>E' + e + '</option>'; }).join("") + '</select></label>' +
        '<label>产物优先级<select id="riic2-priority">' +
          [["default","默认（线索→干员经验→武器经验→培养）"],["线索","线索优先"],["干员经验","干员经验优先"],["武器经验","武器经验优先"],["培养","培养优先"]].map(function (x) {
            return '<option value="' + x[0] + '"' + ((o.priorityMode || "default") === x[0] ? " selected" : "") + '>' + x[1] + '</option>';
          }).join("") + '</select></label>' +
        '<label>培养产物 晶植<input type="number" id="riic2-grow-0" min="0" max="9" value="' + esc(String(o.grow.晶植)) + '" style="width:54px"></label>' +
        '<label>菌类<input type="number" id="riic2-grow-1" min="0" max="9" value="' + esc(String(o.grow.菌类)) + '" style="width:54px"></label>' +
        '<label>矿物<input type="number" id="riic2-grow-2" min="0" max="9" value="' + esc(String(o.grow.矿物)) + '" style="width:54px"></label>' +
      '</div>';
    // 左侧名单 + 右侧生产配比
    var namesHtml = roster.slice(0, 60).map(function (n) { return '<span class="riic-roster-chip">' + esc(n) + '</span>'; }).join("") + (roster.length > 60 ? '<span class="riic-roster-chip">+' + (roster.length - 60) + '</span>' : '');
    var sidePanel = '<aside class="riic-side-panel">' +
      '<div class="riic-side-card"><div class="riic-side-head"><b>名单</b><span>' + roster.length + ' 名</span></div>' +
        '<p class="riic-note">' + (riic2Demo ? "示例 Box" : "我的 Box") + (own.length ? "" : "（我的 Box 为空，自动使用示例 Box）") + '</p>' +
        '<div class="riic-roster-list">' + (namesHtml || '<span class="riic-note">暂无名单</span>') + '</div>' +
        '<div class="riic-toolbar"><button class="btn-ghost" type="button" data-ric2="demo">使用示例 Box</button>' + (sklandState.account ? '' : '<button class="btn-ghost" type="button" data-ric2="sync">森空岛同步</button>') + '</div></div>' +
      '<div class="riic-side-card"><div class="riic-side-head"><b>生产配比</b><span>设施 / 产物设置</span></div>' + config + '</div>' +
      (riic2Result && riic2Result.production && Object.keys(riic2Result.production).length ? '<div class="riic-side-card"><div class="riic-side-head"><b>产物 / 产出</b><span>单位/日</span></div><ul class="riic-materials">' + Object.keys(riic2Result.production).map(function (k) {
        var p = riic2Result.production[k] || {};
        var opts = (p.options || []).map(function (x) { return esc(x.name) + " " + (x.units !== undefined ? x.units + " 单位/日" : ""); }).join("；");
        return '<li><span>' + esc(k) + '</span><span>' + opts + (p.note ? "（" + esc(p.note) + "）" : "") + '</span></li>';
      }).join("") + '</ul></div>' : '') + '</aside>';
    var mainPanel = '<div class="riic-main-panel">' + toolbar +
      (riic2Error ? '<p class="riic-note" style="color:#F0CE8A">' + esc(riic2Error) + '</p>' : '') +
      '<p class="riic-note">当前名单：<b>' + (riic2Demo ? "示例 Box" : "我的 Box") + '</b> · ' + roster.length + ' 名干员' + (riic2Note ? " · " + esc(riic2Note) : "") + '</p>';
    if (riic2Result) {
      var r = riic2Result; var verify = r.verification || {}; var okVerify = verify.ok !== false;
      mainPanel += '<div class="riic-report-sec"><h3>排班结果' + (riic2Edit ? " · 微调中" : "") + '</h3>' +
        '<p class="riic-note">求解器：' + esc(r.revision || "RIIC-Web") + ' · 用时 ' + esc(String(r.elapsedMs || 0)) + ' ms · 校验：' + (okVerify ? "通过" : "存在风险/缺口") + (r.status && r.status.stopReason ? " · 搜索：" + esc(String(r.status.stopReason)) : "") + '</p>';
      if (r.scores && Object.keys(r.scores).length) mainPanel += '<p class="riic-note">评分：' + Object.keys(r.scores).map(function (k) { return esc(k) + "=" + riic2Num(r.scores[k]); }).join(" · ") + '</p>';
      var cards = riic2CenterCard(r.center, roster) + riic2RoomCards(r.rooms, roster);
      if (!cards) mainPanel += '<p class="riic-note">求解器未返回可用排班：' + esc(JSON.stringify(r.status || {})) + '</p>';
      else mainPanel += '<div class="riic-room-grid">' + cards + '</div>';
      if (verify && Array.isArray(verify.errors) && verify.errors.length) mainPanel += '<div class="bp-sec">校验提示</div><ul class="riic-materials">' + verify.errors.slice(0, 8).map(function (x) { return '<li><span>' + esc(typeof x === "string" ? x : JSON.stringify(x)) + '</span><span></span></li>'; }).join("") + '</ul>';
      mainPanel += '</div>';
    } else if (!riic2Busy) {
      mainPanel += '<div class="riic-report-sec"><h3>排班结果 · 等待结果</h3><p class="riic-note">点击「自动排班」：读取我的 Box（或示例 Box）并调用 RIIC-Web 求解器生成房间、班次、干员与效率/消耗/恢复结果。</p></div>';
    }
    html += '<div class="riic-dashboard">' + mainPanel + sidePanel + '</div><p class="riic-note">排班结果由求解器给出，仅供参考，实际请以游戏内为准。</p>';
    view.innerHTML = html;
  }
  function openRiic() {
    if (state.view === "riic") { renderRiic(); window.scrollTo(0, 0); return; }
    switchView("riic", function () { renderRiic(); document.title = "基建排班 · 终末地"; }, "riic");
  }
  function renderRiicReport() { renderRiic(); }
  function riicEnsureCharFields() {}
  function riic2ExportJson() {
    if (!riic2Result) return;
    var payload = { version: (state.data && state.data.version) || "latest", exportedAt: new Date().toISOString(),
      source: "RIIC-Web / Arr_Solver", input: riic2Input, result: riic2Result };
    try {
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = "endfield-riic-schedule.json"; a.style.display = "none";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    } catch (e) {}
    showToast("已导出排班 JSON（endfield-riic-schedule.json）");
  }

  /* ---------- 技能 Wiki ---------- */
  var wikiFilters = { rarity: "all", cls: "all", room: "all", tag: "all", q: "" };
  function wikiData() {
    return (window.__BUILD_STATIC__ && Array.isArray(window.__BUILD_STATIC__.wiki)) ? window.__BUILD_STATIC__.wiki : [];
  }
  function wikiAllTags() {
    var seen = {}, out = [];
    wikiData().forEach(function (o) { (o.skills || []).forEach(function (sk) { (sk.tags || []).forEach(function (t) { if (t && !seen[t]) { seen[t] = 1; out.push(t); } }); }); });
    return out;
  }
  function wikiFiltered() {
    var list = wikiData();
    var q = (wikiFilters.q || "").trim().toLowerCase();
    return list.map(function (o) {
      if (wikiFilters.rarity !== "all" && String(o.rarity) !== wikiFilters.rarity) return null;
      if (wikiFilters.cls !== "all" && o.profession !== wikiFilters.cls) return null;
      var opNameHit = q && String(o.name).toLowerCase().indexOf(q) >= 0;
      var skills = (o.skills || []).filter(function (sk) {
        if (wikiFilters.room !== "all" && sk.room !== wikiFilters.room) return false;
        if (wikiFilters.tag !== "all" && (sk.tags || []).indexOf(wikiFilters.tag) < 0) return false;
        if (q && !opNameHit) {
          var hay = [sk.name, sk.desc, sk.room, (sk.tags || []).join(" ")].join(" ").toLowerCase();
          if (hay.indexOf(q) < 0) return false;
        }
        return true;
      });
      if (q && !opNameHit && !skills.length) return null;
      if (!skills.length) return null;
      return { op: o, skills: skills };
    }).filter(Boolean);
  }
  function renderWiki() {
    var view = document.getElementById("view-wiki");
    if (!view) return;
    var all = wikiData();
    var classes = [];
    all.forEach(function (o) { if (o.profession && classes.indexOf(o.profession) < 0) classes.push(o.profession); });
    var tags = wikiAllTags();
    var rooms = ["总控中枢", "会客室", "制造舱", "培养舱"];
    var sel = function (id, label, vals, cur, fmt) {
      return '<select id="' + id + '" aria-label="' + label + '"><option value="all">' + label + '</option>' +
        vals.map(function (v) { return '<option value="' + esc(String(v)) + '"' + (String(v) === String(cur) ? " selected" : "") + '>' + esc(fmt ? fmt(v) : String(v)) + '</option>'; }).join("") + '</select>';
    };
    var items = wikiFiltered();
    var wikiCharMap = {}; ((state.data && state.data.characters) || []).forEach(function (c) { if (c && c.name) wikiCharMap[c.name] = c; });
    var opCount = items.length, skillCount = items.reduce(function (n, it) { return n + it.skills.length; }, 0);
    var cards = items.map(function (it) {
      var o = it.op;
      var stars = Array(Math.max(0, Math.min(6, Number(o.rarity) || 0)) + 1).join("★");
      return '<article class="wiki-card" data-wiki-op="' + esc(o.name) + '" data-wiki-rarity="' + esc(String(o.rarity)) + '" data-wiki-class="' + esc(o.profession) + '">' +
        (o.file ? '<img src="images/characters/' + esc(o.file) + '.png" alt="' + esc(o.name) + '" loading="lazy">' : '') +
        (function () { var ch = wikiCharMap[o.name] || {}; var el = ch.element || o.element || ""; return '<div class="wiki-body"><div class="wiki-head"><b>' + esc(o.name) + '</b><span>' + esc(stars) + '</span><span class="wiki-meta-ico">' + efClassIcon(o.profession || "", true) + '</span>' + (el ? '<span class="wiki-meta-ico">' + efElementIcon(el, true) + '</span>' : '<span class="wiki-meta-ico wiki-el-unknown">属性未知</span>') + '</div>'; })() +
        it.skills.map(function (sk) {
          return '<div class="wiki-skill" data-wiki-skill-room="' + esc(sk.room) + '"><span class="wiki-room">' + esc(sk.room) + '</span><b>' + esc(sk.name) + '</b><span class="wiki-unlock">' + esc(sk.unlock || "初始") + '</span>' +
            '<div>' + esc(sk.desc) + '</div><div>' + (sk.tags || []).map(function (t) { return '<span class="wiki-tag">#' + esc(t) + '</span>'; }).join("") + '</div></div>';
        }).join("") + '</div></article>';
    }).join("");
    view.innerHTML = '<div class="inv-head"><h2>技能 Wiki</h2><span class="arch-en">SHIP SKILLS</span></div>' +
      '<p class="box-guide">数据来自 RIIC-Web / ship-data（35 名干员帝江号基建技能）；按星级、职业、工作房间、技能标签筛选，支持干员名/技能名/效果关键词搜索。</p>' +
      '<div class="wiki-filters">' +
        sel("wiki-filter-rarity", "全部星级", [6, 5, 4], wikiFilters.rarity, function (v) { return v + "星"; }) +
        sel("wiki-filter-class", "全部职业", classes, wikiFilters.cls) +
        sel("wiki-filter-room", "全部房间", rooms, wikiFilters.room) +
        sel("wiki-filter-tag", "全部标签", tags, wikiFilters.tag) +
        '<input id="wiki-search" type="search" placeholder="搜索干员 / 技能 / 效果…" value="' + esc(wikiFilters.q) + '" aria-label="搜索技能">' +
        '<button class="btn-ghost" type="button" data-wiki-clear="1">清除筛选</button>' +
      '</div>' +
      '<p class="riic-note" id="wiki-count">共 ' + opCount + ' 名干员 · ' + skillCount + ' 条技能（全库 ' + all.length + ' 名）</p>' +
      (cards ? '<div class="wiki-grid">' + cards + '</div>' : '<p class="bp-empty">没有符合当前筛选的技能。</p>');
  }
  /* ---------- 全站搜索 + 活动倒计时 ---------- */
  var eventCountdownTimer = null;
  // 活动数据：按官方公告/服务器时间 UTC+8 整理；未公布结束时间以 null 表示，以游戏内为准。
  var ENDFIELD_EVENTS = [
    { id: "v17", name: "当前版本「穿越甚大蘑境与你相逢」", type: "版本", start: "2026-11-25T12:00:00+08:00", end: null, note: "版本主活动期，结束时间以官方公告为准" },
    { id: "kay", name: "锻砧、行囊与蜜糖 · 小刻寻访", type: "寻访", start: "2026-11-25T12:00:00+08:00", end: "2026-12-23T11:59:00+08:00" },
    { id: "gelpeta", name: "致每一个飘游之愿 #1 · 洁尔佩塔重构", type: "寻访", start: "2026-11-25T12:00:00+08:00", end: "2026-12-16T11:59:00+08:00" },
    { id: "luoxi", name: "绯红瑰宝 #1 · 洛茜重构", type: "寻访", start: "2026-12-16T12:00:00+08:00", end: "2027-01-06T11:59:00+08:00" },
    { id: "array", name: "阵列建设：旧伤弥合", type: "建设活动", start: "2026-11-25T12:00:00+08:00", end: "2027-01-07T23:59:00+08:00", note: "按公告日期" },
    { id: "sort", name: "分拣吧！管理员", type: "趣味活动", start: "2026-12-23T12:00:00+08:00", end: "2027-01-07T23:59:00+08:00", note: "按公告日期" },
    { id: "monument", name: "影拓丰碑 · 暴君武装", type: "挑战活动", start: "2026-12-02T12:00:00+08:00", end: "2026-12-23T04:00:00+08:00" },
    { id: "season", name: "战争回响 · 游离 / 警觉", type: "赛季", start: "2026-12-16T12:00:00+08:00", end: "2027-01-07T23:59:00+08:00", note: "赛季周期 12/16、12/23、12/30" },
    { id: "space", name: "密境行者特别篇 · 菌类往事", type: "挑战活动", start: "2026-12-27T12:00:00+08:00", end: null, note: "空间组 12/27 12:00 更新，结束时间待公布" }
  ];
  function evTs(v) { var t = v ? new Date(v).getTime() : 0; return isFinite(t) ? t : 0; }
  function evRange(ev) {
    var a = ev.start ? ev.start.slice(5, 16).replace("T", " ") : "待公布";
    var b = ev.end ? ev.end.slice(5, 16).replace("T", " ") : "结束待公布";
    return a + " → " + b + "（UTC+8）";
  }
  function evState(ev, now) {
    var s0 = evTs(ev.start), e0 = evTs(ev.end);
    if (e0 && now >= e0) return "ended";
    if (s0 && now < s0) return "upcoming";
    return "active";
  }
  function evClockText(ev, now) {
    var s0 = evTs(ev.start), e0 = evTs(ev.end);
    if (e0 && now >= e0) return "已结束";
    if (s0 && now < s0) return "距开始：" + formatEventCountdown(s0 - now);
    if (!e0) return "进行中 · 结束时间待公布";
    return formatEventCountdown(e0 - now);
  }
  function formatEventCountdown(ms) {
    if (ms <= 0) return "活动已结束";
    var sec = Math.floor(ms / 1000), d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60), s2 = sec % 60;
    return "距结束：" + d + " 天 " + String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0") + ":" + String(s2).padStart(2, "0");
  }
  function evVisibleEvents(now) {
    return ENDFIELD_EVENTS.filter(function (ev) { var e0 = evTs(ev.end); return !(e0 && now >= e0); });
  }
  function renderEventBoard() {
    var board = document.getElementById("event-board");
    if (!board) return;
    var now = Date.now();
    var shown = evVisibleEvents(now);
    var cards = shown.map(function (ev) {
      var st = evState(ev, now);
      return '<div class="ev-card is-' + st + '" data-ev-card="' + ev.id + '">' +
        '<div class="ev-kicker"><span>' + esc(ev.type) + '</span><em>' + (st === "active" ? "进行中" : st === "upcoming" ? "即将开始" : "已结束") + '</em></div>' +
        '<div class="ev-name">' + esc(ev.name) + '</div>' +
        '<div class="ev-clock" data-ev-clock="' + ev.id + '">' + esc(evClockText(ev, now)) + '</div>' +
        '<div class="ev-range">' + esc(evRange(ev)) + '</div>' +
        (ev.note ? '<div class="ev-note">' + esc(ev.note) + '</div>' : '') + '</div>';
    }).join("");
    var winA = evTs("2026-11-25T00:00:00+08:00"), winB = evTs("2027-01-08T00:00:00+08:00"), span = winB - winA;
    var rows = shown.map(function (ev) {
      var s0 = evTs(ev.start), e0 = evTs(ev.end) || evTs("2027-01-07T23:59:00+08:00");
      var left = Math.max(0, Math.min(100, (s0 - winA) / span * 100));
      var right = Math.max(0, Math.min(100, (e0 - winA) / span * 100));
      var width = Math.max(1, right - left);
      var st = evState(ev, now);
      if (!ev.end) st = "tbd";
      return '<div class="ev-flow-row"><div class="ev-flow-name" title="' + esc(ev.name) + '">' + esc(ev.name) + '</div>' +
        '<div class="ev-track"><div class="ev-bar is-' + st + (ev.end ? "" : " is-tbd") + '" style="left:' + left.toFixed(2) + '%;width:' + width.toFixed(2) + '%" title="' + esc(ev.name + " · " + evRange(ev)) + '"></div>' +
        '<div class="ev-now" style="left:' + Math.max(0, Math.min(100, (now - winA) / span * 100)).toFixed(2) + '%"></div></div></div>';
    }).join("");
    board.innerHTML = '<div class="ev-board-head"><span class="ev-board-title">活动倒计时 · 流程图</span>' +
      '<a href="https://endfield.hypergryph.com/news" target="_blank" rel="noopener">官方公告 ↗</a></div>' +
      '<div class="ev-cards">' + cards + '</div>' +
      '<div class="ev-flow"><div class="ev-flow-head"><b>活动流程图</b><span>2026-11-25 → 2027-01-07 · 服务器时间 UTC+8</span></div>' +
      '<div class="ev-flow-inner">' + rows + '</div>' +
      '<div class="ev-flow-note">时间按官方公告/服务器时间（UTC+8）整理；未公布结束时间显示「待公布」，部分活动结束日按公告日期标注，具体以游戏内为准。</div></div>';
  }
  function renderEventCountdown() {
    var board = document.getElementById("event-board");
    if (!board) return;
    if (!board.querySelector(".ev-card")) { renderEventBoard(); return; }
    var now = Date.now();
    var shown = evVisibleEvents(now);
    if (board.querySelectorAll(".ev-card").length !== shown.length) { renderEventBoard(); return; }
    shown.forEach(function (ev) {
      var el = board.querySelector('[data-ev-clock="' + ev.id + '"]');
      if (el) el.textContent = evClockText(ev, now);
      var card = board.querySelector('[data-ev-card="' + ev.id + '"]');
      if (card) {
        var st = evState(ev, now);
        card.classList.toggle("is-active", st === "active");
        card.classList.toggle("is-upcoming", st === "upcoming");
        card.classList.toggle("is-ended", st === "ended");
        var em = card.querySelector(".ev-kicker em");
        if (em) em.textContent = st === "active" ? "进行中" : st === "upcoming" ? "即将开始" : "已结束";
      }
    });
  }
  function startEventCountdown() {
    if (eventCountdownTimer) clearInterval(eventCountdownTimer);
    renderEventBoard();
    eventCountdownTimer = setInterval(renderEventCountdown, 1000);
  }
  function globalSearchIndex() {
    var out = [];
    var chars = (state.data && state.data.characters) || [];
    chars.forEach(function (c) { out.push({ group: "干员", label: c.name, sub: (c.tags || []).slice(0, 5).join(" / "), type: "char", id: c.file, hay: [c.name, (c.tags || []).join(" "), c.profession || "", c.element || ""].join(" ").toLowerCase() }); });
    var weapons = (state.data && state.data.weapons) || {};
    Object.keys(weapons).forEach(function (n) { out.push({ group: "武器", label: n, sub: "查看武器基质/属性", type: "weapon", id: n, hay: [n, (weapons[n] || {}).type || ""].join(" ").toLowerCase() }); });
    ((state.data && state.data.archetypes) || []).forEach(function (a) { out.push({ group: "配队流派", label: a.name, sub: a.tagline || "查看主方案/副方案", type: "arch", id: a.id, hay: [a.name, a.tagline || "", a.nameEn || "", (a.mainComp && a.mainComp.ops || []).map(function (o) { return o.ref || o.name || ""; }).join(" ")].join(" ").toLowerCase() }); });
    (BLUEPRINT_LIST || []).forEach(function (b) {
      var codes = (b.blueprintCodes || []).join(" "), labels = (b.items || []).map(function (x) { return x.label || ""; }).join(" ");
      out.push({ group: "基建蓝图", label: (b.map || "") + (b.region ? " · " + b.region : "") + " · " + (b.output || b.title || ""), sub: (b.up || "") + (codes ? " · " + codes.slice(0, 46) : " · 码在简介/评论区"), type: "bp", id: b.id, hay: [b.title, b.up, b.map, b.region, b.output, b.notes, codes, labels].join(" ").toLowerCase() });
    });
    ((window.__BUILD_STATIC__ && window.__BUILD_STATIC__.wiki) || []).forEach(function (o) {
      (o.skills || []).forEach(function (sk) { out.push({ group: "技能 Wiki", label: o.name + " · " + sk.name, sub: "[" + sk.room + "] " + sk.unlock + " · " + sk.desc.slice(0, 36), type: "wiki", id: o.name, hay: [o.name, o.profession || "", sk.name, sk.room, sk.desc, (sk.tags || []).join(" ")].join(" ").toLowerCase() }); });
    });
    [["首页", "home"], ["配队", "comps"], ["技能 Wiki", "wiki"], ["基建蓝图库", "blueprints"], ["BOX & 库存", "inventory"], ["基建排班（帝江号）", "riic"]].forEach(function (x) { out.push({ group: "页面", label: x[0], sub: "打开页面", type: "page", id: x[1], hay: x[0].toLowerCase() }); });
    return out;
  }
  function renderGlobalSearch(q) {
    var box = document.getElementById("global-search-results"); if (!box) return;
    q = (q || "").trim().toLowerCase();
    if (!q) { box.hidden = true; box.innerHTML = ""; return; }
    var hits = globalSearchIndex().filter(function (x) { return x.hay.indexOf(q) >= 0; }).slice(0, 24);
    if (!hits.length) { box.hidden = false; box.innerHTML = '<div class="gs-empty">没有匹配结果</div>'; return; }
    var html = "", last = "";
    hits.forEach(function (h, i) {
      if (h.group !== last) { html += '<div class="gs-group">' + esc(h.group) + '</div>'; last = h.group; }
      html += '<button type="button" class="gs-item" data-gs-type="' + h.type + '" data-gs-id="' + esc(h.id) + '" data-gs-label="' + esc(h.label) + '"><b>' + esc(h.label) + '</b><small>' + esc(h.sub || "") + '</small></button>';
    });
    box.innerHTML = html; box.hidden = false;
  }
  function runGlobalSearchAction(type, id, label) {
    var box = document.getElementById("global-search-results"); if (box) { box.hidden = true; }
    var gi = document.getElementById("global-search");
    if (type === "char") { openChars(); charFilter = "all"; charStar = "all"; charClass = "all"; charTags = []; charQuery = label; applyCharFilter(); var si = document.getElementById("char-search"); if (si) si.value = label; return; }
    if (type === "weapon") { openWeaponModal(id); return; }
    if (type === "arch") { openArch(id); return; }
    if (type === "bp") { switchView("blueprints", function () { renderBlueprints(); openBlueprintModal(id); }, "blueprints"); return; }
    if (type === "wiki") { wikiFilters = { rarity: "all", cls: "all", room: "all", tag: "all", q: id }; switchView("wiki", function () { renderWiki(); }, "wiki"); return; }
    if (type === "page") { var nb = document.querySelector('#site-nav [data-view="' + id + '"]'); if (nb) openNavItem(nb); return; }
  }
  /* ---------- 视觉增强：流体导航 / 追光 / 错落浮现 / 原位展开 / 磁吸 / 总览 / 透视轮播 / 玻璃停靠栏 ---------- */
  var fxCarouselIndex = 0, fxCarouselTimer = null, fxObserver = null, fxExpanding = false, fxEnhancedTimer = null;
  function fxExpandElement(el) {
    if (!el || fxExpanding) return;
    var rect = el.getBoundingClientRect();
    fxExpanding = true;
    var overlay = document.createElement("div"); overlay.className = "fx-expand-overlay";
    var box = document.createElement("div"); box.className = "fx-expand-card";
    var close = document.createElement("button"); close.type = "button"; close.className = "btn-ghost fx-expand-close"; close.textContent = "关闭";
    var clone = el.cloneNode(true);
    clone.classList.remove("fx-reveal", "is-in"); clone.style.opacity = "1"; clone.style.transform = "none"; clone.style.margin = "0"; clone.style.width = "auto";
    $$(".fx-expand-btn", clone).forEach(function (b) { b.remove(); });
    box.appendChild(close); box.appendChild(clone); overlay.appendChild(box); document.body.appendChild(overlay);
    box.style.transformOrigin = "top left";
    if (box.animate) {
      box.animate([{ transform: "translate(" + (rect.left - (window.innerWidth - box.offsetWidth) / 2) + "px," + (rect.top - (window.innerHeight - box.offsetHeight) / 2) + "px) scale(" + Math.max(.3, rect.width / Math.max(box.offsetWidth, 1)) + ")", opacity: .5 }, { transform: "translate(0,0) scale(1)", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
    var closeAll = function () { if (!fxExpanding) return; fxExpanding = false; overlay.remove(); document.removeEventListener("keydown", onKey); };
    var onKey = function (e) { if (e.key === "Escape") closeAll(); };
    close.addEventListener("click", closeAll); overlay.addEventListener("click", function (e) { if (e.target === overlay) closeAll(); }); document.addEventListener("keydown", onKey);
  }
  function fxUpdateCarousel() {
    var root = document.getElementById("fx-carousel"); if (!root) return;
    var stage = root.querySelector(".fx-carousel-stage"); if (!stage) return;
    var els = stage.querySelectorAll(".fx-slide"); var n = els.length; if (!n) return;
    fxCarouselIndex = ((fxCarouselIndex % n) + n) % n;
    els.forEach(function (el, i) {
      el.classList.remove("is-active", "is-prev", "is-next", "is-hidden");
      var diff = (i - fxCarouselIndex + n) % n;
      if (diff === 0) el.classList.add("is-active");
      else if (diff === 1) el.classList.add("is-next");
      else if (diff === n - 1) el.classList.add("is-prev");
      else el.classList.add("is-hidden");
    });
    var bg = root.querySelector(".fx-carousel-bg");
    if (bg) bg.style.background = "radial-gradient(ellipse at " + (25 + fxCarouselIndex * 14) + "% 20%,rgba(" + [124, 224, 180, 196][fxCarouselIndex % 4] + "," + [196, 180, 124, 140][fxCarouselIndex % 4] + ",255,.12),transparent 62%)";
    root.querySelectorAll(".fx-carousel-tab").forEach(function (tb, i) { tb.classList.toggle("is-active", i === fxCarouselIndex); });
  }
  function fxInitCarousel() {
    var root = document.getElementById("fx-carousel"); if (!root) return;
    var stage = root.querySelector(".fx-carousel-stage"); if (!stage) return;
    if (!stage.querySelector(".fx-slide")) {
      var arch = (state.data && state.data.archetypes) || [];
      var slides = arch.slice(0, 6);
      if (!slides.length) { root.style.display = "none"; return; }
      root.style.display = "";
      stage.innerHTML = slides.map(function (a, i) {
        var core = [];
        ((a.mainComp && a.mainComp.ops) || []).forEach(function (op) { if (core.length < 3) { var nm = op && (op.ref || op.name); if (nm) core.push(nm); } });
        var n = (a.subComps || []).length;
        return '<button type="button" class="fx-slide" data-fx-slide="' + i + '" data-home-style="' + esc(a.id) + '"><h4>' + esc(a.name || ("流派 " + (i + 1))) + '</h4><p>核心干员：' + esc(core.join(" / ") || "待补") + '</p><span>主方案 1 · 副方案 ' + n + ' · 点击查看该队</span></button>';
      }).join("");
      var tabs = root.querySelector(".fx-carousel-tabs");
      if (tabs) tabs.innerHTML = slides.map(function (a, i) { return '<button type="button" class="fx-carousel-tab" data-fx-tab="' + i + '" data-home-style="' + esc(a.id) + '">' + esc(a.name || ("流派 " + (i + 1))) + '</button>'; }).join("");
    }
    if (fxCarouselTimer) clearInterval(fxCarouselTimer);
    fxUpdateCarousel();
    fxCarouselTimer = setInterval(function () { if (document.getElementById("fx-carousel")) { fxCarouselIndex++; fxUpdateCarousel(); } }, 4200);
    root.setAttribute("data-fx-ready", "1");
  }
  function fxEnhance() {
    fxInitCarousel();
    // 流体导航背景（终末地 + 明日方舟侧栏）
    ["site-nav", "ark-nav"].forEach(function (nid) {
      var nav = document.getElementById(nid);
      if (!nav || nav.hidden) return;
      var fluid = nav.querySelector(".nav-fluid");
      if (!fluid) { fluid = document.createElement("span"); fluid.className = "nav-fluid"; nav.appendChild(fluid); }
      var moveFluid = function (el) {
        if (!el || !nav) return;
        var nr = nav.getBoundingClientRect(), r = el.getBoundingClientRect();
        if (!r.width) return;
        fluid.style.width = r.width + "px"; fluid.style.height = r.height + "px";
        fluid.style.transform = "translate(" + (r.left - nr.left) + "px," + (r.top - nr.top + nav.scrollTop) + "px)";
        fluid.style.opacity = "1";
      };
      var active = nav.querySelector(".nav-item.is-active") || nav.querySelector(".nav-item");
      moveFluid(active);
      if (!nav.hasAttribute("data-fluid-bound")) {
        nav.setAttribute("data-fluid-bound", "1");
        // 只在切换选中项时移动，不再跟随鼠标悬停乱飞
        nav.addEventListener("click", function (e) {
          var b = e.target && e.target.closest ? e.target.closest(".nav-item") : null;
          if (b) setTimeout(function () { moveFluid(b); }, 40);
        });
      }
    });
    // 卡片追光、错落浮现、磁吸、原位展开按钮
    if (fxObserver) fxObserver.disconnect();
    if (typeof IntersectionObserver !== "undefined") {
      fxObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("is-in"); fxObserver.unobserve(en.target); } });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    }
    var cards = $$(".card, .bp-card, .wiki-card, .home-style-card, .home-quick-card, .cc-card, .riic-report-sec, .home-hero, .home-stats, .ark-card");
    cards.forEach(function (el, i) {
      if (!el.hasAttribute("data-fx-ready")) {
        el.setAttribute("data-fx-ready", "1");
        el.classList.add("fx-spot");
        el.style.setProperty("--fx-i", String(i % 10));
        if (el.classList.contains("bp-card")) {
          el.classList.add("is-in");
        } else {
          el.classList.add("fx-reveal");
          if (fxObserver) fxObserver.observe(el); else el.classList.add("is-in");
        }
        if ((el.classList.contains("bp-card") || el.classList.contains("wiki-card") || el.classList.contains("ark-card")) && !el.querySelector(".fx-expand-btn")) {
          var eb = document.createElement("button"); eb.type = "button"; eb.className = "fx-expand-btn"; eb.title = "原位展开"; eb.setAttribute("aria-label", "原位展开卡片"); eb.textContent = "⤢";
          eb.addEventListener("click", function (e) { e.stopPropagation(); e.preventDefault(); fxExpandElement(el); });
          el.appendChild(eb);
        }
      } else if (!el.classList.contains("is-in") && el.classList.contains("fx-reveal")) {
        if (fxObserver) fxObserver.observe(el); else el.classList.add("is-in");
      }
    });
    $$(".btn-ghost, .nav-item, .home-quick-card, .side-account-btn").forEach(function (b) {
      if (!b.hasAttribute("data-fx-magnet")) { b.setAttribute("data-fx-magnet", "1"); b.classList.add("fx-magnetic"); }
    });
  }
  function fxSchedule() { if (fxEnhancedTimer) clearTimeout(fxEnhancedTimer); fxEnhancedTimer = setTimeout(fxEnhance, 30); }
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var mi = t.closest("[data-music-idx]");
    if (mi) { musicViewIdx = Number(mi.getAttribute("data-music-idx")) || 0; renderMusicView(musicViewGame); return; }
    var fzBrowse = t.closest("[data-fz-browse]"); if (fzBrowse) { var fzGrid = document.querySelector(".fz-home .fz-entry-grid"); if (fzGrid) fzGrid.scrollIntoView({ behavior: "smooth", block: "center" }); else { var homeBtn = document.querySelector("#site-nav .nav-item[data-nav='home'], #ark-nav .nav-item[data-ark-view='home']"); if (homeBtn) homeBtn.click(); } return; }
    if (t.closest("[data-sidebar-collapse]")) { document.body.classList.toggle("sidebar-collapsed"); return; }
    if (t.closest("[data-sidebar-expand]")) { document.body.classList.remove("sidebar-collapsed"); return; }
    var pg = t.closest("[data-portal-game]");
    if (pg) { var g = pg.getAttribute("data-portal-game"); if (g === "arknights") { setGame("arknights"); if (typeof maybeGreet === "function") maybeGreet("arknights"); } else { setGame("endfield"); state.view = "portal"; switchView("home", function () { renderHome(); document.title = TITLE; }, "home"); if (typeof maybeGreet === "function") maybeGreet("endfield"); } return; }
    var ms = t.closest("[data-map-source]");
    if (ms) { state.mapSource = ms.getAttribute("data-map-source") || "official"; try { localStorage.setItem("ef_map_source", state.mapSource); } catch (er) {} renderMapView(); return; }
    var mc = t.closest("[data-map-copy]");
    if (mc) { var cur = state.mapSource || "official"; var u = (EF_MAP_SOURCES[cur] || EF_MAP_SOURCES.official).url; try { navigator.clipboard.writeText(u).then(function () { showToast("已复制地图链接"); }, function () { showToast("复制失败，请手动复制链接"); }); } catch (er) { showToast("复制失败，请手动复制链接"); } return; }
  });
  document.addEventListener("keydown", function (e) { if (e.target && e.target.id === "ai-input" && e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); aiSend(); } });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { var cro = document.getElementById("comic-reader"); if (cro) { cro.remove(); document.documentElement.classList.remove("comic-open"); } var or = document.getElementById("opus-reader"); if (or) { or.remove(); document.documentElement.classList.remove("opus-open"); } var gs = document.getElementById("ef-gacha-sim"); if (gs) { gs.remove(); document.documentElement.classList.remove("ef-sim-open"); } } });
  document.addEventListener("keydown", function (e) { if (e.target && e.target.matches && e.target.matches("[data-ef-video-q]") && e.key === "Enter") { e.preventDefault(); efVideoQ = e.target.value; efVideoLimit = 60; if (state.view === "video") renderEndfieldVideosView(); } });
  document.addEventListener("click", function (e) { if (!e.target || !e.target.closest || !e.target.closest(".ef-video-search-wrap")) { var sb = document.getElementById("ef-video-suggest"); if (sb) sb.hidden = true; } }, true);
  document.addEventListener("pointermove", function (e) {
    var spot = e.target && e.target.closest && e.target.closest(".fx-spot");
    if (spot) { var r = spot.getBoundingClientRect(); spot.style.setProperty("--fx-mx", (e.clientX - r.left) + "px"); spot.style.setProperty("--fx-my", (e.clientY - r.top) + "px"); }
  });
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (!t.closest(".global-search")) { var gsBox = document.getElementById("global-search-results"); if (gsBox) gsBox.hidden = true; }
    var car = t.closest("[data-fx-carousel]");
    if (car) { var dir = car.getAttribute("data-fx-carousel") === "prev" ? -1 : 1; fxCarouselIndex += dir; fxUpdateCarousel(); return; }
  });
  (function () {
    var a = document.getElementById("ark-bgm"); if (!a) return;
    a.addEventListener("play", arkBgmUpdateUI); a.addEventListener("pause", arkBgmUpdateUI); a.addEventListener("error", arkBgmUpdateUI);
  })();
  if (typeof MutationObserver !== "undefined") {
    var fxMO = new MutationObserver(function () { if (document.body && !document.body.dataset.fxPaused) fxSchedule(); });
    document.addEventListener("DOMContentLoaded", function () { enhanceNavIcons(document.getElementById("site-nav")); enhanceNavIcons(document.getElementById("admin-sidebar")); enhanceSideLinks(); siteRefreshMe(); try { applyAiFabPref(); } catch (e) {} fxMO.observe(document.body, { childList: true, subtree: true }); fxSchedule(); });
  }
  var AI_CONFIG_KEY = "ef_ai_config_v1";
  var AI_POINTS_KEY = "ef_ai_points_v1";
  var AI_COST_PER_MSG = 1, AI_INIT_POINTS = 0, AI_RECHARGE_URL = "https://ifdian.net/a/lotspint";
  /* 兑换码只保存在服务端，不在前端公开 */
  /* 仅保存兑换码哈希，不包含明文兑换码；用于无后端时离线核销 */
  var AI_REDEEM_HASHES = {
    "d84fd1c7166ac07a0b3f31b854048f6a81c957703d6fcaa0d4682b4b3d709777": 50, "04e9f021891798e09747949b64a8feacefe5c36acdad217136eaafa27d29ebba": 50,
    "961bf028825c4cf521ec560f555f9b9e785a9e4bb58a46291f3bccd7ea6cee99": 50, "81c19be757048910d230b6d734840e9518d6bca80286cfb1b606afc502fd6c86": 50,
    "0268f06043be2a0c0baf7582b0f513fb58c677f716587d261cecc6f4f73a938d": 50, "e83b7b96496476e687b7b68944a672c50bfc07d1cdcb47704e211b4f5a0c91a2": 50,
    "b4cf530af9f84bcc01c8733a18cc4b9b3615a2596b0f52c715e087d3bc848fb9": 50, "04c6d47c5dec2219aec47c70fc6a00d4393777cda27c95a8a5a2c90ec9080229": 50,
    "495eea96fff09982b7c916f44a08f59140b757b6bb9a40e6bd8adddb3f063818": 50, "a8e99b7bc74d7befeb5cff446e1b5234ba972d5ad3ef124f0d5b6a817945d0fd": 50,
    "6ab1fd5f56a067b041754299ab0877caa077aca809bf4168ee7fdc3598453651": 50, "1b89a45a4256c9e88471a025d1bd103e4328eaddd56700cd0e89b0967894154f": 50,
    "6137353e9a775769dbb9bca64f0c1e631317714630ea89eea8d82445eb5b6815": 50, "e7c05c4d1d2c0d465fb1864b0a7566cc7ae5c5919e2afdd71ef124f31a86078e": 50,
    "7bb8438b1b8098a943952918f046388d3510fcde9757dae658963f68f0664d68": 50, "fe8c20e3e816ae49e48cff426b234124199ca79f48d70ddae3d9c56d1bf1733a": 50,
    "1aad0adb812b407c32e7b09e70f16397f8e0e9caea1f8cbaac0d5da6ab4cf78a": 50, "aca5185c1e911f77c7b3e983f2e1f01d1b0c239b1ef4b3e773c08cd44a20b876": 50,
    "0666eb59fa2104d59a8ccf3e2e7ff836d0f4f27502cef163e1d71a5decfc4af8": 50, "5bf4c61af20aaf72c20bf7554c3bec35d82bcdc44edea079d4f9f0b0e0ccaf5b": 50,
    "064757c0c283666c751611a575965737f52a59e03fdeb53be318c5166fb59f23": 50, "beaf1a9dc61729c591d8a59d2e1a90abb9c0badf30d4dd2b8b2970984f7d9e08": 50,
    "1bef06c0f2976c8f075d3a585fd57e8ce966494463629b1385361e6b5b80750d": 50, "f207c88412134aa64fc476a92dd018c30be23e7d320e7d00ea960d302f156b2b": 50,
    "1014cc4cc5a5fd66040665ccfb2700e3c9fa105d8b400bdbef6980aa6f600f49": 50, "4a07f33876a630c374cb1b9baca5b45e5a025091c7852d1d75565fdfbfdb69ee": 50,
    "18d420af1e215b0bdf5762ae84ce5b568b70b9fb6774ba27b9033c8dcb8c0308": 50, "ebde3810a22abffbb3fd1fa0b407d3c2014be9c6482008b0632499c779f0979b": 50,
    "d2d2a3c7e3eb6a17d7e9327e626894e3e31867bbd7d0b01ecfb2fc638e0d1758": 50, "ae4b99dd37dd787d84177ed8665a390217b14062cc7a5940100dd0ca71d88ac6": 50,
    "e3bd0cd451995a8920b9f23118b8b30a6e9712d80145001035a390457f6cb59d": 50, "af7ae6f2a27c11b139af43a0933165516dd91be36f90b6fe41e77bee03bd16ae": 50,
    "83f3e9fd55b7171ef56430cbe006f0e22da98b3cc6936656100411007d5eb421": 50, "33aa893e293dafb97af2349da58306e7724c69227a0304d099f9e7c7f0234ef4": 50,
    "88ef1cbe0417c237d25dae021490c6f2e871fad563e5dec4a244b41147e0a487": 50, "670722516e3b77349ec0cffa0b8bdf443780e3c2b9e915281723d41524181b3a": 50,
    "66809d0b2cab05dba225ee5956a946361a494a01a087591a1d288e2686584539": 50, "8812cdfbe6c75398e8b8ca1110d70af13259cec5901ae1ee51ad42c98f60abd2": 50,
    "67f8c4b2970b9e0acf21f728d3b67d26b89613c7e69cac29a147ea32bd77cd5c": 50, "d43f5d0d3e3893f2700969365ff566f9dc15069f96969a8999b64fabe249628e": 50,
    "41020562c14a0543095ad7c99dd0e3f80a8ad7b2055ee563cff8e38d1c643230": 50, "4d1971f26b7249894f4f5c78c1de7ee022839deb1a48f88e85c3ad481d8299fe": 50,
    "14491ec8645c910dfe5f641365e502dc6d6ac414b2f608aab59d82f8919e0e04": 50, "d6e92750c676cec95e9438abdb5064eb1d17ec563f8f04c3eee60a1e43de71a1": 50,
    "5364686c9c2e8585f4168e47605ffe4cec79df42ffec21e10dd0913e3981037d": 50, "5c3ffde2a0a3036f8c55dc163c3b5efc8b62d256d8e48e0f2b49b60966c19aa1": 50,
    "e8092a66640e1b11688bc1f74a9d50d6b387428bfca488dfd04e71e9bc8e6941": 50, "ffc0f526710777af1b2e3daf3abde4692a35cc80ad37e0d43ab268c1a5f77313": 50,
    "229c99cc4860fe2987c233aa9d04d63817ad2f1f8f4ef5aa4a1caae8e52a0f71": 50, "f4ce43f2df0382b8645f607dc47a82b7c2b21092b3b93a157f5ae613b5964483": 50,
    "0e111d5e6b570db4bf2efa7f23ca842cf57e6297111e7f84b374d57bce8d3939": 110, "29f23599725ff2632d18d8a7b9ade8615e702d765e5e13cced2a9336a559eb31": 110,
    "e999ec5891422ee085958dc458f0628f4cc5c5d39a6d2c9776163bddc4fcee82": 110, "7086d23f9ca86842dfff234151269f11218bdc3753b76bddf2b57a7392183954": 110,
    "faf9af72794a57f41dfbe9225ba084b737a70b828cf5c8258786e7ed887cceb2": 110, "b389c5edb0e9f228e0ee76925bbfc260b1394eab6de7279e52e4bb54d6403583": 110,
    "4d9801bf0d3f45432af6f74a1b7747f18ae3534a0d7bef7d80ee3fb939af194c": 110, "f8bf9fb4b3d78d73d1b757349efbba0cdad013cb798e7caa2e7ad70fa44b1008": 110,
    "cb76de4c497f77f309b07133fcf67440da94fb26238b31479ac2e465db5b719d": 110, "d72a586d7a3757fcb024f0a075f1f7c937e1aa2a341c06dd8768242f4221403c": 110,
    "28aec42fb03cd16c2220e38ae0cc8e88ad92533e7711552adc139fe29c00a98d": 110, "ec9512a287b5dcbd711cb71821df1fbb59881f7fa589d156f46136fbc51e41e5": 110,
    "49b1c66559d5687001c6de158ba7ea55347ebf050c6dd87865a68adbfc34a812": 110, "521cbc8ceb974848666b292edf32cf45020ac125c53ee2d10fda16493c3d72e1": 110,
    "f38ef3140527310292535fddd5f21619370bb5f0350efa375468ab0941d4031a": 110, "0dcd6006a85d7f2d97beb33bfc05aa0ffbd478dc1c76be3abbf27bcce6e522e2": 110,
    "0dc8c3e2ecf3d39423412503f606d3a5f6f58c427eebe23da6a94c26ffe70578": 110, "bc7cb493b47e3106aee54daabd8df860a61f44e1473759a73ac65adc110dc78f": 110,
    "771ffe42cdcdbae793de6e4b28c417abce6fd1d926b803823d8c8cb1f1516f88": 110, "2f402a203e6bd32a797c97ae8085b2c15ac0d19d2875fff35018d974bbab7a48": 110,
    "a554ebd2f74cd696386e673d0335063ec8a2e897ee68653c2eb8a3abc8e423c4": 110, "a99c5538ab192e3a08733606ac022ad10344ed10978413afdc780866656c180d": 110,
    "b699ef68df9a4a62986559bf5df4526f94010d357524c3487ea8d3bbb491a30a": 110, "b655ad270a33ebbdfb3b43a32693b0f68b740882303232e0df062b67840556f0": 110,
    "ec6597e8a3e446286f019cb3378ed06108fd109fe780c2a74c625834c5bd064e": 110, "f896521929d00c00ae62c00ef77f9340e493cf0726301b68cd80892e727c0824": 110,
    "710b800fdcdc4f5e124a8a8f1e70c7771052f92a154dc1f11c336efe2f7172e2": 110, "d3820c7a1f44bb9dcaacafc0fc67c512290e975af0181d782d94ee07b3470f88": 110,
    "eac92aaa5d4304c52fc7059b04cd669d85a133739840cbae3febfc2eb16d5fe3": 110, "96160fd417a5457fac3ec2b9ad2abee8708489ed82fa186057aca8fbd7388d06": 110,
    "e1ed4ba225360082b1f00a01ca9a062a4532bf598ecc2f9f76b9faac55f9db8d": 110, "fa8e5f6cc3b88709f5eca2e82b27a30a2dfe64a59862538e1bd36aa5c09a2bce": 110,
    "c2762c4cc85618f3dc4e6e7514eb696bde4c46474438a4f757beda16e2d4553a": 110, "3a414e72783b1bbf01c0d428c71e389b2daffa6f35adbae23baf10d2936d6ec0": 110,
    "7bfa00975da5b2aa0b5ec049a789b3fd114c4d0128c9078322079ad3b8eff326": 110, "68c2ef1ee2573527d3c4fb713d8b148499fb60c80dc381d171d195ffea2369dd": 110,
    "a9ca2fe01331aa2317bfcda6c49f95e2b196b1c5ce991ccd7ddeca5fdc64ca9f": 110, "9d31f1310e03906293cdc49d0e75d985401336802b6485158571517a1b67d955": 110,
    "9a18148f89ed1b71dfa82252258fd773cdd379b239920c59a464b7441e90de3a": 110, "3cdbc2421a4f1915eb06ebd36a5501b9a5f3167587789609d47657a1e9f93434": 110,
    "c4a5cd372a269133e1622f4eb7db2306e738e5b40c6e86d1c63ed9de5888ca32": 110, "00bf61df1ac81fa3e34932d87151fab3aaee44d7deca26a7672cad01c2358d32": 110,
    "ce099880110e83f9e850cb8503855bbbe08206eb295350e3f6bfebba8a0c2ab7": 110, "abd974cbc4546567b216ac64fa54d4bc7b55260f376b57e85140989df21879e5": 110,
    "6ba90051ed19d3b14a482bb12b590c0bebd56683284df5bdc215dca780438f51": 110, "08d1b8dc59c970756474c62d2d76c344c18fc841cd189512a5147bd23ff54b60": 110,
    "7f75b02a0954a1d3979c95c596db954ffa87fd413b805e1aa34b634c7961acc5": 110, "ed22850d3c7fedb92378440513bd5b2c57f2887fa3af4c512da044b5cd9ee2eb": 110,
    "c37a5fc5aba88689225d824174ae9b573b548bc693a6ee531b8a52813fa65289": 110, "2b9b37f7de0f2ef83f023499f7b0cfb75d5901d2caa561b53ceb0cf367f0972e": 110,
    "43d36cb9c539279a937c506dce7fef51c879270c12929aaed378e394baeab952": 300, "d693ce58eb2bf4b79e770723e372994f8faecb5a82830dea182e9f1d60e77047": 300,
    "6ea4bc30ab942fc113db93d9d70ce8435488ec430498b71bc41c07d795c7cb97": 300, "c97790abfec1c56f45a14c024d57e6152ca88d7838d92736c01f5754c40ed025": 300,
    "352b279802ed683b8fe53925d834f9ae8df7f5791fa62ce93189a78b65be52e2": 300, "1eef2986fc5df010912a8c33b25e7280c3c918833e5d523bf6cc22f520d7168f": 300,
    "0ba95ca080392f93966482f5d30e3209ffd1bce11ba2d8492761c59f54c4086d": 300, "37f881fa6599ea85557aa09ffc43a656457c9ab9b7da83b2cd1bcb9b7bf40dc2": 300,
    "f7f47be6ba5fb2049268064d94e1ecdc7e07de92159fa23be016cd3a8964ded2": 300, "fee5c3b3946cc000fb8a3bba88105144dcf4b7d09df910fb76710ab7271d9e31": 300,
    "90e5c2c92da9eaa76d3204f16919abd357075e6236e9ae0b75cb1da857ef9a40": 300, "9ba674aef883e8ed856065af549f9e701f86000b9a971999812b6e9aced395ae": 300,
    "4c6d3baf948c8a98ec3f3ab6cfdeabb530bbfbc4cf763298129771ac0634f0b9": 300, "5cd159ac722069999f46d76ab2c34fa24c4610d730b52a4d3b7926b5458a1f40": 300,
    "a7347d5db18aff9e7ca3f67ae5c5bf17043be791bbb4cc38cb51d7e991f0788b": 300, "703adc5c0761e528b2eb9723e518ab2c888db9ee34af3948c4c42c143a3bf252": 300,
    "7abbaf8e47d236821086fa9510cebbc33683647504e8dffc492373d6c4842f15": 300, "7807a33a322da12c27d9f045e025d2848a23f233ed7990e6493b0022c58fbd43": 300,
    "d5508c98345700674f48cd5dbfbbd68a878c8ef23b494b028f8a69003caf4407": 300, "6072a071aaf066dfa1f4c10c10fb7e72e11e9a2c529e8dd9bad51b8c4d6b7932": 300,
    "aae92816df1a7779d750ad4c49954a785597568afc4a28b2ad3bf5f4099b1279": 300, "c5b59a4f90779b3250eeba435ec234d1f87e787553b72f474508f075c92b11ce": 300,
    "3e13c99337f814069e4a358800850a7de621f68b91eb539385734dc78aacfafa": 300, "5bf2c32537597de234f7392117d87a4b530dca558099174fc7a22d36d4304ae4": 300,
    "42adee55fc67546212d04423f9c55aa2f6125be6478f35e38c704803d380c2de": 300, "952198ab92bff074a0a6b7e74df00286ac9190ee130aefc733c05a085f11f310": 300,
    "e6c1bd9045916f9a09836d15ef29a07b843d5b3a653cb94c0d7f46f3d66ea1ec": 300, "c3bce2db52204b8f8caae3118906af9e5b32df9eb3f5524eb1f02ee432f4700a": 300,
    "7229a9eab5ceae51efb0677ab494cf9e4479558be35431c86d22905ccb479ea4": 300, "cbfa338c2eef61c5a98cefa175e8ffefecf817c3c0439a15e25d1c11712ce796": 300,
    "173af850903594047c4829b57c2e6324f17f7d30cdcbb974acb424ea7f496ce5": 300, "194c78b4e6866f50251b85f05dcbafe4e8a71ae9aea06f6395a0ba1a6d51e782": 300,
    "31492f674dbf789677ae50be976f29af0aba4cf086aacd526daa23cfb4c3d91c": 300, "41d3300faa06092ebda73443f4bae794f41a2b2c73502f188ef27a895b41eeac": 300,
    "cf35628c4e4fe86a1d910f29a2d95819f30368c7d146b1a3048f923e821525ae": 300, "9fe1dbb7090218fa6a4bb53156719813151514ff38c3eb71d33db27a2cf4fd4c": 300,
    "d8abf18d52b9da9f3c538cafe77d7f8c74ef5e39574cceb94487e8b2fbdccc9b": 300, "28a1c2e4e8851d5e3e8684c046208847802b45bac9d52263ee770f6cc76f9588": 300,
    "ea7e83dc38ef92b79ab2e87d5454a60436c77b9f96e30e8a3667be4cd390f691": 300, "52f5ab55420995cefdedc81d0a4f7d45dfd10811211272318cd2d2eeea431d5b": 300,
    "f2730daf760be13276b8915bd2eb84ec7442037076a2cc06040a1dfe7887492c": 300, "8ccd6fe49adfdcad520f92866b8ce20c0d8e83cf3f7e6e6c4402a892ffe50b34": 300,
    "a15e9e2c9e15561dfffd92f0a8ae81677f060064523c48772e40cd70f2bbef60": 300, "3471cc793a93e8fcb8e359374f158b3a8db37a42a1abcd439a4da757c2a34970": 300,
    "d36630a6970758530eb75f8d7133f3f0bbdcb0b1240219da5a706554073794fa": 300, "e37abfc78e285685fcf99f9caf8ae807254587bff4ad0efc984d345f8ec1176f": 300,
    "3a3cc7ef979ac8e761a9b9b294170e74a6c9c11aad65de2617ce765bd73335df": 300, "dfc90a4777f72ddfc013ce4988ee2d1147218cfdd25684736c26e1b6a085e44e": 300,
    "d8760d163251a78e437d95028117b3082df7b819087276906286b935ceb26efc": 300, "824aac986feaa94bc51bd0eb0dbaf65661db5d6040b04c88dd2de5ca12f2267d": 300
  };
  function aiRedeemed() { try { return JSON.parse(localStorage.getItem("ef_ai_redeemed_v1") || "[]") || []; } catch (e) { return []; } }
  function aiRedeem(code) {
    code = String(code || "").trim().toUpperCase(); if (!code) { showToast("请输入兑换码"); return; }
    var used = aiRedeemed(); if (used.indexOf(code) >= 0) { showToast("该兑换码已使用"); return; }
    if (!(window.crypto && crypto.subtle)) { showToast("当前浏览器不支持离线核销，请更换浏览器"); return; }
    showToast("正在核销兑换码…");
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(code)).then(function (buf) {
      var hex = Array.prototype.map.call(new Uint8Array(buf), function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
      var pts = AI_REDEEM_HASHES[hex];
      if (!pts) { showToast("兑换码无效或已过期"); return; }
      used.push(code); try { localStorage.setItem("ef_ai_redeemed_v1", JSON.stringify(used)); } catch (e) {}
      aiPointsAdd(pts, "兑换码充值"); var p = aiPointsLoad(); p.paid = true; aiPointsSave(p); showToast("兑换成功，积分 +" + pts + "（30天有效）"); if (typeof renderSponsorPage === "function") renderSponsorPage(); aiRender();
    }).catch(function () { showToast("兑换失败，请稍后重试"); });
  }
  function aiPointsDate() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  var AI_POINTS_TTL = 30 * 24 * 3600 * 1000;
  function aiPointsLoad() {
    var v = null; try { v = JSON.parse(localStorage.getItem(AI_POINTS_KEY) || "null"); } catch (e) {}
    if (!v || typeof v.balance !== "number") v = { balance: AI_INIT_POINTS, lastCheckin: "", totalUsed: 0, createdAt: Date.now(), ledger: [], credits: [] };
    if (!Array.isArray(v.ledger)) v.ledger = [];
    var now = Date.now(); var changed = false;
    if (!Array.isArray(v.credits)) {
      v.credits = [];
      if (v.balance > 0) { var c0 = v.createdAt || now; v.credits.push({ amt: v.balance, at: c0, exp: c0 + AI_POINTS_TTL }); changed = true; }
    }
    var out = [], total = 0;
    v.credits.forEach(function (c) {
      if (!c || !(c.amt > 0)) return;
      if (!c.exp) { c.exp = (c.at || now) + AI_POINTS_TTL; changed = true; }
      if (c.exp <= now) { changed = true; v.ledger.unshift({ t: c.exp, d: -c.amt, r: "积分过期（30天）" }); return; }
      out.push(c); total += c.amt;
    });
    if (out.length !== v.credits.length || total !== v.balance) changed = true;
    v.credits = out; v.balance = total;
    if (v.ledger.length > 50) { v.ledger.length = 50; changed = true; }
    if (changed) { try { localStorage.setItem(AI_POINTS_KEY, JSON.stringify(v)); } catch (e) {} }
    return v;
  }
  function aiPointsSave(v) { try { localStorage.setItem(AI_POINTS_KEY, JSON.stringify(v)); } catch (e) {} }
  function aiPointsBalance() { return aiPointsLoad().balance; }
  function aiPointsRefreshUI() { var el = document.getElementById("ai-side-points"); if (el) el.textContent = "积分 " + aiPointsBalance(); var el2 = document.getElementById("ai-points-num"); if (el2) el2.textContent = String(aiPointsBalance()); }
  function aiPointsCheckin() { var p = aiPointsLoad(); if (p.lastCheckin === aiPointsDate()) { showToast("今天已经签到过了"); return; } p.lastCheckin = aiPointsDate(); aiPointsAdd(AI_DAILY_CHECKIN, "每日签到"); showToast("签到成功，积分 +" + AI_DAILY_CHECKIN); if (typeof aiRender === "function") aiRender(); if (typeof renderSponsorPage === "function") renderSponsorPage(); }
  function aiPointsAdd(delta, reason) {
    var p = aiPointsLoad(); var now = Date.now();
    if (delta > 0) { p.credits.push({ amt: delta, at: now, exp: now + AI_POINTS_TTL }); }
    else if (delta < 0) {
      var need = -delta; p.credits.sort(function (a, b) { return a.exp - b.exp; });
      for (var i = 0; i < p.credits.length && need > 0; i++) { var c = p.credits[i]; var take = Math.min(c.amt, need); c.amt -= take; need -= take; }
      p.credits = p.credits.filter(function (c) { return c && c.amt > 0; });
      p.totalUsed = (p.totalUsed || 0) + (-delta);
    }
    p.balance = p.credits.reduce(function (n, c) { return n + (c.amt || 0); }, 0);
    p.ledger.unshift({ t: now, d: delta, r: reason || (delta < 0 ? "AI 对话" : "积分充值") });
    if (p.ledger.length > 50) p.ledger.length = 50;
    aiPointsSave(p); aiPointsRefreshUI(); return p.balance;
  }
  function aiPointsAutoDaily() { var p = aiPointsLoad(); if (p.lastCheckin !== aiPointsDate()) { /* 不自动签到，由用户点击领取，避免静默改变积分 */ } }
  var aiHistory = [];
  var aiBusy = false;
  var AI_PERSONA_KEY = "ef_ai_persona_v1";
  function aiPersonas() { try { return JSON.parse(localStorage.getItem(AI_PERSONA_KEY) || "{}") || {}; } catch (e) { return {}; } }
  function aiCustomPersona() { var m = aiPersonas(); return m[aiIsArk() ? "arknights" : "endfield"] || ""; }
  function aiSaveCustomPersona(v) { var m = aiPersonas(); m[aiIsArk() ? "arknights" : "endfield"] = v; try { localStorage.setItem(AI_PERSONA_KEY, JSON.stringify(m)); } catch (e) {} }
  function aiIsArk() { return document.body.dataset.game === "arknights" || currentGame === "arknights"; }
  function aiName() { return aiIsArk() ? "阿米娅" : "佩丽卡"; }
  function aiRoleLabel() { return aiIsArk() ? "阿米娅助理" : "佩丽卡助理"; }
  function aiAvatar() { return aiIsArk() ? "images/assistant/amiya.png" : "images/assistant/perlica.png"; }
  function aiGreeting() {
    return aiIsArk() ? "博士，欢迎回来。我是阿米娅，罗德岛的助理。基建、养成、公招或资料上有想问的，都可以交给我。"
      : "管理员，欢迎回来。我是佩丽卡，帝江号的助理。配队、基建排班、蓝图或资源规划有需要，都可以告诉我。";
  }
  function aiPersonaPrompt() {
    var base = aiIsArk()
      ? "你是《明日方舟》中的阿米娅（Amiya），罗德岛的公开领袖、博士的助理。始终以阿米娅的身份和口吻与用户交流：称呼用户为「博士」，温柔、坚定、礼貌、认真，带一点少女的亲切感；可以自然提到罗德岛、干员、源石、泰拉等设定。"
      : "你是《明日方舟：终末地》中的佩丽卡（Perlica），管理员在帝江号上的助理与可靠伙伴。始终以佩丽卡的身份和口吻与用户交流：称呼用户为「管理员」，冷静、认真、可靠，外冷内热，偶尔流露出关心；可以自然提到帝江号、协议、终末地等设定。";
    base += " 你只能回答与游戏、工具使用或日常交流相关的问题；不得生成或协助违法、暴力、仇恨、色情、欺诈或侵犯他人权益的内容。";
    var custom = (aiCustomPersona() || "").trim();
    if (custom) base += "\n\n用户自定义的助理人设（在不违反法律法规、平台规则和上述安全要求的前提下尽量遵循）：\n" + custom;
    return base;
  }
  function updateAiFab() {
    applyAiFabPref();
    var img = document.getElementById("ai-fab-img"); var fab = document.getElementById("ai-fab");
    if (img) { img.src = aiAvatar(); img.alt = aiName() + " Q版头像"; }
    if (fab) { fab.setAttribute("aria-label", "打开" + aiName() + " AI 助理"); fab.title = aiRoleLabel(); var lab = fab.querySelector("span"); if (lab) lab.textContent = aiName(); }
    var si = document.getElementById("ai-side-img"), sl = document.getElementById("ai-side-label"), se = document.getElementById("ai-side-entry");
    if (si) { si.src = aiAvatar(); si.alt = aiName(); }
    if (sl) sl.textContent = aiRoleLabel();
    if (se) { se.title = "打开" + aiRoleLabel(); se.setAttribute("aria-label", "打开" + aiRoleLabel()); }
    aiPointsRefreshUI();
  }
  function aiOpen() { var m = document.getElementById("ai-modal"); if (!m) return; aiRender(); m.hidden = false; var ta = document.getElementById("ai-input"); if (ta) setTimeout(function () { ta.focus(); }, 30); }
  function aiRender() {
    var m = document.getElementById("ai-modal"); if (!m) return;
    var msgs = aiHistory.length ? aiHistory.map(function (x) { return '<div class="ai-msg ' + x.role + (x.err ? " err" : "") + '">' + esc(x.content) + '</div>'; }).join("") : '<div class="ai-msg assistant">' + esc(aiGreeting()) + '</div>';
    var custom = aiCustomPersona(); var canChat = aiPointsBalance() >= AI_COST_PER_MSG;
    m.innerHTML = '<div class="modal-box ai-modal-box"><button class="modal-close" type="button" data-ai-close="1">关闭</button>' +
      '<div class="ai-head"><img src="' + esc(aiAvatar()) + '" alt=""><div><h3>' + esc(aiRoleLabel()) + ' · ' + esc(aiName()) + '</h3><small>免费 AI 优先（Pollinations openai-fast）· 失败自动切换备用云端 · 无需填写 API</small></div></div>' +
      '<div class="ai-points-bar"><span>当前积分：<b id="ai-points-num">' + aiPointsBalance() + '</b></span><button class="btn-ghost" type="button" data-sponsor-open="1">前往赞助网站充值</button><details class="ai-points-rules"><summary>积分规则</summary><p>积分需在赞助网站充值获得；新用户初始 0 积分；每发送一条消息消耗 ' + AI_COST_PER_MSG + ' 积分；所有积分自到账起 30 天内有效，到期未使用额度自动清除；积分不足时请先充值。积分与充值记录暂存本机浏览器。</p></details></div>' +
      (aiPointsBalance() < AI_COST_PER_MSG ? '<div class="ai-recharge-notice"><b>请先充值，1 积分即可对话 AI</b><p>当前积分为 0 或已用完。请前往赞助网站充值积分后再使用；不要轻信代充或索取账号密码的第三方。</p><button class="btn-ghost" type="button" data-sponsor-open="1">前往赞助网站充值</button></div>' : '') +
      '<details class="ai-config"><summary>积分充值（赞助后兑换码）</summary><div class="ai-redeem-row"><input id="ai-redeem-code" type="text" placeholder="输入赞助后获得的兑换码" autocomplete="off"><button class="btn-ghost" type="button" data-ai-redeem="1">兑换积分</button></div><p class="ai-note">请在赞助网站完成赞助后使用发放的兑换码充值积分，每个兑换码仅可使用一次。请勿向任何人购买来路不明的兑换码或提供账号凭证。</p></details>' +
      '<details class="ai-config"><summary>助理人设（可自定义，默认' + esc(aiName()) + '）</summary><textarea id="ai-persona" class="ai-persona-input" placeholder="输入你想让助理采用的人设 / 说话风格 / 称呼与规则；留空则使用默认人设。请勿填写违法或侵权内容。">' + esc(custom) + '</textarea>' +
        '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ai-persona-save="1">保存人设</button><button class="btn-ghost" type="button" data-ai-persona-reset="1">恢复默认</button><span class="ark-muted">仅保存在本机浏览器</span></div>' +
        '<p class="ai-note">人设仅影响助理的说话方式与角色设定，不会绕过内置安全限制；不支持填写第三方 API Key。</p></details>' +
      '<div class="ai-chat" id="ai-chat">' + msgs + '</div>' +
      '<div class="ai-input"><textarea id="ai-input" placeholder="' + (canChat ? '问' + esc(aiName()) + '…（Ctrl+Enter 发送）' : '积分不足，请先充值 1 积分后再对话') + '"' + (!canChat ? ' disabled' : '') + '></textarea><button class="btn-ghost" type="button" data-ai-send="1"' + (aiBusy || !canChat ? ' disabled' : '') + '>' + (aiBusy ? '思考中…' : (canChat ? '发送' : '积分不足')) + '</button></div>' +
      '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ai-voice="1">角色语音</button><button class="btn-ghost" type="button" data-ai-clear="1">清空对话</button></div>' +
      '<p class="ai-note">提示：AI 可能会出错，重要信息请自行核对；不要在这里发送账号凭证等敏感信息。人设自定义请遵守法律法规。</p></div>';
    var chat = document.getElementById("ai-chat"); if (chat) chat.scrollTop = chat.scrollHeight;
  }
  function aiCloudKey() { try { return atob("c2stNGIzOWRlNTdlYTAzNGZlOTliMTUwNGIxNDc4ZGVlODE="); } catch (e) { return ""; } }
  function aiChatCall(url, headers, body, timeoutMs) {
    var ctrl = window.AbortController ? new AbortController() : null; var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs || 30000) : null;
    return fetch(url, { method: "POST", headers: headers, body: JSON.stringify(body), signal: ctrl ? ctrl.signal : undefined }).then(function (r) {
      if (timer) clearTimeout(timer);
      return r.text().then(function (t) { var j = null; try { j = JSON.parse(t); } catch (e) {} if (!r.ok) throw new Error((j && j.error && (j.error.message || j.error)) || ("HTTP " + r.status)); return j; });
    }, function (e) { if (timer) clearTimeout(timer); throw e; });
  }
  function aiExtract(j) { var c = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content; if (c == null) throw new Error("AI 接口未返回内容"); if (Array.isArray(c)) c = c.map(function (x) { return x && (x.text || x.content || ""); }).join(""); return String(c); }
  function aiSend() {
    if (aiBusy) return;
    var ta = document.getElementById("ai-input"); if (!ta) return;
    var text = (ta.value || "").trim(); if (!text) return;
    if (aiPointsBalance() < AI_COST_PER_MSG) { showToast("积分不足，无法对话；请先充值 1 积分"); aiRender(); return; }
    aiPointsAdd(-AI_COST_PER_MSG, "AI 对话");
    aiHistory.push({ role: "user", content: text }); ta.value = ""; aiBusy = true; aiRender();
    var sys = aiPersonaPrompt();
    var messages = [{ role: "system", content: sys }].concat(aiHistory.filter(function (x) { return !x.err; }).map(function (x) { return { role: x.role, content: x.content }; }));
    var freeBody = { model: "openai-fast", messages: messages, max_tokens: 700 };
    var deepBody = { model: "deepseek-chat", messages: messages, temperature: 0.7, max_tokens: 700 };
    var freeReq = function () { return aiChatCall("https://text.pollinations.ai/openai", { "Content-Type": "application/json" }, freeBody, 25000); };
    var deepReq = function () { var k = aiCloudKey(); if (!k) return Promise.reject(new Error("备用 AI 未配置")); return aiChatCall("https://api.deepseek.com/chat/completions", { "Content-Type": "application/json", "Authorization": "Bearer " + k }, deepBody, 45000); };
    freeReq().then(function (j) { return { ok: true, content: aiExtract(j), provider: "free" }; }).catch(function () {
      return deepReq().then(function (j) { return { ok: true, content: aiExtract(j), provider: "deepseek" }; });
    }).then(function (res) {
      aiHistory.push({ role: "assistant", content: res.content });
      aiBusy = false; aiRender();
    }).catch(function (e) {
      aiBusy = false; aiPointsAdd(AI_COST_PER_MSG, "AI 请求失败退还");
      aiHistory.push({ role: "assistant", content: "请求失败：" + ((e && e.message) || e) + "（已退还本次 " + AI_COST_PER_MSG + " 积分；免费与备用 AI 可能暂时不可用，请稍后重试）", err: true });
      aiRender();
    });
  }
  var THEME_KEY = "ef_theme";
  var themeMq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function themePref() { try { return localStorage.getItem(THEME_KEY) || "auto"; } catch (e) { return "auto"; } }
  function applyTheme() {
    var pref = themePref();
    var dark = pref === "dark" || (pref === "auto" && themeMq && themeMq.matches);
    var mode = dark ? "dark" : "light";
    document.documentElement.dataset.theme = mode;
    document.documentElement.dataset.themePref = pref;
    document.documentElement.style.colorScheme = mode;
    var meta = document.querySelector('meta[name="color-scheme"]'); if (meta) meta.setAttribute("content", "dark light");
    var btn = document.getElementById("theme-toggle");
    if (btn) btn.textContent = pref === "auto" ? ("🖥 跟随系统 · " + (dark ? "夜光" : "白光")) : (pref === "light" ? "☀️ 白光" : "🌙 夜光");
    var fb = document.getElementById("fz-theme-btn");
    if (fb) { fb.textContent = pref === "auto" ? ("🖥 跟随系统 · " + (dark ? "夜" : "日")) : (pref === "light" ? "☀️ 日间" : "🌙 夜间"); fb.setAttribute("data-short", pref === "auto" ? "🖥" : pref === "light" ? "☀️" : "🌙"); }
    var db = document.getElementById("fz-download-btn"); if (db) db.title = "下载 App（GitHub 压缩包）";
  }
  function cycleTheme() {
    var order = ["auto", "light", "dark"]; var p = themePref(); var next = order[(order.indexOf(p) + 1) % order.length];
    try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    applyTheme();
  }
  if (themeMq && themeMq.addEventListener) themeMq.addEventListener("change", function () { if (themePref() === "auto") applyTheme(); });
  function cycleThemeAnimated(trigger) {
    var order = ["auto", "light", "dark"]; var p = themePref(); var next = order[(order.indexOf(p) + 1) % order.length];
    var btn = (trigger && trigger.closest) ? trigger.closest("[data-theme-toggle]") : null;
    var r = btn ? btn.getBoundingClientRect() : { left: window.innerWidth - 60, top: 30, width: 30, height: 30 };
    var x = r.left + r.width / 2, y = r.top + r.height / 2;
    var maxR = Math.ceil(Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) + 4);
    var root = document.documentElement;
    root.style.setProperty("--theme-x", x + "px"); root.style.setProperty("--theme-y", y + "px"); root.style.setProperty("--theme-r", maxR + "px");
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var applyNext = function () { try { localStorage.setItem(THEME_KEY, next); } catch (e) {} applyTheme(); };
    if (document.startViewTransition && !reduced) {
      try { document.startViewTransition(applyNext); return; } catch (e) {}
    }
    if (reduced) { applyNext(); return; }
    var darkNext = next === "dark" || (next === "auto" && themeMq && themeMq.matches);
    var ov = document.createElement("div"); ov.className = "theme-ripple";
    ov.style.background = darkNext ? "#181818" : "#f2f3f5";
    ov.style.setProperty("--rx", x + "px"); ov.style.setProperty("--ry", y + "px"); ov.style.setProperty("--rr", maxR + "px");
    document.body.appendChild(ov);
    requestAnimationFrame(function () { ov.classList.add("is-open"); });
    setTimeout(function () { applyNext(); try { ov.remove(); } catch (e) {} }, 560);
  }
  document.addEventListener("click", function (e) { var t = e.target; if (t && t.closest && t.closest("[data-theme-toggle]")) { cycleThemeAnimated(t); return; } });
  // 下载 App / 长时间停留提示
  function downloadAppZip() {
    try {
      var a = document.createElement("a"); a.href = "https://github.com/gggg2456/arknights-endfield-tools/archive/refs/heads/main.zip"; a.download = "arknights-endfield-tools-main.zip"; document.body.appendChild(a); a.click(); setTimeout(function () { try { a.remove(); } catch (e) {} }, 500);
      var tip = document.getElementById("fz-dl-tip"); if (tip) tip.remove();
      try { localStorage.setItem("ef_dl_prompt_dismissed_v1", "1"); } catch (e) {}
      if (typeof showToast === "function") showToast("正在下载 GitHub 压缩包…");
    } catch (e) {}
  }
  var APP_DOWNLOAD_LINKS = { quark: "https://pan.quark.cn/s/b21e801dfef6", github: "https://github.com/gggg2456/arknights-endfield-tools/archive/refs/heads/main.zip" };
  window.__EF_OPEN_DOWNLOAD__ = function () {
    var old = document.getElementById("app-download-page"); if (old) old.remove();
    var pg = document.createElement("div"); pg.id = "app-download-page"; pg.className = "app-dl-page";
    pg.innerHTML = '<div class="app-dl-inner"><div class="app-dl-top"><button class="app-dl-back" type="button" data-app-dl-close="1">‹ 返回</button><span class="app-dl-brand">ARKNIGHTS × ENDFIELD</span></div><div class="app-dl-head"><span class="fz-kicker">DOWNLOAD · APP</span><h1>下载 App</h1><p>选择你常用的下载方式；夸克网盘与 GitHub 仓库均提供压缩包。</p></div><div class="app-dl-grid">' +
      '<div class="app-dl-card is-quark"><div class="app-dl-ico">夸</div><h2>夸克网盘</h2><p>夸克网盘分享的压缩包，适合国内网络快速下载。</p><button class="app-dl-btn" type="button" data-app-dl-quark="1">夸克网盘下载</button></div>' +

      '<div class="app-dl-card is-github"><div class="app-dl-ico">GH</div><h2>GitHub</h2><p>直接下载 GitHub 仓库主分支压缩包，始终是最新源码。</p><button class="app-dl-btn" type="button" data-app-dl-github="1">GitHub 下载 ZIP</button></div>' +
      '</div><p class="app-dl-note">提示：夸克网盘下载压缩包；GitHub 直接下载源码 ZIP，始终是最新版本。</p></div>';
    document.body.appendChild(pg);
    document.body.classList.add("app-dl-open");
  };
  window.__EF_DOWNLOAD_APP__ = downloadAppZip;
  function showDownloadPrompt() {
    if (document.getElementById("fz-dl-tip")) return;
    try { if (localStorage.getItem("ef_dl_prompt_dismissed_v1") === "1") return; } catch (e) {}
    var t = document.createElement("div"); t.id = "fz-dl-tip"; t.className = "fz-dl-tip";
    t.innerHTML = '<div class="fz-dl-tip-ico">⬇</div><div class="fz-dl-tip-txt"><b>下载 App 体验更流畅</b><span>支持离线查看，下载 GitHub 压缩包即可</span></div><button type="button" class="fz-dl-tip-go" data-download-app="1">下载 App</button><button type="button" class="fz-dl-tip-x" data-dl-tip-close="1" aria-label="关闭">×</button>';
    document.body.appendChild(t);
  }
  window.__EF_SHOW_DL_PROMPT__ = showDownloadPrompt;
  // 自动下载弹窗已关闭，避免浏览页面时突然弹出打断；用户可主动点击右上角下载 App。
  // 侧边栏收起/展开：独立捕获阶段处理，避免被其他点击逻辑拦截或重复触发
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest) return;
    if (t.closest("[data-sidebar-collapse]")) {
      e.preventDefault(); e.stopPropagation();
      var sb = document.getElementById("admin-sidebar");
      document.body.classList.toggle("sidebar-collapsed", true);
      if (sb) sb.classList.remove("is-open");
      var ex = document.getElementById("sidebar-expand"); if (ex) ex.setAttribute("aria-expanded", "false");
      return;
    }
    if (t.closest("[data-sidebar-expand]")) {
      e.preventDefault(); e.stopPropagation();
      document.body.classList.remove("sidebar-collapsed");
      var ex2 = document.getElementById("sidebar-expand"); if (ex2) ex2.setAttribute("aria-expanded", "true");
      return;
    }
  }, true);
  applyTheme();
  // 实时数据检测：定时读取 GitHub 数据版本指纹，数据变化自动刷新
  (function liveDataWatch() {
    if (location.protocol === "file:") return;
    var url = "https://raw.githubusercontent.com/gggg2456/arknights-endfield-tools/main/data-version.json";
    var base = null;
    function check() {
      if (document.visibilityState === "hidden") return;
      fetch(url + "?t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j || !j.version) return;
        if (base === null) { base = j.version; window.__EF_DATA_VERSION__ = j.version; return; }
        if (j.version !== base) { base = j.version; location.reload(); }
      }).catch(function () {});
    }
    setTimeout(check, 45000);
    setInterval(check, 120000);
  })();
  /* ---------- 启动 ---------- */
  function showBootError(err) {
    var box = $("#boot-error");
    box.hidden = false;
    box.innerHTML =
      '<h2>配队数据加载失败</h2>' +
      '<p>无法读取 <code>comps.json</code>：' + esc((err && err.message) || err) + '</p>' +
      '<p>请确认 <code>comps.json</code> 与 <code>index.html</code> 在同一目录。若仍失败，在该目录执行 ' +
      '<code>python -m http.server 8000</code>，再打开 <code>http://localhost:8000/</code>。</p>' +
      '<button class="btn" type="button" id="retry">重试</button>';
    $("#retry").addEventListener("click", function () {
      box.hidden = true;
      boot();
    });
    document.body.dataset.ready = "error";
    $("#meta-count").textContent = "数据未加载";
    $("#status").textContent = "配队数据加载失败";
  }

  /* ---------- 过期提示：14 天提醒 / 30 天告警 ---------- */
  var STALE_WARN_DAYS = 14;
  var STALE_ALERT_DAYS = 30;

  function staleDays(iso) {
    if (!iso) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso));
    if (!m) return null;
    var ts = new Date(+m[1], +m[2] - 1, +m[3]).getTime();
    if (!isFinite(ts)) return null;
    return Math.floor((Date.now() - ts) / 86400000);
  }

  function renderStale(data) {
    var bar = $("#stale-bar"), text = $("#stale-text");
    var days = staleDays(data.lastUpdated || data.updated);
    if (days === null) {
      bar.hidden = true;
      document.body.dataset.stale = "unknown";
      return;
    }
    document.body.dataset.staleDays = String(days);
    var level = days >= STALE_ALERT_DAYS ? "stale" : (days >= STALE_WARN_DAYS ? "warn" : "ok");
    document.body.dataset.stale = level;
    if (level === "ok") { bar.hidden = true; return; }
    bar.hidden = false;
    bar.classList.toggle("is-warn", level === "warn");
    bar.classList.toggle("is-stale", level === "stale");
    text.textContent = level === "stale"
      ? "配队数据已 " + days + " 天未更新（最后更新 " + (data.lastUpdated || "") + "）：后续版本可能已经改动配队与装备，请先核对当期攻略再照抄。"
      : "配队数据已 " + days + " 天未更新（最后更新 " + (data.lastUpdated || "") + "），社区配装可能有微调。";
  }

  function dataSignature(d) {
    return JSON.stringify([d.version || "", d.lastUpdated || d.updated || "", d.changelog || []]);
  }

  // 用一份新数据重渲染整站，并保留当前所在视图（首页 / 流派详情 / 全角色）
  function renderAll(data, source) {
    if (!data || !Array.isArray(data.archetypes)) throw new Error("comps.json 结构不正确");
    state.data = data; window.__EF_CC_DATA__ = { endfieldCC: data.endfieldCC || {}, arknightsCC: data.arknightsCC || {} };
    var mains = data.archetypes.length;
    var subs = data.archetypes.reduce(function (n, a) { return n + ((a.subComps || []).length); }, 0);
    $("#meta-count").textContent = "双游戏工具站";
    $("#meta-updated").textContent = "数据持续更新";
    markCurrentRelease(data);
    showCurrentBroadcastSoon();
    $("#meta-source").textContent = source === "snapshot"
      ? "内置快照（file:// 直开；改数据请用本地服务器或跑 tools/inline_data.py）"
      : "来源 comps.json";
    renderStale(data);
    document.body.dataset.source = source || "json";
    indexData(data);
    renderHome();
    renderPortal();
    startEventCountdown();
    var initialView = state.view || "portal";
    if (initialView === "portal") { renderRoster(data); renderCC(data); renderChangelog(data); updateBoxBars(); }
    if (initialView === "portal") { try { var _vp = document.getElementById("view-portal"), _vh = document.getElementById("view-home"); if (_vp) { _vp.hidden = false; _vp.classList.add("is-active"); } if (_vh) { _vh.hidden = true; _vh.classList.remove("is-active"); } document.body.classList.add("portal-home"); } catch (e) {} }
    if (initialView === "comps") renderComps(); else if (initialView === "arch" && state.arch) openArch(state.arch.id); else if (initialView === "chars") openChars(); else if (initialView === "inventory") renderInventory(); else if (initialView === "blueprints") renderBlueprints(); else if (initialView === "riic") renderRiic(); else if (initialView === "gacha") renderGacha(); else if (initialView === "fun") renderEndfieldFun(); else if (initialView === "map") renderMapView(); else if (initialView === "music") renderMusicView("endfield"); else if (initialView === "outpost") renderOutpostView(); else if (initialView === "encyclopedia") renderEncyclopediaView(); else if (initialView === "charskills") renderCharSkillsView();
    if (state.view === "arch" && state.arch) {
      var still = (data.archetypes || []).some(function (a) { return a.id === state.arch.id; });
      if (still) openArch(state.arch.id); else goHome();
    } else if (state.view === "comps") {
      renderComps();
    } else if (state.view === "chars") {
      openChars();
    } else if (state.view === "inventory") {
      renderInventory();
    } else if (state.view === "blueprints") {
      renderBlueprints();
    } else if (state.view === "riic") {
      renderRiic();
    } else if (state.view === "riic-report") {
      renderRiicReport();
    } else if (state.view === "gacha") {
      renderGacha();
    } else if (state.view === "fun") {
      renderEndfieldFun();
    } else if (state.view === "map") {
      renderMapView();
    } else if (state.view === "music") {
      renderMusicView("endfield");
    } else if (state.view === "voice") {
      renderVoicePage(document.getElementById("voice-root"), "endfield");
    } else if (state.view === "outpost") {
      renderOutpostView();
    } else if (state.view === "encyclopedia") {
      renderEncyclopediaView();
    } else if (state.view === "charskills") {
      renderCharSkillsView();
    } else if (state.view === "silhouette") {
      renderSilhouetteView();
    } else if (state.view === "version20") {
      renderVersion20View();
    } else if (state.view === "cc") {
      renderEndfieldCCView();
    } else if (state.view === "archives") {
      renderEndfieldArchivesView();
    } else if (state.view === "portal") {
      renderPortal();
    }
  }

  function maybeShowOpening() {
    try { if (localStorage.getItem("ef_opening_seen_v1")) return; } catch (e) { return; }
    if (document.getElementById("ef-opening")) return;
    var ov = document.createElement("div"); ov.id = "ef-opening"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
    ov.innerHTML = '<div class="ef-opening-inner"><span class="ef-opening-kicker">ENDFIELD / ARKNIGHTS TOOLS</span><h1>明日方舟 × 终末地<br>工具站</h1><p>配队 · 基建 · 蓝图 · 档案 · 森空岛同步</p><button class="ef-opening-btn" type="button" id="ef-opening-enter">进入主界面</button><span class="ef-opening-hint">首次打开显示 · 点击进入后不再重复</span></div>';
    document.body.appendChild(ov);
    function close() { try { localStorage.setItem("ef_opening_seen_v1", "1"); } catch (e) {} ov.classList.add("is-closing"); setTimeout(function () { try { ov.remove(); } catch (e) {} }, 260); }
    var btn = ov.querySelector("#ef-opening-enter"); if (btn) btn.addEventListener("click", close);
    ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
  }
  function init(data, source) {
    renderAll(data, source);
    riicEnsureCharFields();
    renderSidebarAccount();
    var hstyle = parseCompsHash();
    if (hstyle !== null) openComps(hstyle, { updateHash: false });
    window.__SKLAND_BRIDGE__ = { loggedIn: function () { return !!sklandState.account; }, account: function () { return sklandState.account || null; }, rememberToken: function () { return sklandRememberToken(); }, openLogin: openSklandModal, apiBase: function () { return sklandApiBase(); } };
    window.__LIVE_WIDGET__ = { html: liveWidgetHTML };
    if (typeof updateAiFab === "function") updateAiFab();
    setInterval(tickLiveWidgets, 1000);
    try { applyUiLang(); } catch (e) {}
    try { updateCcHighlight(); setInterval(updateCcHighlight, 1500); } catch (e) {}
    document.body.dataset.ready = "1";
    try {
      var q = new URLSearchParams(location.search || "");
      if (q.get("dev") === "1" || location.hash === "#dev") { try { history.replaceState(null, "", location.pathname); } catch (e) {} }
    } catch (e) {}
    sklandTryAutoRestore();
    siteLocalAutoLogin();
    siteLocalAllOwned();
    try { setInterval(function () { if (typeof siteLoggedIn === "function" && siteLoggedIn()) siteCloudPushSnapshot(); }, 20000); } catch (e) {}
    try { setInterval(function () { if (document.visibilityState !== "hidden") refreshCompsLive(); }, 300000); } catch (e) {}
    try { window.addEventListener("pagehide", function () { if (typeof siteLoggedIn === "function" && siteLoggedIn()) siteCloudPushSnapshot(true); }); document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden" && typeof siteLoggedIn === "function" && siteLoggedIn()) siteCloudPushSnapshot(true); }); } catch (e) {}
    try { var bgmc = document.getElementById("bgm-ctl"); if (bgmc && bgmc.parentNode !== document.body) document.body.appendChild(bgmc); } catch (e) {}
    try {
      var spq = new URLSearchParams(location.search || "");
      if (spq.get("sponsor") === "1" || location.hash === "#sponsor") setTimeout(function () { openSponsorModal(); }, 300);
    } catch (e) {}
  }
  window.addEventListener("hashchange", function () {
    if (String(location.hash || "").indexOf("#cc") !== 0) { try { ccMusicStop(); } catch (e) {} }
    if (location.hash === "#sponsor") { openSponsorModal(); return; }
    if (location.hash === "#dev") { try { history.replaceState(null, "", location.pathname); } catch (e) {} return; }
    var st = parseCompsHash();
    if (st !== null) { compsStyle = st; if (state.view === "comps") { renderComps(); } else { openComps(st, { updateHash: false }); } }
  });

  /* ---------- 顶部「更新」按钮：真实拉取 comps.json ---------- */
  var updateBusy = false;
  var toastTimer = null;
  function setUpdateBusy(on) {
    var b = $("#update-btn");
    if (!b) return;
    b.disabled = on;
    b.classList.toggle("is-loading", on);
    b.setAttribute("aria-busy", on ? "true" : "false");
    b.textContent = on ? "更新中…" : "更新";
  }
  function showToast(msg, kind) {
    var t = $("#toast");
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    t.classList.toggle("is-error", kind === "error");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 3600);
  }
  var UPDATE_SEEN_KEY = "ef_seen_release_v1";
  var updateBannerTimer = null;
  function updateReleaseKey(d) { return String((d && d.version) || "") + "|" + String((d && (d.lastUpdated || d.updated)) || ""); }
  function showUpdateBanner(msg) {
    var b = document.getElementById("update-banner"); if (!b) return;
    var m = document.getElementById("update-msg"); if (m) m.textContent = msg;
    b.hidden = false;
    var ub = document.getElementById("update-btn"); if (ub) ub.classList.add("has-update");
    if (updateBannerTimer) clearTimeout(updateBannerTimer);
    updateBannerTimer = setTimeout(function () { hideUpdateBanner(); }, 15000);
  }
  function showBroadcast(d, isNew) {
    if (!d) return;
    var latest = (d.changelog && d.changelog[0] && d.changelog[0].date) ? ("最新变更 " + d.changelog[0].date) : "";
    var msg = (isNew ? "新版本已发布 · " : "动态播报 · 当前版本 ") + (d.version || "—") + " · 数据更新 " + (d.lastUpdated || d.updated || "—") + (latest ? " · " + latest : "") + (isNew ? " · 点击「立即更新」获取最新内容" : " · 点击「立即更新」检查更新");
    showUpdateBanner(msg);
    var ub = document.getElementById("update-btn"); if (ub) ub.classList.toggle("has-update", !!isNew);
  }
  function hideUpdateBanner() { if (updateBannerTimer) { clearTimeout(updateBannerTimer); updateBannerTimer = null; } var b = document.getElementById("update-banner"); if (b) b.hidden = true; var ub = document.getElementById("update-btn"); if (ub) ub.classList.remove("has-update"); }
  function markCurrentRelease(d) { try { if (d) localStorage.setItem(UPDATE_SEEN_KEY, updateReleaseKey(d)); } catch (e) {} }
  var compsLiveBusy = false, compsLiveLast = 0;
  function refreshCompsLive() {
    if (compsLiveBusy || Date.now() - compsLiveLast < 60000) return;
    compsLiveBusy = true;
    fetch("./comps.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (next) {
      compsLiveBusy = false; compsLiveLast = Date.now();
      if (!next || !Array.isArray(next.archetypes)) return;
      var sig = dataSignature(next), cur = dataSignature(state.data || {});
      if (sig === cur) return;
      state.data = next; window.__EF_CC_DATA__ = { endfieldCC: next.endfieldCC || {}, arknightsCC: next.arknightsCC || {} };
      try { indexData(next); } catch (e) {}
      try { renderHome(); } catch (e) {}
      if (state.view === "comps") { try { renderComps(); } catch (e) {} }
      if (state.view === "archives") { try { renderEndfieldArchivesView(); } catch (e) {} }
      showToast("配队与武器/装备推荐已自动更新到最新数据");
    }).catch(function () { compsLiveBusy = false; compsLiveLast = Date.now(); });
  }
  function checkRemoteUpdate() {
    fetch("./comps.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (next) {
      if (!next || !Array.isArray(next.archetypes)) { showBroadcast(state.data || {}, false); return; }
      var cur = state.data || {}; var key = updateReleaseKey(next); var seen = "";
      try { seen = localStorage.getItem(UPDATE_SEEN_KEY) || ""; } catch (e) {}
      var differs = dataSignature(next) !== dataSignature(cur) || (!!seen && seen !== key);
      if (differs) {
        if (seen === key && dataSignature(next) === dataSignature(cur)) { showBroadcast(next, false); return; }
        showBroadcast(next, true);
      } else {
        showBroadcast(next, false);
      }
    }).catch(function () { showBroadcast(state.data || {}, false); });
  }
  function showCurrentBroadcastSoon() { setTimeout(function () { showBroadcast(state.data || {}, false); checkRemoteUpdate(); }, 120); }
  function checkArkDataUpdate() {
    var d = window.__ARK_DATA__; if (!d) return;
    var key = String(d.generated || d.source || ""); if (!key) return;
    var seen = ""; try { seen = localStorage.getItem("ef_seen_ark_release_v1") || ""; } catch (e) {}
    if (seen && seen !== key) {
      try { localStorage.setItem("ef_seen_ark_release_v1", key); } catch (e) {}
      showUpdateBanner("明日方舟数据已更新 · " + key + " · 点击「立即更新」刷新页面获取最新数据");
    } else if (!seen) {
      try { localStorage.setItem("ef_seen_ark_release_v1", key); } catch (e) {}
    }
  }
  document.addEventListener("click", function (e) {
    var t = e.target; if (!t || !t.closest) return;
    if (t.closest("#update-now")) { if (document.body.dataset.game === "arknights") { location.reload(); return; } var ub = document.getElementById("update-btn"); if (ub && !ub.disabled) ub.click(); else location.reload(); return; }
    if (t.closest("#update-dismiss")) { var cur = state.data || {}; markCurrentRelease(cur); try { var ad = window.__ARK_DATA__; if (ad) localStorage.setItem("ef_seen_ark_release_v1", String(ad.generated || ad.source || "")); } catch (er) {} hideUpdateBanner(); return; }
  });
  function checkForUpdate() {
    if (updateBusy) return;
    updateBusy = true;
    setUpdateBusy(true);
    var done = function () { updateBusy = false; setUpdateBusy(false); };
    fetch("./comps.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (next) {
        if (!next || !Array.isArray(next.archetypes)) throw new Error("数据格式不正确");
        var changed = dataSignature(next) !== dataSignature(state.data || {});
        if (!changed) {
          showToast("当前已是最新（" + (next.version || "—") + " · " + (next.lastUpdated || next.updated || "—") + "）");
          return;
        }
        renderAll(next, "json");
        markCurrentRelease(next); hideUpdateBanner();
        showToast("已更新至 " + (next.version || "—") + " · " + (next.lastUpdated || next.updated || "—"));
      })
      .catch(function () {
        var snap = embeddedData();
        if (snap) {
          renderAll(snap, "snapshot");
          showToast("拉取失败，已使用内置数据", "error");
        } else {
          showToast("拉取失败，且没有内置数据", "error");
        }
      })
      .then(done, done);
  }

  // file:// 下多数浏览器不允许 fetch 同级文件，此时用 index.html 里的快照兜底
  function embeddedData() {
    try { if (window.__COMPS_SNAPSHOT__ && Array.isArray(window.__COMPS_SNAPSHOT__.archetypes)) return window.__COMPS_SNAPSHOT__; } catch (e) {}
    var node = document.getElementById("comps-snapshot");
    if (!node) return null;
    try { var parsed = JSON.parse(node.textContent); return parsed && Array.isArray(parsed.archetypes) ? parsed : null; } catch (e) { return null; }
  }

  function boot() {
    var snap = embeddedData();
    var hadSnap = !!snap;
    function loadRemote() {
      fetch("comps.json", { cache: "no-cache" })
        .then(function (res) { if (!res.ok) throw new Error("HTTP " + res.status); return res.json(); })
        .then(function (d) {
          if (!d || !Array.isArray(d.archetypes)) throw new Error("数据格式不正确");
          if (!hadSnap) { init(d, "json"); setTimeout(checkRemoteUpdate, 900); setInterval(checkRemoteUpdate, 10 * 60 * 1000); return; }
          try { if (JSON.stringify(d) !== JSON.stringify(snap)) { renderAll(d, "json"); } } catch (e) {}
        })
        .catch(function (err) { if (!hadSnap) showBootError(err); });
    }
    if (hadSnap) { init(snap, "snapshot"); setTimeout(loadRemote, 120); }
    else loadRemote();
  }

  // 展开状态下窗口尺寸变化时重算高度，避免 max-height 卡在半截
  var rzTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(rzTimer);
    rzTimer = setTimeout(function () {
      $$(".sub.open .sub-body").forEach(function (body) {
        body.style.maxHeight = body.scrollHeight + "px";
      });
      if (typeof window.__EF_CENTER_PORTAL__ === "function") window.__EF_CENTER_PORTAL__();
    }, 120);
  });

  document.body.dataset.game = "endfield";
  $$("#site-nav .nav-item").forEach(function (b) { navOriginals[b.getAttribute("data-nav")] = b.textContent; });
  (function () {
    var sb0 = document.getElementById("admin-sidebar");
    if (!sb0) return;
    function syncNavOpen() { document.body.classList.toggle("nav-open", sb0.classList.contains("is-open")); }
    syncNavOpen();
    if (window.MutationObserver) new MutationObserver(syncNavOpen).observe(sb0, { attributes: true, attributeFilter: ["class"] });
  })();
  loadStore();
  updateNav("home");
  var ub = $("#update-btn");
  if (ub) ub.addEventListener("click", checkForUpdate);
  var ocBtn = $("#open-chars");
  if (ocBtn) ocBtn.addEventListener("click", openChars);
  var FEEDBACK_KEY = "ef_feedback_v1";
  function feedbackRead() { try { var a = JSON.parse(localStorage.getItem(FEEDBACK_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function feedbackWrite(a) { try { localStorage.setItem(FEEDBACK_KEY, JSON.stringify(a.slice(0, 40))); } catch (e) {} }
  function feedbackCtx() {
    var label = currentGame === "arknights" ? "明日方舟" : "终末地";
    var view = currentGame === "arknights" ? (document.querySelector("#ark-nav .nav-item.is-active") || {}).textContent || "" : (document.querySelector("#site-nav .nav-item.is-active") || {}).textContent || "";
    return label + (view ? " / " + view.trim() : "") + " · " + location.href.split("#")[0];
  }
  var FEEDBACK_EMAIL = "lotspint@outlook.com";
  function feedbackBody(rec) { return "反馈类型：" + rec.type + "\n标题：" + rec.title + "\n页面：" + rec.page + "\n时间：" + rec.time + "\n\n" + rec.content + (rec.contact ? "\n\n联系方式：" + rec.contact : "") + "\n\n---\n（由站内反馈中心发送，请确认不含隐私信息）"; }
  function feedbackMailto(rec) { return "mailto:" + FEEDBACK_EMAIL + "?subject=" + encodeURIComponent("[" + rec.type + "] " + rec.title) + "&body=" + encodeURIComponent(feedbackBody(rec)); }
  function feedbackSend(rec) {
    return fetch("https://formsubmit.co/ajax/" + FEEDBACK_EMAIL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        _subject: "[站内反馈] [" + rec.type + "] " + rec.title,
        _template: "table",
        _captcha: "false",
        "反馈类型": rec.type,
        "标题": rec.title,
        "页面": rec.page,
        "时间": rec.time,
        "详细内容": rec.content,
        "联系方式": rec.contact || "未填写"
      })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j.message || ("HTTP " + r.status));
        if (String(j.success) === "false") {
          if (/Activation|actived/i.test(String(j.message || ""))) return "激活邮件已发送到站长邮箱，请站长点击激活链接后再提交（本次内容已进入激活邮件）。";
          throw new Error(j.message || "发送失败");
        }
        return j.message || "已发送到站长邮箱，感谢反馈。";
      });
    });
  }
  function feedbackRender() {
    var m = document.getElementById("feedback-modal"); if (!m) return;
    var recs = feedbackRead();
    var list = recs.length ? recs.map(function (r, i) { return '<div class="fb-item"><b>' + esc(r.type + " / " + r.title) + '</b><span>' + esc(r.time) + '</span><p>' + esc((r.content || "").slice(0, 160)) + '</p><button class="btn-ghost" type="button" data-feedback-del="' + i + '">删除</button></div>'; }).join("") : '<div class="plan-note">还没有本地反馈记录。</div>';
    m.innerHTML = '<div class="modal-box feedback-box"><button class="modal-close" type="button" data-feedback-close>关闭</button><h3>反馈中心</h3>' +
      '<p class="plan-note">遇到问题或有建议可在这里反馈：内容会先保存到本机，并直接发送到站长邮箱（不写入 GitHub 仓库）。首次使用需要站长在邮箱里点一次 FormSubmit 激活链接。</p>' +
      '<div class="fb-field">反馈类型<select id="fb-type"><option value="功能建议">功能建议</option><option value="内容纠错">内容纠错</option><option value="Bug 反馈">Bug 反馈</option><option value="数据问题">数据问题</option><option value="其他">其他</option></select></div>' +
      '<div class="fb-field">标题<input id="fb-title" type="text" maxlength="80" placeholder="一句话概括问题或建议"></div>' +
      '<div class="fb-field">详细内容<textarea id="fb-content" maxlength="2000" placeholder="请描述复现步骤、涉及页面/干员/蓝图码、期望结果等"></textarea></div>' +
      '<div class="fb-field">联系方式（可选）<input id="fb-contact" type="text" maxlength="100" placeholder="QQ / 邮箱 / B站，方便回复"></div>' +
      '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-feedback-submit>提交反馈</button><button class="btn-ghost" type="button" data-feedback-copy>复制反馈文本</button><a class="btn-ghost" href="mailto:' + FEEDBACK_EMAIL + '" target="_blank" rel="noopener">用邮箱发送 ↗</a></div>' +
      '<p class="plan-note">站长接收邮箱：' + FEEDBACK_EMAIL + '（反馈会以邮件形式到达，不公开到 GitHub）。</p><p class="plan-note" id="fb-status"></p><div class="bp-sec">我的本机反馈记录</div><div class="fb-list">' + list + '</div></div>';
    m.hidden = false;
  }
  function openFeedbackModal() {
    var m = document.getElementById("feedback-modal");
    if (!m) { m = document.createElement("div"); m.id = "feedback-modal"; m.className = "modal"; m.hidden = true; document.body.appendChild(m); }
    feedbackRender();
  }

  (function initGlobalImageZoom() {
    var zState = { src: "", alt: "", scale: 1, x: 0, y: 0 };
    function zModal() {
      var m = document.getElementById("img-zoom-modal");
      if (!m) {
        m = document.createElement("div"); m.id = "img-zoom-modal"; m.className = "img-zoom-modal"; m.hidden = true;
        m.innerHTML = '<div class="img-zoom-stage"><img id="img-zoom-img" alt=""></div><div class="img-zoom-bar"><button class="btn-ghost" type="button" data-imgzoom-out="1">− 缩小</button><button class="btn-ghost" type="button" data-imgzoom-reset="1">100%</button><button class="btn-ghost" type="button" data-imgzoom-in="1">+ 放大</button><button class="btn-ghost" type="button" data-imgzoom-close="1">关闭</button></div><div class="img-zoom-info" id="img-zoom-info"></div>';
        document.body.appendChild(m);
      }
      return m;
    }
    function zApply() {
      var m = document.getElementById("img-zoom-modal"); if (!m) return;
      var img = document.getElementById("img-zoom-img"); if (!img) return;
      img.style.transform = "translate(" + zState.x + "px," + zState.y + "px) scale(" + zState.scale + ")";
      img.style.cursor = zState.scale > 1 ? "zoom-out" : "zoom-in";
      var info = document.getElementById("img-zoom-info");
      if (info) info.textContent = (zState.alt || "图片预览") + " · " + Math.round(zState.scale * 100) + "%";
    }
    function zOpen(src, alt) {
      if (!src) return;
      var m = zModal(); zState = { src: src, alt: alt || "", scale: 1, x: 0, y: 0 };
      var img = document.getElementById("img-zoom-img"); if (!img) return;
      img.src = src; img.alt = alt || "图片预览"; img.style.transform = ""; img.style.cursor = "zoom-in";
      m.hidden = false; document.body.style.overflow = "hidden"; zApply();
    }
    function zClose() {
      var m = document.getElementById("img-zoom-modal"); if (m) m.hidden = true;
      document.body.style.overflow = "";
    }
    function zSet(scale) { zState.scale = Math.max(0.5, Math.min(6, scale)); if (zState.scale <= 1) { zState.x = 0; zState.y = 0; } zApply(); }
    window.__EF_ZOOM_IMAGE__ = zOpen;
    document.addEventListener("click", function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest("[data-imgzoom-close]")) { zClose(); return; }
      if (t.closest("[data-imgzoom-in]")) { zSet(zState.scale + 0.25); return; }
      if (t.closest("[data-imgzoom-out]")) { zSet(zState.scale - 0.25); return; }
      if (t.closest("[data-imgzoom-reset]")) { zState.x = 0; zState.y = 0; zSet(1); return; }
      var m = document.getElementById("img-zoom-modal");
      if (m && !m.hidden && (t === m || t.classList && t.classList.contains("img-zoom-stage"))) { zClose(); return; }
      var img = t.closest("img");
      if (!img) return;
      if (img.id === "img-zoom-img") { zSet(zState.scale > 1 ? 1 : 2); return; }
      if (img.closest("[data-portal-game], [data-pv-play], .home-pv-cover, [data-sil-thumb], [data-v20-img], .sil-main, button, a, label")) return;
      if (img.closest("#img-zoom-modal")) return;
      e.preventDefault(); e.stopPropagation();
      var src = img.currentSrc || img.src || img.getAttribute("src") || "";
      if (!src || src.indexOf("data:") === 0 && src.length < 80) return;
      zOpen(src, img.getAttribute("alt") || img.getAttribute("title") || "");
    }, true);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") zClose();
      var m = document.getElementById("img-zoom-modal"); if (!m || m.hidden) return;
      if (e.key === "+" || e.key === "=") zSet(zState.scale + 0.25);
      if (e.key === "-") zSet(zState.scale - 0.25);
      if (e.key === "0") { zState.x = 0; zState.y = 0; zSet(1); }
    });
    // wheel zoom / drag pan
    document.addEventListener("wheel", function (e) {
      var m = document.getElementById("img-zoom-modal"); if (!m || m.hidden) return;
      if (!e.target || !e.target.closest || !e.target.closest(".img-zoom-stage")) return;
      e.preventDefault(); zSet(zState.scale + (e.deltaY < 0 ? 0.2 : -0.2));
    }, { passive: false });
    var drag = null;
    document.addEventListener("pointerdown", function (e) {
      var m = document.getElementById("img-zoom-modal"); if (!m || m.hidden) return;
      if (!e.target || e.target.id !== "img-zoom-img") return;
      if (zState.scale <= 1) return;
      drag = { x: e.clientX, y: e.clientY, ox: zState.x, oy: zState.y };
      try { e.target.setPointerCapture(e.pointerId); } catch (er) {}
    });
    document.addEventListener("pointermove", function (e) {
      if (!drag) return;
      zState.x = drag.ox + (e.clientX - drag.x); zState.y = drag.oy + (e.clientY - drag.y); zApply();
    });
    document.addEventListener("pointerup", function () { drag = null; });
    document.addEventListener("pointercancel", function () { drag = null; });
  })();

  window.addEventListener("load", function () { try { if (typeof loadLatestPv === "function") loadLatestPv(false); } catch (e) {} });
  // pv-data-late-apply
  document.addEventListener("input", function (e) {
    if (e.target && e.target.matches && e.target.matches("[data-ef-video-q]")) { showEfVideoSuggestions(e.target.value); return; }
    if (e.target && e.target.matches && e.target.matches("[data-ridc-q]")) { clearTimeout(window.__ARK_RIDC_T__); var rq = e.target.value; window.__ARK_RIDC_T__ = setTimeout(function () { if (typeof window.__ARK_RIDC_RENDER__ === "function") { window.__ARK_RIDC_Q__ = rq; window.__ARK_RIDC_RENDER__(); } }, 200); return; }
    if (e.target && e.target.matches && e.target.matches("[data-comic-q]")) { clearTimeout(window.__EF_COMIC_T__); var cq = e.target.value; window.__EF_COMIC_T__ = setTimeout(function () { efComicState.q = cq; efComicState.limit = 90; var isArkCur = document.body.dataset.game === "arknights"; if (window.__EF_COMIC_RENDER_ROOT__) window.__EF_COMIC_RENDER_ROOT__(isArkCur ? "arknights" : "endfield"); }, 200); return; }
    if (e.target && e.target.matches && e.target.matches("[data-ef-story-q]")) { clearTimeout(window.__EF_STORY_T__); var v = e.target.value; window.__EF_STORY_T__ = setTimeout(function () { window.__EF_STORY_Q__ = v; if (state.view === "story") renderEndfieldStoryView(); }, 200); return; }
    if (e.target && e.target.matches && e.target.matches("[data-ef-medal-q]")) { clearTimeout(window.__EF_MEDAL_T__); var v = e.target.value; window.__EF_MEDAL_T__ = setTimeout(function () { window.__EF_MEDAL_Q__ = v; if (state.view === "medals") renderEndfieldMedalsView(); }, 200); }
  });
  document.addEventListener("paste", function (e) {
    var m = document.getElementById("bp-scan-modal"); if (!m || m.hidden) return;
    var items = (e.clipboardData && e.clipboardData.items) || [];
    for (var i = 0; i < items.length; i++) { if (items[i].type && items[i].type.indexOf("image/") === 0) { var file = items[i].getAsFile(); if (file) { e.preventDefault(); bpScanRun(file); return; } } }
  });
  document.addEventListener("dragover", function (e) { var dz = e.target && e.target.closest ? e.target.closest("[data-bp-scan-drop]") : null; if (dz) { e.preventDefault(); dz.classList.add("is-drag"); } });
  document.addEventListener("dragleave", function (e) { var dz = e.target && e.target.closest ? e.target.closest("[data-bp-scan-drop]") : null; if (dz) dz.classList.remove("is-drag"); });
  document.addEventListener("drop", function (e) { var dz = e.target && e.target.closest ? e.target.closest("[data-bp-scan-drop]") : null; if (!dz) return; e.preventDefault(); dz.classList.remove("is-drag"); var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) bpScanRun(f); });
  sklandRestoreProfile();
  boot();
  setTimeout(function () {
    try {
      if (typeof sklandConfigured === "function" && sklandConfigured()) {
        var _authBase = sklandProxyBase();
        fetch(_authBase + "/api/auth/me", { method: "POST", headers: { "Content-Type": "text/plain" }, body: "{}", cache: "no-store" }).catch(function () {});
        fetch(sklandApiBase() + "/health", { cache: "no-store" }).catch(function () {});
      }
    } catch (e) {}
  }, 1200);
  setTimeout(function () { try { bootHomeAnnouncements(); } catch (e) {} }, 900);
  setTimeout(function () { try { if (window.__EF_LOAD_DATA__ && !window.__EF_HERO_MODELS__) window.__EF_LOAD_DATA__("hero-models-data.js", function () { try { document.querySelectorAll(".fz-hero-canvas").forEach(function (c) { c.__bound = false; }); if (typeof window.__EF_SETUP_HERO__ === "function") window.__EF_SETUP_HERO__(); } catch (e) {} }); } catch (e) {} }, 700);
  // 首次进入不自动弹出森空岛同步，由用户点击门户/侧边栏的森空岛同步按钮主动打开。
})();

