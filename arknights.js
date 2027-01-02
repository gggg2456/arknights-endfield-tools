/* 明日方舟独立模块：数据来自 arknights-data.js（PRTS / Arknights 游戏数据），与终末地数据隔离。 */
(function () {
  var D = window.__ARK_DATA__ || { operators: [], recruit: [], tags: [], items: {}, professions: [], source: "" };
  var OPS = D.operators || [];
  var REC = D.recruit || [];
  var ITEMS = D.items || {};
  var TAGS = D.tags || [];
  var ECON = D.econ || { stageRecs: [] };
  var BY = {};
  OPS.forEach(function (o) { BY[o.name] = o; });
  var A = {
    view: "home", box: [], layout: "423",
    levels: { mfg: 3, trade: 3, power: 3, control: 5 },
    schedule: null, manual: { rooms: {} }, plan: [], stock: {}, chat: "", krooster: "", gacha: null,
    calcRooms: null, calcSlot: null, pickQ: "", calcCleared: false, shifts: 1, arkOps: null, arkOpsLoading: false, arkOpsTried: false, arkOpsError: "", riicUseAll: false,
    matTab: "stage", matItem: "30012", galleryGroup: "all", galleryType: "all", galleryLiveTried: false, galleryLiveMsg: "", galleryQ: "", galleryLimit: 48, galleryOpen: null, packStore: null, packStoreLoading: false, packStoreTried: false, packScope: "active", packQ: "", matCostOp: "", matCostKind: "精二", matCostStar: "all", matQ: "", shopPrice: "", shopQty: "1",
    masteryTarget: "", masteryBonus: 0, masteryProf: "all", masteryRar: "all", encyQ: "", encyLevel: "all", encyLimit: 60, stageGroup: "all", storyId: "", storyMode: "text", storyLine: 0, storyTyped: "", riicView: "grid", riicSearch: "", funTab: "chars", funQ: "", funProf: "all", funBondType: "all", funTier: "all", funStratType: "general", funPersonal: null, funPersonalLoading: false, funPersonalError: "", funPersonalTried: false, funUid: "", funPersonalName: "", actStore: (ECON.activityStore || []), actStoreUpdated: "", actStoreLoading: false, actStoreFetched: false,
    pull: { jade: 0, originite: 0, single: 0, ten: 0, weekly: 0, weeks: 0, pity: 0 }
  };
  var LAYOUTS = { "243": { mfg: 2, trade: 4, power: 3 }, "153": { mfg: 1, trade: 5, power: 3 }, "252": { mfg: 2, trade: 5, power: 2 }, "333": { mfg: 3, trade: 3, power: 3 }, "342": { mfg: 3, trade: 4, power: 2 }, "423": { mfg: 4, trade: 2, power: 3 } };
  var ROOM_LABEL = { "制造站": "制造站", "贸易站": "贸易站", "发电站": "发电站", "控制中枢": "控制中枢", "会客室": "会客室", "办公室": "办公室", "训练室": "训练室", "加工站": "加工站", "宿舍": "宿舍" };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function isIsOnly(o) { return !!(o && /^预备干员[-－]/.test(String(o.name || ""))); }
  function isModeOp(o) { return isIsOnly(o); }
  var ARK_MODE_OPS = { "Mechanist": 1, "Misery": 1, "Pith": 1, "Raidian": 1, "Sharp": 1, "Stormeye": 1, "Touch": 1, "“暴躁铁皮”": 1, "郁金香": 1, "领主·Sharp": 1, "暮落": 1, "盟约·辅助干员": 1 };
  function isModeOpName(n) { n = String(n || ""); return /^预备干员/.test(n) || /^盟约/.test(n) || !!ARK_MODE_OPS[n]; }
  function arkCleanDesc(t) {
    return String(t == null ? "" : t).replace(/<@ba\.[^>]*>/gi, "").replace(/<\/>/g, "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")
      .replace(/\\r/g, "").replace(/\\n/g, "\n").replace(/\/n/g, "\n").replace(/\\t/g, " ")
      .replace(/&nbsp;|&#160;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'")
      .replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n[ \t]*\n+/g, "\n").replace(/([^\n])\n([^\n])/g, "$1 $2").trim();
  }
  function load() {
    try { var b = JSON.parse(localStorage.getItem("ark_box_v1") || "[]"); if (Array.isArray(b)) A.box = b.filter(function (n) { return BY[n]; }); } catch (e) {}
    try { var l = localStorage.getItem("ark_layout_v1"); if (l && LAYOUTS[l]) A.layout = l; } catch (e) {}
    try { var lv = JSON.parse(localStorage.getItem("ark_levels_v1") || "null"); if (lv) Object.assign(A.levels, lv); } catch (e) {}
    try { var shv = Number(localStorage.getItem("ark_shifts_v1") || "1"); if (shv === 1 || shv === 2 || shv === 3) A.shifts = shv; } catch (e) {}
    try { var m = JSON.parse(localStorage.getItem("ark_manual_v1") || "null"); if (m && m.rooms) A.manual = m; } catch (e) {}
    try { var p = JSON.parse(localStorage.getItem("ark_plan_v1") || "[]"); if (Array.isArray(p)) A.plan = p; } catch (e) {}
    try { var st = JSON.parse(localStorage.getItem("ark_stock_v1") || "{}"); if (st && typeof st === "object") A.stock = st; } catch (e) {}
    try { var cr = JSON.parse(localStorage.getItem("ark_calc_rooms_v1") || "null"); if (cr && typeof cr === "object") A.calcRooms = cr; } catch (e) {}
    try { var ao = JSON.parse(localStorage.getItem("ark_ops_v1") || "null"); if (Array.isArray(ao)) A.arkOps = ao; } catch (e) {}
    if (A.arkOps && A.arkOps.length && !A.box.length) { var synNames = A.arkOps.map(function (o) { return o && o.name; }).filter(function (n) { return n && BY[n]; }); if (synNames.length) A.box = synNames; }
    try { var sv = JSON.parse(localStorage.getItem("ark_schedule_v1") || "null"); if (sv && sv.layout === A.layout && Array.isArray(sv.schedule)) A.schedule = sv.schedule; } catch (e) {}
    try { var ac = JSON.parse(localStorage.getItem("ark_activity_store_v1") || "null"); if (ac && Array.isArray(ac.d) && ac.d.length) { A.actStore = ac.d; A.actStoreUpdated = ac.t || ""; } } catch (e) {}
    try {
      var host = location.hostname || "";
      if ((host === "127.0.0.1" || host === "localhost" || host === "::1") && !A.box.length) {
        var allNames = OPS.map(function (o) { return o.name; }).filter(Boolean);
        A.box = allNames; A.arkOps = OPS.map(function (o) { return { name: o.name, elite: 2 }; }); A.riicUseAll = false;
        save("ark_box_v1", A.box); save("ark_ops_v1", A.arkOps);
      }
    } catch (e) {}
  }
  var ROOM_DEFS = { control: { name: "控制中枢", room: "控制中枢", slots: 5 }, trade: { name: "贸易站", room: "贸易站", slots: 3 }, mfg: { name: "制造站", room: "制造站", slots: 3 }, power: { name: "发电站", room: "发电站", slots: 1 }, meeting: { name: "会客室", room: "会客室", slots: 2 }, training: { name: "训练室", room: "训练室", slots: 2 }, recycle: { name: "回收站", room: "回收站", slots: 2 }, dorm: { name: "宿舍", room: "宿舍", slots: 5 }, office: { name: "办公室", room: "办公室", slots: 1 }, workshop: { name: "加工站", room: "加工站", slots: 1 } };
  function calcRoomList() {
    var L = LAYOUTS[A.layout] || LAYOUTS["243"]; var out = [{ key: "control", group: "control", idx: 1 }];
    for (var i = 1; i <= L.trade; i++) out.push({ key: "trade" + i, group: "trade", idx: i });
    for (var j = 1; j <= L.mfg; j++) out.push({ key: "mfg" + j, group: "mfg", idx: j });
    for (var k = 1; k <= L.power; k++) out.push({ key: "power" + k, group: "power", idx: k });
    out.push({ key: "meeting", group: "meeting", idx: 1 }, { key: "training", group: "training", idx: 1 }, { key: "recycle", group: "recycle", idx: 1 });
    for (var d = 1; d <= 4; d++) out.push({ key: "dorm" + d, group: "dorm", idx: d });
    out.push({ key: "office", group: "office", idx: 1 }, { key: "workshop", group: "workshop", idx: 1 });
    return out;
  }
  function calcEnsureRooms() {
    if (!A.calcRooms || typeof A.calcRooms !== "object") A.calcRooms = {};
    calcRoomList().forEach(function (r) { var def = ROOM_DEFS[r.group]; if (!Array.isArray(A.calcRooms[r.key])) A.calcRooms[r.key] = new Array(def.slots).fill(""); if (A.calcRooms[r.key].length < def.slots) A.calcRooms[r.key].push(""); if (A.calcRooms[r.key].length > def.slots) A.calcRooms[r.key] = A.calcRooms[r.key].slice(0, def.slots); });
    return A.calcRooms;
  }
  function calcRoomName(r) { var def = ROOM_DEFS[r.group]; return def.name === "控制中枢" ? "控制中枢" : def.name + " " + r.idx; }
  function calcConflicts() {
    var m = calcEnsureRooms(); var seen = {}, out = [];
    calcRoomList().forEach(function (r) { (m[r.key] || []).forEach(function (n) { if (!n) return; if (seen[n]) out.push(n + " 在多个房间/岗位重复"); seen[n] = 1; }); });
    return out;
  }
  function calcRoomForOp(o, roomLabel) { return (o.base || []).some(function (b) { return b.room === roomLabel; }); }
  var CALC_SCORE_CACHE = null, CALC_SCORE_FOR = null;
  function arkEliteOf(name) {
    if (A.arkOps && A.arkOps.length) {
      for (var i = 0; i < A.arkOps.length; i++) if (A.arkOps[i] && A.arkOps[i].name === name && A.arkOps[i].elite !== undefined && A.arkOps[i].elite !== null) return Number(A.arkOps[i].elite) || 0;
    }
    return 2; // 未同步练度时按已精二评估；同步森空岛后按真实精英化等级过滤
  }
  function arkUnlockReq(u) {
    var t = String(u || ""); var m = t.match(/精英\s*([12])/); if (m) return Number(m[1]);
    if (/精[二2]/.test(t)) return 2; if (/精[一1]/.test(t)) return 1;
    return 0;
  }
  function arkSkillPcts(d) {
    var out = [], re = /\+(\d+(?:\.\d+)?)%/g, m;
    while ((m = re.exec(d))) out.push(parseFloat(m[1]));
    return out;
  }
  function calcOpScores() {
    if (CALC_SCORE_CACHE && CALC_SCORE_FOR === D.operators && CALC_SCORE_CACHE._ops === A.arkOps) return CALC_SCORE_CACHE;
    var map = {};
    OPS.forEach(function (o) {
      var sc = { mfg_record: 0, mfg_gold: 0, mfg_shard: 0, trade: 0, power: 0, control: 0, meeting: 0, training: 0, recycle: 0, dorm: 0, office: 0, workshop: 0 };
      var elite = arkEliteOf(o.name);
      (o.base || []).forEach(function (b) {
        if (arkUnlockReq(b.unlock) > elite) return;
        var room = String(b.room || ""), d = String(b.desc || "");
        var vals = arkSkillPcts(d); var pct = vals.length ? Math.max.apply(null, vals) : 0;
        if (room === "制造站") {
          if (!/(生产力|生产效率|效率提升)/.test(d) && !/制造/.test(d)) return;
          var rec = /作战记录/.test(d), gold = /贵金属|赤金|金属工艺/.test(d), shard = /源石/.test(d);
          if (rec) sc.mfg_record = Math.max(sc.mfg_record, pct || 0.5);
          if (gold) sc.mfg_gold = Math.max(sc.mfg_gold, pct || 0.5);
          if (shard) sc.mfg_shard = Math.max(sc.mfg_shard, pct || 0.5);
          if (!rec && !gold && !shard && /生产力/.test(d)) { sc.mfg_record = Math.max(sc.mfg_record, pct || 0.5); sc.mfg_gold = Math.max(sc.mfg_gold, pct || 0.5); sc.mfg_shard = Math.max(sc.mfg_shard, pct || 0.5); }
          return;
        }
        if (room === "贸易站") { if (/订单获取效率|获取效率/.test(d)) sc.trade = Math.max(sc.trade, pct || 0.5); return; }
        if (room === "发电站") { if (/无人机充能|充能速度/.test(d)) sc.power = Math.max(sc.power, pct || 0.5); return; }
        if (room === "控制中枢") { sc.control = Math.max(sc.control, pct || 0.5); return; }
        if (room === "会客室") { if (/线索|搜集/.test(d) || pct) sc.meeting = Math.max(sc.meeting, pct || 0.5); return; }
        if (room === "训练室") { if (/训练速度|专精/.test(d) || pct) sc.training = Math.max(sc.training, pct || 0.5); return; }
        if (room === "回收站") { sc.recycle = Math.max(sc.recycle, pct || 0.5); return; }
        if (room === "宿舍") { if (/心情|恢复/.test(d) || pct) sc.dorm = Math.max(sc.dorm, pct || 0.5); return; }
        if (room === "办公室") { if (/联络速度|人脉/.test(d) || pct) sc.office = Math.max(sc.office, pct || 0.5); return; }
        if (room === "加工站") { sc.workshop = Math.max(sc.workshop, pct || 0.5); return; }
      });
      map[o.name] = sc;
    });
    map._ops = A.arkOps; CALC_SCORE_CACHE = map; CALC_SCORE_FOR = D.operators; return map;
  }
  function calcRecommend() {
    var m = calcEnsureRooms(); var used = {}; var scores = calcOpScores();
    var boxList = boxOps(); var hasBox = boxList.length > 0;
    var useAll = !hasBox || A.riicUseAll;
    var poolAll = useAll ? OPS.slice() : boxList;
    function roomKey(group) { return group === "mfg" ? "制造站" : group === "trade" ? "贸易站" : group === "power" ? "发电站" : group === "control" ? "控制中枢" : group === "meeting" ? "会客室" : group === "training" ? "训练室" : group === "recycle" ? "回收站" : group === "dorm" ? "宿舍" : group === "office" ? "办公室" : group === "workshop" ? "加工站" : ""; }
    function hasRoom(o, room) { return (o.base || []).some(function (b) { return b.room === room && arkUnlockReq(b.unlock) <= arkEliteOf(o.name); }); }
    function candPool(room, key) {
      return poolAll.filter(function (o) { return !used[o.name] && hasRoom(o, room); }).sort(function (a, b) {
        var sa = (scores[a.name] && scores[a.name][key]) || 0, sb = (scores[b.name] && scores[b.name][key]) || 0;
        if (sb !== sa) return sb - sa; return (b.rarity - a.rarity) || (b.base.length - a.base.length);
      });
    }
    function takeBest(room, key) { var p = candPool(room, key); return p.length ? p[0] : null; }
    var rooms = calcRoomList();
    // 1) 制造站：按 Box 内干员已解锁技能与产物匹配，Box 不足时留空
    var mfgProds = [["作战记录", "mfg_record"], ["赤金", "mfg_gold"], ["源石碎片", "mfg_shard"]];
    rooms.filter(function (r) { return r.group === "mfg"; }).forEach(function (r) {
      var def = ROOM_DEFS[r.group]; var arr = m[r.key] || []; while (arr.length < def.slots) arr.push("");
      var bestProd = null, bestNames = null, bestScore = -1;
      mfgProds.forEach(function (pr) {
        var tmp = {}, names = [], total = 0;
        for (var i = 0; i < def.slots; i++) {
          var pool = poolAll.filter(function (o) { return !used[o.name] && !tmp[o.name] && hasRoom(o, "制造站"); });
          pool.sort(function (a, b) { var sa = (scores[a.name] && scores[a.name][pr[1]]) || 0, sb = (scores[b.name] && scores[b.name][pr[1]]) || 0; return sb - sa || (b.rarity - a.rarity); });
          var pick = pool[0]; if (!pick) break;
          var sv = (scores[pick.name] && scores[pick.name][pr[1]]) || 0; if (sv <= 0) break;
          tmp[pick.name] = 1; names.push(pick.name); total += sv;
        }
        if (names.length && (total > bestScore || (bestScore < 0))) { bestScore = total; bestProd = pr; bestNames = names; }
      });
      if (bestProd && bestNames && bestNames.length) {
        for (var i = 0; i < def.slots; i++) { var nm = bestNames[i] || ""; arr[i] = nm; if (nm) used[nm] = 1; }
      }
      m[r.key] = arr;
    });
    // 2) 贸易站
    rooms.filter(function (r) { return r.group === "trade"; }).forEach(function (r) {
      var def = ROOM_DEFS[r.group]; var arr = m[r.key] || []; while (arr.length < def.slots) arr.push("");
      for (var i = 0; i < def.slots; i++) { var pick = takeBest("贸易站", "trade"); arr[i] = pick ? pick.name : ""; if (pick) used[pick.name] = 1; }
      m[r.key] = arr;
    });
    // 3) 其他房间
    rooms.forEach(function (r) {
      if (r.group === "mfg" || r.group === "trade") return;
      var def = ROOM_DEFS[r.group]; var arr = m[r.key] || []; while (arr.length < def.slots) arr.push("");
      var room = roomKey(r.group), key = r.group;
      for (var i = 0; i < def.slots; i++) { var pick = takeBest(room, key); arr[i] = pick ? pick.name : ""; if (pick) used[pick.name] = 1; }
      m[r.key] = arr;
    });
    // 4) 剩余空位：从 Box 内尚未上阵的干员里补（优先本房间技能分，其次稀有度）；Box 不够时留空
    rooms.forEach(function (r) {
      var def = ROOM_DEFS[r.group]; var arr = m[r.key] || []; while (arr.length < def.slots) arr.push("");
      for (var i = 0; i < def.slots; i++) {
        if (arr[i]) continue;
        var rest = poolAll.filter(function (o) { return !used[o.name]; });
        if (!rest.length) continue;
        rest.sort(function (a, b) {
          var sa = (scores[a.name] && scores[a.name][r.group]) || 0, sb = (scores[b.name] && scores[b.name][r.group]) || 0;
          if (sb !== sa) return sb - sa;
          return (b.rarity - a.rarity) || a.name.localeCompare(b.name, "zh-Hans-CN");
        });
        arr[i] = rest[0].name; used[rest[0].name] = 1;
      }
      m[r.key] = arr;
    });
    A.calcRooms = m; save("ark_calc_rooms_v1", m); return true;
  }
  function calcPickerHTML(room) {
    var q = (A.pickQ || "").trim().toLowerCase(); var bs = boxSet();
    var def = ROOM_DEFS[room.group];
    var list = OPS.filter(function (o) { if (q && (o.name + " " + o.profession + " " + o.rarity).toLowerCase().indexOf(q) < 0) return false; return true; });
    list.sort(function (a, c) { var ab = bs[a.name] ? 0 : 1, cb = bs[c.name] ? 0 : 1; if (ab !== cb) return ab - cb; var am = calcRoomForOp(a, def.room) ? 0 : 1, cm = calcRoomForOp(c, def.room) ? 0 : 1; if (am !== cm) return am - cm; return (c.rarity - a.rarity) || a.name.localeCompare(c.name, "zh-Hans-CN"); });
    var rows = list.slice(0, 80).map(function (o) {
      var sk = (o.base || []).filter(function (b) { return b.room === def.room; }).map(function (b) { return b.name; }).join("、");
      return '<button type="button" class="ark-pick-item" data-ark-pick="' + esc(o.name) + '" data-ark-op-tip="' + esc(o.name) + '"><b>' + esc(o.name) + '</b><span>' + o.rarity + '★ ' + esc(o.profession) + (sk ? " · " + esc(sk) : "") + '</span></button>';
    }).join("");
    return '<div class="ark-picker"><div class="ark-picker-head"><b>选择干员 · ' + esc(calcRoomName(room)) + '</b><button class="btn-ghost" type="button" data-ark-act="calc-picker-close">关闭</button></div><div class="ark-toolbar"><input type="search" data-ark-pick-search placeholder="搜索干员名 / 职业 / 星级…" value="' + esc(A.pickQ || "") + '"><button class="btn-ghost" type="button" data-ark-pick-clear>移除当前岗位</button></div><div class="ark-picker-list">' + (rows || '<div class="ark-card">没有匹配干员</div>') + '</div></div>';
  }

  function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
  function boxSet() { var o = {}; A.box.forEach(function (n) { o[n] = 1; }); return o; }
  function boxOps() { var s = boxSet(); return OPS.filter(function (o) { return s[o.name]; }); }
  function baseRooms(o) { var r = {}; (o.base || []).forEach(function (b) { r[b.room] = 1; }); return Object.keys(r); }
  function roomNeeds() { var L = LAYOUTS[A.layout] || LAYOUTS["243"]; var rows = []; for (var i = 1; i <= L.mfg; i++) rows.push({ key: "mfg" + i, name: "制造站 " + i, room: "制造站" }); for (var j = 1; j <= L.trade; j++) rows.push({ key: "trade" + j, name: "贸易站 " + j, room: "贸易站" }); for (var k = 1; k <= L.power; k++) rows.push({ key: "power" + k, name: "发电站 " + k, room: "发电站" }); rows.push({ key: "control", name: "控制中枢", room: "控制中枢" }); return rows; }
  function pickForRoom(room, used) {
    var bs = boxSet(); var hasBox = boxOps().length > 0;
    var cand = OPS.filter(function (o) { return !used[o.name] && (o.base || []).some(function (b) { return b.room === room; }); });
    cand.sort(function (a, b) {
      var ab = bs[a.name] ? 0 : 1, bb = bs[b.name] ? 0 : 1;
      if (ab !== bb) return ab - bb;
      return (b.rarity - a.rarity) || (b.base.length - a.base.length) || a.name.localeCompare(b.name, "zh-Hans-CN");
    });
    return cand;
  }
  function generateSchedule() {
    var rows = roomNeeds(); var out = []; var hasBox = boxOps().length > 0;
    var used = {};
    rows.forEach(function (row) {
      var a = [], b = [];
      var need = row.room === "控制中枢" ? 2 : 3;
      var pool = pickForRoom(row.room, used);
      for (var i = 0; i < pool.length && a.length < need; i++) { a.push(pool[i].name); used[pool[i].name] = 1; }
      pool = pickForRoom(row.room, used);
      for (var j = 0; j < pool.length && b.length < need; j++) { b.push(pool[j].name); used[pool[j].name] = 1; }
      var usedFallback = !hasBox || a.concat(b).some(function (n) { return !boxSet()[n]; });
      out.push({ key: row.key, name: row.name, room: row.room, a: a, b: b, need: need, source: hasBox ? (usedFallback ? "box+fallback" : "box") : "all" });
    });
    return out;
  }
  function boxEditor(limit) {
    var list = OPS.slice(0, limit || 0);
    var bs = boxSet();
    var rows = list.map(function (o) { return '<label class="ark-box-item"><input type="checkbox" data-ark-box="' + esc(o.name) + '"' + (bs[o.name] ? " checked" : "") + '> ' + esc(o.name) + ' <em>' + o.rarity + '★ ' + esc(o.profession) + '</em></label>'; }).join("");
    return '<div class="ark-box-editor"><div class="ark-toolbar"><input type="search" data-ark-box-filter placeholder="搜索干员名/职业/星级…" aria-label="搜索干员"><label class="btn-ghost ark-file">文件导入 Box（支持 MAA 干员识别 JSON）<input type="file" data-ark-file="box" accept=".json,.txt,.csv"></label><button class="btn-ghost" type="button" data-ark-act="box-export">导出 Box</button><button class="btn-ghost" type="button" data-ark-act="box-clear">清空 Box</button><span class="ark-muted">已选 ' + A.box.length + ' / ' + OPS.length + '</span></div><div class="ark-box-grid" id="ark-box-grid">' + rows + '</div></div>';
  }
  function table(head, rows) { return '<div class="riic-table-wrap ark-table-wrap"><table class="ark-table"><thead><tr>' + head.map(function (x) { return "<th>" + x + "</th>"; }).join("") + "</tr></thead><tbody>" + rows.map(function (r) { return "<tr>" + r.map(function (x) { return "<td>" + x + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>"; }
  function boxSummary() { var b = boxOps(); return '<div class="ark-card"><b>本地 Box</b><span>已选 ' + b.length + ' 名干员' + (b.length ? '：' + esc(b.slice(0, 12).map(function (o) { return o.name; }).join("、")) + (b.length > 12 ? "…" : "") : "（尚未选择；排班将使用全干员预设参考，可勾选或文件导入你的 Box）") + '</span></div>'; }

  var MAA_PRODUCT_MAP = {
    mfg: { "作战记录": "Battle Record", "赤金": "Pure Gold", "源石碎片": "Originium Shard", "芯片": "Dualchip", "基建材料": "Orundum" },
    trade: { "龙门币": "LMD", "源石碎片": "Originium Shard", "合成玉": "LMD" }
  };
  function maaProductOf(group, ops) {
    var map = MAA_PRODUCT_MAP[group]; if (!map) return "";
    var p = riicProductFor(group, ops); var n = p ? p.name : "";
    return map[n] || (group === "mfg" ? "Battle Record" : "LMD");
  }
  function shiftProductivity(roomsMap) {
    var sc = calcOpScores(); var total = 0;
    calcRoomList().forEach(function (r) {
      var names = (roomsMap[r.key] || []).filter(Boolean); if (!names.length) return;
      var key = r.group;
      if (r.group === "mfg") { var p = riicProductFor("mfg", names); key = p && p.name === "赤金" ? "mfg_gold" : (p && p.name === "源石碎片" ? "mfg_shard" : "mfg_record"); }
      names.forEach(function (n) { total += ((sc[n] && sc[n][key]) || 0); });
    });
    return Math.round(total * 10) / 10;
  }
  function buildOneMaaPlan(rooms, name, duration) {
    var L = LAYOUTS[A.layout] || LAYOUTS["423"];
    var out = {};
    function add(k, group, key) {
      var ops = (rooms[key] || []).filter(function (n) { return n && BY[n]; });
      var entry = { autofill: false, operators: ops.slice(), skip: !ops.length, sort: false };
      var prod = ops.length ? maaProductOf(group, ops) : "";
      if (prod) entry.product = prod;
      (out[k] = out[k] || []).push(entry);
    }
    add("control", "control", "control");
    for (var d = 1; d <= 4; d++) add("dormitory", "dorm", "dorm" + d);
    add("hire", "office", "office");
    for (var j = 1; j <= L.mfg; j++) add("manufacture", "mfg", "mfg" + j);
    add("meeting", "meeting", "meeting");
    for (var k = 1; k <= L.power; k++) add("power", "power", "power" + k);
    add("processing", "workshop", "workshop");
    add("recycle", "recycle", "recycle");
    for (var i = 1; i <= L.trade; i++) add("trading", "trade", "trade" + i);
    return { Fiammetta: { enable: false, order: "pre", target: "" }, drones: { enable: true, index: 1, order: "pre", room: "manufacture", rule: "all" }, duration: duration, name: name, rooms: out };
  }
  function buildMaaShifts() {
    var n = Number(A.shifts) || 1; if (n < 1 || n > 3) n = 1;
    var origBox = A.box.slice(); var origRooms = A.calcRooms ? JSON.parse(JSON.stringify(A.calcRooms)) : null;
    var origStored = null; try { origStored = localStorage.getItem("ark_calc_rooms_v1"); } catch (e) {}
    var shifts = [], usedBefore = {}, avail = origBox.slice();
    for (var s = 0; s < n; s++) {
      var m = null;
      if (s > 0) avail = origBox.filter(function (nm) { return !usedBefore[nm]; });
      if (s >= 2 && avail.length < 20 && shifts.length >= 2) {
        // Box 不够三组互不重复时，用前两班按房间交替组合，保证第 3 班也与前两班不同
        var ra = shifts[0].rooms, rb = shifts[1].rooms; m = {}; var roomIdx = 0;
        calcRoomList().forEach(function (r) {
          var def = ROOM_DEFS[r.group]; var src = (roomIdx % 2 === 0) ? ra[r.key] : rb[r.key]; m[r.key] = (src || []).slice();
          for (var z = (m[r.key] || []).length; z < def.slots; z++) m[r.key].push("");
          roomIdx++;
        });
        calcRoomList().forEach(function (r) { (m[r.key] || []).forEach(function (nm) { if (nm) usedBefore[nm] = 1; }); });
        shifts.push({ rooms: m, prod: shiftProductivity(m) }); continue;
      }
      if (s > 0 && avail.length < 20) avail = origBox.slice();
      A.box = avail.slice(); A.calcRooms = null;
      calcRecommend();
      m = {}; Object.keys(A.calcRooms).forEach(function (k) { m[k] = (A.calcRooms[k] || []).slice(); });
      calcRoomList().forEach(function (r) { (m[r.key] || []).forEach(function (nm) { if (nm) usedBefore[nm] = 1; }); });
      shifts.push({ rooms: m, prod: shiftProductivity(m) });
    }
    A.box = origBox; A.calcRooms = origRooms;
    try { if (origStored == null) localStorage.removeItem("ark_calc_rooms_v1"); else localStorage.setItem("ark_calc_rooms_v1", origStored); } catch (e) {}
    // 产能最高的排前面
    shifts.sort(function (a, b) { return b.prod - a.prod; });
    return { n: n, shifts: shifts };
  }
  function buildMaaExport() {
    var res = buildMaaShifts(); var n = res.n, shifts = res.shifts;
    var durs = n === 1 ? [720] : (n === 2 ? [720, 720] : [720, 360, 360]);
    var plans = shifts.map(function (sh, i) {
      return buildOneMaaPlan(sh.rooms, "Shift " + (i + 1) + " · 产能 " + sh.prod, durs[i] || 360);
    });
    return {
      description: "由明日方舟 · 工具站基建计算器自动排班生成（" + n + " 班，按估算产能从高到低排列）",
      planTimes: n + "班",
      title: "自动排班 · " + (A.layout || "423"),
      plans: plans
    };
  }
  function downloadMaaExport() {
    var data = buildMaaExport();
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "arknights-infra-schedule-maa.json"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 800);
    showToast("已导出 MAA 基建作业 JSON");
  }
  var R = {};
  R.home = function () {
    if (typeof window.__EF_WIKI_HOME__ === "function") { var _kh = window.__EF_WIKI_HOME__("arknights"); [30, 180].forEach(function (ms) { setTimeout(function () { try { if (window.__EF_SETUP_HERO__) window.__EF_SETUP_HERO__(); } catch (e) {} }, ms); }); return _kh; }
    setTimeout(function () { if (typeof window.__EF_GREET__ === "function") window.__EF_GREET__("arknights"); }, 380);
    var br = window.__SKLAND_BRIDGE__; var logged = !!(br && br.loggedIn());
    if (!window.__ARK_STAGES__) loadArkStageData(); if (!window.__ARK_SKINS__) loadArkSkinData();
    var latestStages = ((window.__ARK_STAGES__ && window.__ARK_STAGES__.stages) || []).filter(function (x) { return x.group === "活动剧情"; }).slice(0, 6);
    var latestSkins = ((window.__ARK_SKINS__ && window.__ARK_SKINS__.items) || []).slice(0, 6);
    var latestHtml = '<div class="ark-card home-latest-event"><h3 class="home-sec">最新活动 · 关卡与皮肤</h3>' +
      '<div class="home-latest-sub">最新支线关卡（星星不愿入睡）</div><div class="home-stage-strip">' + (latestStages.length ? latestStages.map(function (x) { return '<button class="stage-chip" type="button" data-ark-view="stages"><b>' + esc(x.code) + '</b><span>' + esc(x.name) + '</span></button>'; }).join("") : '<span class="ark-muted">正在加载关卡…</span>') + '</div>' +
      '<div class="home-latest-sub">最新皮肤（玲珑心愿）</div><div class="home-skin-strip">' + (latestSkins.length ? latestSkins.map(function (x) { return '<button class="mini-skin" type="button" data-ark-view="skins"><img loading="lazy" src="' + esc(x.img) + '" alt="' + esc(x.skin) + '" onerror="this.style.display=\'none\'"><span>' + esc(x.skin) + '</span></button>'; }).join("") : '<span class="ark-muted">正在加载皮肤…</span>') + '</div>' +
      '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-view="stages">查看全部关卡 →</button><button class="btn-ghost" type="button" data-ark-view="skins">查看皮肤专区 →</button></div></div>';
    var head = '<div class="ark-head"><h2>明日方舟 · 首页</h2><span class="arch-en">ARKNIGHTS HOME</span></div><p class="plan-note">森空岛同步账号的理智信息与基建信息（来自 player.getInfo）；下方为常用模块入口。</p>';
    var carousel = '<div id="ark-carousel" class="fx-carousel ark-carousel" aria-label="明日方舟模块透视轮播"><div class="fx-carousel-bg"></div><div class="fx-carousel-stage"></div><div class="fx-carousel-tabs"></div><div class="fx-carousel-nav"><button type="button" data-ark-carousel="prev">‹</button><button type="button" data-ark-carousel="next">›</button></div></div>';
    var info = logged ? '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-act="ark-home-refresh">刷新森空岛信息</button></div><div id="ark-home-info" class="ark-card">正在从森空岛读取理智与基建信息…</div>' : '<div class="ark-card">请先登录账户</div><div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-login>森空岛同步</button></div>';
    var mods = '<h3 class="home-sec">常用模块</h3><div class="home-quick">' + [["riic", "基建排班"], ["cost", "养成计算"], ["check", "账号体检"], ["recruit", "公招计算"], ["wiki", "基建技能"]].map(function (x) { return '<button class="home-quick-card" type="button" data-ark-view="' + x[0] + '"><b>' + x[1] + '</b><span>点击进入</span></button>'; }).join("") + '</div>';
    if (logged) setTimeout(loadArkHomeInfo, 0);
    var live = (window.__LIVE_WIDGET__ && window.__LIVE_WIDGET__.html) ? window.__LIVE_WIDGET__.html("arknights") : "";
    var hb = (typeof window.__EF_HOME_BANNER__ === "function") ? window.__EF_HOME_BANNER__("arknights") : "";
    var pv = (typeof window.__EF_HOME_PV__ === "function") ? window.__EF_HOME_PV__("arknights") : "";
    return hb + pv + head + latestHtml + '<div id="ark-live">' + live + '</div>' + carousel + info + mods;
  };
  function loadArkHomeInfo() {
    var box = document.getElementById("ark-home-info"); if (!box) return;
    var br = window.__SKLAND_BRIDGE__;
    if (!br || !br.loggedIn() || !br.rememberToken || !br.rememberToken()) { box.textContent = "请先登录账户"; return; }
    fetch(br.apiBase() + "/ark-info", { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json", "X-Session-Id": arkGachaSid() }, body: JSON.stringify({ token: br.rememberToken() }) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.error) throw new Error(j.error || "读取失败"); return j; });
    }).then(function (j) { if (box) box.innerHTML = arkInfoHTML(j && j.summary || {}); }).catch(function (e) { if (box) box.textContent = /登录|LOGIN/.test(e.message || "") ? "请先登录账户" : (e.message || "读取失败"); });
  }
  function arkInfoHTML(s) {
    s = s || {}; var ap = s.ap || {}; var b = s.building || {};
    function fmtMs(ts) { var n = Number(ts); if (!isFinite(n) || n <= 0) return ""; if (n < 1e12) n *= 1000; var d = new Date(n); try { return d.toLocaleString("zh-CN", { hour12: false, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; } }
    function left(ts) { var n = Number(ts); if (!isFinite(n) || n <= 0) return ""; if (n < 1e12) n *= 1000; var ms = n - Date.now(); if (ms <= 0) return "即将刷新"; var m = Math.floor(ms / 60000); var d = Math.floor(m / 1440); m %= 1440; var h = Math.floor(m / 60); m %= 60; if (d > 0) return d + "天" + (h ? h + "小时" : "") + "后"; return (h ? h + "小时" : "") + m + "分钟后"; }
    function nextDaily() { var d = new Date(); d.setHours(4, 0, 0, 0); if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1); return d.getTime(); }
    function nextWeekly() { var d = new Date(); d.setHours(4, 0, 0, 0); var day = d.getDay(); var diff = (8 - day) % 7; if (diff === 0 && d.getTime() <= Date.now()) diff = 7; d.setDate(d.getDate() + diff); return d.getTime(); }
    function card(label, val, sub) { return '<div class="rt-card"><span class="rt-label">' + esc(label) + '</span><b>' + esc(val == null || val === "" ? "待补" : String(val)) + '</b><em>' + esc(sub || "") + '</em></div>'; }
    var cards = [];
    cards.push(card("理智", (ap.current == null ? "待补" : ap.current) + " / " + (ap.max == null ? "待补" : ap.max), ap.current != null && ap.max != null && Number(ap.current) >= Number(ap.max) ? "理智已满" : (ap.completeRecoveryTime ? left(ap.completeRecoveryTime) + "全部恢复" : "恢复时间待补")));
    var tr = b.training || {};
    var trainee = tr.trainee && tr.trainee.name ? tr.trainee.name : "";
    cards.push(card("训练室", trainee || "设备空闲中", trainee ? (tr.trainer && tr.trainer.name ? "协助：" + tr.trainer.name : "训练中") : "当前没有训练任务"));
    var rec = Array.isArray(s.recruit) ? s.recruit : [];
    var doneN = rec.filter(function (r) { return r && (r.state === 3 || (Number(r.finishTs) > 0 && Number(r.finishTs) * 1000 < Date.now())); }).length;
    cards.push(card("公开招募", (rec.length || 4) + " / 4", rec.length ? (doneN >= rec.length ? "招募已全部完成" : "已完成 " + doneN + " / " + rec.length) : "招募状态待补"));
    var hire = b.hire || {};
    cards.push(card("公招刷新", hire.state === 0 ? "可刷新" : (hire.state == null ? "待补" : "已刷新"), hire.state === 0 || hire.state == null ? "可进行公开招募标签刷新" : "下次刷新 " + (hire.completeWorkTime ? left(hire.completeWorkTime) : "待补")));
    var cr = (s.campaign && s.campaign.reward) || {};
    cards.push(card("每周报酬合成玉", (cr.current == null ? "待补" : cr.current) + " / " + (cr.total == null ? "待补" : cr.total), left(nextWeekly()) + "刷新"));
    var rt = s.routines || {};
    var daily = rt.daily || {}; var weekly = rt.weekly || {};
    cards.push(card("每日任务", (daily.current == null ? "待补" : daily.current) + " / " + (daily.total == null ? "待补" : daily.total), left(nextDaily()) + "刷新"));
    cards.push(card("每周任务", (weekly.current == null ? "待补" : weekly.current) + " / " + (weekly.total == null ? "待补" : weekly.total), left(nextWeekly()) + "刷新"));
    var tw = (s.tower && s.tower.reward) || {}; var hi = tw.higherItem || {}; var lo = tw.lowerItem || {};
    cards.push(card("数据增补仪", (hi.current == null ? "待补" : hi.current) + " / " + (hi.total == null ? "待补" : hi.total), tw.termTs ? left(tw.termTs) + "后刷新" : "刷新时间待补"));
    cards.push(card("数据增补条", (lo.current == null ? "待补" : lo.current) + " / " + (lo.total == null ? "待补" : lo.total), tw.termTs ? left(tw.termTs) + "后刷新" : "刷新时间待补"));
    var shownCards = cards.filter(function (c) { return c.indexOf('待补') < 0; });
    var hiddenN = cards.length - shownCards.length;
    if (!shownCards.length) return '<div class="ark-card">森空岛已同步，但当前接口未返回实时数据，请稍后刷新或重新同步森空岛。</div>';
    return '<div class="rt-head"><div><h3>实时数据</h3><span class="rt-en">TIMING DATA</span></div></div><div class="rt-grid">' + shownCards.join("") + '</div>' +
      '<p class="ark-note">账号：' + esc(s.name || "—") + (s.level != null ? ' · Lv.' + esc(String(s.level)) : '') + ' · 数据来自森空岛同步，刷新可能有延迟' + (hiddenN ? '；森空岛未返回的 ' + hiddenN + ' 项已隐藏' : '') + '。</p>';
  }
  function riicProductFor(group, names) {
    var ops = (names || []).map(function (n) { return BY[n]; }).filter(Boolean);
    var text = ops.map(function (o) { return (o.base || []).filter(function (b) { return b.room === ({mfg:"制造站",trade:"贸易站",recycle:"回收站",power:"发电站",control:"控制中枢",meeting:"会客室",training:"训练室",dorm:"宿舍",office:"办公室",workshop:"加工站"}[group] || ""); }).map(function (b) { return (b.name || "") + " " + (b.desc || ""); }).join(" "); }).join(" ");
    if (group === "mfg") {
      var cands = [["作战记录", /作战记录/], ["赤金", /赤金|贵金属/], ["源石碎片", /源石碎片/], ["基建材料", /基建材料/], ["芯片", /芯片/]];
      for (var i = 0; i < cands.length; i++) if (cands[i][1].test(text)) return { label: "制造产物", name: cands[i][0], icon: cands[i][0] === "作战记录" ? "中级作战记录" : cands[i][0] };
      return { label: "制造产物", name: "作战记录", icon: "中级作战记录" };
    }
    if (group === "trade") {
      var tc = [["合成玉", /合成玉/], ["源石碎片", /源石碎片/], ["龙门币", /龙门币|贵金属/]];
      for (var j = 0; j < tc.length; j++) if (tc[j][1].test(text)) return { label: "贸易订单", name: tc[j][0], icon: tc[j][0] };
      return { label: "贸易订单", name: "龙门币", icon: "龙门币" };
    }
    if (group === "recycle") return { label: "回收产物", name: "回收利用", icon: "", glyph: "♻" };
    var map = { power: ["设施功能", "电力供应", "⚡"], control: ["设施功能", "全局加成", "◈"], meeting: ["设施功能", "线索收集", "🔎"], training: ["设施功能", "技能训练", "🎓"], dorm: ["设施功能", "心情恢复", "💤"], office: ["设施功能", "联络刷新", "📋"], workshop: ["设施功能", "材料加工", "🛠"] };
    var x = map[group] || ["设施", "", "•"];
    return { label: x[0], name: x[1], icon: "", glyph: x[2] };
  }
  function riicSkillBonus(room, product) {
    var list = [];
    OPS.forEach(function (o) {
      var max = 0;
      (o.base || []).forEach(function (b) {
        if (b.room !== room) return;
        var d = String((b.name || "") + " " + (b.desc || ""));
        if (room === "制造站") {
          if (product === "作战记录") {
            if (!/生产力|作战记录/.test(d)) return;
            if (/贵金属|金属工艺|源石类|源石工艺|地质学|再生能源/.test(d) && !/作战记录/.test(d)) return;
          } else if (product === "赤金") {
            if (!/生产力|贵金属|金属工艺|再生能源/.test(d)) return;
            if (/作战记录/.test(d) && !/贵金属|金属工艺|再生能源/.test(d)) return;
            if (/源石类|源石工艺|地质学/.test(d) && !/贵金属|金属工艺/.test(d)) return;
          } else if (product === "源石碎片") {
            if (!/源石类|源石工艺/.test(d)) return;
          } else return;
        } else if (room === "贸易站") {
          if (!/订单获取效率/.test(d)) return;
        } else return;
        var m = d.match(/生产力[^。；]*?\+(\d+(?:\.\d+)?)%/);
        if (!m) m = d.match(/订单获取效率[^。；]*?\+(\d+(?:\.\d+)?)%/);
        if (!m) m = d.match(/\+(\d+(?:\.\d+)?)%/);
        if (m) { var v = parseFloat(m[1]); if (isFinite(v) && v > 0) max = Math.max(max, v); }
      });
      if (max > 0) list.push(max);
    });
    list.sort(function (a, b) { return b - a; });
    return list.slice(0, 3).reduce(function (a, b) { return a + b; }, 0);
  }
  function riicIdealText(group, names) {
    if (group === "power") { var lv = Math.max(1, Math.min(3, Number(A.levels.power) || 3)); return [60, 130, 270][lv - 1] + " 电力"; }
    if (group !== "mfg" && group !== "trade") return "";
    var p = riicProductFor(group, names); if (!p) return "";
    var base = null, unit = "";
    if (group === "mfg") {
      if (p.name === "作战记录") { base = 8; unit = "件/日"; }
      else if (p.name === "赤金") { base = 1440 / 70; unit = "件/日"; }
      else if (p.name === "源石碎片") { base = 24; unit = "件/日"; }
      else return "待补";
    } else {
      if (p.name === "龙门币") { base = 10265.49; unit = "龙门币/日"; }
      else return "待补";
    }
    var bonus = riicSkillBonus(group === "mfg" ? "制造站" : "贸易站", p.name);
    var val = base * (1 + bonus / 100);
    return "约 " + (val >= 1000 ? Math.round(val).toLocaleString("en-US") : (Math.round(val * 10) / 10)) + " " + unit + "（顶配 +" + (Math.round(bonus * 10) / 10) + "%）";
  }
  function riicIdealHTML(group, names) {
    if (group === "power") {
      var lv = Math.max(1, Math.min(3, Number(A.levels.power) || 3));
      var pwr = [60, 130, 270][lv - 1];
      return '<div class="riic-room-out">理想产出 <b>' + pwr + ' 电力</b><em>' + lv + ' 级发电站</em></div>';
    }
    if (group !== "mfg" && group !== "trade") return "";
    var p = riicProductFor(group, names); if (!p) return "";
    var base = null, unit = "";
    if (group === "mfg") {
      if (p.name === "作战记录") { base = 1440 / 180; unit = "件/日"; }
      else if (p.name === "赤金") { base = 1440 / 70; unit = "件/日"; }
      else if (p.name === "源石碎片") { base = 1440 / 60; unit = "件/日"; }
      else { return '<div class="riic-room-out">理想产出 <b>待补</b><em>缺少 ' + esc(p.name) + ' 基础产速</em></div>'; }
    } else {
      if (p.name === "龙门币") { base = 10265.49; unit = "龙门币/日"; }
      else { return '<div class="riic-room-out">理想产出 <b>待补</b><em>缺少 ' + esc(p.name) + ' 基础产速</em></div>'; }
    }
    var bonus = riicSkillBonus(group === "mfg" ? "制造站" : "贸易站", p.name);
    var val = base * (1 + bonus / 100);
    var txt = val >= 1000 ? Math.round(val).toLocaleString("en-US") : (Math.round(val * 10) / 10);
    return '<div class="riic-room-out">理想产出 <b>约 ' + txt + ' ' + unit + '</b><em>顶配 3 人加成 +' + (Math.round(bonus * 10) / 10) + '%（全干员）</em></div>';
  }
  function riicProdHTML(group, names) {
    var p = riicProductFor(group, names); if (!p) return "";
    var ico = p.icon ? '<span class="riic-prod-ico"><i>' + esc(p.name.slice(0, 1)) + '</i><img src="' + esc(itemIconURL(p.icon)) + '" alt="" loading="lazy" onerror="this.remove()"></span>' : '<span class="riic-prod-ico is-glyph"><i>' + esc(p.glyph || "•") + '</i></span>';
    return '<div class="riic-room-prod"><span class="riic-prod-label">' + esc(p.label) + '</span>' + ico + '<b>' + esc(p.name) + '</b></div>' + riicIdealHTML(group, names);
  }
  R.riic = function () {
    var br0 = window.__SKLAND_BRIDGE__; var logged0 = !!(br0 && br0.loggedIn && br0.loggedIn());
    var hasTok0 = !!(br0 && br0.rememberToken && br0.rememberToken());
    if (logged0 && hasTok0 && !A.arkOps && !A.arkOpsLoading && !A.arkOpsError) fetchArkOps();
    if (logged0 && hasTok0 && A.arkOpsLoading && !A.arkOps) {
      return '<div class="ark-head"><h2>基建排班</h2><span class="arch-en">INFRA CALCULATOR</span></div><div class="ark-card">正在从森空岛读取你的 Box（干员列表）…</div>';
    }
    if (logged0 && hasTok0 && !A.arkOps && A.arkOpsError) {
      return '<div class="ark-head"><h2>基建排班</h2><span class="arch-en">INFRA CALCULATOR</span></div><div class="ark-card"><b>读取森空岛 Box 失败</b><p class="ark-note">' + esc(A.arkOpsError) + '；为避免用错误的名单瞎排班，已暂停自动排班。</p><div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-act="riic-refresh-box">重新读取森空岛 Box</button><button class="btn-ghost" type="button" data-ark-login>重新同步森空岛</button></div></div>';
    }
    var L = LAYOUTS[A.layout] || LAYOUTS["423"];
    var boxN0 = boxOps().length;
    if (!boxN0 && !A.riicUseAll) {
      return '<div class="ark-head"><h2>基建排班</h2><span class="arch-en">INFRA CALCULATOR</span></div><div class="ark-card"><b>尚未读取到 Box</b><p class="ark-note">自动排班必须先有干员 Box，否则会使用全干员名单导致“瞎排班”。请先完成森空岛同步，或手动勾选 / 导入 MAA Box；也可以明确选择使用全干员示例排班。</p><div class="ark-toolbar">' + (logged0 ? '<button class="btn-ghost" type="button" data-ark-act="riic-refresh-box">读取森空岛 Box</button><button class="btn-ghost" type="button" data-ark-login>重新同步森空岛</button>' : '<button class="btn-ghost" type="button" data-ark-login>森空岛同步</button>') + '<button class="btn-ghost" type="button" data-ark-act="riic-use-all">使用全干员示例排班（非真实 Box）</button></div><details class="bp-adv"><summary>手动勾选 / 导入 Box（MAA JSON）</summary>' + boxEditor(120) + '</details></div>';
    }
    var m = calcEnsureRooms(); var rooms = calcRoomList();
    var anyAssigned = rooms.some(function (r) { return (m[r.key] || []).some(Boolean); });
    if (!anyAssigned) { calcRecommend(); m = calcEnsureRooms(); rooms = calcRoomList(); }
    var totalSlots = rooms.reduce(function (n, r) { return n + ROOM_DEFS[r.group].slots; }, 0);
    var filled = rooms.reduce(function (n, r) { return n + ((m[r.key] || []).filter(Boolean).length); }, 0);
    var boxN = boxOps().length;
    var activeRoom = null; if (A.calcSlot) { var parts = String(A.calcSlot).split("|"); rooms.forEach(function (r) { if (r.key === parts[0]) activeRoom = r; }); }
    var q = (A.riicSearch || "").trim().toLowerCase();
    function visible(r) { if (!q) return true; var names = (m[r.key] || []).filter(Boolean).join(" "); return (calcRoomName(r) + " " + ROOM_DEFS[r.group].name + " " + names).toLowerCase().indexOf(q) >= 0; }
    var roomHtml = rooms.map(function (r) {
      if (!visible(r)) return "";
      var def = ROOM_DEFS[r.group]; var arr = (m[r.key] || []).slice(); while (arr.length < def.slots) arr.push("");
      var names = arr.filter(Boolean);
      var body;
      if (!names.length) body = '<button type="button" class="riic-base-slot riic-empty-slot" data-ark-slot="' + esc(r.key) + '|0"><span class="riic-wait">占</span></button>';
      else body = '<div class="riic-base-slots">' + arr.map(function (n, idx) {
        if (!n) return '<button type="button" class="riic-base-slot" data-ark-slot="' + esc(r.key) + '|' + idx + '"><span class="riic-wait">占</span></button>';
        var o = BY[n];
        return '<button type="button" class="riic-base-slot is-filled" data-ark-slot="' + esc(r.key) + '|' + idx + '" data-ark-op-tip="' + esc(n) + '">' + (o ? '<img src="' + esc(o.avatar) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : '') + '<span>' + esc(n) + '</span></button>';
      }).join("") + '</div>';
      return '<article class="riic-base-room riic-room-' + esc(r.group) + '" data-riic-room="' + esc(r.key) + '" data-riic-name="' + esc(calcRoomName(r)) + '"><div class="riic-base-room-head"><b>' + esc(calcRoomName(r)) + '</b><span>' + names.length + '/' + def.slots + '</span></div>' + riicProdHTML(r.group, names) + body + '</article>';
    }).join("");
    var tableHtml = '<div class="ark-table-wrap"><table class="ark-table"><thead><tr><th>设施</th><th>人数</th><th>产物 / 功能</th><th>理想产出</th><th>干员</th></tr></thead><tbody>' + rooms.map(function (r) {
      if (!visible(r)) return "";
      var def = ROOM_DEFS[r.group]; var names = (m[r.key] || []).filter(Boolean);
      var prod = riicProductFor(r.group, names); var ideal = riicIdealText(r.group, names);
      var opsHtml = names.map(function (n) { var o = BY[n]; return '<span class="riic-list-op" data-ark-op-tip="' + esc(n) + '">' + (o && o.avatar ? '<img src="' + esc(o.avatar) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : '') + '<span>' + esc(n) + '</span></span>'; }).join("");
      return '<tr><td>' + esc(calcRoomName(r)) + '</td><td>' + names.length + '/' + def.slots + '</td><td>' + esc(prod ? prod.name : "—") + '</td><td>' + esc(ideal || "—") + '</td><td>' + (opsHtml || '点击排班') + '</td></tr>';
    }).join("") + '</tbody></table></div>';
    return '<div class="ark-head riic-head"><div><h2>基建排班</h2><span class="arch-en">INFRA CALCULATOR</span></div><div class="riic-head-actions"><button class="btn-ghost" type="button" data-ark-act="riic-auto">已生成 · 重试生成</button><button class="btn-ghost" type="button" data-ark-act="riic-clear">重置排班</button><button class="btn-ghost" type="button" data-ark-act="riic-save">保存</button><button class="btn-ghost" type="button" data-ark-act="riic-export-maa">导出到 MAA</button></div></div>' +
      '<div class="ark-card"><b>布局 ' + esc(A.layout) + '</b> · 已排 <b>' + filled + ' / ' + totalSlots + '</b> 个岗位 · 名单 <b>' + boxN + '</b> 名' + (boxN ? (A.arkOps && A.arkOps.length ? '（森空岛自动识别 Box）' : '（本地 Box）') : (A.arkOpsLoading ? '（正在读取森空岛 Box…）' : '（全干员预设参考）')) + ' · 点击任意干员可更换</div>' +
      '<div class="ark-toolbar"><input type="search" id="riic-search" data-ark-riic-search placeholder="搜索干员或房间" value="' + esc(A.riicSearch || '') + '"><label>布局<select data-ark-select="layout">' + Object.keys(LAYOUTS).map(function (k) { return '<option value="' + k + '"' + (k === A.layout ? " selected" : "") + '>' + k + '（制造' + LAYOUTS[k].mfg + '/贸易' + LAYOUTS[k].trade + '/发电' + LAYOUTS[k].power + '）</option>'; }).join("") + '</select></label><label>导出班次<select data-ark-select="shifts">' + [1,2,3].map(function (n) { return '<option value="' + n + '"' + (Number(A.shifts) === n ? " selected" : "") + '>' + n + ' 班</option>'; }).join("") + '</select></label><button class="btn-ghost" type="button" data-ark-act="riic-auto">自动排班</button><button class="btn-ghost" type="button" data-ark-act="riic-clear">重置排班</button><button class="btn-ghost" type="button" data-ark-act="riic-save">保存</button><button class="btn-ghost" type="button" data-ark-act="riic-export-maa">导出到 MAA</button></div>' +
      '<div class="ark-riic-tabs"><button class="btn-ghost' + (A.riicView === "grid" ? " is-active" : "") + '" type="button" data-ark-riic-view="grid">图流布局</button><button class="btn-ghost' + (A.riicView === "list" ? " is-active" : "") + '" type="button" data-ark-riic-view="list">列表式布局</button></div>' +
      (A.shifts > 1 ? (function () {
        try {
          var res = buildMaaShifts(); var shifts = res.shifts;
          function shiftRoomsHTML(m) {
            return '<div class="riic-layout-canvas riic-shift-canvas" data-view="grid">' + calcRoomList().map(function (r) {
              var def = ROOM_DEFS[r.group]; var arr = (m[r.key] || []).slice(); while (arr.length < def.slots) arr.push("");
              var names = arr.filter(Boolean);
              var body = '<div class="riic-base-slots">' + arr.map(function (n) {
                if (!n) return '<span class="riic-base-slot riic-empty-slot"><span class="riic-wait">占</span></span>';
                var o = BY[n];
                return '<span class="riic-base-slot is-filled" data-ark-op-tip="' + esc(n) + '">' + (o ? '<img src="' + esc(o.avatar) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : '') + '<span>' + esc(n) + '</span></span>';
              }).join("") + '</div>';
              var prod = names.length ? riicProdHTML(r.group, names) : '';
              return '<article class="riic-base-room riic-room-' + esc(r.group) + '"><div class="riic-base-room-head"><b>' + esc(calcRoomName(r)) + '</b><span>' + names.length + '/' + def.slots + '</span></div>' + prod + body + '</article>';
            }).join("") + '</div>';
          }
          return '<details class="bp-adv" id="riic-shift-preview" open><summary>多班排班预览（' + A.shifts + ' 班，按产能从高到低；导出后 MAA 按 Shift 1→2→3 执行）</summary>' +
            shifts.map(function (sh, i) { return '<details class="fun-card"><summary><span class="fun-card-main"><b>Shift ' + (i + 1) + ' · 产能 ' + sh.prod + '</b><em>点击展开各班房间安排</em></span></summary><div class="fun-card-body">' + shiftRoomsHTML(sh.rooms) + '</div></details>'; }).join("") + '</details>';
        } catch (e) { return ""; }
      })() : '') +
      (activeRoom ? calcPickerHTML(activeRoom) : '') +
      (A.riicView === "list" ? tableHtml : '<div class="riic-layout-canvas" data-view="grid">' + roomHtml + '</div>') +
      '<details class="bp-adv" id="riic-config-panel"><summary>Box 管理（Box ' + boxN + ' / ' + OPS.length + ' 名）</summary>' +
        boxEditor(120) + '<div class="ark-toolbar">' +
        '<label>制造站等级<select data-ark-select="level:mfg">' + [1,2,3].map(function (n) { return '<option value="' + n + '"' + (Number(A.levels.mfg) === n ? " selected" : "") + '>' + n + ' 级</option>'; }).join("") + '</select></label><label>贸易站等级<select data-ark-select="level:trade">' + [1,2,3].map(function (n) { return '<option value="' + n + '"' + (Number(A.levels.trade) === n ? " selected" : "") + '>' + n + ' 级</option>'; }).join("") + '</select></label><label>发电站等级<select data-ark-select="level:power">' + [1,2,3].map(function (n) { return '<option value="' + n + '"' + (Number(A.levels.power) === n ? " selected" : "") + '>' + n + ' 级</option>'; }).join("") + '</select></label></div></details>' +
      '<p class="ark-note">自动排班只使用 Box 内干员，并按森空岛同步的精英化等级 / 解锁条件与已收录基建技能数值评分；Box 干员不足时对应岗位留空，不会用未拥有干员补位。未同步练度时按已精二评估；点击干员可手动更换。</p>';
  };
  function manualConflicts() {
    var out = []; var m = A.manual.rooms || {};
    Object.keys(m).forEach(function (rk) { ["A", "B"].forEach(function (sh) { var arr = m[rk][sh] || []; var seen = {}; arr.forEach(function (n) { if (!n) return; if (seen[n]) out.push(rk + " " + sh + " 班重复干员 " + n); seen[n] = 1; if (!BY[n]) out.push(rk + " " + sh + " 班未知干员 " + n); }); }); });
    return out;
  }
  var arkSkillDataLoading = false, arkSkillDataError = "";
  function loadArkSkillData() {
    if (window.__ARK_SKILLS__ || arkSkillDataLoading) return;
    arkSkillDataLoading = true;
    var sc = document.createElement("script"); sc.charset = "utf-8"; sc.src = window.__EF_DATA_URL__ ? window.__EF_DATA_URL__("arknights-skill-data.js") : "arknights-skill-data.js?v=20261229a";
    sc.onload = function () { arkSkillDataLoading = false; if (A.view === "grow") render("grow"); };
    sc.onerror = function () { arkSkillDataLoading = false; arkSkillDataError = "干员技能数据加载失败，请刷新页面重试"; if (A.view === "grow") render("grow"); };
    document.body.appendChild(sc);
  }
  function growSkillMap() {
    var out = {}; var D = window.__ARK_SKILLS__ || {}; (D.items || []).forEach(function (x) { if (x && x.name) out[x.name] = x; }); return out;
  }
  function growCombatScore(o, sm) {
    var rec = sm[o.name]; if (!rec || !Array.isArray(rec.skills)) return { score: 0, names: [], icons: [], strong: 0 };
    var kw = /攻击力|攻击速度|防御力|法术|造成[^。；]{0,12}伤害|伤害|治疗|回复|眩晕|束缚|冻结|沉默|阻挡|召唤|攻击范围|连击|暴击|真实伤害|脆弱|削弱|减速|庇护|闪避|技力|再部署|撤退|部署|无敌|援护|精力|弹药|蓄力/;
    var strong = 0, names = [], icons = [];
    rec.skills.forEach(function (sk) {
      var d = String((sk && sk.desc) || ""); if (kw.test(d)) strong++;
      names.push((sk && sk.name) || "技能");
      icons.push({ name: (sk && sk.name) || "技能", id: String((sk && sk.id) || "") });
    });
    var score = strong * 20 + rec.skills.length * 12 + (Number(o.rarity) || 0) * 8;
    return { score: score, names: names, icons: icons, strong: strong, descs: rec.skills.map(function (sk) { return String((sk && sk.desc) || ""); }) };
  }
  var ARK_CLASS_ICON = { "先锋": "vanguard", "近卫": "guard", "重装": "defender", "狙击": "sniper", "术师": "caster", "医疗": "medic", "辅助": "supporter", "特种": "specialist" };
  var ARK_ROOM_ICON = { "制造站": "manu", "贸易站": "trade", "发电站": "power", "控制中枢": "control", "会客室": "meet", "办公室": "hire", "训练室": "train", "宿舍": "dorm", "加工站": "workshop", "回收站": "workshop" };
  function arkClassIcon(prof) { var k = ARK_CLASS_ICON[prof]; return k ? '<img class="ark-cls-ico" src="images/icons/ark-class/' + k + '.png" alt="' + esc(prof) + '" title="' + esc(prof) + '">' : ""; }
  function arkRoomIcon(room) { var k = ARK_ROOM_ICON[room]; return k ? '<img class="grow-room-ico" src="images/icons/ark-room/' + k + '.png" alt="' + esc(room || "") + '" title="' + esc(room || "") + '">' : ""; }
  R.grow = function () {
    var brG = window.__SKLAND_BRIDGE__; var loggedG = !!(brG && brG.loggedIn && brG.loggedIn()); var hasTokG = !!(brG && brG.rememberToken && brG.rememberToken());
    if (loggedG && hasTokG && !A.arkOps && !A.arkOpsLoading && !A.arkOpsError) { fetchArkOps(); }
    if (loggedG && hasTokG && A.arkOpsLoading && !A.arkOps) {
      return '<div class="ark-head riic-head"><div><h2>训练建议</h2><span class="arch-en">TRAINING ADVICE</span></div></div><div class="ark-card">正在从森空岛读取你的云端 Box（干员列表）…</div>';
    }
    if (!A.arkOps || !A.arkOps.length) {
      var errG = A.arkOpsError ? ('读取云端 Box 失败：' + esc(A.arkOpsError)) : '练卡建议按云端森空岛 Box 推荐，请先完成森空岛同步后查看。';
      return '<div class="ark-head riic-head"><div><h2>训练建议</h2><span class="arch-en">TRAINING ADVICE</span></div></div><div class="ark-card"><b>尚未读取到云端 Box</b><p class="ark-note">' + errG + '</p><div class="ark-toolbar">' + (loggedG ? '<button class="btn-ghost" type="button" data-ark-act="riic-refresh-box">重新读取云端 Box</button>' : '<button class="btn-ghost" type="button" data-ark-login>森空岛同步（扫码 / 凭证）</button>') + '</div></div>';
    }
    var MAX_LV = { 6: 90, 5: 80, 4: 70, 3: 55, 2: 30, 1: 30 };
    var b = [], seenB = {}, maxedN = 0, rawN = 0;
    (A.arkOps || []).forEach(function (op) {
      var o = op && BY[op.name]; if (!o || seenB[o.name] || isIsOnly(o)) return; seenB[o.name] = 1; rawN++;
      var lv = Number(op.level); var elite = Number(op.elite != null ? op.elite : 0);
      var isMax = isFinite(lv) && lv > 0 && elite >= 2 && lv >= (MAX_LV[Number(o.rarity)] || 90);
      if (isMax) { maxedN++; return; }
      o._cloudElite = elite; o._cloudLevel = lv; b.push(o);
    });
    if (!window.__ARK_SKILLS__ && !arkSkillDataError) {
      loadArkSkillData();
      return '<div class="ark-head riic-head"><div><h2>训练建议</h2><span class="arch-en">TRAINING ADVICE</span></div></div><div class="ark-card">正在加载干员技能数据…</div>';
    }
    var sm = growSkillMap();
    var rows = b.map(function (o) {
      var cs = growCombatScore(o, sm);
      var pct = 0;
      (o.base || []).forEach(function (x) { var m = String((x && x.desc) || "").match(/(\d+(?:\.\d+)?)%/); if (m) pct += parseFloat(m[1]); });
      var baseScore = pct * 10 + (o.base || []).length * 6; // 基建技能为主
      var total = baseScore + cs.score * 0.22; // 战斗技能仅作辅助参考
      return { o: o, cs: cs, baseScore: baseScore, pct: pct, total: total };
    });
    rows.sort(function (a, c) { return (c.total - a.total) || (c.pct - a.pct) || (c.cs.score - a.cs.score); });
    var maxScore = Math.max.apply(null, rows.map(function (x) { return x.total; }).concat([1]));
    function tier(x) { var p = x.total / maxScore; return p >= 0.72 ? "基建主练" : p >= 0.45 ? "推荐" : p >= 0.2 ? "可练" : "暂缓"; }
    function row(x) {
      var o = x.o; var pr = tier(x);
      var baseHtml = (o.base || []).length ? (o.base || []).map(function (q) { return '<span class="grow-skill is-base"><i class="grow-skill-ico has-img">' + arkRoomIcon(q.room) + '</i><span><b>' + esc(q.name || "基建技能") + '</b><em>' + esc(q.room || "") + (q.unlock ? " · " + esc(q.unlock) : "") + '</em></span></span>'; }).join("") : '<span class="fun-note">暂无基建技能</span>';
      var combatHtml = x.cs.icons.length ? x.cs.icons.slice(0, 3).map(function (ic) {
        var img = ic.id ? arkSkillIconHTML(ic.id, "grow-skill-img") : '';
        return '<span class="grow-skill is-combat"><i class="grow-skill-ico has-img">' + img + '</i><span><b>' + esc(ic.name) + '</b><em>战斗技能</em></span></span>';
      }).join("") : '<span class="fun-note">暂无战斗技能数据</span>';
      var lvTxt = (isFinite(x.o._cloudLevel) && x.o._cloudLevel > 0) ? (' · Lv.' + x.o._cloudLevel) : "";
      var elTxt = x.o._cloudElite === 2 ? " · 精二" : x.o._cloudElite === 1 ? " · 精一" : "";
      return '<article class="grow-card"><div class="grow-card-head"><img class="grow-ava" src="' + esc(o.avatar || "") + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'"><div class="grow-card-title"><b>' + o.rarity + '★ ' + esc(o.name) + '</b><em>' + arkClassIcon(o.profession) + esc(o.profession) + lvTxt + elTxt + '</em></div><span class="grow-tier is-' + (pr === "基建主练" ? "top" : pr === "推荐" ? "good" : pr === "可练" ? "mid" : "low") + '">' + pr + '</span></div>' +
        '<div class="grow-card-body"><div class="grow-col is-base"><h4>基建技能（主）<small>约 +' + x.pct.toFixed(0) + '% · ' + (o.base || []).length + ' 个</small></h4><div class="grow-skills">' + baseHtml + '</div></div><div class="grow-col is-combat"><h4>战斗技能（辅）<small>次要参考</small></h4><div class="grow-skills">' + combatHtml + '</div></div></div></article>';
    }
    var listHtml = rows.length ? '<div class="grow-cards">' + rows.slice(0, 80).map(row).join("") + '</div>' : '<div class="ark-card">云端 Box 里的干员都已练满，暂无需要继续培养的干员。</div>';
    return '<div class="ark-head riic-head"><div><h2>训练建议</h2><span class="arch-en">TRAINING ADVICE</span></div><div class="riic-head-actions"><button class="btn-ghost" type="button" data-ark-view="riic">前往生成排班</button></div></div>' +
      '<div class="train-summary"><div class="train-stat"><span>云端 Box</span><b>' + rawN + ' 名</b><p>来自森空岛同步</p></div><div class="train-stat"><span>可培养</span><b>' + rows.length + ' 名</b><p>未练 / 练一半</p></div><div class="train-stat"><span>已练满隐藏</span><b>' + maxedN + ' 名</b><p>满级满精英化不再显示</p></div><div class="train-stat"><span>评分规则</span><b>基建为主</b><p>基建技能为主，战斗技能为辅</p></div></div>' +
      '<p class="plan-note">以基建技能为核心推荐练卡优先级（基建效率 + 官方设施图标），战斗技能只作次要参考；已练满干员自动隐藏。当前展示 ' + Math.min(rows.length, 80) + ' 条 · 数据来自云端森空岛 Box（已拥有 ' + rawN + ' 名）。</p>' +
      '<div class="train-sections"><div class="train-sec"><span>01</span><b>云端 Box 扫描</b><em>已读取 ' + rawN + ' 名，隐藏练满 ' + maxedN + ' 名</em></div><div class="train-sec"><span>02</span><b>基建技能优先</b><em>官方设施图标 + 基建效率数值</em></div><div class="train-sec"><span>03</span><b>战斗技能参考</b><em>只作为次要排序参考</em></div></div>' +
      (arkSkillDataError ? '<p class="ark-err">' + esc(arkSkillDataError) + '</p>' : '') + listHtml;
  };
  R.check = function () {
    var b = boxOps(); var cnt = {}; b.forEach(function (o) { cnt[o.rarity] = (cnt[o.rarity] || 0) + 1; });
    var cover = {}; MAX_ROOMS.forEach(function (r) { cover[r] = 0; }); b.forEach(function (o) { baseRooms(o).forEach(function (r) { if (cover[r] !== undefined) cover[r]++; }); });
    var gaps = []; MAX_ROOMS.forEach(function (r) { if (!cover[r]) gaps.push("缺少可进驻「" + r + "」的干员"); });
    var rows = MAX_ROOMS.map(function (r) { return [esc(r), cover[r] + " 名", cover[r] ? "有覆盖" : "缺口"]; });
    return '<div class="ark-head"><h2>账号体检</h2><span class="arch-en">BOX CHECKUP</span></div><p class="plan-note">本地分析 Box：统计稀有度/职业分布，检查基建核心技能覆盖缺口与可优化项；不走云端。</p>' + boxSummary() +
      '<div class="ark-card"><b>Box 统计</b><span>共 ' + b.length + ' 名：' + [6, 5, 4, 3, 2, 1].map(function (r) { return r + "★ " + (cnt[r] || 0); }).join(" · ") + '</span></div>' +
      table(["基建房间", "Box 可覆盖干员", "结论"], rows) + (gaps.length ? '<p class="ark-err">缺口：' + esc(gaps.join("；")) + '</p>' : '<p class="ark-ok">核心房间均有可用干员覆盖。</p>') +
      '<h3 class="home-sec">编辑 Box</h3>' + boxEditor(80);
  };
  var MAX_ROOMS = ["制造站", "贸易站", "发电站", "控制中枢", "会客室", "办公室", "训练室", "加工站", "宿舍"];
  function fetchArkOps() {
    var br = window.__SKLAND_BRIDGE__;
    if (!br || !br.loggedIn || !br.loggedIn() || !br.rememberToken || !br.rememberToken()) return;
    if (A.arkOpsLoading || A.arkOpsTried) return;
    A.arkOpsTried = true; A.arkOpsLoading = true;
    fetch(br.apiBase() + "/ark-info", { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json", "X-Session-Id": arkGachaSid() }, body: JSON.stringify({ token: br.rememberToken() }) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.error) throw new Error(j.error || "读取失败"); return j; });
    }).then(function (j) {
      var ops = (j && j.summary && Array.isArray(j.summary.operators)) ? j.summary.operators : [];
      A.arkOpsError = "";
      if (ops.length) { A.arkOps = ops; save("ark_ops_v1", ops); var synNames = ops.map(function (o) { return o && o.name; }).filter(function (n) { return n && BY[n]; }); if (synNames.length) { A.box = synNames; save("ark_box_v1", A.box); A.riicUseAll = false; } else { A.arkOpsError = "森空岛返回的干员没有匹配到本地干员数据"; } }
      A.arkOpsLoading = false;
      if (["cost", "riic", "grow", "check", "mastery", "recruit"].indexOf(A.view) >= 0) render(A.view);
    }).catch(function (e) { A.arkOpsLoading = false; A.arkOpsError = (e && e.message) || "读取森空岛 Box 失败"; if (["cost", "riic", "grow", "check", "mastery"].indexOf(A.view) >= 0) render(A.view); });
  }
  R.cost = function () {
    var br = window.__SKLAND_BRIDGE__;
    var logged = !!(br && br.loggedIn && br.loggedIn());
    var synced = (A.arkOps && A.arkOps.length) ? A.arkOps : null;
    if (logged && !A.arkOpsTried && !A.arkOpsLoading) fetchArkOps();
    var syncedByName = {};
    if (synced) synced.forEach(function (x) { syncedByName[x.name] = x; });
    var opts = synced ? synced.map(function (x) { return BY[x.name]; }).filter(Boolean) : [];
    if (!opts.length) opts = OPS.filter(function (o) { return o.rarity >= 3; });
    if (!A.costOp || !opts.some(function (o) { return o.name === A.costOp; })) A.costOp = (opts[0] && opts[0].name) || "";
    var cur = A.costOp || ""; var o = BY[cur]; var st = stFor(cur, syncedByName);
    var defaultTarget = st && Number(st.elite) >= 2 ? "专三" : "精二";
    var target = A.costTarget || defaultTarget;
    var skillIdx = Number(A.costSkill || 0);
    var totals = {}; var notes = [];
    function add(id, n) { totals[id] = (totals[id] || 0) + n; }
    var curElite = st ? (Number(st.elite) || 0) : 0;
    if (o) {
      if (curElite < 1 && target !== "专三" || (target === "专三" && curElite < 1)) { if (o.promo && o.promo[0]) o.promo[0].forEach(function (x) { add(x[0], x[1]); }); }
      if (curElite < 2 && (target === "精二" || target === "专三" || target === "精二模组")) { if (o.promo && o.promo[1]) o.promo[1].forEach(function (x) { add(x[0], x[1]); }); }
      if (target === "专三") {
        var sk = o.skills && o.skills[skillIdx];
        if (sk) {
          var spec = 0;
          if (st && Array.isArray(st.skills)) { for (var si = 0; si < st.skills.length; si++) { if (sk.id && st.skills[si].id === sk.id) { spec = Number(st.skills[si].sp) || 0; break; } } }
          for (var lv = spec; lv < sk.mastery.length; lv++) (sk.mastery[lv].cost || []).forEach(function (x) { add(x[0], x[1]); });
          if (spec >= 3) notes.push("该技能已专三，无需额外专精材料");
        } else notes.push("专精技能数据待补");
      }
      if (target === "精二模组") notes.push("模组升级材料待补（未接入模组数据）");
    }
    var rows = Object.keys(totals).sort().map(function (id) {
      var have = Number(A.stock[id] || 0); var need = totals[id]; return [matNameCell(ITEMS[id] || ("材料 " + id)), String(need), '<input type="number" min="0" data-ark-stock="' + id + '" value="' + esc(String(have)) + '" style="width:80px">', String(Math.max(0, need - have))];
    });
    var stateText = "";
    if (st) stateText = '森空岛干员信息：' + esc(st.name) + ' · 当前 ' + (Number(st.elite) >= 2 ? "精二" : Number(st.elite) >= 1 ? "精一" : "精零") + ' Lv.' + esc(String(st.level)) + (Array.isArray(st.skills) && st.skills.length ? " · 技能专精 " + st.skills.map(function (x) { return esc(String(x.id).slice(-6)) + "=" + (x.sp || 0); }).join("/") : "");
    var statusLine = logged ? (synced ? stateText + '（已按当前练度自动扣除已达成部分）' : (A.arkOpsLoading ? "正在读取森空岛干员信息…" : "森空岛干员信息读取中/失败，可手动选择全部干员")) : "请先登录账户以读取森空岛干员信息（当前可按全部干员手动计算）";
    var optsHtml = opts.map(function (x) { var sx = stFor(x.name, syncedByName); return '<option value="' + esc(x.name) + '"' + (x.name === cur ? " selected" : "") + '>' + esc(x.name) + ' ' + x.rarity + '★' + (sx ? ' · 精' + (Number(sx.elite) || 0) + ' Lv.' + sx.level : '') + '</option>'; }).join("");
    var targetOpts = ["精一", "精二", "专三", "精二模组"].map(function (t) { return '<option value="' + t + '"' + (t === target ? " selected" : "") + '>' + t + '</option>'; }).join("");
    return '<div class="ark-head"><h2>养成计算</h2><span class="arch-en">GROWTH COST</span></div><p class="plan-note">自动读取森空岛已同步的明日方舟干员信息（等级/精英化/技能专精），选择目标练度后按 PRTS 晋升与专精材料计算缺口；纯本地只读，不含等级经验/技能 1-7 级/模组（待补）。</p>' +
      '<div class="ark-card">' + esc(statusLine) + '</div>' +
      '<div class="ark-toolbar"><select data-ark-cost-op>' + optsHtml + '</select><select data-ark-cost-target>' + targetOpts + '</select><select data-ark-cost-skill>' + ((o && o.skills) || []).map(function (s, i) { return '<option value="' + i + '"' + (i === skillIdx ? " selected" : "") + '>' + esc(s.name) + '</option>'; }).join("") + '</select>' + (logged && !synced && !A.arkOpsLoading ? '<button class="btn-ghost" type="button" data-ark-act="cost-refresh">读取森空岛干员</button>' : '') + '</div>' +
      (o ? '<p class="plan-note">干员：' + esc(o.name) + ' · 目标：' + esc(target) + (st ? ' · 当前精英化 ' + (Number(st.elite) || 0) : ' · 未读取到当前练度') + '</p>' : '<p class="ark-card">该干员数据待补。</p>') +
      (rows.length ? table(["材料", "需要", "已有", "缺口"], rows) : '<div class="ark-card">该目标没有需要补充的本地材料数据（已达成或数据待补）。</div>') + (notes.length ? '<p class="ark-err">' + esc(notes.join("；")) + '</p>' : '') +
      '<p class="ark-note">材料数据来自 PRTS character_table / item_table；未收录项标待补。</p>';
  };
  function stFor(name, map) { if (map && map[name]) return map[name]; if (A.arkOps) { for (var i = 0; i < A.arkOps.length; i++) if (A.arkOps[i].name === name) return A.arkOps[i]; } return null; }
  R.mastery = function () {
    var br = window.__SKLAND_BRIDGE__; var logged = !!(br && br.loggedIn && br.loggedIn());
    var synced = (A.arkOps && A.arkOps.length) ? A.arkOps : null;
    if (logged && !A.arkOpsTried && !A.arkOpsLoading) fetchArkOps();
    var syncedByName = {}; if (synced) synced.forEach(function (x) { syncedByName[x.name] = x; });
    var owned = synced ? synced.map(function (x) { return BY[x.name]; }).filter(Boolean) : [];
    var basePool = owned.length ? owned : OPS.filter(function (o) { return o.rarity >= 4; });
    if (!basePool.length) basePool = OPS.filter(function (o) { return o.rarity >= 5; }).slice(0, 60);
    var mr = A.masteryRar || "all", mp = A.masteryProf || "all";
    var profs = (D.professions || []).slice();
    OPS.forEach(function (x) { if (x.profession && profs.indexOf(x.profession) < 0) profs.push(x.profession); });
    var b = basePool.filter(function (o) { if (mr !== "all" && String(o.rarity) !== String(mr)) return false; if (mp !== "all" && o.profession !== mp) return false; return true; });
    if (!A.masteryOp || !BY[A.masteryOp] || !b.some(function (x) { return x.name === A.masteryOp; })) A.masteryOp = (b[0] && b[0].name) || "";
    var cur = A.masteryOp || ""; var o = BY[cur]; var skIdx = Number(A.masterySkill || 0);
    if (o && o.skills && skIdx >= o.skills.length) skIdx = 0;
    var sk = o && o.skills && o.skills[skIdx];
    var st = stFor(cur, syncedByName);
    var targetLabels = ["专一", "专二", "专三"]; var target = A.masteryTarget || "专三";
    var targetN = { "专一": 1, "专二": 2, "专三": 3 }[target] || 3;
    var curSpec = 0;
    if (st && Array.isArray(st.skills) && sk) { for (var si = 0; si < st.skills.length; si++) { if (st.skills[si].id === sk.id) { curSpec = Number(st.skills[si].sp) || 0; break; } } }
    var bonus = Math.max(0, Number(A.masteryBonus) || 0);
    var fmtH = function (sec) { if (!sec) return "无需训练"; var h = sec / 3600; return (Math.round(h * 100) / 100) + " 小时（约 " + Math.ceil(h) + " 小时）"; };
    var levels = []; var baseTime = 0; var totals = {};
    var levelRows = [];
    if (sk && sk.mastery) {
      for (var lv = curSpec; lv < targetN; lv++) {
        var m = sk.mastery[lv]; if (!m) continue;
        var lname = "专" + (lv + 1);
        levels.push(lname);
        var ltime = Number(m.time || 0); baseTime += ltime;
        (m.cost || []).forEach(function (x) { totals[x[0]] = (totals[x[0]] || 0) + x[1]; });
        var lcostHtml = (m.cost || []).map(function (x) { return '<span class="ark-mat-inline">' + matNameCell(ITEMS[x[0]] || ("材料 " + x[0])) + ' ×' + esc(String(x[1])) + '</span>'; }).join("");
        var ls = 0, lmiss = 0; (m.cost || []).forEach(function (x) { var v = matValueOf(x[0]); if (v == null) lmiss += x[1]; else ls += v * x[1]; });
        levelRows.push([esc(lname), fmtH(ltime), fmtH(ltime / (1 + bonus / 100)), lcostHtml || '无', lmiss ? ('部分待补') : (Math.round(ls * 10) / 10 + ' 理智')]);
      }
    }
    var est = baseTime / (1 + bonus / 100);
    var totalSanity = 0, missQty = 0;
    var matRows = Object.keys(totals).sort().map(function (id) {
      var v = matValueOf(id); var qty = totals[id];
      if (v == null) { missQty += qty; return [matNameCell(ITEMS[id] || ("材料 " + id)), String(qty), '待补', '待补']; }
      totalSanity += v * qty;
      return [matNameCell(ITEMS[id] || ("材料 " + id)), String(qty), (Math.round(v * 10) / 10) + ' 理智', (Math.round(v * qty * 10) / 10) + ' 理智'];
    });
    var stateLine = st ? ('森空岛已读取：' + esc(st.name) + ' · ' + (Number(st.elite) >= 2 ? "精二" : Number(st.elite) >= 1 ? "精一" : "精零") + ' Lv.' + esc(String(st.level)) + ' · 该技能当前专精 ' + curSpec) : (logged ? (A.arkOpsLoading ? "正在读取森空岛干员信息…" : "未读取到森空岛练度（按未专精计算）") : "未登录森空岛（按未专精计算；登录后自动读取当前专精）");
    var rows = [
      ["省操作方案", "保持当前训练位，不专门换训练员", "不需要换人（除非心情耗尽）", fmtH(est), "连续排队完成 " + (levels.length ? levels.join(" → ") : "无需剩余等级") + "；按上方加速 " + bonus + "% 估算"],
      ["极速方案", "训练位空闲时优先安排；训练员加成以游戏内实际为准（具体训练员数据待补）", "每完成一级可检查是否有更高加成训练员（待补）", fmtH(est), "理论最短时间 = PRTS 基础时间 ÷ (1 + 加速%)；若使用更高加成，把上方加速%调高即可重算"]
    ];
    return '<div class="ark-head"><h2>专精规划</h2><span class="arch-en">MASTERY PLAN</span></div><p class="plan-note">选择干员、技能和目标专精等级；已登录森空岛时自动读取当前专精并只计算剩余等级与材料；时间基于 PRTS 专精基础时间和你填写的加速比例。</p>' +
      '<div class="ark-card">' + esc(stateLine) + '</div>' +
      '<div class="ark-toolbar"><select data-ark-mastery-rar><option value="all">全部星级</option>' + [6,5,4,3,2,1].map(function (n) { return '<option value="' + n + '"' + (String(mr) === String(n) ? " selected" : "") + '>' + n + '★</option>'; }).join("") + '</select><select data-ark-mastery-prof><option value="all">全部职业</option>' + profs.map(function (p) { return '<option value="' + esc(p) + '"' + (mp === p ? " selected" : "") + '>' + esc(p) + '</option>'; }).join("") + '</select><select data-ark-mastery-op>' + b.map(function (x) { var sx = stFor(x.name, syncedByName); return '<option value="' + esc(x.name) + '"' + (x.name === cur ? " selected" : "") + '>' + esc(x.name) + ' ' + x.rarity + '★' + (sx ? ' · 精' + (Number(sx.elite) || 0) + ' Lv.' + sx.level : '') + '</option>'; }).join("") + '</select><select data-ark-mastery-skill>' + ((o && o.skills) || []).map(function (s, i) { return '<option value="' + i + '"' + (i === skIdx ? " selected" : "") + '>' + esc(s.name) + '</option>'; }).join("") + '</select><select data-ark-mastery-target>' + targetLabels.map(function (t) { return '<option value="' + t + '"' + (t === target ? " selected" : "") + '>' + t + '</option>'; }).join("") + '</select><label class="ark-pull-field">训练室/训练员加速（%）<input type="number" min="0" step="1" data-ark-mastery-bonus value="' + esc(String(bonus)) + '"></label>' + (logged && !synced && !A.arkOpsLoading ? '<button class="btn-ghost" type="button" data-ark-act="cost-refresh">读取森空岛干员</button>' : '') + '</div>' +
      (!b.length ? '<div class="ark-card">当前星级/职业筛选下没有可规划干员，请调整筛选。</div>' : '') +
      (o && sk ? '<div class="ark-mastery-summary"><div class="ark-card"><span>当前 → 目标</span><b>' + curSpec + ' → ' + targetN + '</b><em>' + (levels.length ? esc(levels.join(" → ")) : "已达成") + '</em></div><div class="ark-card"><span>PRTS 基础时间</span><b>' + (baseTime ? fmtH(baseTime) : "0 小时") + '</b><em>按加速 ' + bonus + '%：' + fmtH(est) + '</em></div><div class="ark-card"><span>剩余材料</span><b>' + Object.keys(totals).length + ' 种 / ' + costQty(totals) + ' 件</b><em>' + (missQty ? missQty + ' 件价值待补' : '参考 ' + (Math.round(totalSanity * 10) / 10) + ' 理智') + '</em></div></div>' : '<p class="ark-card">技能数据待补</p>') +
      '<h3 class="home-sec">省操作 / 极速方案</h3>' + table(["方案", "训练员", "换人时机", "预计时间", "说明"], rows) +
      '<h3 class="home-sec">剩余等级安排</h3>' + (levelRows.length ? table(["等级", "PRTS 基础时间", "预计时间", "需要材料（带图标）", "参考花费"], levelRows) : '<div class="ark-card">目标已达成，无需训练。</div>') +
      '<h3 class="home-sec">剩余专精材料</h3>' + (matRows.length ? table(["材料", "需要数量", "参考单价", "参考小计"], matRows) : '<div class="ark-card">目标已达成或无需额外材料。</div>') +
      '<p class="ark-note">专精基础时间与材料来自 PRTS skill_table / character_table；训练员具体加速数值与换人时机未收录，标“待补”；表中“预计时间”只按你填写的加速比例对基础时间做换算；材料图标来自 PRTS。</p>';
  };
  R.recruit = function () {
    var brR = window.__SKLAND_BRIDGE__;
    if (brR && brR.loggedIn && brR.loggedIn() && brR.rememberToken && brR.rememberToken() && !A.arkOps && !A.arkOpsLoading && !A.arkOpsError) fetchArkOps();
    var sel = A.recruitSel || [];
    var opts = TAGS.map(function (t) { return '<label class="ark-tag"><input type="checkbox" data-ark-recruit-tag="' + esc(t) + '"' + (sel.indexOf(t) >= 0 ? " checked" : "") + '>' + esc(t) + '</label>'; }).join("");
    var cands = REC.filter(function (o) { var ok = sel.every(function (t) { return o.tags.indexOf(t) >= 0; }); if (sel.indexOf("高级资深干员") >= 0 && o.rarity !== 6) ok = false; if (sel.indexOf("资深干员") >= 0 && o.rarity !== 5) ok = false; return ok; });
    var synced = !!((A.arkOps && A.arkOps.length) || (A.box && A.box.length));
    var boxMap = boxSet();
    function ownInfo(name) {
      var so = (A.arkOps || []).find(function (x) { return x && x.name === name; });
      if (!synced) return { owned: null, txt: "Box 未同步" };
      if (so) {
        var pr = (so.potentialRank != null) ? Number(so.potentialRank) : (so.potential != null ? Number(so.potential) : null);
        return { owned: true, txt: "已拥有" + (pr != null && isFinite(pr) ? " · " + (pr + 1) + " 潜" : " · 潜能未同步") };
      }
      if (boxMap[name]) return { owned: true, txt: "已拥有 · 潜能未同步" };
      return { owned: false, txt: "未拥有 · New" };
    }
    var rows = cands.map(function (o) { var oi = ownInfo(o.name); var op = BY[o.name] || OPS.find(function (x) { return x.name === o.name; }) || {}; var pic = op.avatar ? '<span class="recruit-ava"><img loading="lazy" src="' + esc(arkAssetUrl(op.avatar)) + '" alt="' + esc(o.name) + '" onerror="this.style.visibility=\'hidden\'"></span>' : ''; return [pic, esc(o.name), o.rarity + "★", '<span class="recruit-own ' + (oi.owned === true ? "is-owned" : oi.owned === false ? "is-new" : "") + '">' + esc(oi.txt) + '</span>', '<span class="recruit-pot">' + (oi.owned === true ? esc(oi.txt.indexOf("潜") >= 0 ? oi.txt.split("· ").pop() : "—") : "—") + '</span>', esc(o.tags.join(" / "))]; });
    var newN = 0, ownedN = 0; cands.forEach(function (o) { var oi = ownInfo(o.name); if (oi.owned === false) newN++; else if (oi.owned === true) ownedN++; });
    var summary = sel.length ? '<div class="ark-card"><b>公招候选分析</b>：共 ' + cands.length + ' 名 · 已拥有 ' + ownedN + ' 名 · 未拥有（可 New）' + newN + ' 名' + (synced ? '' : ' · 当前未同步 Box，无法判断拥有/潜能') + '</div>' : '';
    return '<div class="ark-head"><h2>公招计算</h2><span class="arch-en">RECRUITMENT</span></div><p class="plan-note">勾选标签（本地内置 PRTS 公开招募标签数据）计算可能干员与星级；高资/资深需 9 小时，4★及以下组合待补。</p>' +
      '<div class="ark-tag-list">' + opts + '</div><div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-act="recruit-clear">清空标签</button></div>' + summary +
      (sel.length ? (rows.length ? table(["照片", "可能干员", "星级", "拥有情况", "潜能", "全部标签"], rows) : '<div class="ark-card">当前本地数据未收录该组合；4★及以下或组合结果待补。</div>') : '<div class="ark-card">请选择标签；仅选择「高级资深干员」可列出 6★ 候选，仅选择「资深干员」列出 5★ 候选。</div>') +
      '<p class="ark-note">当前本地公招库 ' + REC.length + ' 名（5★/6★，来自 PRTS 公开招募页面）；4★及以下待补。已拥有/New/潜能来自森空岛同步的干员 Box（潜能=潜能等级+1，0 潜能显示 1 潜）。</p>';
  };
  R.cc = function () {
    var d = (window.__EF_CC_DATA__ && window.__EF_CC_DATA__.arknightsCC) || {};
    try { var ccb = document.querySelector('#ark-nav [data-ark-view="cc"]'); if (ccb) ccb.classList.toggle("cc-live", !!d.active); } catch (e) {}
    window.__EF_CC_GAME__ = "arknights";
    try { if (window.__EF_CC_MUSIC__) window.__EF_CC_MUSIC__.sync("arknights"); } catch (e) {}
    return '<div class="ark-head"><h2>危机合约</h2><span class="arch-en">ARKNIGHTS · CONTINGENCY CONTRACT</span></div>' + (window.__EF_CC_PANEL__ ? window.__EF_CC_PANEL__("arknights") : "");
  };
  R.rogue = function () {
    var br = window.__SKLAND_BRIDGE__; var logged = !!(br && br.loggedIn && br.loggedIn());
    if (logged && br.rememberToken && br.rememberToken() && !A.arkOps && !A.arkOpsLoading && !A.arkOpsError) fetchArkOps();
    var isOps = OPS.filter(isIsOnly);
    var owned = {}; (A.arkOps || []).forEach(function (x) { if (x && x.name) owned[x.name] = x; });
    var rows = isOps.slice().sort(function (a, b) { return (b.rarity - a.rarity) || String(a.name).localeCompare(String(b.name)); }).map(function (o) {
      var so = owned[o.name]; var ownTxt = logged ? (so ? '森空岛 Box 已拥有' : '森空岛 Box 未拥有') : '森空岛未同步';
      return '<article class="ark-archive-card is-static"><span class="ark-archive-ava"><img loading="lazy" src="' + esc(arkAssetUrl(o.avatar || "")) + '" alt="" onerror="this.style.visibility=\'hidden\'"></span><span class="ark-archive-meta"><b>' + esc(o.name) + '</b><em><span class="ark-star">' + esc(String(o.rarity || "")) + '★</span> ' + arkClassIcon(o.profession) + ' ' + esc(o.profession || "") + '</em><em>' + esc(ownTxt) + '</em></span></article>';
    }).join("");
    var syncN = Object.keys(owned).length;
    var isOpusSec = window.__EF_OPUS_SECTION_HTML__ ? window.__EF_OPUS_SECTION_HTML__("arkIs", "官方集成战略公告", "INTEGRATED STRATEGIES UPDATES", "收录官方 B 站账号发布的集成战略每月更新内容前瞻与大型内容拓展公告；已去重。") : '';
    return '<div class="ark-head"><h2>集成战略</h2><span class="arch-en">ARKNIGHTS · INTEGRATED STRATEGIES</span></div>' +
      '<p class="plan-note">活动 · 集成战略专区：收录集成战略专属预备干员，显示星级与职业；森空岛同步后读取你的 Box 拥有状态。集成战略主题与结局数据以森空岛后续公开接口为准。</p>' + isOpusSec +
      '<div class="ark-card"><b>森空岛数据</b>：' + (logged ? (A.arkOpsLoading && !A.arkOps ? '正在读取云端 Box…' : '已同步 Box，共 ' + syncN + ' 名干员') : '尚未完成森空岛同步') + (A.arkOpsError ? ' · ' + esc(A.arkOpsError) : '') + '<div class="ark-toolbar">' + (logged ? '<button class="btn-ghost" type="button" data-ark-act="riic-refresh-box">刷新森空岛 Box</button>' : '<button class="btn-ghost" type="button" data-ark-login="1">森空岛同步（扫码 / 凭证）</button>') + '</div></div>' +
      '<h3 class="home-sec">集会干员 · 预备干员（' + isOps.length + ' 名）</h3><div class="ark-archive-grid">' + (rows || '<div class="ark-card">暂无集成战略预备干员</div>') + '</div>' +
      '<p class="ark-note">说明：预备干员为集成战略临时招募干员，不属于常规干员列表；已从角色技能、剧情专区干员档案报道等常规列表中移除，统一放在此处。</p>';
  };
  R.wiki = function () {
    var q = A.wikiQ || ""; var rar = A.wikiRar || "all"; var cls = A.wikiCls || "all"; var room = A.wikiRoom || "all"; var tag = A.wikiTag || "all"; var unlock = A.wikiUnlock || "all";
    var rooms = []; OPS.forEach(function (o) { (o.base || []).forEach(function (b) { if (rooms.indexOf(b.room) < 0) rooms.push(b.room); }); });
    var tags = []; OPS.forEach(function (o) { wikiTags(o).forEach(function (t) { if (tags.indexOf(t) < 0) tags.push(t); }); });
    function unlockKind(u) { u = String(u || ""); if (/初始/.test(u)) return "initial"; if (/精英|精[一二12]/.test(u)) return "elite"; return "other"; }
    function skillTagsOf(b) { var out = []; if (b.room) out.push(b.room); var t = b.desc || ""; [["效率提升", /效率|生产力|速度/], ["心情", /心情/], ["线索", /线索/], ["订单", /订单/], ["贸易", /贸易/], ["制造", /制造/], ["发电", /发电/], ["会客", /会客/], ["训练", /训练/], ["宿舍", /宿舍/], ["加工", /加工/], ["回收", /回收/], ["副产物", /副产品|副产物/], ["专精", /专精/]].forEach(function (y) { if (y[1].test(t) && out.indexOf(y[0]) < 0) out.push(y[0]); }); return out; }
    function skillMatches(o, b) {
      if (room !== "all" && b.room !== room) return false;
      if (unlock !== "all" && unlockKind(b.unlock) !== unlock) return false;
      if (tag !== "all" && skillTagsOf(b).indexOf(tag) < 0) return false;
      if (q) {
        var ql = q.toLowerCase(); var inOp = (o.name + " " + o.profession).toLowerCase().indexOf(ql) >= 0;
        if (!inOp && (b.name + " " + (b.desc || "") + " " + (b.room || "") + " " + (b.unlock || "")).toLowerCase().indexOf(ql) < 0) return false;
      }
      return true;
    }
    var list = [];
    OPS.forEach(function (o) {
      if (!o.base || !o.base.length) return;
      if (rar !== "all" && String(o.rarity) !== String(rar)) return;
      if (cls !== "all" && o.profession !== cls) return;
      var skills = o.base.filter(function (b) { return skillMatches(o, b); });
      if (skills.length) list.push({ o: o, skills: skills });
    });
    var cards = list.map(function (it) {
      var o = it.o;
      var skHtml = it.skills.map(function (sk) {
        var kind = unlockKind(sk.unlock); var stags = skillTagsOf(sk);
        return '<div class="bs-skill"><div class="bs-skill-head"><b>' + esc(sk.name) + '</b><span class="bs-unlock bs-' + kind + '">' + esc(sk.unlock || "初始解锁") + '</span><span class="bs-room">' + esc(sk.room || "") + '</span></div><p>' + esc(sk.desc || "") + '</p>' + (stags.length ? '<div class="bs-tags">' + stags.map(function (t) { return '<span class="wiki-tag">#' + esc(t) + '</span>'; }).join("") + '</div>' : '') + '</div>';
      }).join("");
      return '<article class="bs-card"><div class="bs-head"><img loading="lazy" src="' + esc(o.avatar || "") + '" alt="" onerror="this.style.display=\'none\'"><div><b>' + esc(o.name) + '</b><span>' + o.rarity + '★ · ' + arkClassIcon(o.profession) + esc(o.profession) + '</span></div></div>' + skHtml + '</article>';
    }).join("");
    var skillCount = list.reduce(function (n, it) { return n + it.skills.length; }, 0);
    return '<div class="ark-head"><h2>基建技能</h2><span class="arch-en">ARKNIGHTS BASE SKILLS</span></div><p class="plan-note">基建技能筛选与展示：星级 / 职业 / 工作房间 / 技能标签 / 解锁条件 / 关键词搜索；选择房间或条件后只显示匹配的技能。数据来自 PRTS 最新 gamedata。</p>' +
      '<div class="ark-toolbar"><select data-ark-wiki="rar"><option value="all">全部星级</option>' + [6, 5, 4, 3, 2, 1].map(function (n) { return '<option value="' + n + '"' + (String(rar) === String(n) ? " selected" : "") + '>' + n + '★</option>'; }).join("") + '</select>' +
      '<select data-ark-wiki="cls"><option value="all">全部职业</option>' + (D.professions || []).map(function (p) { return '<option value="' + esc(p) + '"' + (cls === p ? " selected" : "") + '>' + esc(p) + '</option>'; }).join("") + '</select>' +
      '<select data-ark-wiki="room"><option value="all">全部工作房间</option>' + rooms.map(function (x) { return '<option value="' + esc(x) + '"' + (room === x ? " selected" : "") + '>' + esc(x) + '</option>'; }).join("") + '</select>' +
      '<select data-ark-wiki="tag"><option value="all">全部技能标签</option>' + tags.map(function (x) { return '<option value="' + esc(x) + '"' + (tag === x ? " selected" : "") + '>' + esc(x) + '</option>'; }).join("") + '</select>' +
      '<select data-ark-wiki="unlock"><option value="all">全部解锁条件</option><option value="initial"' + (unlock === "initial" ? " selected" : "") + '>初始解锁</option><option value="elite"' + (unlock === "elite" ? " selected" : "") + '>精英化提升 / 解锁</option></select>' +
      '<input type="search" data-ark-wiki-q placeholder="搜索干员 / 技能名 / 效果…" value="' + esc(q) + '"><button class="btn-ghost" type="button" data-ark-wiki-clear="1">清除选择</button></div>' +
      '<p class="ark-muted">共 ' + list.length + ' 名干员 · ' + skillCount + ' 条技能（数据来自 PRTS，' + OPS.length + ' 名干员中 ' + OPS.filter(function (o) { return o.base && o.base.length; }).length + ' 名有基建技能）</p>' +
      (cards ? '<div class="bs-grid">' + cards + '</div>' : '<div class="ark-card">没有符合筛选的干员（该条件数据待补）。</div>');
  };
  function wikiTags(o) { var out = []; (o.base || []).forEach(function (b) { if (b.room) out.push(b.room); var t = b.desc || ""; [["效率", /效率|生产力|速度/, "效率提升"], ["心情", /心情/, "心情"], ["线索", /线索/, "线索"], ["订单", /订单/, "订单"], ["贸易", /贸易/, "贸易"], ["制造", /制造/, "制造"], ["发电", /发电/, "发电"], ["会客", /会客/, "会客"], ["训练", /训练/, "训练"], ["宿舍", /宿舍/, "宿舍"]].forEach(function (x) { if (x[1].test(t) && out.indexOf(x[2]) < 0) out.push(x[2]); }); }); return out; }
  function assistantReply(q, style) {
    var s = String(q || "").trim();
    if (!s) return "请输入问题，例如「243 怎么排」「高资怎么选」「技能 制造站」。";
    if (/243|153|252|333|342/.test(s)) { var k = (s.match(/243|153|252|333|342/) || ["243"])[0]; var r = []; var old = A.layout; A.layout = k; var sc = generateSchedule(); A.layout = old; sc.slice(0, 6).forEach(function (x) { r.push(x.name + "：" + (x.a.join("、") || "待补") + " / " + (x.b.join("、") || "待补")); }); return "布局 " + k + " 预设参考（按本地 Box 规则推荐，非求解器）：\n" + r.join("\n") + "\n完整表见「基建排班」。"; }
    if (/高资|高级资深/.test(s)) { var six = REC.filter(function (o) { return o.rarity === 6; }).slice(0, 18).map(function (o) { return o.name; }); return "6★ 公招候选（需 9 小时；本地库 " + REC.length + " 名 5★/6★）：" + (six.join("、") || "待补"); }
    if (/公招|标签/.test(s)) return "公招：先选高资/资深，再选 2–3 个标签；本地库仅收录 5★/6★ 标签组合，4★及以下待补。详见「公招计算」。";
    if (/练|培养/.test(s)) { var b = boxOps().sort(function (a, c) { return (c.rarity - a.rarity) || (c.base.length - a.base.length); }); return b.length ? "按 Box 规则优先：" + b.slice(0, 8).map(function (o) { return o.name + "(" + o.rarity + "★)"; }).join("、") + "；理由见「练卡建议」。" : "尚未设置本地 Box，请先在「基建排班」勾选干员。"; }
    if (/技能|制造|贸易|发电|控制中枢/.test(s)) { var kws = s.split(/\s+/); var hits = []; OPS.forEach(function (o) { (o.base || []).forEach(function (b) { if (kws.some(function (w) { return w && (o.name.indexOf(w) >= 0 || b.name.indexOf(w) >= 0 || b.room.indexOf(w) >= 0 || b.desc.indexOf(w) >= 0); }) && hits.length < 12) hits.push(o.name + "：" + b.name + "（" + b.room + "）"); }); }); return hits.length ? "本地技能匹配：\n" + hits.join("\n") : "本地数据未找到匹配；可到「技能 Wiki」筛选，缺失项标待补。"; }
    var byName = BY[s] || OPS.filter(function (o) { return o.name.indexOf(s) >= 0; })[0];
    if (byName) return byName.name + " " + byName.rarity + "★ " + byName.profession + "：\n" + (byName.base.length ? byName.base.map(function (b) { return "- " + b.name + "（" + b.room + " / " + b.unlock + "）：" + b.desc; }).join("\n") : "基建技能待补");
    return (style === "krooster" ? "可露希尔：本店只查本地数据。试试问「243 怎么排」「高资怎么选」「制造站技能」。\n" : "本地规则助手：") + "未找到直接结果；可试试「243 怎么排」「公招 高资」「技能 制造站」或干员名。";
  }
  R.assistant = function () {
    return '<div class="ark-head"><h2>智能助理</h2><span class="arch-en">LOCAL ASSISTANT</span></div><p class="plan-note">纯本地规则问答/搜索助手：调用本地技能、公招、排班数据；不接外部 API，不假装云端 AI。</p>' +
      '<div class="ark-toolbar"><input type="search" data-ark-chat-input placeholder="例如：243怎么排 / 公招高资怎么选 / 技能 制造站"><button class="btn-ghost" type="button" data-ark-act="assistant-ask">提问</button></div>' +
      '<div class="ark-quick"><button class="btn-ghost" type="button" data-ark-quick="243怎么排">243怎么排</button><button class="btn-ghost" type="button" data-ark-quick="公招高资怎么选">公招高资怎么选</button><button class="btn-ghost" type="button" data-ark-quick="技能 制造站">技能 制造站</button><button class="btn-ghost" type="button" data-ark-quick="练谁">练谁</button></div>' +
      (A.chat ? '<div class="ark-chat"><b>你：</b>' + esc(A.chatQ || "") + '<pre>' + esc(A.chat) + '</pre></div>' : '<div class="ark-card">输入问题或点快捷问题；回答仅依据本地数据。</div>');
  };
  R.krooster = function () {
    return '<div class="ark-head"><h2>可露希尔助理</h2><span class="arch-en">KROOSER ASSISTANT</span></div><p class="plan-note">可露希尔风格的本地规则助手：查本地技能/公招/排班/Box；不联网、不调用外部 API。</p>' +
      '<div class="ark-toolbar"><input type="search" data-ark-krooster-input placeholder="可露希尔，243 怎么排？公招高资怎么选？"><button class="btn-ghost" type="button" data-ark-act="krooster-ask">问可露希尔</button></div>' +
      '<div class="ark-quick"><button class="btn-ghost" type="button" data-ark-krooster-quick="243怎么排">243 怎么排</button><button class="btn-ghost" type="button" data-ark-krooster-quick="高资怎么选">高资怎么选</button><button class="btn-ghost" type="button" data-ark-krooster-quick="制造站技能">制造站技能</button></div>' +
      (A.krooster ? '<div class="ark-chat"><b>你：</b>' + esc(A.kroosterQ || "") + '<pre>' + esc(A.krooster) + '</pre></div>' : '<div class="ark-card">可露希尔只查本地货架：技能、公招、排班和你的 Box。</div>');
  };
  function loadArkInfo() {
    var box = document.getElementById("ark-info-box"); if (!box) return;
    var br = window.__SKLAND_BRIDGE__;
    if (!br || !br.loggedIn() || !br.rememberToken || !br.rememberToken()) { box.textContent = "请先登录账户"; return; }
    box.textContent = "正在从森空岛读取明日方舟理智与基建…";
    fetch(br.apiBase() + "/ark-info", { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json", "X-Session-Id": arkGachaSid() }, body: JSON.stringify({ token: br.rememberToken() }) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.error) throw new Error(j.error || "读取失败"); return j; });
    }).then(function (j) {
      var s = (j && j.summary) || {}; var ap = s.ap || {}; var b = s.building || {};
      var rooms = ["control", "powers", "manufactures", "tradings", "dormitories"].map(function (k) { var v = b[k]; var n = Array.isArray(v) ? v.length : (v ? 1 : 0); var lv = []; if (Array.isArray(v)) v.forEach(function (x) { lv.push(x.level); }); else if (v) lv.push(v.level); return (k === "control" ? "控制中枢" : k === "powers" ? "发电站" : k === "manufactures" ? "制造站" : k === "tradings" ? "贸易站" : "宿舍") + "：" + n + " 间" + (lv.length ? "（等级 " + lv.join("/") + "）" : ""); });
      var controlChars = (b.control && b.control.chars || []).filter(Boolean).join("、") || "待补";
      box.innerHTML = '<div class="ark-kv"><div><span>账号 / 等级：</span>' + esc((s.name || "待补") + " / " + (s.level == null ? "待补" : "Lv." + s.level)) + '</div>' +
        '<div><span>当前理智 / 上限：</span>' + esc(ap.current == null ? "待补" : (ap.current + " / " + (ap.max == null ? "待补" : ap.max))) + (ap.completeRecoveryTime ? "（恢复完成时间戳 " + esc(String(ap.completeRecoveryTime)) + "）" : "") + '</div>' +
        '<div><span>干员数：</span>' + esc(s.charsCount == null ? "待补" : String(s.charsCount)) + '</div>' +
        '<div><span>基建：</span>' + esc(rooms.join(" · ")) + '</div>' +
        '<div><span>控制中枢干员：</span>' + esc(controlChars) + '</div>' +
        '<div><span>无人机：</span>' + esc(b.labor ? ("当前 " + b.labor.value + " / 上限 " + b.labor.maxValue) : "待补") + '</div>' +
        '<div><span>疲劳干员：</span>' + esc(b.tiredChars == null ? "待补" : String(b.tiredChars) + " 名") + '</div></div>' +
        '<p class="ark-note">数据来自森空岛 player.getInfo（明日方舟角色卡）：status.ap 理智 + building 基建房间/干员；不保存原始数据。</p>';
    }).catch(function (e) { box.textContent = /登录|LOGIN/.test(e.message || "") ? "请先登录账户" : (e.message || "读取失败"); });
  }
  function md5hex(str) {
    var bytes = unescape(encodeURIComponent(String(str))), K = [], S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
    for (var i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
    var bitLen = bytes.length * 8, msg = bytes + String.fromCharCode(0x80);
    while (msg.length % 64 !== 56) msg += String.fromCharCode(0);
    msg += String.fromCharCode(bitLen & 255, (bitLen >>> 8) & 255, (bitLen >>> 16) & 255, (bitLen >>> 24) & 255, 0, 0, 0, 0);
    var a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    for (var off = 0; off < msg.length; off += 64) {
      var M = []; for (var j = 0; j < 16; j++) { var idx = off + j * 4; M[j] = (msg.charCodeAt(idx) | (msg.charCodeAt(idx + 1) << 8) | (msg.charCodeAt(idx + 2) << 16) | (msg.charCodeAt(idx + 3) << 24)) >>> 0; }
      var A = a0, B = b0, C = c0, D = d0;
      for (var j2 = 0; j2 < 64; j2++) {
        var F, g;
        if (j2 < 16) { F = (B & C) | (~B & D); g = j2; }
        else if (j2 < 32) { F = (D & B) | (~D & C); g = (5 * j2 + 1) % 16; }
        else if (j2 < 48) { F = B ^ C ^ D; g = (3 * j2 + 5) % 16; }
        else { F = C ^ (B | ~D); g = (7 * j2) % 16; }
        F = (F + A + K[j2] + M[g]) >>> 0;
        A = D; D = C; C = B; B = (B + ((F << S[j2]) | (F >>> (32 - S[j2])))) >>> 0;
      }
      a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
    }
    function hex(n) { var out = ""; for (var i = 0; i < 4; i++) out += ("0" + ((n >>> (i * 8)) & 255).toString(16)).slice(-2); return out; }
    return hex(a0) + hex(b0) + hex(c0) + hex(d0);
  }
  function itemIconURL(name) { if (!name) return ""; var fn = "道具_带框_" + name + ".png"; var h = md5hex(fn); return "https://media.prts.wiki/" + h.charAt(0) + "/" + h.slice(0, 2) + "/" + encodeURIComponent(fn); }
  function arkPlainDetail(t) { return String(t == null ? "" : t).replace(/https?:\/\/[^\s，。；、）)】]+/gi, "").replace(/www\.[^\s，。；、）)】]+/gi, "").replace(/[\t ]*[\r\n]+[\t ]*/g, " ").replace(/\s{2,}/g, " ").trim(); }
  function itemIconHTML(name, cls) { if (!name) return ""; return '<img class="' + (cls || "ark-item-icon") + '" src="' + esc(itemIconURL(name)) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">'; }
  function matNameCell(name) { return '<span class="ark-mat-name">' + itemIconHTML(name) + '<span>' + esc(name) + '</span></span>'; }
  function fetchActivityStore(force) {
    if (A.actStoreLoading) return;
    if (A.actStoreFetched && !force) return;
    A.actStoreLoading = true; A.actStoreFetched = true;
    fetch("https://backend.yituliu.cn/item/v5/store/activity", { headers: { "Accept": "application/json" } }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.code === 200 && Array.isArray(j.data)) {
        A.actStore = j.data; A.actStoreUpdated = new Date().toLocaleString("zh-CN", { hour12: false });
        try { localStorage.setItem("ark_activity_store_v1", JSON.stringify({ t: A.actStoreUpdated, d: j.data })); } catch (e) {}
      }
      A.actStoreLoading = false;
      if (A.view === "mat" && A.matTab === "shop") render("mat");
    }).catch(function () { A.actStoreLoading = false; if (A.view === "mat" && A.matTab === "shop") render("mat"); });
  }
  function matRecFor(id) { var a = (ECON.stageRecs || []); if (!a.length) return null; for (var i = 0; i < a.length; i++) if (String(a[i].itemId) === String(id)) return a[i]; return a[0]; }
  function matOccLabel(occ) { return { ALWAYS: "稳定", OFTEN: "较常见", USUAL: "一般", SOMETIMES: "较少", ALMOST: "较稳定" }[occ] || (occ || "待补"); }
  function costTotals(op, kind) {
    var totals = {}; function add(id, n) { totals[id] = (totals[id] || 0) + n; }
    if (!op) return totals;
    if (kind === "精一" || kind === "精二") {
      if (op.promo && op.promo[0]) op.promo[0].forEach(function (x) { add(x[0], x[1]); });
      if (kind === "精二" && op.promo && op.promo[1]) op.promo[1].forEach(function (x) { add(x[0], x[1]); });
    } else {
      var lv = { "专一": 1, "专二": 2, "专三": 3 }[kind] || 1;
      (op.skills || []).forEach(function (sk) { for (var i = 0; i < lv; i++) { var m = (sk.mastery || [])[i]; if (m) (m.cost || []).forEach(function (x) { add(x[0], x[1]); }); } });
    }
    return totals;
  }
  function costQty(totals) { return Object.keys(totals).reduce(function (n, k) { return n + Number(totals[k] || 0); }, 0); }
  function pullResultHTML(v) {
    v = v || {};
    var num = function (x) { return Math.max(0, Number(x) || 0); };
    var jade = num(v.jade), stone = num(v.originite), single = num(v.single), ten = num(v.ten), weekly = num(v.weekly), weeks = num(v.weeks), pity = Math.min(98, Math.max(0, Math.floor(num(v.pity))));
    var currentJade = jade + stone * 180 + single * 600 + ten * 6000;
    var futureJade = weekly * weeks;
    var currentPulls = Math.floor(currentJade / 600), futurePulls = Math.floor(futureJade / 600), total = currentPulls + futurePulls;
    var next = pity + 1; var rate = next <= 50 ? 2 : Math.min(100, 2 + (next - 50) * 2);
    var exp = 0, surv = 1;
    for (var n = next; n <= 99; n++) { var r = n <= 50 ? 2 : Math.min(100, 2 + (n - 50) * 2); exp += surv * (r / 100) * (n - pity); surv *= (1 - r / 100); }
    if (surv > 0) exp += surv * (99 - pity);
    var pNone = 1; for (var k = 1; k <= Math.min(total, 500); k++) { var rn = pity + k; var rr = rn <= 50 ? 2 : Math.min(100, 2 + (rn - 50) * 2); pNone *= (1 - rr / 100); }
    var atLeast = total > 0 ? (1 - pNone) * 100 : 0;
    var to300 = Math.max(0, 300 - total);
    var parts = [
      { name: "现有合成玉", val: jade, color: "#7CC4FF" },
      { name: "源石折算", val: stone * 180, color: "#B58BFF" },
      { name: "单抽凭证", val: single * 600, color: "#9ED8A7" },
      { name: "十连凭证", val: ten * 6000, color: "#F0CE8A" },
      { name: "未来周收入", val: futureJade, color: "#FF8E6B" }
    ];
    var totalVal = parts.reduce(function (a, x) { return a + x.val; }, 0);
    var pie = "", legend = "";
    if (totalVal > 0) {
      var circ = 2 * Math.PI * 42, offset = 0;
      parts.forEach(function (x) {
        if (x.val <= 0) return;
        var len = circ * x.val / totalVal, pct = (x.val / totalVal * 100);
        pie += '<circle cx="60" cy="60" r="42" fill="none" stroke="' + x.color + '" stroke-width="18" stroke-dasharray="' + len.toFixed(2) + ' ' + circ.toFixed(2) + '" stroke-dashoffset="' + (-offset).toFixed(2) + '" transform="rotate(-90 60 60)"><title>' + esc(x.name) + '：' + x.val + ' 玉（' + pct.toFixed(1) + '%）</title></circle>';
        offset += len;
        legend += '<div class="ark-pie-item"><span class="ark-pie-dot" style="background:' + x.color + '"></span><span class="ark-pie-name">' + esc(x.name) + '</span><span class="ark-pie-val">' + x.val + ' 玉 · ' + Math.floor(x.val / 600) + ' 抽 · ' + pct.toFixed(1) + '%</span></div>';
      });
      pie = '<svg class="ark-pie" viewBox="0 0 120 120" role="img" aria-label="抽数来源占比饼图"><circle cx="60" cy="60" r="42" fill="none" stroke="#1B1F24" stroke-width="18"></circle>' + pie + '<text x="60" y="57" text-anchor="middle" fill="#E8EEF5" font-size="15" font-family="ui-monospace,monospace">' + total + '</text><text x="60" y="72" text-anchor="middle" fill="#8B98A8" font-size="8" font-family="ui-monospace,monospace">预计总抽数</text></svg>';
    } else {
      pie = '<svg class="ark-pie" viewBox="0 0 120 120" role="img" aria-label="暂无数据"><circle cx="60" cy="60" r="42" fill="none" stroke="#1B1F24" stroke-width="18"></circle><text x="60" y="63" text-anchor="middle" fill="#8B98A8" font-size="9" font-family="ui-monospace,monospace">暂无抽数</text></svg>';
      legend = '<div class="ark-pie-item"><span class="ark-pie-name" style="color:var(--dim)">填写合成玉/源石/凭证或周收入后显示来源占比</span></div>';
    }
    return '<div class="ark-card"><b>合计可抽：' + total + ' 抽</b>（现有 ' + currentPulls + ' 抽 + 未来 ' + futurePulls + ' 抽）<br>' +
      '合成玉等价合计：' + (currentJade + futureJade) + ' 玉<br>' +
      '距离 300 抽限定井还差：' + to300 + ' 抽' + (total >= 300 ? '（已够 1 井）' : '') + '<br>' +
      '当前垫抽 ' + pity + ' 抽 → 下一抽六星率 ' + rate + '%（50 抽后每抽 +2%，100% 封顶）<br>' +
      '预计到下一个六星还需约 ' + exp.toFixed(1) + ' 抽；这 ' + total + ' 抽内至少出 1 个六星的概率约 ' + atLeast.toFixed(1) + '%</div>' +
      '<div class="ark-card ark-pie-card"><div class="ark-pie-wrap">' + pie + '<div class="ark-pie-legend"><h3 class="home-sec">抽数来源占比</h3>' + legend + '</div></div></div>' +
      '<p class="ark-note">按明日方舟常规六星保底规则估算：前 50 抽 2%，第 51 抽起每抽 +2%；未计入限定池特殊规则/赠抽/签到，结果仅供参考。饼图按合成玉等价来源统计，周收入计入“未来周收入”。</p>';
  }
  var MAT_VALUE = {};
  (ECON.stageRecs || []).forEach(function (r) { if (r.value != null) MAT_VALUE[String(r.itemId)] = Number(r.value); });
  function matValueOf(id) { return MAT_VALUE[String(id)] != null ? MAT_VALUE[String(id)] : null; }
  function stageChartHTML(rec) {
    var stages = (rec && rec.stages) || [];
    if (!stages.length) return '';
    var data = stages.slice(0, 5).slice().sort(function (a, b) { return a.exp - b.exp; });
    var max = Math.max.apply(null, data.map(function (x) { return x.exp; })) || 1;
    var W = 620, H = 230, padL = 42, padR = 16, padT = 18, padB = 46;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var bars = data.map(function (x, i) {
      var bw = Math.min(64, plotW / data.length * 0.62);
      var step = plotW / data.length;
      var cx = padL + step * i + step / 2;
      var bh = Math.max(2, plotH * x.exp / max);
      var y = padT + plotH - bh;
      var color = i === 0 ? "#9ED8A7" : "#7CC4FF";
      return '<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="3" fill="' + color + '" opacity="' + (i === 0 ? "1" : ".72") + '"><title>' + esc(x.code + " " + x.name + "：期望 " + x.exp + " 理智/个 · 掉率 " + x.rate + "%") + '</title></rect>' +
        '<text x="' + cx.toFixed(1) + '" y="' + (y - 6).toFixed(1) + '" text-anchor="middle" fill="' + color + '" font-size="11" font-family="ui-monospace,monospace">' + x.exp + '</text>' +
        '<text x="' + cx.toFixed(1) + '" y="' + (H - padB + 16) + '" text-anchor="middle" fill="#C9D2DC" font-size="11" font-family="ui-monospace,monospace">' + esc(x.code) + '</text>' +
        '<text x="' + cx.toFixed(1) + '" y="' + (H - padB + 31) + '" text-anchor="middle" fill="#8B98A8" font-size="9" font-family="ui-monospace,monospace">掉率 ' + x.rate + '%</text>';
    }).join("");
    var grid = [0, 0.25, 0.5, 0.75, 1].map(function (p) {
      var y = padT + plotH * (1 - p);
      return '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="#1B1F24" stroke-width="1"></line><text x="' + (padL - 6) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end" fill="#8B98A8" font-size="9" font-family="ui-monospace,monospace">' + Math.round(max * p) + '</text>';
    }).join("");
    return '<div class="ark-chart-card"><div class="ark-chart-head"><b>关卡期望理智对比</b><span>柱越低越省理智（单位：理智/个，最多显示前 5 个常驻关卡）</span></div>' +
      '<svg class="ark-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(rec.name) + ' 各关卡期望理智对比柱状图">' + grid +
      '<line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (W - padR) + '" y2="' + (padT + plotH) + '" stroke="#3A424C" stroke-width="1"></line>' +
      bars + '<text x="' + padL + '" y="14" fill="#8B98A8" font-size="9" font-family="ui-monospace,monospace">期望理智</text></svg>' +
      '<p class="ark-note">绿色为当前最优关卡；柱高表示单件期望理智（单次理智 ÷ 单件掉率），越低越省理智。</p></div>';
  }
  var arkPacksLoading = false;
  function loadArkPacksData() {
    if (window.__ARK_PACKS__ || arkPacksLoading) return;
    arkPacksLoading = true;
    var sc = document.createElement("script"); sc.charset = "utf-8";
    sc.src = window.__EF_DATA_URL__ ? window.__EF_DATA_URL__("arknights-packs-data.js") : "arknights-packs-data.js?v=20261225d";
    sc.onload = function () { arkPacksLoading = false; if (A.view === "mat" && A.matTab === "pack") render("mat"); };
    sc.onerror = function () { arkPacksLoading = false; };
    document.body.appendChild(sc);
  }
  function fetchPackStore() {
    if (A.packStoreLoading) return;
    A.packStoreLoading = true; A.packStoreTried = true;
    if (A.view === "mat" && A.matTab === "pack") render("mat");
    fetch("https://backend.yituliu.cn/item/v5/store/pack", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (j) {
      A.packStoreLoading = false;
      if (j && j.code === 200 && Array.isArray(j.data) && j.data.length) { A.packStore = j.data; A.packStoreUpdated = new Date().toLocaleString("zh-CN"); }
      if (A.view === "mat" && A.matTab === "pack") render("mat");
    }).catch(function () { A.packStoreLoading = false; if (A.view === "mat" && A.matTab === "pack") render("mat"); });
  }
  function packItemValue(id, values) {
    if (values && values[id] && values[id].value != null) return Number(values[id].value);
    var v = matValueOf(id); return v == null ? null : v;
  }
  function packContents(p) {
    var out = [], seen = {};
    (p.packContent || []).forEach(function (c) { var id = String(c.itemId || ""); if (!id) return; var qty = Number(c.quantity) || 0; if (qty <= 0) return; if (seen[id]) { seen[id].qty += qty; return; } var x = { id: id, name: c.itemName || id, qty: qty }; seen[id] = x; out.push(x); });
    [["orig", "4002", "至纯源石", Number(p.originium) || 0], ["oru", "4003", "合成玉", Number(p.orundum) || 0], ["tkt", "7003", "寻访凭证", Number(p.gachaTicket) || 0], ["tkt10", "7004", "十连寻访凭证", Number(p.tenGachaTicket) || 0]].forEach(function (x) {
      if (x[3] <= 0 || seen[x[1]]) return; var o = { id: x[1], name: x[2], qty: x[3] }; seen[x[1]] = o; out.push(o);
    });
    return out;
  }
  function packCalc(p, values) {
    var cs = packContents(p); var total = 0, missing = 0;
    cs.forEach(function (c) { var v = packItemValue(c.id, values); if (v == null) missing += c.qty; else total += v * c.qty; c.value = v; c.subtotal = v == null ? null : v * c.qty; });
    var price = Number(p.price) || 0; var baseline = (185 * 135) / 648;
    return { contents: cs, price: price, total: total, missing: missing, perYuan: price > 0 ? total / price : null, ratio: (price > 0 && baseline) ? (total / price) / baseline * 100 : null };
  }
  R.mat = function () {
    var tabs = [["stage", "关卡推荐"], ["shop", "商店性价比"], ["value", "物品价值表"], ["cost", "精英化与专精性价比"], ["pack", "礼包性价比"]];
    var head = '<div class="ark-head"><h2>材料收益</h2><span class="arch-en">MATERIALS</span></div><p class="plan-note">参考一图流掉落统计与 PRTS 关卡数据：期望理智 = 单次理智 ÷ 单件掉率；仅统计常驻关卡，结果为参考值，不提供外部跳转。</p>' +
      '<div class="ark-toolbar">' + tabs.map(function (t) { return '<button type="button" class="btn-ghost' + (A.matTab === t[0] ? " is-active" : "") + '" data-ark-mat-tab="' + t[0] + '">' + t[1] + '</button>'; }).join("") + '</div>';
    var recs = ECON.stageRecs || [];
    if (A.matTab === "stage") {
      if (!recs.length) return head + '<div class="ark-card">关卡推荐数据待补</div>';
      var cur = matRecFor(A.matItem); A.matItem = cur.itemId;
      var opts = recs.map(function (r) { return '<option value="' + esc(r.itemId) + '"' + (String(r.itemId) === String(A.matItem) ? " selected" : "") + '>' + esc(r.name) + ' T' + esc(String(r.tier)) + '</option>'; }).join("");
      var rows = (cur.stages || []).map(function (st, i) { return [esc(st.code), esc(st.name), st.ap + ' 理智', st.rate + '%', st.exp + ' 理智/个', esc(String(st.samples)), i === 0 ? '最优' : '']; });
      var best = (cur.stages || [])[0];
      return head + '<div class="ark-toolbar"><select data-ark-mat-item>' + opts + '</select><span class="ark-muted">常驻关卡 · 按期望理智从低到高排序</span></div>' +
        (best ? '<div class="ark-card"><b>' + esc(cur.name) + '</b> · 最优关卡 <b>' + esc(best.code) + ' ' + esc(best.name) + '</b> · 期望 <b>' + best.exp + ' 理智/个</b> · 掉率 ' + best.rate + '% · 样本 ' + esc(String(best.samples)) + '</div>' : '') +
        stageChartHTML(cur) +
        table(["关卡", "名称", "单次理智", "单件掉率", "期望理智", "样本数", "推荐"], rows) + '<p class="ark-note">掉率来自公开掉落统计（quantity/times）；样本较少的关卡仅供参考；活动关卡随版本轮换，未列入常驻推荐。</p>';
    }
    if (A.matTab === "shop") {
      fetchActivityStore(false);
      var acts = A.actStore || [];
      var updated = A.actStoreUpdated ? '最后更新：' + esc(A.actStoreUpdated) + ' · ' : '';
      if (!acts.length) return head + '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-act="act-store-refresh">刷新活动商店</button></div><div class="ark-card">活动商店数据暂未获取，请点击刷新（实时接口）；当前数据待补。</div>';
      var storeHtml = '';
      acts.forEach(function (act) {
        var base = Number(act.actPPRBase) || 2.5, stair = Number(act.actPPRStair) || 0.5;
        var byArea = {};
        (act.actStore || []).forEach(function (it) {
          var qty = Number(it.itemQuantity) || 1, price = Number(it.itemPrice) || 0;
          var val = matValueOf(it.itemId); var eff = (val != null && price > 0) ? val * qty / price : null;
          (byArea[it.itemArea] = byArea[it.itemArea] || []).push({ it: it, val: val, eff: eff, qty: qty, price: price });
        });
        var areaHtml = Object.keys(byArea).sort(function (a, b) { return Number(a) - Number(b); }).map(function (area) {
          byArea[area].sort(function (a, b) { if (a.eff == null && b.eff == null) return 0; if (a.eff == null) return 1; if (b.eff == null) return -1; return b.eff - a.eff; });
          var cards = byArea[area].map(function (x) {
            var cls = "eff-t5";
            if (x.eff != null) { if (x.eff < 0) cls = "eff-t6"; else if (x.eff < base - 3 * stair) cls = "eff-t1"; else if (x.eff < base - 2 * stair) cls = "eff-t2"; else if (x.eff < base - stair) cls = "eff-t3"; else if (x.eff < base) cls = "eff-t4"; }
            return '<div class="act-good">' + itemIconHTML(x.it.itemName, "act-good-icon") +
              '<div class="act-good-info"><b>' + esc(x.it.itemName) + '</b>' +
              '<span>价格：' + esc(String(x.price)) + ' 活动币 · 数量：' + esc(String(x.qty)) + '</span>' +
              '<span>参考理智价值：' + (x.val == null ? '待补' : (Math.round(x.val * 10) / 10) + ' 理智') + '</span>' +
              '<span class="act-eff ' + cls + '">性价比：' + (x.eff == null ? '待补' : x.eff.toFixed(2)) + (x.eff != null ? ' 理智/币' : '') + '</span></div></div>';
          }).join("");
          return '<h3 class="home-sec">第 ' + esc(String(area)) + ' 层</h3><div class="act-good-grid">' + cards + '</div>';
        }).join("");
        storeHtml += '<div class="ark-card"><b>' + esc(act.actName || '当前活动商店') + '</b>' + (act.endTime ? ' · 结束时间 ' + esc(new Date(Number(act.endTime)).toLocaleString("zh-CN", { hour12: false })) : '') + '<br><span class="ark-muted">' + updated + (A.actStoreLoading ? '正在刷新实时数据…' : '活动商店性价比 = 物品参考理智价值 × 数量 ÷ 活动币价格；≥' + base + ' 为高性价比（颜色越绿越划算）') + '</span></div>' + areaHtml;
      });
      return head + '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-act="act-store-refresh">刷新活动商店（实时）</button><span class="ark-muted">' + updated + '</span></div>' +
        storeHtml + '<p class="ark-note">活动商店物品与价格通过公开活动商店接口实时获取（每次进入/点击刷新会更新），参考理智价值来自常驻关卡掉落统计；未收录掉率的新材料/芯片/经验书等参考价值标待补，不编造数值。</p>';
    }
    if (A.matTab === "value") {
      var q = (A.matQ || "").trim().toLowerCase();
      var list = recs.filter(function (r) { return !q || (r.name + " " + r.itemId).toLowerCase().indexOf(q) >= 0; });
      var rows = list.map(function (r) { var best = (r.stages || [])[0]; return [matNameCell(r.name), 'T' + esc(String(r.tier)), best ? esc(best.code) + ' ' + esc(best.name) : '待补', best ? best.rate + '%' : '待补', best ? best.exp + ' 理智' : '待补', best ? esc(String(best.samples)) : '待补']; });
      return head + '<div class="ark-toolbar"><input type="search" data-ark-mat-q placeholder="搜索材料名 / itemId…" value="' + esc(A.matQ || "") + '"><span class="ark-muted">共 ' + recs.length + ' 种材料</span></div>' +
        (rows.length ? table(["材料", "阶级", "最优关卡", "掉率", "参考理智价值", "样本数"], rows) : '<div class="ark-card">没有匹配材料</div>') +
        '<p class="ark-note">参考理智价值 = 该材料在常驻关卡中的最低期望理智（单次理智 ÷ 单件掉率），不是官方定价；未收录掉率统计的材料标待补。</p>';
    }
    if (A.matTab === "pack") {
      if (!window.__ARK_PACKS__) { loadArkPacksData(); return head + '<div class="ark-card">正在加载礼包数据…</div>'; }
      if (!A.packStore && !A.packStoreLoading && !A.packStoreTried) setTimeout(fetchPackStore, 0);
      var P = window.__ARK_PACKS__ || {}; var values = P.values || {};
      var all = (A.packStore && A.packStore.length) ? A.packStore : (P.packs || []);
      var now = Date.now();
      function isActive(p) { return Number(p.end || 0) > now; }
      var scope = A.packScope || "active";
      var q = (A.packQ || "").trim().toLowerCase();
      var list = all.filter(function (p) {
        if (Number(p.price) <= 0) return false;
        if (scope === "active" && !isActive(p)) return false;
        if (q && ((p.displayName || "") + " " + (p.officialName || "") + " " + (p.tags || "") + " " + (p.packContent || []).map(function (x) { return x.itemName || ""; }).join(" ")).toLowerCase().indexOf(q) < 0) return false;
        return true;
      }).map(function (p) { var c = packCalc(p, values); return { p: p, c: c }; }).sort(function (a, b) { return (b.c.ratio || 0) - (a.c.ratio || 0); });
      var cards = list.map(function (x) {
        var p = x.p, c = x.c;
        var img = p.imageLink ? (/^https?:/i.test(p.imageLink) ? p.imageLink : "https://cos.yituliu.cn/" + String(p.imageLink).replace(/^\/+/, "")) : "";
        var contentHtml = c.contents.map(function (it) { return '<span class="ark-mat-inline">' + (it.name ? itemIconHTML(it.name, "ark-item-icon") : '') + '<span>' + esc(it.name) + ' ×' + esc(String(it.qty)) + '</span></span>'; }).join("");
        var status = isActive(p) ? (Number(p.start || 0) > now ? "即将上架" : "在售") : "已结束";
        var tags = String(p.tags || "").split(",").map(function (t) { return t.trim(); }).filter(function (t) { return t && t !== "activity" && t !== "event"; }).slice(0, 4).map(function (t) { return '<span class="fun-tag">' + esc(t) + '</span>'; }).join("");
        return '<article class="pack-card"><div class="pack-img">' + (img ? '<img src="' + esc(img) + '" alt="' + esc(p.displayName || "") + '" loading="lazy" onerror="this.parentNode.style.display=\'none\'">' : '') + '<span class="pack-status">' + esc(status) + '</span></div>' +
          '<div class="pack-body"><div class="pack-head"><b>' + esc(p.displayName || p.officialName || "") + '</b><span class="pack-price">¥' + c.price.toFixed(c.price % 1 ? 1 : 0) + '</span></div>' +
          '<div class="pack-tags">' + tags + '</div>' +
          '<div class="pack-contents">' + contentHtml + '</div>' +
          '<div class="pack-metrics"><span>参考价值 <b>' + (c.missing ? '≥ ' : '') + (Math.round(c.total * 10) / 10) + ' 理智</b></span><span>每元 <b>' + (c.perYuan == null ? '—' : (Math.round(c.perYuan * 10) / 10) + ' 理智') + '</b></span><span>综合性价比 <b>' + (c.ratio == null ? '—' : (Math.round(c.ratio) + '%')) + '</b></span></div>' +
          (c.missing ? '<div class="ark-note">含 ' + c.missing + ' 件未定价物品（待补），总值只计可估价部分</div>' : '') + '</div></article>';
      }).join("");
      var activeN = all.filter(isActive).length;
      return head + '<div class="ark-toolbar"><input type="search" data-ark-pack-search placeholder="搜索礼包名 / 内容 / 标签" value="' + esc(A.packQ || "") + '"><select data-ark-pack-scope><option value="active"' + (scope === "active" ? " selected" : "") + '>当前在售（' + activeN + '）</option><option value="all"' + (scope === "all" ? " selected" : "") + '>全部礼包（' + all.length + '）</option></select><button class="btn-ghost" type="button" data-ark-act="pack-refresh">刷新最新礼包</button></div>' +
        '<p class="ark-note">数据源：一图流公开礼包库（' + esc(A.packStoreUpdated || P.generated || "") + '）；按综合性价比从高到低排序。基准：648 元源石包（185 至纯源石）。</p>' +
        '<div class="pack-grid">' + (cards || '<div class="ark-card">没有匹配的礼包</div>') + '</div>' +
        '<p class="ark-note">参考价值 = 内容物品按一图流物品价值表折算成理智；特权券、头像、主题等未定价物品标「待补」，总值只计可估价部分。礼包会从一图流礼包库自动同步最新上架内容，购买请以游戏内为准。</p>';
    }

    // cost
    var kind = A.matCostKind || "精二"; var kinds = ["精一", "精二", "专一", "专二", "专三"];
    var starFilter = A.matCostStar || "all"; var stars = [["all", "全部星级"], ["4", "4★"], ["5", "5★"], ["6", "6★"]];
    var opNames = OPS.filter(function (o) { return o.rarity >= 3; }).map(function (o) { return o.name; });
    if (!A.matCostOp || !BY[A.matCostOp]) A.matCostOp = opNames[0] || "";
    var op = BY[A.matCostOp]; var totals = costTotals(op, kind); var qty = costQty(totals);
    var sanity = 0, missing = 0; Object.keys(totals).forEach(function (id) { var v = matValueOf(id); if (v == null) missing += Number(totals[id] || 0); else sanity += v * Number(totals[id] || 0); });
    var matRows = Object.keys(totals).sort().map(function (id) { var v = matValueOf(id); return [matNameCell(ITEMS[id] || ("材料 " + id)), String(totals[id]), v == null ? '待补' : (v + ' 理智'), v == null ? '待补' : (Math.round(v * Number(totals[id]) * 10) / 10) + ' 理智']; });
    var ranked = OPS.filter(function (o) { return o.rarity >= 4 && (starFilter === "all" || Number(o.rarity) === Number(starFilter)); }).map(function (o) { var tt = costTotals(o, kind); var cost = 0, miss = 0; Object.keys(tt).forEach(function (id) { var v = matValueOf(id); if (v == null) miss += tt[id]; else cost += v * tt[id]; }); return { name: o.name, rarity: o.rarity, qty: costQty(tt), cost: Math.round(cost * 10) / 10, miss: miss }; }).sort(function (a, b) { return b.cost - a.cost; }).slice(0, 12);
    var rankRows = ranked.map(function (x) { return [esc(x.name), String(x.qty), x.cost + ' 理智' + (x.miss ? '（部分待补）' : '')]; });
    return head + '<div class="ark-toolbar"><select data-ark-mat-cost-op>' + opNames.map(function (n) { return '<option value="' + esc(n) + '"' + (n === A.matCostOp ? " selected" : "") + '>' + esc(n) + '</option>'; }).join("") + '</select><select data-ark-mat-cost-kind>' + kinds.map(function (k) { return '<option value="' + k + '"' + (k === kind ? " selected" : "") + '>' + k + '</option>'; }).join("") + '</select><select data-ark-mat-cost-star>' + stars.map(function (x) { return '<option value="' + x[0] + '"' + (String(starFilter) === x[0] ? " selected" : "") + '>' + x[1] + '</option>'; }).join("") + '</select><span class="ark-muted">' + (op ? esc(op.name) + ' ' + esc(kind) + '：' + qty + ' 件材料 / 参考 ' + (Math.round(sanity * 10) / 10) + ' 理智' + (missing ? '（' + missing + ' 件价值待补）' : '') : '') + '</span></div>' +
      (matRows.length ? table(["材料", "数量", "参考单价", "参考总价值"], matRows) : '<div class="ark-card">该目标暂无材料数据（待补）</div>') +
      (function () {
        var pool = OPS.filter(function (o) { return o.rarity >= 4 && (starFilter === "all" || Number(o.rarity) === Number(starFilter)); });
        function kindCost(o, kd) { var tt = costTotals(o, kd); var cost = 0, miss = 0; Object.keys(tt).forEach(function (id) { var v = matValueOf(id); if (v == null) miss += tt[id]; else cost += v * tt[id]; }); return { cost: cost, miss: miss, qty: costQty(tt) }; }
        var rarities = [4, 5, 6].filter(function (r) { return starFilter === "all" || Number(starFilter) === r; }).map(function (r) {
          var arr = pool.filter(function (o) { return Number(o.rarity) === r; }).map(function (o) { return kindCost(o, kind); });
          var avg = arr.length ? arr.reduce(function (a, x) { return a + x.cost; }, 0) / arr.length : 0;
          var missN = arr.filter(function (x) { return x.miss > 0; }).length;
          return { label: r + '★', count: arr.length, avg: avg, missN: missN };
        });
        var maxAvg = Math.max.apply(null, rarities.map(function (x) { return x.avg; })) || 1;
        var starBars = rarities.map(function (x) {
          var pct = Math.max(0, Math.round(x.avg / maxAvg * 100));
          return '<div class="cost-bar-row"><span class="cost-bar-label">' + x.label + '<em>' + x.count + ' 人</em></span><span class="cost-bar-track"><span class="cost-bar-fill" style="width:' + pct + '%"></span></span><span class="cost-bar-val">均 ' + (Math.round(x.avg * 10) / 10) + ' 理智' + (x.missN ? '（' + x.missN + ' 人部分待补）' : '') + '</span></div>';
        }).join("");
        var elites = ["精一", "精二"].map(function (kd) {
          var arr = pool.map(function (o) { return kindCost(o, kd); });
          var avg = arr.length ? arr.reduce(function (a, x) { return a + x.cost; }, 0) / arr.length : 0;
          var total = arr.reduce(function (a, x) { return a + x.cost; }, 0);
          return { label: kd, avg: avg, total: total };
        });
        var maxE = Math.max.apply(null, elites.map(function (x) { return x.avg; })) || 1;
        var eliteBars = elites.map(function (x) {
          var pct = Math.max(0, Math.round(x.avg / maxE * 100));
          return '<div class="cost-bar-row"><span class="cost-bar-label">' + x.label + '</span><span class="cost-bar-track"><span class="cost-bar-fill ' + (x.label === kind ? "is-current" : "") + '" style="width:' + pct + '%"></span></span><span class="cost-bar-val">均 ' + (Math.round(x.avg * 10) / 10) + ' 理智 · 合计 ' + (Math.round(x.total)) + '</span></div>';
        }).join("");
        var specKinds = ["专一", "专二", "专三"];
        function specAvg(rar, kd) {
          var arr = pool.filter(function (o) { return Number(o.rarity) === rar; }).map(function (o) { return kindCost(o, kd); });
          return arr.length ? arr.reduce(function (a, x) { return a + x.cost; }, 0) / arr.length : 0;
        }
        var specRows = [4, 5, 6].map(function (r) {
          var cnt = pool.filter(function (o) { return Number(o.rarity) === r; }).length;
          return [r + '★', String(cnt)].concat(specKinds.map(function (kd) {
            var v = specAvg(r, kd); var txt = (Math.round(v * 10) / 10) + ' 理智';
            return kd === kind ? '<b style="color:var(--accent)">' + txt + '</b>' : txt;
          }));
        });
        var side = '<div class="ark-card cost-chart-card"><h3 class="home-sec">星级分布（' + esc(kind) + ' 平均参考花费）</h3>' + starBars +
          '<p class="ark-note">按 4★ / 5★ / 6★ 统计当前目标（' + esc(kind) + '）的平均材料参考理智花费；人数为该星级已收录干员数。</p></div>' +

          '<div class="ark-card cost-chart-card"><h3 class="home-sec">不同精英化（平均参考花费）</h3>' + eliteBars +
          '<p class="ark-note">精一 / 精二为全干员平均材料参考花费；高亮条为当前所选目标。不含龙门币、经验与强度收益。</p></div>';
        return '<div class="ark-cost-layout"><div class="ark-cost-rank"><h3 class="home-sec">' + esc((starFilter === "all" ? "" : starFilter + "★ ")) + esc(kind) + ' 材料参考花费排行（前 12）</h3>' + table(["干员", "材料件数", "参考理智花费"], rankRows) + '</div><div class="ark-cost-side">' + side + '</div></div>' +
          '<p class="ark-note">参考花费 = 各材料参考理智价值 × 数量之和；不含龙门币、经验、技能 1–7 级与强度收益，高花费不等于弱，仅作培养成本参考。</p>';
      })();
  };
  var PULL_VERSION_DEFAULT = [
    { key: "daily", name: "每日任务", jade: 2100, originite: 0, single: 0, note: "按 21 天 × 100 玉参考" },
    { key: "weekly", name: "每周任务", jade: 1500, originite: 0, single: 0, note: "按 3 周 × 500 玉参考" },
    { key: "annihilation", name: "剿灭作战", jade: 5400, originite: 0, single: 0, note: "按 3 周 × 1800 玉参考" },
    { key: "maint", name: "更新 / 维护补偿", jade: 200, originite: 5, single: 0, note: "参考值，可修改" },
    { key: "event", name: "版本活动关卡", jade: 0, originite: 24, single: 0, note: "活动关卡源石参考值" },
    { key: "shop", name: "活动商店 / 签到", jade: 0, originite: 0, single: 2, note: "单抽凭证参考值" },
    { key: "other", name: "问卷 / 直播兑换 / 其他福利", jade: 300, originite: 0, single: 1, note: "参考值，可修改" },
    { key: "monthly", name: "月卡（可选）", jade: 0, originite: 0, single: 0, note: "如购买月卡可填写 6000 玉等" }
  ];
  function pullVersionState() {
    var out = PULL_VERSION_DEFAULT.map(function (x) { return { key: x.key, name: x.name, note: x.note, jade: x.jade, originite: x.originite, single: x.single }; });
    try {
      var saved = JSON.parse(localStorage.getItem("ark_pull_version_v1") || "null");
      if (saved && typeof saved === "object") out.forEach(function (x) { var v = saved[x.key]; if (v) { x.jade = Number(v.jade) || 0; x.originite = Number(v.originite) || 0; x.single = Number(v.single) || 0; } });
    } catch (e) {}
    return out;
  }
  function pullVersionSave(rows) { try { var o = {}; rows.forEach(function (x) { o[x.key] = { jade: x.jade, originite: x.originite, single: x.single }; }); localStorage.setItem("ark_pull_version_v1", JSON.stringify(o)); } catch (e) {} }
  function pullVersionTotals(rows) {
    var jade = 0, originite = 0, single = 0;
    rows.forEach(function (x) { jade += Number(x.jade) || 0; originite += Number(x.originite) || 0; single += Number(x.single) || 0; });
    var draws = (jade + originite * 180) / 600 + single;
    return { jade: jade, originite: originite, single: single, draws: draws };
  }
  function pullVersionResultHTML(rows) {
    var t = pullVersionTotals(rows);
    return '<div class="ark-card ark-version-total"><b>本版本可获得约 ' + t.draws.toFixed(1) + ' 抽</b><span>合成玉 ' + t.jade + ' · 源石 ' + t.originite + '（折 ' + (t.originite * 180) + ' 玉）· 单抽凭证 ' + t.single + '</span><em>按 1 抽 = 600 合成玉、1 源石 = 180 合成玉估算；可修改表格中任意数值。</em></div>';
  }
  function pullVersionHTML() {
    var rows = pullVersionState();
    var trs = rows.map(function (x) {
      var draws = ((Number(x.jade) || 0) + (Number(x.originite) || 0) * 180) / 600 + (Number(x.single) || 0);
      return '<tr><td><b>' + esc(x.name) + '</b><em class="ark-muted">' + esc(x.note || "") + '</em></td><td><input type="number" min="0" data-pull-vg="' + x.key + '|jade" value="' + esc(String(x.jade)) + '"></td><td><input type="number" min="0" data-pull-vg="' + x.key + '|originite" value="' + esc(String(x.originite)) + '"></td><td><input type="number" min="0" data-pull-vg="' + x.key + '|single" value="' + esc(String(x.single)) + '"></td><td>' + draws.toFixed(1) + '</td></tr>';
    }).join("");
    return '<h3 class="home-sec">该版本可获得多少抽</h3><p class="plan-note">参考该版本资源统计：日活、周常、剿灭、维护补偿、版本活动、商店 / 签到、其他福利与月卡等；默认是常规版本参考值，请按自己实际情况修改，数据只保存在本地。</p>' +
      '<div class="ark-table-wrap"><table class="ark-table ark-vg-table"><thead><tr><th>来源</th><th>合成玉</th><th>源石</th><th>单抽凭证</th><th>折合抽数</th></tr></thead><tbody>' + trs + '</tbody></table></div>' +
      '<div id="ark-version-gain-result">' + pullVersionResultHTML(rows) + '</div><p class="ark-note">未公开或版本差异较大的部分按参考值列出，可自行修改；本版本可获得抽数 =（合成玉 + 源石×180）÷600 + 单抽凭证。月卡/礼包等付费部分默认 0，购买后自行填写。</p>';
  }
  R.pull = function () {
    var v = A.pull || {};
    var f = function (k, ph) { return '<label class="ark-pull-field">' + ph + '<input type="number" min="0" data-ark-pull="' + k + '" value="' + esc(String(v[k] == null ? 0 : v[k])) + '"></label>'; };
    return '<div class="ark-head"><h2>攒抽计算器</h2><span class="arch-en">PULL PLANNER</span></div><p class="plan-note">按当前合成玉、源石、寻访凭证和预计周收入估算可抽数、300 抽限定井进度与六星保底概率；纯本地计算。</p>' +
      '<div class="ark-pull-grid">' + f("jade", "合成玉") + f("originite", "源石（1 源石 = 180 玉）") + f("single", "单抽凭证") + f("ten", "十连凭证") + f("weekly", "每周预计合成玉") + f("weeks", "计划攒几周") + f("pity", "当前垫抽（距上次六星）") + '</div>' +
      '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-act="pull-calc">重新计算</button><span class="ark-muted">单抽券按 1 抽、十连券按 10 抽计；1 源石按 180 合成玉计</span></div><div id="ark-pull-result">' + pullResultHTML(v) + '</div>' + pullVersionHTML();
  };
  R.data = function () {
    return '<div class="ark-head"><h2>数据工具</h2><span class="arch-en">LOCAL DATA</span></div><p class="plan-note">明日方舟数据与终末地隔离：独立文件 arknights-data.js + 独立本地存储 ark_*；下方可导入/导出/清理本地 Box 与规划数据。</p>' +
      table(["项目", "数量 / 状态"], [["干员总数", String(OPS.length)], ["有基建技能干员", String(OPS.filter(function (o) { return o.base && o.base.length; }).length)], ["公招标签", String(TAGS.length)], ["公招 5★/6★ 干员", String(REC.length)], ["材料名称", String(Object.keys(ITEMS).length)], ["数据来源", esc(D.source || "PRTS")], ["本地 Box", A.box.length + " 名"]]) +
      '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-act="box-export">导出 Box</button><label class="btn-ghost ark-file">导入 Box<input type="file" data-ark-file="box" accept=".json,.txt,.csv"></label><button class="btn-ghost" type="button" data-ark-act="ark-clear-data">清空明日方舟本地数据</button></div>' +
      '<h3 class="home-sec">森空岛账号信息（理智 / 基建）</h3><div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-act="ark-info-load">读取森空岛理智与基建</button></div><div id="ark-info-box" class="ark-card">登录森空岛并同步后，可读取明日方舟当前理智与基建房间/干员信息。</div>' +
      '<p class="ark-note">未公开或未收录数据统一标“待补”，不编造；终末地模块数据不受影响。</p>';
  };
  function arkGachaSummaryHTML(s) {
    s = s || {}; var pools = s.pools || {}, sixPools = s.sixPools || {};
    var rows = Object.keys(pools).sort(function (a, b) { return pools[b] - pools[a]; }).map(function (k) { return '<tr><td>' + esc(k) + '</td><td>' + pools[k] + '</td><td>' + (sixPools[k] || 0) + '</td></tr>'; }).join("");
    return '<div class="ark-table-wrap"><table class="ark-table"><thead><tr><th>统计项</th><th>结果</th></tr></thead><tbody>' +
      '<tr><td>已记录抽数</td><td>' + esc(String(s.total == null ? "待补" : s.total)) + '</td></tr>' +
      '<tr><td>六星数量</td><td>' + esc(String(s.six == null ? "待补" : s.six)) + '</td></tr>' +
      '<tr><td>六星出率</td><td>' + esc(String(s.rate == null ? "待补" : s.rate + "%")) + '</td></tr>' +
      '<tr><td>平均出货抽数</td><td>' + esc(String(s.avg == null ? "待补" : s.avg)) + '</td></tr>' +
      '<tr><td>当前保底进度</td><td>' + esc(s.pity == null ? "待补" : ("已连续 " + s.pity + " 抽未出六星")) + '</td></tr>' +
      '<tr><td>UP 分布</td><td>' + esc(s.upNote || "接口抽卡记录不含 UP 标记，UP 分布待补") + '</td></tr></tbody></table></div>' +
      (rows ? '<h3 class="home-sec">卡池分布（已记录）</h3><div class="ark-table-wrap"><table class="ark-table"><thead><tr><th>卡池</th><th>抽数</th><th>六星</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '') +
      '<p class="ark-note">抽卡数据来自森空岛官方寻访记录接口；仅显示接口仍能返回的记录，历史抽卡可能缺失；不保存/不上传原始记录。</p>';
  }
  function arkGachaSid() {
    var sid = "";
    try { sid = sessionStorage.getItem("ef_skland_sid") || ""; } catch (e) {}
    if (!sid) { try { sid = crypto.randomUUID(); } catch (e) { sid = "ark-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12); } try { sessionStorage.setItem("ef_skland_sid", sid); } catch (e) {} }
    return sid;
  }
  function loadArkGacha() {
    var br = window.__SKLAND_BRIDGE__;
    var el = document.getElementById("ark-gacha-result"); if (!el) return;
    if (!br || !br.loggedIn()) { el.innerHTML = '请先登录账户'; return; }
    var tok = br.rememberToken ? br.rememberToken() : "";
    if (!tok) { el.innerHTML = '请先登录账户（请重新同步一次森空岛，以启用自动抽卡记录）'; return; }
    el.textContent = "正在从森空岛读取抽卡记录…";
    fetch(br.apiBase() + "/gacha", { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json", "X-Session-Id": arkGachaSid() }, body: JSON.stringify({ game: "arknights", token: tok }) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.error) throw new Error(j.error || "读取失败"); return j; });
    }).then(function (j) {
      if (typeof window.__EF_RENDER_GACHA__ === "function") { window.__EF_RENDER_GACHA__("ark-gacha-result", "arknights", j); }
      else el.innerHTML = arkGachaSummaryHTML(j.summary || {});
    }).catch(function (e) {
      var msg = (e && e.message) || "读取失败"; el.textContent = msg;
    });
  }
  var FUN_PROF = { WARRIOR: "近卫", TANK: "重装", SNIPER: "狙击", CASTER: "术师", MEDIC: "医疗", SUPPORT: "辅助", PIONEER: "先锋", SPECIAL: "特种" };
  function funText(v) {
    return String(v == null ? "" : v)
      .replace(/<@[^>]*>/g, "")
      .replace(/<color=[^>]*>/g, "")
      .replace(/<\/color>/g, "")
      .replace(/<\/>/g, "")
      .replace(/<[^>]+>/g, "")
      .replace(/\\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }
  function funSafe(v) { return esc(v == null ? "" : String(v)); }
  function funSrc(url) {
    var u = String(url || "").trim(); if (!u) return "";
    if (/^__img:/i.test(u)) { var imap = window.__ARK_FUN_IMGS__ || {}; var key = u.replace(/^__img:/i, ""); return imap[key] || imap[u] || ""; }
    if (/^data:/i.test(u) || /^images\//i.test(u)) return u;
    if (/^https?:\/\//i.test(u)) return "https://wsrv.nl/?url=" + encodeURIComponent(u.replace(/^https?:\/\//i, ""));
    return u;
  }
  function funImg(url, cls) {
    if (!url) return "";
    return '<img class="' + (cls || "fun-ico") + '" src="' + funSafe(funSrc(url)) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">';
  }
  function funSectionDesc(text) { return text ? '<div class="fun-desc">' + funSafe(funText(text)).replace(/\n/g, "<br>") + '</div>' : ""; }
  function funTime(v) {
    var n = Number(v); if (!isFinite(n) || n <= 0) return "";
    var d = new Date(n < 1e12 ? n * 1000 : n);
    try { return d.toLocaleString("zh-CN", { hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }); } catch (e) { return d.toISOString().slice(0, 16).replace("T", " "); }
  }
  var FUN_TITLE_KEYS = [["COIN", "资金管理"], ["KILL", "补救能力"], ["DAMAGE", "领袖挑战"], ["BOND", "盟约理解"], ["CHAR", "人力调度"], ["EQUIP", "装备活用"]];
  function fetchFunPersonal(force) {
    if (A.funPersonalLoading) return;
    var br = window.__SKLAND_BRIDGE__;
    if (!br || !br.loggedIn || !br.loggedIn() || !br.rememberToken || !br.rememberToken()) {
      var siteIn = (window.__EF_SITE_ACCOUNT_ENABLED__ === false) || (typeof window.__EF_SITE_LOGGED_IN__ === "function" && window.__EF_SITE_LOGGED_IN__());
      if (!siteIn) A.funPersonalError = "请先登录站内账号，再完成森空岛同步后查看个人卫戍协议数据。";
      else if (br && br.rememberToken && br.rememberToken()) A.funPersonalError = "森空岛授权已过期，请重新同步森空岛后查看个人卫戍协议数据。";
      else A.funPersonalError = "站内账号已登录，但尚未完成森空岛同步；森空岛授权后才能读取个人卫戍协议数据。";
      A.funPersonalTried = true; if (A.view === "fun") render(A.view); return;
    }
    A.funPersonalLoading = true; A.funPersonalError = ""; A.funPersonalTried = true;
    if (A.view === "fun") render(A.view);
    var body = { token: br.rememberToken(), uid: A.funUid || "", seasonId: "act3autochess" };
    fetch(br.apiBase() + "/ark-garrison", { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json", "X-Session-Id": arkGachaSid() }, body: JSON.stringify(body) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.ok === false) throw new Error(j.error || ("HTTP " + r.status)); return j; });
    }).then(function (j) {
      A.funPersonal = j; A.funPersonalLoading = false; A.funUid = j.uid || A.funUid; A.funPersonalName = j.name || j.uid || "";
      if (A.view === "fun") render(A.view);
    }).catch(function (e) {
      A.funPersonalLoading = false; var emsg = (e && e.message) || ""; A.funPersonalError = /登录|令牌|LOGIN|REMEMBER/.test(emsg) ? "森空岛授权已过期，请重新同步森空岛" : ("读取个人卫戍数据失败：" + emsg); if (A.view === "fun") render(A.view);
    });
  }
  var FUN_CAREER_CN = { totalMultiBattleCnt: "总对战次数", totalBattleCnt: "总对战次数", totalWinCnt: "胜利次数", winCnt: "胜利次数", totalLoseCnt: "失败次数", loseCnt: "失败次数", totalKillCnt: "累计击杀", killCnt: "累计击杀", totalCoinCost: "累计消耗金币", coinCost: "累计消耗金币", totalCoinGain: "累计获得金币", totalDamage: "累计伤害", totalDamageTaken: "累计承受伤害", totalHeal: "累计治疗", maxTrophy: "最高奖杯", maxTrophyCnt: "最高奖杯次数", topTrophy: "最高奖杯", totalSyncCnt: "同步次数", totalRound: "总回合", totalRoundCnt: "总回合", maxRound: "最高回合", maxKillCnt: "单场最高击杀", winRate: "胜率", totalBandCnt: "策略使用次数", totalCharCnt: "干员使用次数", totalBuyCnt: "购买次数", totalRefreshCnt: "刷新次数", totalEquipCnt: "装备次数", totalBondCnt: "盟约次数", totalLevelUpCnt: "升级次数", totalSimulationCnt: "总模拟数", totalSingleBattleCnt: "独立模拟数", totalJointBattleCnt: "联合模拟数", totalPlayTime: "总游玩时间", totalLikeCnt: "获赞数", likeCnt: "获赞数", totalMedalCnt: "蚀刻章数量", medalCnt: "蚀刻章数量" };
  function funGlowClass(wins) { wins = Number(wins) || 0; return wins > 5 ? "fun-glow-5" : (wins > 3 ? "fun-glow-3" : ""); }
  function funCareerLabel(k) { return FUN_CAREER_CN[k] || ""; }
  function funModeLabel(v) { var t = String(v || "").toLowerCase(); var m = { normal: "普通模式", hard: "困难模式", easy: "简单模式", multi: "多人模式", single: "单人模式", standard: "标准模式", challenge: "挑战模式", main: "主线关卡", event: "活动关卡" }; return m[t] || (String(v || "").trim() ? "模式" : "模式"); }
  function funDifficultyLabel(v) { var t = String(v || "").toLowerCase(); var m = { normal: "普通", hard: "困难", easy: "简单", nightmare: "噩梦", hell: "地狱", challenge: "挑战" }; return m[t] || (String(v || "").trim() ? "难度" : "难度"); }
  function funBarRows(rows) { return rows.map(function (r) { return '<div class="fun-bar-row"><span>' + funSafe(r[0]) + '</span><div class="fun-bar-track"><i style="width:' + Math.max(2, Math.min(100, r[2])) + '%"></i></div><b>' + funSafe(r[1]) + '</b></div>'; }).join(""); }
  function funChartsHTML(F) {
    var prof = {}; (F.chars || []).forEach(function (c) { var p = FUN_PROF[c.charProfession] || c.charProfession || "其他"; prof[p] = (prof[p] || 0) + 1; });
    var profRows = Object.keys(prof).sort(function (a, b) { return prof[b] - prof[a]; }).map(function (k) { return [k, prof[k], Math.round(prof[k] / Math.max(1, (F.chars || []).length) * 100)]; });
    var comps = [["干员", (F.chars || []).length], ["道具", (F.items || []).length], ["策略", (F.strategies || []).length], ["盟约", (F.bonds || []).length]];
    var maxC = Math.max.apply(null, comps.map(function (x) { return x[1]; }).concat([1]));
    var compRows = comps.map(function (x) { return [x[0], x[1], Math.round(x[1] / maxC * 100)]; });
    var shopCnt = {}; (F.chars || []).forEach(function (c) { var lv = c.shopLevel != null ? String(c.shopLevel) : "未知"; shopCnt[lv] = (shopCnt[lv] || 0) + 1; });
    var shopRows = Object.keys(shopCnt).sort(function (a, b) { return Number(a) - Number(b); }).map(function (k) { return [k === "未知" ? "未知" : k + " 级商店", shopCnt[k], Math.round(shopCnt[k] / Math.max(1, (F.chars || []).length) * 100)]; });
    return '<div class="fun-charts"><div class="fun-chart"><h4>干员职业分布</h4><div class="fun-bars">' + (funBarRows(profRows) || '<span class="fun-note">暂无数据</span>') + '</div></div>' +
      '<div class="fun-chart"><h4>内容收录</h4><div class="fun-bars">' + funBarRows(compRows) + '</div></div>' +
      '<div class="fun-chart"><h4>干员商店等级分布</h4><div class="fun-bars">' + funBarRows(shopRows) + '</div></div></div>';
  }
  function funPersonalChart(recs) {
    if (!recs || !recs.length) return "";
    var list = recs.slice(0, 12).reverse(); var maxT = 9;
    var bars = list.map(function (r, i) { var t = Number(r.trophyAfter != null ? r.trophyAfter : r.trophyBefore); if (!isFinite(t)) t = 0; var h = Math.max(4, Math.min(100, Math.round(t / maxT * 100))); var ok = r.completeState === true || r.completeState === 1; return '<div class="fun-chart-col" title="' + funSafe(funTime(r.gameEndTs) || ("第 " + (i + 1) + " 场")) + ' · 奖杯 ' + funSafe(t) + '"><i class="' + (ok ? "is-win" : "is-fail") + '" style="height:' + h + '%"></i><span>' + funSafe(t) + '</span></div>'; }).join("");
    var wins = recs.filter(function (r) { return r.completeState === true || r.completeState === 1; }).length;
    return '<div class="ark-card fun-chart-card"><h4>近期战绩</h4><p class="fun-note">最近 ' + list.length + ' 场 · 成功 ' + wins + ' / ' + recs.length + ' · 柱高按奖杯数（0–9）</p><div class="fun-chart-bars">' + bars + '</div><div class="fun-chart-legend"><span><i class="is-win"></i>成功</span><span><i class="is-fail"></i>中断</span></div></div>';
  }
  function funPersonalHTML(F) {
    var p = A.funPersonal;
    var logged = !!(window.__SKLAND_BRIDGE__ && window.__SKLAND_BRIDGE__.loggedIn && window.__SKLAND_BRIDGE__.loggedIn());
    if (A.funPersonalLoading) return '<div class="fun-personal"><div class="ark-card">正在从森空岛读取你的卫戍协议数据…</div></div>';
    if (A.funPersonalError || !p) {
      return '<div class="fun-personal"><div class="ark-card"><b>我的对战数据</b><p class="ark-note" style="margin:6px 0">' + esc(A.funPersonalError || "登录森空岛后读取你自己的卫戍协议生涯与对战记录。") + '</p><div class="ark-toolbar">' + (logged ? '<button class="btn-ghost" type="button" data-ark-act="fun-personal-refresh">重新读取</button>' : (function () { var siteIn = (window.__EF_SITE_ACCOUNT_ENABLED__ === false) || (typeof window.__EF_SITE_LOGGED_IN__ === "function" && window.__EF_SITE_LOGGED_IN__()); return siteIn ? '<button class="btn-ghost" type="button" data-ark-login="1">森空岛同步（扫码 / 凭证）</button>' : '<button class="btn-ghost" type="button" data-ark-login="1">登录站内账号</button>'; })()) + '</div></div></div>';
    }
    var career = p.career || {}; var recs = p.records || [];
    var success = recs.filter(function (r) { return r.completeState === true || r.completeState === 1; }).length;
    var trophies = recs.map(function (r) { return Number(r.trophyAfter != null ? r.trophyAfter : r.trophyBefore); }).filter(function (n) { return isFinite(n); });
    var bestT = trophies.length ? Math.max.apply(null, trophies) : null;
    var kills = recs.reduce(function (n, r) { return n + (Number(r.killCnt) || 0); }, 0);
    var stratMap = {}, bondMap = {}, charMap = {}, itemMap = {};
    (F.strategies || []).forEach(function (x) { stratMap[x.strategyId] = x; });
    (F.bonds || []).forEach(function (x) { bondMap[x.bondId] = x; });
    (F.chars || []).forEach(function (x) { charMap[x.charId] = x; });
    (F.items || []).forEach(function (x) { itemMap[x.itemId] = x; });
    var winBand = {}, winBond = {};
    recs.forEach(function (r) { if (r.completeState === true || r.completeState === 1) { if (r.bandId) winBand[r.bandId] = (winBand[r.bandId] || 0) + 1; (r.bondInfo || []).forEach(function (b) { if (b.bondId) winBond[b.bondId] = (winBond[b.bondId] || 0) + 1; }); } });
    var badges = (career.bandBadges || []).map(function (b) {
      var bw = winBand[b.id] || 0; var st = stratMap[b.id] || {}; return '<span class="fun-personal-badge ' + funGlowClass(bw) + '" title="获胜 ' + bw + ' 场"><span class="fun-badge-ico-wrap">' + funImg(st.iconLocal || st.iconUrl || b.badgeUrl, "fun-badge-ico") + '</span><span>' + funSafe(st.name || b.id) + (b.masterVictor ? ' · 大师' : '') + '<em class="fun-badge-wins">获胜 ' + bw + ' 场</em></span></span>'; }).join("");
    var tc = career.titleTypeCnt || {}; var titleStats = FUN_TITLE_KEYS.map(function (x) { var v = Number(tc[x[0]] || 0); return '<div class="fun-title-row"><span>' + x[1] + '</span><b>' + v + '</b></div>'; }).join("");
    var titlesHtml = ["normalTitles", "specialTitles"].map(function (k) {
      var arr = career[k]; if (!Array.isArray(arr) || !arr.length) return "";
      return '<div class="fun-block"><h4>' + (k === "normalTitles" ? "称号" : "趣味称号") + '</h4><div class="fun-tags">' + arr.map(function (t) { return '<span class="fun-tag">' + funSafe(t.name) + (t.count != null ? " ×" + funSafe(t.count) : "") + '</span>'; }).join("") + '</div></div>';
    }).join("");
    var scalar = Object.keys(career).filter(function (k) { var v = career[k]; return (typeof v === "number" || typeof v === "string") && v !== "" && v !== null && !!funCareerLabel(k); }).map(function (k) { return '<span class="fun-kv"><em>' + funSafe(funCareerLabel(k)) + '</em><b>' + funSafe(career[k]) + '</b></span>'; }).join("");
    var cards = recs.map(function (r, idx) {
      var ok = r.completeState === true || r.completeState === 1; var unknown = r.completeState == null;
      var st = stratMap[r.bandId] || {};
      var squad = (r.chessSquad || []).map(function (op) {
        var c = charMap[op.charId] || {}; var sk = (c.skills || []).find(function (s) { return s.skillId === op.skillId; }) || {};
        var md = (c.modules || []).find(function (m) { return m.moduleId === op.moduleId; }) || {};
        var eq = (op.equips || []).map(function (e) { var it = itemMap[e.itemId || e.equipId || e] || {}; return funSafe(it.name || e.itemId || e.equipId || ""); }).filter(Boolean).join("、");
        var lvTxt = (op.charLevel != null ? " Lv." + funSafe(op.charLevel) : (c.charLevel != null ? " Lv." + funSafe(c.charLevel) : (op.level != null ? " Lv." + funSafe(op.level) : "")));
        var advTxt = "";
        if (op.chessLevel != null && Number(op.chessLevel) > 1) advTxt = "进阶 " + funSafe(op.chessLevel);
        else if (op.evolvePhase != null && Number(op.evolvePhase) > 0) advTxt = "精英 " + funSafe(op.evolvePhase);
        else if (op.advanced || op.isAdvanced || op.promoted) advTxt = "已进阶";
        else if (op.advanceLevel != null && Number(op.advanceLevel) > 0) advTxt = "进阶 " + funSafe(op.advanceLevel);
        return '<span class="fun-op fun-squad-card' + (advTxt ? ' is-advanced' : '') + '" title="' + funSafe((sk.name || "") + " " + (md.name || "") + (eq ? " · " + eq : "") + (advTxt ? " · " + advTxt : "")) + '">' + funImg(c.halfBodyLocal || c.halfBodyUrl || c.avatarLocal || c.avatarUrl || op.avatarUrl, "fun-squad-img") + (advTxt ? '<span class="fun-adv-badge">' + funSafe(advTxt) + '</span>' : '') + '<b>' + funSafe(c.name || op.charId) + '</b>' + (lvTxt ? '<em>' + lvTxt + '</em>' : '') + '</span>';
      }).join("");
      var bonds = (r.bondInfo || []).map(function (b) { var bd = bondMap[b.bondId] || {}; var bw2 = winBond[b.bondId] || 0; return '<span class="fun-tag ' + funGlowClass(bw2) + '" title="获胜 ' + bw2 + ' 场">' + funSafe(bd.name || "未知盟约") + (b.layer != null ? " 层" + funSafe(b.layer) : "") + (b.activate ? " · 激活" : "") + (bw2 ? " · 胜" + bw2 : "") + '</span>'; }).join("");
      var gear = [];
      (r.chessSquad || []).forEach(function (op) { (op.equips || []).forEach(function (e) { var it = itemMap[e.itemId || e.equipId || e] || {}; var nm = it.name || e.itemId || e.equipId || e; if (nm && gear.indexOf(nm) < 0) gear.push(nm); }); });
      var rating = (r.rank || r.rating || (Number(r.trophyAfter != null ? r.trophyAfter : r.trophyBefore) >= 8 ? "S" : Number(r.trophyAfter != null ? r.trophyAfter : r.trophyBefore) >= 5 ? "A" : Number(r.trophyAfter != null ? r.trophyAfter : r.trophyBefore) >= 3 ? "B" : "C"));
      return '<details class="fun-card fun-record"><summary>' + ((st.iconLocal || st.iconUrl) ? funImg(st.iconLocal || st.iconUrl, "fun-strategy-ico") : '') +
        '<span class="fun-card-main"><b>' + (unknown ? "结果未知" : ok ? "模拟成功" : "模拟中断") + ' · ' + funSafe(funModeLabel(r.modeType)) + ' / ' + funSafe(funDifficultyLabel(r.modeDifficulty)) + '</b>' +
        '<em>' + funSafe(funTime(r.gameEndTs) || "时间未知") + (r.passRound != null ? " · 回合 " + funSafe(r.passRound) : "") + ' · 击杀 ' + funSafe(r.killCnt != null ? r.killCnt : "—") + ' · 奖杯 ' + funSafe(r.trophyBefore != null ? r.trophyBefore : "—") + '→' + funSafe(r.trophyAfter != null ? r.trophyAfter : "—") + '</em></span></summary>' +
        '<div class="fun-card-body fun-record-body"><div class="fun-record-hero"><div><b>' + (unknown ? "结果未知" : ok ? "模拟完成" : "模拟中断") + ' · ' + funSafe(funModeLabel(r.modeType)) + ' / ' + funSafe(funDifficultyLabel(r.modeDifficulty)) + '</b><span>' + funSafe(funTime(r.gameEndTs) || "时间未知") + (r.passRound != null ? " · 回合 " + funSafe(r.passRound) : "") + ' · 击杀 ' + funSafe(r.killCnt != null ? r.killCnt : "—") + '</span></div><div class="fun-record-rating"><b>' + funSafe(rating) + '</b><em>评级</em></div></div>' +
        '<div class="fun-block"><h4>通关干员（' + (r.chessSquad || []).length + '）</h4><div class="fun-ops fun-squad-grid">' + (squad || '<span class="fun-note">无</span>') + '</div></div>' +
        (bonds ? '<div class="fun-block"><h4>盟约数据</h4><div class="fun-tags">' + bonds + '</div></div>' : '') +
        (gear.length ? '<div class="fun-block"><h4>获得装备</h4><div class="fun-tags">' + gear.map(function (g) { return '<span class="fun-tag">' + funSafe(g) + '</span>'; }).join("") + '</div></div>' : '') +
        '<div class="fun-block"><h4>策略</h4><div class="fun-tags">' + (st.name ? '<span class="fun-tag">' + funSafe(st.name) + '</span>' : '<span class="fun-note">未记录</span>') + '</div></div>' +
        '<div class="fun-block"><h4>其他</h4><div class="fun-kv-grid"><span class="fun-kv"><em>消耗金币</em><b>' + funSafe(r.coinCost != null ? r.coinCost : "—") + '</b></span><span class="fun-kv"><em>同步次数</em><b>' + funSafe(r.syncCnt != null ? r.syncCnt : "—") + '</b></span><span class="fun-kv"><em>版本</em><b>' + funSafe(r.versionId ? "当前版本" : "—") + '</b></span><span class="fun-kv"><em>赛季</em><b>当前赛季</b></span></div></div>' +
        '</div></details>';
    }).join("");
    var bandCount = {}, bondCount = {};
    recs.forEach(function (r) { if (r.bandId) bandCount[r.bandId] = (bandCount[r.bandId] || 0) + 1; (r.bondInfo || []).forEach(function (b) { if (b.bondId) bondCount[b.bondId] = (bondCount[b.bondId] || 0) + 1; }); });
    function topRows(cnt, map, kind, winMap) {
      return Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).slice(0, 3).map(function (id, i) {
        var x = map[id] || {}; var nm = x.name || (kind === "bond" ? "未知盟约" : "未知策略");
        var ico = x.iconLocal || x.iconUrl || ""; var w = (winMap && winMap[id]) || 0;
        return '<div class="fun-top-row ' + funGlowClass(w) + '" title="获胜 ' + w + ' 场"><span class="fun-top-rank">TOP' + (i + 1) + '</span>' + (ico ? funImg(ico, "fun-top-ico") : '') + '<b>' + funSafe(nm) + '</b><em>使用 ' + funSafe(cnt[id]) + ' · 获胜 ' + w + '</em></div>';
      }).join("") || '<p class="fun-note">暂无记录</p>';
    }
    var joinRaw = career.joinDate || career.registerDate || career.createTime || career.createTs; var joinTxt = funTime(joinRaw) || "—";
    var levelRaw = career.level || career.rank || career.grade || career.protocolLevel || "—";
    var profileHead = '<div class="fun-profile"><div class="fun-profile-main"><div class="fun-profile-avatar">' + funSafe(String(p.name || "卫").slice(0, 1)) + '</div><div><b>' + funSafe(p.name || p.uid || "未命名") + '</b><span>UID ' + funSafe(p.uid || "—") + ' · 入职日 ' + funSafe(joinTxt) + '</span></div><div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-act="fun-personal-refresh">刷新</button></div></div>' +
      '<div class="fun-profile-high"><div><b>' + funSafe(bestT != null ? bestT : (career.maxTrophy != null ? career.maxTrophy : "—")) + '</b><span>奖杯数量</span></div><div><b>' + funSafe(career.totalCoinCost != null ? career.totalCoinCost : "—") + '</b><span>累计消耗认证</span></div><div><b>' + funSafe(levelRaw) + '</b><span>规程等级</span></div></div>' +
      '<div class="fun-profile-sub"><span>最佳记录 <b>' + funSafe(bestT != null ? bestT : "—") + '</b></span><span>蚀刻章解锁 <b>' + funSafe(career.medalCount != null ? career.medalCount : "—") + '</b></span><span>总模拟数 <b>' + funSafe(career.totalMultiBattleCnt != null ? career.totalMultiBattleCnt : recs.length) + '</b></span><span>成功 / 中断 <b>' + success + ' / ' + (recs.length - success) + '</b></span><span>累计击杀 <b>' + kills + '</b></span></div></div>';
    return '<div class="fun-personal">' + profileHead +
      '<div class="fun-personal-grid"><div class="ark-card"><h3 class="home-sec">最常使用策略</h3>' + topRows(bandCount, stratMap, "strategy", winBand) + '</div>' +
      '<div class="ark-card"><h3 class="home-sec">最常使用盟约</h3>' + topRows(bondCount, bondMap, "bond", winBond) + '</div></div>' +
      '<div class="fun-personal-grid"><div class="ark-card"><h3 class="home-sec">称号总览</h3><div class="fun-title-stats">' + titleStats + '</div>' + titlesHtml + '<h3 class="home-sec">生涯徽章</h3><div class="fun-personal-badges">' + (badges || '<span class="fun-note">暂无徽章数据</span>') + '</div></div>' +
      '<div class="ark-card"><h3 class="home-sec">其他数据</h3>' + (function () {
        var rounds = recs.map(function (r) { return Number(r.passRound); }).filter(function (n) { return isFinite(n) && n > 0; });
        var avgRound = rounds.length ? Math.round(rounds.reduce(function (a, b) { return a + b; }, 0) / rounds.length) : null;
        var delta = recs.reduce(function (n, r) { var a = Number(r.trophyBefore), b = Number(r.trophyAfter); return n + (isFinite(a) && isFinite(b) ? b - a : 0); }, 0);
        var winRate = recs.length ? Math.round(success / recs.length * 100) + "%" : null;
        var avgKill = recs.length ? Math.round(kills / recs.length) : null;
        var usedChar = {}, usedGear = {}, usedBand = {}, usedBond = {};
        recs.forEach(function (r) { if (r.bandId) usedBand[r.bandId] = (usedBand[r.bandId] || 0) + 1; (r.chessSquad || []).forEach(function (op) { var nm = (charMap[op.charId] || {}).name || op.charId; if (nm) usedChar[nm] = (usedChar[nm] || 0) + 1; (op.equips || []).forEach(function (e) { var it = itemMap[e.itemId || e.equipId || e] || {}; var gn = it.name || e.itemId || e.equipId || e; if (gn) usedGear[gn] = (usedGear[gn] || 0) + 1; }); }); (r.bondInfo || []).forEach(function (b) { if (b.bondId) usedBond[b.bondId] = (usedBond[b.bondId] || 0) + 1; }); });
        function topNames(cnt, map, n, kind) { return Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).slice(0, n).map(function (id) { var x = map && map[id] || {}; return funSafe(x.name || (kind === "bond" ? "未知盟约" : id)); }).join("、"); }
        var extra = [
          ["胜率", winRate != null ? winRate : "—"], ["平均击杀", avgKill != null ? avgKill : "—"], ["平均回合", avgRound != null ? avgRound : "—"], ["奖杯净变化", recs.length ? (delta >= 0 ? "+" : "") + delta : "—"],
          ["常用干员", topNames(usedChar, null, 5)] , ["常用装备", topNames(usedGear, null, 5)], ["常用策略", topNames(usedBand, stratMap, 3)], ["常用盟约", topNames(usedBond, bondMap, 3)]
        ].map(function (x) { return '<span class="fun-kv"><em>' + funSafe(x[0]) + '</em><b>' + funSafe(x[1] || "—") + '</b></span>'; }).join("");
        return '<div class="fun-kv-grid">' + (scalar || "") + extra + '</div>';
      })() + '</div></div>' +
      funPersonalChart(recs) +
      '<h3 class="home-sec">卫戍记录（' + recs.length + '）</h3>' + (cards || '<div class="ark-card">暂无对战记录</div>') + '</div>';
  }
  var funCharReturn = null, funCurrentDetail = null;
  function funCharModalHTML(c) {
    var pn = FUN_PROF[c.charProfession] || c.charProfession || "—";
    var photo = c.halfBodyLocal || c.halfBodyUrl || c.avatarLocal || c.avatarUrl || "";
    var F0 = window.__ARK_FUN__ || {}; var bondById = {}; (F0.bonds || []).forEach(function (b) { bondById[b.bondId] = b; });
    var bondRow = '<div class="fun-char-bonds fun-char-bonds-modal"><span class="fun-note">盟约：</span>' + funBondChips(c.bonds, bondById) + '</div>';
    var traits = (c.traits || []).slice().sort(function (a, b) { return Number(a.mergeLevel || 0) - Number(b.mergeLevel || 0); });
    var adv = traits.length ? traits.map(function (t) {
      var lv = Number(t.mergeLevel || 0);
      var stage = lv <= 0 ? "不进阶" : (lv === 1 ? "进阶" : "进阶 " + lv);
      return '<div class="fun-adv-tier"><div class="fun-adv-head"><b>' + funSafe(stage) + '</b></div>' + funSectionDesc(t.traitDesc) + '</div>';
    }).join("") : '<p class="fun-note">暂无进阶效果数据</p>';
    return '<div class="modal-box fun-char-modal-box"><button class="modal-close" type="button" data-ark-fun-char-close="1" aria-label="关闭">关闭</button>' +
      '<div class="fun-char-detail-head"><h3>' + funSafe(c.name) + '</h3><p class="fun-note">' + funSafe(pn) + ' · 商店 ' + funSafe(c.shopLevel) + ' 级 · 售价 ' + funSafe(c.purchasePrice) + '</p></div>' +
      bondRow +
      '<div class="fun-char-photo-wrap">' + funImg(photo, "fun-char-photo") + '</div>' +
      '<h4 class="fun-detail-h">进阶</h4><div class="fun-adv-list">' + adv + '</div></div>';
  }
  function openFunChar(charId, keepReturn) {
    var F = window.__ARK_FUN__; if (!F) return;
    var c = (F.chars || []).find(function (x) { return String(x.charId) === String(charId); }); if (!c) return;
    var m = document.getElementById("ark-fun-char-modal"); if (!m) return;
    if (!keepReturn) funCharReturn = null;
    funCurrentDetail = { kind: "char", id: charId };
    m.innerHTML = funCharModalHTML(c); m.hidden = false;
  }
  function closeFunChar() {
    var m = document.getElementById("ark-fun-char-modal"); if (!m) return;
    if (funCharReturn) { var r = funCharReturn; funCharReturn = null; if (r.kind === "bond") { openFunDetail("bond", r.id); return; } }
    funCurrentDetail = null; m.hidden = true;
  }
  function openFunDetail(kind, id) {
    var F = window.__ARK_FUN__; if (!F) return;
    var m = document.getElementById("ark-fun-char-modal"); if (!m) return;
    funCurrentDetail = { kind: kind, id: id };
    var title = "", ico = "", meta = "", body = "", raw = null;
    if (kind === "item") {
      var it = (F.items || []).find(function (x) { return String(x.itemId) === String(id); }); if (!it) return;
      title = it.name || "道具"; ico = it.iconLocal || it.iconUrl; meta = "商店 " + (it.shopLevel != null ? it.shopLevel : "—") + " 级 · 价格 " + (it.purchasePrice != null ? it.purchasePrice : "—") + (it.cannotPurchase ? " · 不可购买" : ""); body = funSectionDesc(it.effectDesc); raw = it;
    } else if (kind === "strategy") {
      var st = (F.strategies || []).find(function (x) { return String(x.strategyId) === String(id); }); if (!st) return;
      title = st.name || "策略"; ico = st.iconLocal || st.iconUrl; meta = "发起人：" + (st.initiatorName || "—") + " · 生命 " + (st.hp != null ? st.hp : "—"); body = funSectionDesc(st.effect); raw = st;
    } else if (kind === "bond") {
      var b = (F.bonds || []).find(function (x) { return String(x.bondId) === String(id); }); if (!b) return;
      title = b.name || "盟约"; ico = b.iconLocal || b.iconUrl; meta = (b.bondType === 1 ? "核心盟约" : b.bondType === 2 ? "附加盟约" : "羁绊") + " · 激活 " + (b.activeCount != null ? b.activeCount : "—") + " 人";
      var cmap = {}; (F.chars || []).forEach(function (x) { cmap[x.charId] = x; });
      var bc = funBondMembers(b);
      var members = bc.map(function (c) { var ch = cmap[c.charId] || {}; var name = c.name || ch.name || c.charId || ""; return '<button type="button" class="fun-op fun-op-btn" data-ark-fun-jump-char="' + funSafe(c.charId) + '">' + funImg(ch.avatarLocal || c.avatarLocal || c.avatarUrl, "fun-op-ava") + '<span>' + funSafe(name) + '</span></button>'; }).join("");
      body = funSectionDesc(b.effect) + (members ? '<div class="fun-block"><h4>相关干员（' + bc.length + '）· 点击干员查看</h4><div class="fun-ops">' + members + '</div></div>' : ""); raw = b;
    } else return;
    m.innerHTML = '<div class="modal-box fun-char-modal-box"><button class="modal-close" type="button" data-ark-fun-char-close="1" aria-label="关闭">关闭</button>' +
      '<div class="fun-detail-top">' + (ico ? funImg(ico, "fun-detail-ico") : '') + '<div><h3>' + funSafe(title) + '</h3><p class="fun-note">' + funSafe(meta) + '</p></div></div>' +
      '<div class="fun-card-body fun-detail-body">' + body + '</div>' +
      '</div>';
    m.hidden = false;
  }

  function funTierHTML(kind, max) {
    var F = window.__ARK_FUN__ || {}; var arr = kind === "chars" ? (F.chars || []) : (F.items || []);
    var counts = {}; arr.forEach(function (x) { var t = Number(x.shopLevel); if (t) counts[t] = (counts[t] || 0) + 1; });
    var total = arr.length;
    var btns = '<button class="btn-ghost' + (A.funTier === "all" ? " is-active" : "") + '" type="button" data-ark-fun-tier="all">全部 ' + total + '</button>';
    for (var i = 1; i <= max; i++) btns += '<button class="btn-ghost' + (String(A.funTier) === String(i) ? " is-active" : "") + '" type="button" data-ark-fun-tier="' + i + '">' + i + ' 阶 ' + (counts[i] || 0) + '</button>';
    return '<div class="fun-tier-row"><span class="fun-tier-label">阶层分布</span>' + btns + '</div>';
  }
  var arkFunDataLoading = false;
  function loadArkFunData() {
    if (window.__ARK_FUN__ || arkFunDataLoading) return;
    arkFunDataLoading = true;
    var sc = document.createElement("script"); sc.charset = "utf-8";
    sc.src = window.__EF_DATA_URL__ ? window.__EF_DATA_URL__("arknights-fun-data.js") : "arknights-fun-data.js?v=20261225b";
    sc.onload = function () {
      arkFunDataLoading = false;
      if (window.__ARK_FUN_IMGS__) { if (A.view === "fun") render("fun"); return; }
      var si = document.createElement("script"); si.charset = "utf-8"; si.src = window.__EF_DATA_URL__ ? window.__EF_DATA_URL__("arknights-fun-images.js") : "arknights-fun-images.js?v=20261227a";
      si.onload = function () { if (A.view === "fun") render("fun"); };
      si.onerror = function () { if (A.view === "fun") render("fun"); };
      document.body.appendChild(si);
    };
    sc.onerror = function () { arkFunDataLoading = false; var root = document.getElementById("ark-root-fun"); if (root) root.innerHTML = '<div class="ark-head"><h2>卫戍协议</h2><span class="arch-en">森空岛 · 卫戍协议</span></div><div class="ark-card">趣味数据加载失败，请刷新重试。</div>'; };
    document.body.appendChild(sc);
  }
  function funStrategyType(x) {
    var F = window.__ARK_FUN__ || {}; var txt = String((x && x.effect) || "");
    return (F.bonds || []).some(function (b) { return b.name && txt.indexOf("【" + b.name + "】") >= 0; }) ? "bond" : "general";
  }
  function funBondMembers(b) {
    var F = window.__ARK_FUN__ || {}; var out = [], seen = {};
    var byId = {}; (F.chars || []).forEach(function (c) { byId[c.charId] = c; });
    function push(c) {
      if (!c || !c.charId || seen[c.charId]) return;
      seen[c.charId] = 1;
      var cm = byId[c.charId] || {};
      out.push({ charId: c.charId, name: c.name || cm.name || c.charId || "", avatarLocal: cm.avatarLocal || c.avatarLocal, avatarUrl: cm.avatarUrl || c.avatarUrl });
    }
    (b.chars || []).forEach(push);
    (F.chars || []).forEach(function (c) { if ((c.bonds || []).some(function (x) { return String(x.bondId) === String(b.bondId); })) push(c); });
    return out;
  }
  function funBondChips(bonds, bondById) {
    var arr = bonds || []; if (!arr.length) return '<span class="fun-note">无盟约</span>';
    return arr.map(function (b) {
      var info = bondById[b.bondId] || {}; var name = b.name || info.name || b.bondId || "";
      var ico = info.iconLocal || info.iconUrl || b.iconUrl || "";
      return '<span class="fun-char-bond">' + (ico ? funImg(ico, "fun-bond-mini") : '') + '<span>' + funSafe(name) + '</span></span>';
    }).join("");
  }
  var arkGalleryLoading = false;
  function loadArkGalleryData(cb, force) {
    if (window.__ARK_GALLERY__ && !force) { if (cb) cb(); return; }
    if (arkGalleryLoading) return; arkGalleryLoading = true;
    var sc = document.createElement("script"); sc.charset = "utf-8"; sc.src = window.__EF_DATA_URL__ ? window.__EF_DATA_URL__("arknights-gallery-data.js") : ("arknights-gallery-data.js?v=20261225g" + (force ? "&t=" + Date.now() : ""));
    sc.onload = function () { arkGalleryLoading = false; if (A.view === "gallery") render("gallery"); };
    sc.onerror = function () { arkGalleryLoading = false; if (A.view === "gallery") render("gallery"); };
    document.body.appendChild(sc);
  }
  function arkGalleryFlat() {
    var G = window.__ARK_GALLERY__; if (!G) return [];
    var out = [];
    (G.groups || []).forEach(function (g, gi) { (g.items || []).forEach(function (it, ii) { out.push({ group: g.name, type: g.type || "side", gi: gi, ii: ii, alt: it.a || "", thumb: it.t || "", full: it.f || it.t || "" }); }); });
    return out;
  }
  var arkPrtsGalleryLoading = false, arkPrtsSeq = 0;
  var arkGalleryView = { list: [], idx: 0 };
  function arkGalleryModalHTML() {
    var v = arkGalleryView; var x = v.list[v.idx]; if (!x) return "";
    var gm = document.getElementById("ark-gallery-modal"); if (!gm) return "";
    gm.innerHTML = '<div class="modal-box gallery-modal-box"><button class="modal-close" type="button" data-ark-gallery-close="1">关闭</button>' +
      '<h3>' + esc(x.group) + ' <small class="gallery-count">' + (v.idx + 1) + ' / ' + v.list.length + '</small></h3>' +
      '<div class="gallery-stage"><button class="gallery-nav gallery-prev" type="button" data-ark-gallery-prev="1" aria-label="上一张">‹</button>' +
      '<div class="gallery-big"><img src="' + esc(x.full || x.thumb) + '" alt="' + esc(x.alt || "") + '" onerror="this.onerror=null;this.src=\'' + esc(x.thumb || "") + '\'"></div>' +
      '<button class="gallery-nav gallery-next" type="button" data-ark-gallery-next="1" aria-label="下一张">›</button></div>' +
      '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-gallery-prev="1">‹ 上一张</button><button class="btn-ghost" type="button" data-ark-gallery-next="1">下一张 ›</button><a class="btn-ghost" href="' + esc(x.full || x.thumb) + '" target="_blank" rel="noopener noreferrer">打开原图 ↗</a><a class="btn-ghost" href="https://prts.wiki/w/%E5%89%A7%E6%83%85%E8%B5%84%E6%BA%90%E6%A6%82%E8%A7%88" target="_blank" rel="noopener noreferrer">来源：PRTS 剧情资源概览 ↗</a></div></div>';
    return gm.innerHTML;
  }
  function arkGalleryOpenAt(idx) {
    var v = arkGalleryView; if (!v.list.length) return;
    v.idx = ((idx % v.list.length) + v.list.length) % v.list.length;
    var gm = document.getElementById("ark-gallery-modal"); if (!gm) { gm = document.createElement("div"); gm.id = "ark-gallery-modal"; gm.className = "modal"; gm.hidden = true; document.body.appendChild(gm); }
    arkGalleryModalHTML(); gm.hidden = false;
  }
  function arkPrtsClassify(name) { if (/傀影与猩红孤钻|水月与深蓝之树|沙中之火|探索者的银凇止境|萨卡兹的无终奇语|岁的界园志异|沉沦者的黑流树海|集成战略|肉鸽/.test(name)) return ""; return /第.*章|主线|主题曲/.test(name) ? "main" : "side"; }
  function arkPrtsParseHtml(html) {
    var doc = null; try { doc = new DOMParser().parseFromString(html, "text/html"); } catch (e) { return null; }
    if (!doc) return null;
    var out = [], cur = null;
    var nodes = doc.querySelectorAll("h1,h2,h3,h4,h5,img");
    Array.prototype.forEach.call(nodes, function (el) {
      if (/^H[1-5]$/.test(el.tagName)) {
        var name = String(el.textContent || "").replace(/\[编辑\]/g, "").trim();
        if (!name || name === "目录") { cur = null; return; }
        var typ = arkPrtsClassify(name);
        if (!typ) { cur = null; return; }
        cur = { name: name, type: typ, items: [] }; out.push(cur);
      } else if (cur) {
        var src = el.getAttribute("data-src") || el.getAttribute("src") || "";
        if (!src) return;
        if (src.indexOf("//") === 0) src = "https:" + src;
        else if (src.charAt(0) === "/") src = "https://prts.wiki" + src;
        if (!/\.(png|jpg|jpeg|webp)/i.test(src)) return;
        var full = src.replace(/\/thumb\//, "/").replace(/\/\d+px-[^/]+$/, "");
        cur.items.push({ a: el.getAttribute("alt") || "", t: src, f: full });
      }
    });
    var groups = out.map(function (g) { var seen = {}, items = []; g.items.forEach(function (it) { var k = it.t; if (seen[k]) return; seen[k] = 1; items.push(it); }); return { name: g.name, type: g.type, items: items }; }).filter(function (g) { return g.items.length; });
    if (!groups.length) return null;
    return { source: "PRTS 剧情CG（实时同步）", url: "https://prts.wiki/", generated: new Date().toLocaleString("zh-CN", { hour12: false }), groups: groups, live: true };
  }
  function arkPrtsJsonp(title, cb) {
    var seq = ++arkPrtsSeq; var cbn = "__arkPrtsCb" + seq; var done = false;
    function finish(res) { if (done) return; done = true; try { delete window[cbn]; } catch (e) {} var sc = document.getElementById("ark-prts-" + seq); if (sc) sc.remove(); cb(res); }
    window[cbn] = function (j) { finish(j); };
    var sc = document.createElement("script"); sc.charset = "utf-8"; sc.id = "ark-prts-" + seq;
    sc.src = "https://prts.wiki/api.php?action=parse&page=" + encodeURIComponent(title) + "&prop=text&format=json&formatversion=2&origin=*&callback=" + cbn + "&t=" + Date.now();
    sc.onerror = function () { finish(null); };
    sc.onload = function () { setTimeout(function () { finish(null); }, 1500); };
    document.body.appendChild(sc);
    setTimeout(function () { finish(null); }, 8000);
  }
  function fetchPrtsGallery(force) {
    if (arkPrtsGalleryLoading) return;
    if (A.galleryLiveTried && !force) return;
    A.galleryLiveTried = true; arkPrtsGalleryLoading = true;
    var titles = ["剧情资源概览", "剧情CG一览", "剧情CG", "回忆画集"];
    var i = 0;
    function next() {
      if (i >= titles.length) { arkPrtsGalleryLoading = false; A.galleryLiveMsg = "PRTS 实时同步失败（可能被网络拦截），当前显示本地快照"; if (A.view === "gallery") render("gallery"); return; }
      var title = titles[i++];
      arkPrtsJsonp(title, function (j) {
        var html = j && j.parse && j.parse.text ? (typeof j.parse.text === "string" ? j.parse.text : j.parse.text["*"]) : "";
        var parsed = html ? arkPrtsParseHtml(html) : null;
        if (parsed) {
          var prevDates = {}; ((window.__ARK_GALLERY__ && window.__ARK_GALLERY__.groups) || []).forEach(function (g) { if (g.date) prevDates[g.name] = g.date; });
          parsed.groups.forEach(function (g) { g.date = prevDates[g.name] || "2019-01-01"; }); parsed.groups.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
          window.__ARK_GALLERY__ = parsed; arkPrtsGalleryLoading = false; A.galleryLiveMsg = "PRTS 实时同步成功：" + parsed.groups.length + " 个活动分组 / " + parsed.groups.reduce(function (n, g) { return n + g.items.length; }, 0) + " 张";
          A.galleryGroup = "all"; A.galleryLimit = 48; if (A.view === "gallery") render("gallery");
        } else next();
      });
    }
    next();
  }
  R.gallery = function () {
    if (!window.__ARK_GALLERY__) { loadArkGalleryData(); return '<div class="ark-head"><h2>插图册</h2><span class="arch-en">EVENT GALLERY</span></div><div class="ark-card">正在加载活动插图数据…</div>'; }
    /* 使用本地按时间排序的数据；手动刷新时保留日期映射 */
    var G = window.__ARK_GALLERY__; var groups = G.groups || [];
    var all = arkGalleryFlat();
    var q = (A.galleryQ || "").trim().toLowerCase();
    var grp = A.galleryGroup || "all"; var gt = A.galleryType || "all";
    var list = all.filter(function (x) {
      if (gt !== "all" && x.type !== gt) return false;
      if (grp !== "all" && x.group !== grp) return false;
      if (q && (x.group + " " + x.alt).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var limit = Number(A.galleryLimit) || 48; var shown = list.slice(0, limit);
    var subGroups = groups.filter(function (g) { return gt === "all" || g.type === gt; });
    var opts = '<option value="all"' + (grp === "all" ? " selected" : "") + '>全部' + (gt === "main" ? "主线" : gt === "side" ? "支线" : "活动") + '（' + list.length + ' 张）</option>' + subGroups.map(function (g) { return '<option value="' + esc(g.name) + '"' + (grp === g.name ? " selected" : "") + '>' + esc(g.name) + '（' + g.items.length + '）</option>'; }).join("");
    var mainN = all.filter(function (x) { return x.type === "main"; }).length, sideN = all.filter(function (x) { return x.type === "side"; }).length;
    var cards = shown.map(function (x) { return '<button class="gallery-item" type="button" data-ark-gallery-img="' + x.gi + "|" + x.ii + '" title="' + esc(x.group) + '"><img loading="lazy" src="' + esc(x.thumb) + '" alt="' + esc(x.alt) + '"><span>' + esc(x.group) + '</span></button>'; }).join("");
    return '<div class="ark-head"><h2>插图册</h2><span class="arch-en">EVENT GALLERY</span></div>' +
      '<p class="plan-note">收录明日方舟活动剧情插图，已按 <b>主线 / 支线</b> 区分，并排除集成战略（肉鸽）图片；插图与剧情资源优先抓取 PRTS「剧情资源概览 / 剧情CG」，失败时显示本地快照；点击查看大图。共 ' + all.length + ' 张 · ' + groups.length + ' 个活动分组（主线 ' + mainN + ' 张 / 支线 ' + sideN + ' 张）。</p>' +
      '<div class="ark-toolbar"><button class="btn-ghost' + (gt === "all" ? " is-active" : "") + '" type="button" data-ark-gallery-type="all">全部</button><button class="btn-ghost' + (gt === "main" ? " is-active" : "") + '" type="button" data-ark-gallery-type="main">主线（' + mainN + '）</button><button class="btn-ghost' + (gt === "side" ? " is-active" : "") + '" type="button" data-ark-gallery-type="side">支线（' + sideN + '）</button><button class="btn-ghost" type="button" data-ark-gallery-refresh="1">刷新插图册</button></div>' +
      '<div class="ark-toolbar"><select data-ark-gallery-group>' + opts + '</select><input type="search" data-ark-gallery-q placeholder="搜索活动名…" value="' + esc(A.galleryQ || '') + '"><span class="ark-muted">显示 ' + Math.min(limit, list.length) + ' / ' + list.length + '</span></div>' +
      '<div class="gallery-grid">' + (cards || '<div class="ark-card">没有匹配的插图</div>') + '</div>' +
      (list.length > limit ? '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-gallery-more="1">加载更多（剩余 ' + (list.length - limit) + ' 张）</button></div>' : '') +
      '<p class="ark-note">来源：' + esc(G.source || "PRTS 剧情资源概览") + ' · 更新 ' + esc(G.generated || "") + (A.galleryLiveMsg ? ' · ' + esc(A.galleryLiveMsg) : (arkPrtsGalleryLoading ? ' · 正在尝试从 PRTS 实时同步最新插图…' : '')) + '；图片版权归鹰角网络所有，本站仅作索引外链展示。</p>';
  };
  function arkMedalOwnedMap() { try { return JSON.parse(localStorage.getItem("ef_ark_medals_owned_v1") || "{}") || {}; } catch (e) { return {}; } }
  function arkMedalOwnedSave(o) { try { localStorage.setItem("ef_ark_medals_owned_v1", JSON.stringify(o)); } catch (e) {} }
  function openArkMedalModal(key) {
    var x = window.__ARK_MEDAL_MAP__ && window.__ARK_MEDAL_MAP__[key]; if (!x) return;
    var owned = arkMedalOwnedMap(); var on = !!owned[key];
    var m = document.getElementById("ark-medal-modal"); if (!m) { m = document.createElement("div"); m.id = "ark-medal-modal"; m.className = "modal"; document.body.appendChild(m); }
    m.innerHTML = '<div class="modal-box ef-medal-modal-box"><button class="modal-close" type="button" data-ark-medal-close="1">关闭</button><div class="ef-medal-detail-head"><div class="medal-ico is-big">' + (x.m.icon ? '<img src="' + esc(x.m.icon) + '" alt="' + esc(x.m.name) + '">' : '<span>章</span>') + '</div><div><span class="v20-tag">' + esc(x.g.name || "") + ' · ' + esc(x.sub.name || "") + '</span><h3>' + esc(x.m.name || "") + '</h3><p class="ark-note">' + (on ? "已拥有（本机标记）" : "未标记拥有") + ' · 森空岛不提供明日方舟个人蚀刻章</p></div></div><div class="ef-medal-desc"><b>获取方式</b><p>' + esc(x.m.get || "暂无") + '</p></div><div class="ef-medal-content"><b>描述</b><pre>' + esc(x.m.desc || "暂无描述") + '</pre></div><div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-medal-toggle="' + esc(key) + '">' + (on ? "取消标记已拥有" : "标记为已拥有（仅本机）") + '</button></div></div>';
    m.hidden = false;
  }
  var arkVideoTab = "ops", arkVideoQ = "", arkVideoLimit = 36;
  function arkSkinName(p) {
    var t = String(p.title || "").replace(/^【[^】]+】\s*/, "").replace(/^\/\/\s*/, "").trim();
    t = t.replace(/\s*-\s*/, " · ");
    return t || "皮肤展示";
  }
  function arkOpMeta(name) {
    var D = window.__ARK_DATA__ || {}; var ops = (D.operators || []).slice();
    var n = String(name || "");
    var hit = ops.filter(function (o) { return o && o.name === n; })[0];
    if (!hit) {
      ops.sort(function (a, b) { return String(b.name || "").length - String(a.name || "").length; });
      hit = ops.filter(function (o) { return o && o.name && n.indexOf(o.name) >= 0; })[0];
    }
    if (!hit) {
      var NO = (window.__ARK_NEW_OPS__ && window.__ARK_NEW_OPS__.ops) || [];
      var nh = NO.filter(function (o) { return o && o.name === n; })[0];
      if (nh) return { name: nh.name, cls: nh.profession || "", avatar: nh.avatar || "", rarity: nh.rarity || "" };
      return { name: n, cls: "", avatar: "", rarity: "" };
    }
    return { name: hit.name, cls: hit.profession || "", avatar: hit.avatar || "", rarity: hit.rarity || "" };
  }
  function arkVideoSrc(x) { return (x && x.local) ? x.local : ("/api/douyin-video?vid=" + encodeURIComponent((x && x.vid) || "")); }
  function arkVideoOps() {
    var D = (window.__ARK_VIDEO_CLIPS__ && window.__ARK_VIDEO_CLIPS__.ops) || {};
    return Object.keys(D).map(function (n) {
      var x = D[n] || {}; var vids = []; if (x.vid || x.local) vids.push(arkVideoSrc(x));
      var meta = arkOpMeta(n); if (!meta.avatar && x.cover) meta.avatar = x.cover;
      return { name: n, meta: meta, videos: vids, cover: x.cover || "" };
    }).filter(function (x) { return x.videos.length; }).sort(function (a, b) { return a.name.localeCompare(b.name, "zh"); });
  }
  function arkVideoSkins() {
    var D = (window.__ARK_VIDEO_CLIPS__ && window.__ARK_VIDEO_CLIPS__.skins) || [];
    return D.map(function (x) {
      var vids = []; if (x.vid || x.local) vids.push(arkVideoSrc(x));
      var nm = String(x.name || "").replace(/^【[^】]+】\s*/, "").replace(/#明日方舟/g, "").replace(/\s*-\s*/g, " · ").trim() || String(x.name || "");
      var meta = arkOpMeta(nm); if (!meta.avatar && x.cover) meta.avatar = x.cover;
      return { id: String(x.id), name: nm, date: x.date || "", meta: meta, videos: vids, cover: x.cover || "" };
    }).filter(function (x) { return x.videos.length; });
  }
  function openArkVideoGallery(key) {
    var parts = String(key || "").split("|"), kind = parts[0], name = parts.slice(1).join("|");
    var list = [];
    if (kind === "ops") { var o = arkVideoOps().filter(function (x) { return x.name === name; })[0]; list = o ? o.videos : []; }
    else { var sk = arkVideoSkins().filter(function (x) { return x.id === name; })[0]; list = sk ? sk.videos : []; }
    if (!list.length) return;
    var m = document.getElementById("ark-video-modal"); if (!m) return;
    try { if (window.__EF_BGM_PAUSE__) window.__EF_BGM_PAUSE__(true); var _ab2 = document.getElementById("ark-bgm"); if (_ab2) _ab2.pause(); } catch (e) {}
    m.innerHTML = '<div class="ark-video-modal-box"><button class="modal-close" type="button" data-ark-video-close="1">关闭</button><h3>' + esc(kind === "ops" ? name : name) + '</h3><p class="ark-note">官方竖屏视频</p><div class="ark-video-gallery">' + list.map(function (g) { return '<div class="ark-video-gallery-item"><video controls playsinline preload="metadata" src="' + esc(g) + '"></video></div>'; }).join("") + '</div></div>';
    m.hidden = false;
    try {
      var _mv = m.querySelector("video");
      if (_mv) {
        _mv.muted = false; _mv.volume = 1;
        _mv.addEventListener("ended", function () { try { _mv.pause(); } catch (e) {} if (window.__EF_BGM_PAUSE__) window.__EF_BGM_PAUSE__(true); });
        var _mp = _mv.play(); if (_mp && _mp.catch) _mp.catch(function () {});
      }
    } catch (e) {}
  }
  R.gamenews = function () { return '<div id="ark-gamenews-root"></div>'; };
  R.video = function () {
    if (!window.__ARK_VIDEO_CLIPS__) {
      if (typeof window.__EF_LOAD_DATA__ === "function") window.__EF_LOAD_DATA__("ark-video-data.js", function () { try { render("video"); } catch (e) {} });
      return '<div class="ark-head"><h2>影片</h2><span class="arch-en">官方竖屏视频</span></div><div class="ark-card">正在加载视频列表…</div>';
    }
    var tab = arkVideoTab; var q = String(arkVideoQ || "").trim().toLowerCase();
    var ops = arkVideoOps().filter(function (x) { return !q || x.name.toLowerCase().indexOf(q) >= 0; });
    var skins = arkVideoSkins().filter(function (x) { return !q || x.name.toLowerCase().indexOf(q) >= 0; });
    var cards;
    if (tab === "skins") {
      var skinShown = skins.slice(0, arkVideoLimit);
      cards = skinShown.map(function (x) {
        return '<button class="ark-video-card" type="button" data-ark-video-open="skins|' + esc(x.id) + '"><span class="ark-video-thumb"><video muted loop playsinline preload="none" poster="' + esc(x.cover || "") + '" src="' + esc(x.videos[0]) + '"></video><i>▶</i></span><span class="ark-video-info">' + (x.meta.avatar ? '<img class="ark-video-ava" loading="lazy" src="' + esc(x.meta.avatar) + '" alt="' + esc(x.meta.name) + '" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">' : '') + '<span class="ark-video-txt"><b>' + esc(x.meta.name || x.name) + '</b><em>' + esc(x.meta.cls || "干员") + ' · 皮肤展示</em></span></span><span class="ark-video-skin">' + esc(x.name) + '</span></button>';
      }).join("");
    } else {
      var opShown = ops.slice(0, arkVideoLimit);
      cards = '<div class="ark-video-grid">' + opShown.map(function (x) {
        return '<button class="ark-video-card" type="button" data-ark-video-open="ops|' + esc(x.name) + '"><span class="ark-video-thumb"><video muted loop playsinline preload="none" poster="' + esc(x.cover || "") + '" src="' + esc(x.videos[0]) + '"></video><i>▶</i></span><span class="ark-video-info">' + (x.meta.avatar ? '<img class="ark-video-ava" loading="lazy" src="' + esc(x.meta.avatar) + '" alt="' + esc(x.name) + '" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">' : '') + '<span class="ark-video-txt"><b>' + esc(x.name) + '</b><em>' + esc(x.meta.cls || "干员") + ' · 干员展示</em></span></span></button>';
      }).join("") + '</div>';
    }
    return '<div class="ark-head"><h2>影片</h2><span class="arch-en">官方竖屏视频</span></div><p class="plan-note">明日方舟官方竖屏展示：干员展示与皮肤展示，均来自官方账号；点击卡片查看全部竖屏动画。</p>' +
      '<div class="ark-video-tabs"><button class="btn-ghost' + (tab === "ops" ? " is-active" : "") + '" type="button" data-ark-video-tab="ops">干员展示（' + arkVideoOps().length + '）</button><button class="btn-ghost' + (tab === "skins" ? " is-active" : "") + '" type="button" data-ark-video-tab="skins">皮肤展示（' + arkVideoSkins().length + '）</button><input type="search" data-ark-video-q placeholder="搜索干员 / 皮肤…" value="' + esc(arkVideoQ) + '"></div>' +
      (tab === "skins" ? '<div class="ark-video-grid">' + (cards || '<div class="ark-card">没有匹配的皮肤展示</div>') + '</div>' : cards) +
      ((tab === "skins" ? skins.length : ops.length) > arkVideoLimit ? '<div class="ark-video-more-wrap"><button class="btn-ghost" type="button" data-ark-video-more="1">加载更多（剩余 ' + ((tab === "skins" ? skins.length : ops.length) - arkVideoLimit) + '）</button></div>' : '') +
      '<div id="ark-video-modal" class="ark-video-modal" hidden></div>';
  };
  R.medals = function () {
    var D = window.__ARK_MEDALS__;
    if (!D) { if (window.__EF_LOAD_DATA__) window.__EF_LOAD_DATA__("ark-medals-data.js", function () { if (A.view === "medals" && typeof render === "function") render("medals"); }); return '<div class="ark-card">正在加载明日方舟蚀刻章汇总数据…</div>'; }
    var q = String(A.medalQ || "").trim().toLowerCase();
    var groups = D.groups || [];
    var total = groups.reduce(function (n, g) { return n + (g.subs || []).reduce(function (m, s) { return m + (s.medals || []).length; }, 0); }, 0);
    var cards = groups.map(function (g) {
      var n = (g.subs || []).reduce(function (m, s) { return m + (s.medals || []).length; }, 0);
      return '<button class="defense-card medal-group-card' + ((A.medalGroup || "all") === g.id ? " is-active" : "") + '" type="button" data-ark-medal-group="' + esc(g.id) + '"><b>' + esc(g.name || g.id) + '</b><span class="ark-muted">' + n + ' 枚 · ' + (g.subs || []).length + ' 个子类</span></button>';
    }).join("");
    var sel = A.medalGroup || "all";
    var matches = [];
    groups.forEach(function (g) {
      if (sel !== "all" && g.id !== sel) return;
      (g.subs || []).forEach(function (sub) {
        (sub.medals || []).forEach(function (m) {
          if (q && ((m.name || "") + " " + (m.get || "") + " " + (m.desc || "")).toLowerCase().indexOf(q) < 0) return;
          matches.push({ g: g, sub: sub, m: m });
        });
      });
    });
    var limit = q ? 120 : 80; var shown = matches.slice(0, limit);
    var owned = arkMedalOwnedMap();
    window.__ARK_MEDAL_MAP__ = {};
    var listHtml = shown.map(function (x) {
      var key = x.g.id + "|" + x.sub.name + "|" + x.m.name; window.__ARK_MEDAL_MAP__[key] = x; var on = !!owned[key];
      return '<button class="medal-card ark-medal-card' + (on ? " is-owned" : "") + '" type="button" data-ark-medal-open="' + esc(key) + '"><div class="medal-ico">' + (x.m.icon ? '<img loading="lazy" src="' + esc(x.m.icon) + '" alt="' + esc(x.m.name) + '" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\'"><span style="display:none">章</span>' : '<span>章</span>') + '</div><div class="medal-body"><em>' + esc(x.g.name || "") + ' · ' + esc(x.sub.name || "") + '</em><b>' + esc(x.m.name || "") + '</b>' + (x.m.get ? '<p>' + esc(x.m.get) + '</p>' : '') + (on ? '<span class="medal-owned-tag">已拥有（本机标记）</span>' : '') + '</div></button>';
    }).join("");
    return '<div class="ark-head"><h2>蚀刻章</h2><span class="arch-en">ARKNIGHTS · MEDALS</span></div><p class="plan-note">明日方舟蚀刻章汇总：来自官方 gamedata medal_table 数据，按类型/子类统计；森空岛当前不提供明日方舟个人蚀刻章拥有状态，因此这里展示全量汇总与获取方式，不伪造个人进度。</p>' +
      '<div class="ark-mastery-summary"><div class="ark-card"><span>收录蚀刻章</span><b>' + total + '</b><em>官方 medal_table</em></div><div class="ark-card"><span>分类</span><b>' + groups.length + '</b><em>类型分组</em></div><div class="ark-card"><span>本机已拥有标记</span><b>' + Object.keys(arkMedalOwnedMap()).length + '</b><em>可点击标记</em></div></div>' +
      '<div class="ark-toolbar"><input type="search" data-ark-medal-q placeholder="搜索蚀刻章名称 / 获取方式…" value="' + esc(A.medalQ || "") + '"><button class="btn-ghost' + (sel === "all" ? " is-active" : "") + '" type="button" data-ark-medal-group="all">全部分类</button></div>' +
      '<div class="medal-group-grid">' + cards + '</div>' +
      '<h3 class="home-sec">' + (sel === "all" ? "全部蚀刻章" : "选中分类") + '（匹配 ' + matches.length + ' 枚，显示前 ' + shown.length + ' 枚）</h3>' +
      (listHtml ? '<div class="medal-grid">' + listHtml + '</div>' : '<div class="ark-card">没有匹配的蚀刻章</div>') +
      (matches.length > shown.length ? '<p class="ark-note">还有 ' + (matches.length - shown.length) + ' 枚未显示，可用搜索或选择分类缩小范围。</p>' : '') +
      '<p class="ark-note">来源：ArknightsGameResource medal_table.json；个人拥有情况请以游戏内蚀刻章界面为准。</p>';
  };
  function arkVoiceParse(html) {
    var doc = null; try { doc = new DOMParser().parseFromString(html || "", "text/html"); } catch (e) { return null; }
    var root = doc && doc.getElementById("voice-data-root"); if (!root) return null;
    var bases = {};
    String(root.getAttribute("data-voice-base") || "").split(",").forEach(function (x) { var i = x.indexOf(":"); if (i > 0) bases[x.slice(0, i).trim()] = x.slice(i + 1).trim(); });
    var path = bases["中文"] || bases["中文-普通话"] || bases[Object.keys(bases)[0]] || "";
    if (!path) return null;
    var items = [];
    Array.prototype.forEach.call(root.querySelectorAll(".voice-data-item"), function (el, idx) {
      var title = String(el.getAttribute("data-title") || "语音").trim();
      var fn = String(el.getAttribute("data-voice-filename") || "").trim();
      if (!fn) return;
      var detail = {};
      Array.prototype.forEach.call(el.querySelectorAll(".voice-item-detail"), function (d) { var k = d.getAttribute("data-kind-name") || ""; var t = String(d.textContent || "").trim(); if (k && t && !detail[k]) detail[k] = t; });
      var text = detail["中文"] || detail["中文-普通话"] || detail["中文（普通话）"] || "";
      if (!text) { var ks = Object.keys(detail); text = ks.length ? detail[ks[0]] : ""; }
      var audio = "https://torappu.prts.wiki/assets/audio/" + path + "/" + fn.toLowerCase().replace(/\.wav$/i, ".mp3");
      items.push({ title: title, text: text, audio: audio, no: idx + 1 });
    });
    return items.length ? items : null;
  }
  function arkVoiceLoad(name, cb) {
    A.voiceCache = A.voiceCache || {};
    if (A.voiceCache[name]) { cb && cb(A.voiceCache[name], null); return; }
    var token = (A.voiceToken || 0) + 1; A.voiceToken = token; A.voiceLoading = true; A.voiceError = "";
    function done(items, err) {
      if (token !== A.voiceToken) return; // 忽略过期请求，避免切换干员后显示上一个干员的数据
      A.voiceLoading = false;
      if (items) { A.voiceCache[name] = items; A.voiceError = ""; } else { A.voiceError = err || "PRTS 语音读取失败"; }
      if (A.voiceOp === name && A.view === "voice") render("voice");
      if (cb) cb(items, err);
    }
    fetch("/api/prts-archive?name=" + encodeURIComponent(name) + "&t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.ok && j.html) { var items = arkVoiceParse(j.html); if (items) { done(items, null); return; } }
      arkPrtsJsonp(name, function (p) { var items = p && p.parse && p.parse.text ? arkVoiceParse(p.parse.text["*"] || p.parse.text) : null; done(items, "PRTS 语音读取失败"); });
    }).catch(function () {
      arkPrtsJsonp(name, function (p) { var items = p && p.parse && p.parse.text ? arkVoiceParse(p.parse.text["*"] || p.parse.text) : null; done(items, "PRTS 语音读取失败"); });
    });
  }
  function arkVoicePlay(i) {
    var items = window.__ARK_VOICE_ITEMS__ || []; var it = items[Number(i)]; var a = document.getElementById("ark-voice-audio"); var st = document.getElementById("ark-voice-status");
    if (!it || !a) return;
    try { a.pause(); a.removeAttribute("src"); a.load(); } catch (e) {}
    a.src = it.audio; try { a.load(); var pr = a.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
    if (st) st.textContent = "正在播放：" + it.title + "（" + it.no + "）";
    try { document.querySelectorAll(".ark-voice-item").forEach(function (b) { b.classList.toggle("is-playing", b.getAttribute("data-ark-voice-play") === String(i)); }); } catch (e) {}
  }
  R.voice = function () {
    var name = A.voiceOp || "阿米娅";
    var names = OPS.map(function (o) { return o.name; }).filter(Boolean).sort(function (a, b) { return String(a).localeCompare(String(b), "zh"); });
    var opts = names.map(function (n) { return '<option value="' + esc(n) + '"' + (n === name ? " selected" : "") + '>' + esc(n) + '</option>'; }).join("");
    var head = '<div class="ark-head"><h2>角色语音</h2><span class="arch-en">ARKNIGHTS · VOICES</span></div><p class="plan-note">按 PRTS 干员页面实时解析语音台词与官方语音文件；选择干员后显示该干员全部语音条目，点击即可播放。</p>' +
      '<div class="ark-toolbar"><label>干员 <select data-ark-voice-op>' + opts + '</select></label><button class="btn-ghost" type="button" data-ark-voice-reload="1">重新读取语音</button></div>';
    var cache = A.voiceCache && A.voiceCache[name];
    if (!cache) {
      if (!A.voiceLoading) setTimeout(function () { arkVoiceLoad(name); }, 0);
      return head + '<div class="ark-card">正在从 PRTS 实时读取 ' + esc(name) + ' 的语音…</div>' + (A.voiceError ? '<div class="ark-card">' + esc(A.voiceError) + '；可点击重新读取或到 PRTS 查看。</div>' : '');
    }
    window.__ARK_VOICE_ITEMS__ = cache;
    var list = cache.map(function (it, i) { return '<button class="ark-voice-item" type="button" data-ark-voice-play="' + i + '"><b>' + esc(it.title) + '</b><p>' + esc(it.text || "（无中文台词文本）") + '</p><em>▶ 播放语音 ' + (i + 1) + '</em></button>'; }).join("");
    var failed = cache.filter(function (x) { return !x.audio; }).length;
    return head + '<div class="voice-layout"><div class="voice-list ark-voice-list">' + list + '</div><div class="voice-side"><div class="voice-now"><span class="voice-kicker">' + esc(name) + ' · 官方语音 ' + cache.length + ' 条</span><h3 id="ark-voice-title">点击左侧任意语音</h3><p class="ark-muted">台词来自 PRTS 干员页实时解析；音频来自 PRTS 官方语音资源。</p><audio id="ark-voice-audio" controls preload="none" style="width:100%;margin-top:8px"></audio><div class="voice-status" id="ark-voice-status">点击左侧语音条目播放</div><a class="btn-ghost" href="https://prts.wiki/w/' + encodeURIComponent(name) + '" target="_blank" rel="noopener noreferrer">在 PRTS 查看该干员语音页 ↗</a></div>' + (failed ? '<p class="ark-note">部分条目暂无音频。</p>' : '') + '</div></div>';
  };
  var arkEncyLoading = false, arkEncyTimer = null;
  function loadArkEnemyData(cb) {
    if (window.__ARK_ENEMY__) { if (cb) cb(); return; }
    if (arkEncyLoading) return; arkEncyLoading = true;
    var sc = document.createElement("script"); sc.charset = "utf-8"; sc.src = window.__EF_DATA_URL__ ? window.__EF_DATA_URL__("arknights-enemy-data.js") : "arknights-enemy-data.js?v=20261226c";
    sc.onload = function () { arkEncyLoading = false; if (A.view === "encyclopedia") render("encyclopedia"); };
    sc.onerror = function () { arkEncyLoading = false; if (A.view === "encyclopedia") render("encyclopedia"); };
    document.body.appendChild(sc);
  }
  var arkItemsLoading = false;
  function loadArkItemsData(force) {
    if (!force && window.__ARK_ITEMS__) return;
    if (arkItemsLoading) return; arkItemsLoading = true;
    var sc = document.createElement("script"); sc.charset = "utf-8"; sc.src = window.__EF_DATA_URL__ ? window.__EF_DATA_URL__("ark-items-data.js") : ("ark-items-data.js?t=" + Date.now());
    sc.onload = function () { arkItemsLoading = false; A.itemsLiveAt = Date.now(); if (A.view === "items") render("items"); };
    sc.onerror = function () { arkItemsLoading = false; if (A.view === "items") render("items"); };
    document.body.appendChild(sc);
  }
  function openArkItemModal(kind, id) {
    var D = window.__ARK_ITEMS__ || {}; var x = (kind === "furn" ? (D.furnitures || []) : (D.items || [])).filter(function (y) { return String(y.id) === String(id); })[0]; if (!x) return;
    var m = document.getElementById("ark-item-modal"); if (!m) { m = document.createElement("div"); m.id = "ark-item-modal"; m.className = "modal"; document.body.appendChild(m); }
    var isFurn = kind === "furn";
    var themeMap = D.themeMap || {}; var themeName = themeMap[x.theme] || x.theme || "家具";
    var usage = arkPlainDetail(x.usage || x.desc || ""); var obtain = arkPlainDetail(x.obtain || "");
    m.innerHTML = '<div class="modal-box ark-item-modal-box"><button class="modal-close" type="button" data-ark-item-close="1">关闭</button><div class="ark-item-modal-head"><div class="ark-item-modal-ico"><img src="' + esc(isFurn ? ("https://torappu.prts.wiki/assets/furniture/" + encodeURIComponent(x.icon || x.id) + ".png") : ("https://torappu.prts.wiki/assets/item_icon/" + encodeURIComponent(x.icon || "") + ".png")) + '" alt="" onerror="this.style.visibility=\'hidden\'"></div><div><h3>' + esc(x.name) + '</h3><p class="ark-note">' + (isFurn ? ('家具 · ' + esc(themeName) + (x.type != null ? ' · 类型 ' + esc(String(x.type)) : '')) : ('道具' + (x.rarity ? ' · ' + esc(String(x.rarity)) + '星' : '') + (x.type ? ' · ' + esc(String(x.type)) : ''))) + '</p></div></div>' + (usage ? '<div class="ark-item-modal-text"><b>说明</b><p>' + esc(usage) + '</p></div>' : '') + (obtain ? '<div class="ark-item-modal-text"><b>获取</b><p>' + esc(obtain) + '</p></div>' : '') + (isFurn && x.interact && x.interact !== "NONE" ? '<div class="ark-item-modal-text"><b>交互</b><p>' + esc(arkPlainDetail(x.interact)) + '</p></div>' : '') + '</div>';
    m.hidden = false;
  }
  R.items = function () {
    if (!window.__ARK_ITEMS__) { loadArkItemsData(); return '<div class="ark-head"><h2>道具</h2><span class="arch-en">ARKNIGHTS · ITEMS &amp; FURNITURE</span></div><div class="ark-card">正在加载道具与家具数据…</div>'; }
    if (!A.itemsLiveAt) A.itemsLiveAt = Date.now();
    if (Date.now() - A.itemsLiveAt > 300000 && !arkItemsLoading) loadArkItemsData(true);
    var D = window.__ARK_ITEMS__; var tab = A.itemsTab || "items"; var q = String(A.itemsQ || "").trim().toLowerCase(); var limit = Number(A.itemsLimit) || 80;
    var themeMap = {}; (D.themes || []).forEach(function (t) { themeMap[t.id] = t.name || t.id; });
    var list = tab === "furn" ? (D.furnitures || []) : (D.items || []);
    var matched = list.filter(function (x) {
      if (!q) return true;
      return ((x.name || "") + " " + (x.desc || "") + " " + (x.usage || "") + " " + (x.obtain || "") + " " + (x.type || "") + " " + (themeMap[x.theme] || "")).toLowerCase().indexOf(q) >= 0;
    });
    var shown = matched.slice(0, limit);
    var cards = shown.map(function (x) {
      var icon = tab === "furn" ? "https://torappu.prts.wiki/assets/furniture/" + encodeURIComponent(x.icon || x.id) + ".png" : "https://torappu.prts.wiki/assets/item_icon/" + encodeURIComponent(x.icon || "") + ".png";
      if (tab === "furn") return '<article class="ark-item-card is-furn" role="button" tabindex="0" data-ark-item-kind="furn" data-ark-item-id="' + esc(x.id) + '"><div class="ark-item-ico"><img loading="lazy" src="' + esc(icon) + '" alt="' + esc(x.name) + '" onerror="this.style.visibility=\'hidden\'"></div><div class="ark-item-body"><b>' + esc(x.name) + '</b><em>' + esc(themeMap[x.theme] || x.theme || "家具") + '</em>' + (x.type != null ? '<p>类型编号：' + esc(String(x.type)) + '</p>' : '') + '</div></article>';
      var stars = Array(Math.max(0, Math.min(6, Number(x.rarity) || 0)) + 1).join("★");
      return '<article class="ark-item-card" role="button" tabindex="0" data-ark-item-kind="item" data-ark-item-id="' + esc(x.id) + '"><div class="ark-item-ico"><img loading="lazy" src="' + esc(icon) + '" alt="' + esc(x.name) + '" onerror="this.style.visibility=\'hidden\'"></div><div class="ark-item-body"><b>' + esc(x.name) + '</b><em class="ark-star">' + stars + '</em>' + (x.usage ? '<p>' + esc(arkPlainDetail(x.usage)) + '</p>' : (x.desc ? '<p>' + esc(arkPlainDetail(x.desc)) + '</p>' : '')) + (x.obtain ? '<small>获取：' + esc(arkPlainDetail(x.obtain)) + '</small>' : '') + '</div></article>';
    }).join("");
    return '<div class="ark-head"><h2>道具</h2><span class="arch-en">ARKNIGHTS · ITEMS &amp; FURNITURE</span></div><p class="plan-note">明日方舟道具与家具汇总：收录官方 item_table 道具 ' + (D.items || []).length + ' 个、家具 ' + (D.furnitures || []).length + ' 件、家具主题 ' + (D.themes || []).length + ' 个；图标来自 PRTS 官方资源。放在「内容分类 → 道具」。</p>' +
      '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-items-refresh="1">刷新数据</button><button class="btn-ghost' + (tab === "items" ? " is-active" : "") + '" type="button" data-ark-items-tab="items">道具 ' + (D.items || []).length + '</button><button class="btn-ghost' + (tab === "furn" ? " is-active" : "") + '" type="button" data-ark-items-tab="furn">家具 ' + (D.furnitures || []).length + '</button><input type="search" data-ark-items-q placeholder="搜索名称 / 说明 / 类型…" value="' + esc(A.itemsQ || "") + '"><span class="ark-muted">匹配 ' + matched.length + ' 项</span></div>' +
      '<div class="ark-items-grid">' + (cards || '<div class="ark-card">没有匹配的条目</div>') + '</div>' +
      (matched.length > limit ? '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-items-more="1">加载更多（剩余 ' + (matched.length - limit) + '）</button></div>' : '') +
      '<p class="ark-note">来源：ArknightsGameResource item_table / building_data；道具与家具图标来自 PRTS 官方资源；数据更新：' + esc(D.generated || "本地数据") + '；每次打开超过 5 分钟会自动刷新，也可手动点「刷新数据」。</p>';
  };
  R.encyclopedia = function () {
    if (!window.__ARK_ENEMY__) { loadArkEnemyData(); return '<div class="ark-head"><h2>百科全书</h2><span class="arch-en">ENEMY ENCYCLOPEDIA</span></div><div class="ark-card">正在加载敌人图鉴数据…</div>'; }
    var D = window.__ARK_ENEMY__; var all = D.items || [];
    var q = (A.encyQ || "").trim().toLowerCase(); var lv = A.encyLevel || "all";
    var list = all.filter(function (x) { if (lv !== "all" && x.level !== lv) return false; if (q && ((x.name || "") + " " + (x.index || "") + " " + (x.desc || "")).toLowerCase().indexOf(q) < 0) return false; return true; });
    var limit = Number(A.encyLimit) || 60; var shown = list.slice(0, limit);
    var lvLabel = { BOSS: "领袖", ELITE: "精英", NORMAL: "普通" };
    var cards = shown.map(function (x, i) {
      var img = "https://ghproxy.net/https://raw.githubusercontent.com/yuanyan3060/ArknightsGameResource/main/enemy/" + x.id + ".png";
      return '<button class="ency-card" type="button" data-ark-ency="' + esc(x.id) + '"><div class="ency-img"><img loading="lazy" src="' + esc(img) + '" alt="' + esc(x.name) + '" onerror="this.style.display=\'none\'"></div><div class="ency-body"><b>' + esc(x.name) + '</b><span class="ency-meta">' + esc([x.index ? "编号 " + x.index : "", lvLabel[x.level] || x.level].filter(Boolean).join(" · ")) + '</span><p>' + esc((x.desc || "").slice(0, 60)) + '</p></div></button>';
    }).join("");
    return '<div class="ark-head"><h2>百科全书</h2><span class="arch-en">ENEMY ENCYCLOPEDIA</span></div>' +
      '<p class="plan-note">明日方舟敌人图鉴：收录敌方名称、编号、地位与描述，图片来自公开拆包资源仓库；支持按名称/描述搜索和按地位筛选。</p>' +
      '<div class="ark-toolbar"><select data-ark-ency-level><option value="all"' + (lv === "all" ? " selected" : "") + '>全部地位</option><option value="BOSS"' + (lv === "BOSS" ? " selected" : "") + '>领袖</option><option value="ELITE"' + (lv === "ELITE" ? " selected" : "") + '>精英</option><option value="NORMAL"' + (lv === "NORMAL" ? " selected" : "") + '>普通</option></select><input type="search" data-ark-ency-q placeholder="搜索敌人名称 / 编号 / 描述…" value="' + esc(A.encyQ || "") + '"><span class="ark-muted">显示 ' + Math.min(limit, list.length) + ' / ' + list.length + ' · 共 ' + all.length + ' 条</span></div>' +
      '<div class="ency-grid">' + (cards || '<div class="ark-card">没有匹配的敌人</div>') + '</div>' +
      (list.length > limit ? '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-ency-more="1">加载更多（剩余 ' + (list.length - limit) + '）</button></div>' : '') +
      '<p class="ark-note">来源：' + esc(D.source || "PRTS 敌方数据") + ' · 更新 ' + esc(D.generated || "") + '；图片仅作图鉴展示，版权归鹰角网络所有。</p>';
  };
  function openArkEnemyModal(id) {
    var D = window.__ARK_ENEMY__; if (!D) return; var x = (D.items || []).find(function (i) { return i.id === id; }); if (!x) return;
    var m = document.getElementById("ark-ency-modal"); if (!m) { m = document.createElement("div"); m.id = "ark-ency-modal"; m.className = "modal"; document.body.appendChild(m); }
    var img = "https://ghproxy.net/https://raw.githubusercontent.com/yuanyan3060/ArknightsGameResource/main/enemy/" + x.id + ".png";
    var lvLabel = { BOSS: "领袖", ELITE: "精英", NORMAL: "普通" };
    m.innerHTML = '<div class="modal-box ency-modal-box"><button class="modal-close" type="button" data-ark-ency-close="1">关闭</button><h3>' + esc(x.name) + '</h3><div class="ency-big"><img src="' + esc(img) + '" alt="' + esc(x.name) + '" onerror="this.style.display=\'none\'"></div><div class="ency-desc"><b>编号：</b>' + esc(x.index || "—") + ' · <b>地位：</b>' + esc(lvLabel[x.level] || x.level || "—") + (x.damage && x.damage.length ? ' · <b>伤害类型：</b>' + esc(x.damage.join(" / ")) : "") + '\n\n' + esc(x.desc || "") + (x.ability ? '\n\n<b>能力：</b>' + esc(x.ability) : "") + '</div></div>';
    m.hidden = false;
  }
  var arkStageLoading = false, arkStoryLoading = false;
  function loadArkStageData() {
    if (window.__ARK_STAGES__ || arkStageLoading) return; arkStageLoading = true;
    var sc = document.createElement("script"); sc.charset = "utf-8"; sc.src = window.__EF_DATA_URL__ ? window.__EF_DATA_URL__("arknights-stage-data.js") : "arknights-stage-data.js?v=20261226c";
    sc.onload = function () { arkStageLoading = false; if (A.view === "stages") render("stages"); };
    sc.onerror = function () { arkStageLoading = false; if (A.view === "stages") render("stages"); };
    document.body.appendChild(sc);
  }
  function loadArkStoryData() {
    if (window.__ARK_STORY__ || arkStoryLoading) return; arkStoryLoading = true;
    var sc = document.createElement("script"); sc.charset = "utf-8"; sc.src = window.__EF_DATA_URL__ ? window.__EF_DATA_URL__("arknights-story-data.js") : "arknights-story-data.js?v=20261226c";
    sc.onload = function () { arkStoryLoading = false; if (A.view === "story") render("story"); };
    sc.onerror = function () { arkStoryLoading = false; if (A.view === "story") render("story"); };
    document.body.appendChild(sc);
  }
  function stageEnemyModal(id, name, img) {
    var m = document.getElementById("ark-stage-enemy-modal"); if (!m) { m = document.createElement("div"); m.id = "ark-stage-enemy-modal"; m.className = "modal"; document.body.appendChild(m); }
    m.innerHTML = '<div class="modal-box ency-modal-box"><button class="modal-close" type="button" data-ark-stage-enemy-close="1">关闭</button><h3>' + esc(name) + '</h3><div class="ency-big"><img src="' + esc(img) + '" alt="' + esc(name) + '" onerror="this.style.display=\'none\'"></div><div class="ark-toolbar"><a class="btn-ghost" href="https://wiki.biligame.com/arknights/' + encodeURIComponent(name) + '" target="_blank" rel="noopener noreferrer">查看 Wiki 页面 ↗</a><button class="btn-ghost" type="button" data-ark-stage-enemy-close="1">关闭</button></div></div>';
    m.hidden = false;
  }
  R.stages = function () {
    if (!window.__ARK_STAGES__) { loadArkStageData(); return '<div class="ark-head"><h2>关卡</h2><span class="arch-en">STAGES</span></div><div class="ark-card">正在加载最新关卡与敌人数据…</div>'; }
    var D = window.__ARK_STAGES__; var all = D.stages || []; var grp = A.stageGroup || "all";
    var list = all.filter(function (x) { return grp === "all" || x.group === grp; });
    var groups = ["all", "主线", "活动剧情"];
    var cards = list.map(function (x) {
      var ens = (x.enemies || []).map(function (e) { return '<button class="stage-enemy" type="button" data-ark-stage-enemy="' + esc(e.id + "|" + e.name + "|" + e.img) + '"><img loading="lazy" src="' + esc(e.img) + '" alt="' + esc(e.name) + '" onerror="this.style.display=\'none\'"><span>' + esc(e.name) + '</span></button>'; }).join("");
      return '<article class="stage-card">' + (x.img ? '<div class="stage-map-wrap"><img class="stage-map" loading="lazy" src="' + esc(x.img) + '" alt="' + esc(x.code || "") + ' ' + esc(x.name || "") + ' 关卡地图" onerror="this.parentNode.style.display=\'none\'"></div>' : '') + '<div class="stage-head"><span class="stage-code">' + esc(x.code || "") + '</span><b>' + esc(x.name || "") + '</b><span class="ark-muted">' + esc(x.group || "") + '</span></div><p class="stage-desc">' + esc(x.desc || "") + '</p><div class="stage-enemies">' + (ens || '<span class="ark-muted">该关卡无敌人记录</span>') + '</div></article>';
    }).join("");
    return '<div class="ark-head"><h2>关卡</h2><span class="arch-en">STAGES & ENEMIES</span></div>' +
      '<p class="plan-note">最新主线与活动关卡：展示关卡编号、名称、说明以及该关卡出场的敌人（含敌人图片）；数据来自 PRTS stage_table / enemy_handbook 与关卡文件，支持按主线/活动筛选。</p>' +
      '<div class="ark-toolbar">' + groups.map(function (g) { var n = g === "all" ? all.length : all.filter(function (x) { return x.group === g; }).length; return '<button class="btn-ghost' + (grp === g ? " is-active" : "") + '" type="button" data-ark-stage-group="' + g + '">' + (g === "all" ? "全部" : g) + '（' + n + '）</button>'; }).join("") + '<span class="ark-muted">共 ' + list.length + ' 个关卡</span></div>' +
      '<div class="stage-grid">' + cards + '</div>' +
      '<p class="ark-note">来源：' + esc(D.source || "") + ' · 更新 ' + esc(D.generated || "") + '；关卡图片暂以敌人图鉴与活动资料为主，点击敌人查看大图与 Wiki 页面。</p>';
  };
  function arkPrtsPlainText(html) {
    var h = String(html || "");
    h = h.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ").replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ");
    for (var guard = 0; guard < 12; guard++) {
      var before = h;
      h = h.replace(/<span\b([^>]*)>((?:(?!<span\b)[\s\S])*?)<\/span>/gi, function (m, attrs, inner) { return /display\s*:\s*none/i.test(attrs) ? " " : m; });
      if (h === before) break;
    }
    h = h.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ");
    h = h.replace(/&nbsp;|&#160;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'");
    h = h.replace(/@font-face\s*\{[^}]*\}/gi, " ");
    return h.replace(/\s+/g, " ").trim();
  }
  function arkTalentFormat(raw) {
    var t = String(raw || "").replace(/\s+/g, " ").trim();
    if (!t) return "";
    t = t.replace(/描述\s*为\s*直接加算[\s\S]*?算法/, "");
    var parts = t.split(/(?=第[一二三四五六]天赋)/);
    var out = [];
    function fmtBody(b) {
      b = b.replace(/\s+/g, " ").trim();
      b = b.replace(/术语\s*:\s*([^\s]+)\s*/g, "\n　术语：$1 ");
      b = b.replace(/※\s*/g, "\n　· ");
      b = b.replace(/；\s*/g, "；\n　");
      return b.trim();
    }
    parts.forEach(function (part) {
      part = part.trim(); if (!part) return;
      var headM = part.match(/^(第[一二三四五六]天赋)\s*/);
      var head = headM ? headM[1] : "";
      if (headM) part = part.slice(headM[0].length);
      var cond = "";
      part = part.replace(/^条件\s*[（(]\s*([^）)]*)[）)]\s*/, function (_, c) { cond = c; return ""; });
      part = part.replace(/^描述\s*为\s*直接加算[\s\S]*?算法\s*/, "");
      part = part.replace(/^描述\s*/, "");
      var note = "";
      var ni = part.search(/备注\s*[※·:：]?/);
      if (ni >= 0) { note = part.slice(ni).replace(/^备注\s*[※·:：]?\s*/, ""); part = part.slice(0, ni); }
      var title = "";
      var tm = part.match(/^(?:算法\s*)?(?:潜能\s*)?([^\s]+)\s*(?=精英[0-9])/);
      if (tm) { title = tm[1]; part = part.slice(tm[0].length); }
      if (title) {
        var reT = new RegExp(title.replace(/[.*+?^$(){}|\\[\]]/g, "\\$&") + "\\s*(?=精英[0-9])", "g");
        part = part.replace(reT, "");
      }
      part = part.replace(/潜能\s*(?=精英[0-9])/g, "");
      var segs = [];
      var idx = part.search(/精英[0-9]/);
      while (idx >= 0) {
        var rest = part.slice(idx);
        var lm = rest.match(/^精英([0-9])/);
        if (!lm) break;
        rest = rest.slice(lm[0].length);
        var nx = rest.search(/精英[0-9]/);
        var body = (nx >= 0 ? rest.slice(0, nx) : rest).trim();
        segs.push({ lv: lm[1], body: body });
        if (nx < 0) break;
        part = rest.slice(nx);
        idx = 0;
      }
      var lines = [];
      lines.push("◆ " + (head || "天赋") + (cond ? "　条件：" + cond : ""));
      if (title) lines.push("■ " + title);
      segs.forEach(function (s) { lines.push("【精英" + s.lv + "】" + fmtBody(s.body)); });
      if (note) lines.push("备注\n" + fmtBody(note));
      out.push(lines.join("\n"));
    });
    return out.join("\n\n") || t;
  }
  function arkPrtsTermTips(html) {
    var h = String(html || ""), out = [], seen = {};
    var re = /<span\b([^>]*)>((?:(?!<span\b)[\s\S])*?)<\/span>/gi, m;
    while ((m = re.exec(h))) {
      if (!/display\s*:\s*none/i.test(m[1])) continue;
      var t = arkPrtsPlainText(m[2]);
      var mm = t.match(/^术语\s*[:：]\s*([^\s]+)\s*([\s\S]*)$/);
      if (!mm) continue;
      var nm = mm[1].trim(); if (!nm || seen[nm]) continue; seen[nm] = 1;
      var desc = mm[2].replace(/※\s*/g, "\n· ").replace(/；\s*/g, "；\n").trim();
      out.push({ name: nm, desc: desc });
    }
    return out;
  }
  function arkTalentHtml(html) {
    var main = arkTalentTextFromHtml(html);
    if (!main) return "";
    var tips = arkPrtsTermTips(html);
    var tipHtml = tips.length ? '<div class="ark-term-tips"><b>术语说明</b>' + tips.map(function (t) {
      return '<div class="ark-term-tip"><span class="ark-term-name">' + esc(t.name) + '</span><span class="ark-term-desc">' + esc(t.desc) + '</span></div>';
    }).join("") + '</div>' : "";
    return esc(main) + tipHtml;
  }
  function arkTalentTextFromHtml(html) {
    var all = arkPrtsPlainText(html);
    var m = all.match(/天赋\s*\[\s*编辑\s*\]([\s\S]*?)(?=潜能提升\s*\[\s*编辑\s*\]|技能\s*\[\s*编辑\s*\]|后勤技能\s*\[\s*编辑\s*\]|干员档案\s*\[\s*编辑\s*\]|$)/);
    var chunk = m ? m[1] : "";
    if (!chunk) { var i = all.search(/天赋\s*\[\s*编辑\s*\]|天赋/); if (i >= 0) chunk = all.slice(i + 2, i + 2400); }
    var clean = arkCleanDesc(chunk).slice(0, 4000);
    return arkTalentFormat(clean);
  }
  function openArkTalentModal(name) {
    var o = BY[name] || {}; var m = document.getElementById("ark-talent-modal");
    if (!m) { m = document.createElement("div"); m.id = "ark-talent-modal"; m.className = "modal"; document.body.appendChild(m); }
    m.innerHTML = '<div class="modal-box"><button class="modal-close" type="button" data-ark-talent-close="1">关闭</button><div class="ef-skill-detail-head"><span class="ark-archive-ava is-big"><img src="' + esc(arkAssetUrl(o.avatar || "")) + '" alt=""></span><div><span class="ark-star">' + esc(String(o.rarity || "")) + '★</span><h3>' + esc(name) + ' · 天赋</h3><p class="ark-note">' + arkClassIcon(o.profession) + ' ' + esc(o.profession || "") + '</p></div></div><div id="ark-talent-body" class="arc-reader">正在从 PRTS 实时读取天赋…</div><div class="ark-toolbar"><a class="btn-ghost" href="https://prts.wiki/w/' + encodeURIComponent("干员/" + name) + '" target="_blank" rel="noopener noreferrer">在 PRTS 查看原页 ↗</a></div></div>';
    m.hidden = false;
    function applyHtml(html) { var b = document.getElementById("ark-talent-body"); if (!b) return false; var h = arkTalentHtml(html); if (!h) return false; b.innerHTML = h; return true; }
    function applyTxt(t) { var b = document.getElementById("ark-talent-body"); if (b && t) { b.innerHTML = esc(t); return true; } return false; }
    function fb() { arkPrtsJsonp(name, function (j) { var raw = j && j.parse && j.parse.text ? (j.parse.text["*"] || j.parse.text) : ""; var t = typeof raw === "string" ? arkTalentTextFromHtml(raw) : ""; if (!applyTxt(t)) { var b = document.getElementById("ark-talent-body"); if (b) b.textContent = "实时读取失败或 PRTS 暂未返回该干员天赋，请点击下方 PRTS 原页查看。"; } }); }
    fetch("/api/prts-archive?name=" + encodeURIComponent(name) + "&t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok && j.html && applyHtml(j.html)) return; fb(); }).catch(fb);
  }
  function arkArchiveTextFromHtml(html) {
    var all = arkPrtsPlainText(html);
    var start = all.search(/基础档案|档案资料一|档案资料/);
    if (start < 0) return arkCleanDesc(all.slice(0, 2500));
    var chunk = all.slice(start);
    var end = chunk.search(/语音记录|相关道具|干员语音|时装|招聘合同/);
    if (end > 300) chunk = chunk.slice(0, end);
    return arkCleanDesc(chunk).slice(0, 5200);
  }
  function arkArchiveSectionHTML() {
    var q = String(A.arcQ || "").trim().toLowerCase();
    var list = OPS.filter(function (o) { return !isModeOp(o) && (!q || ((o.name || "") + " " + (o.profession || "") + " " + (o.rarity || "")).toLowerCase().indexOf(q) >= 0); });
    var limit = Number(A.arcLimit) || 48; var shown = list.slice(0, limit);
    var cards = shown.map(function (o) {
      return '<button class="ark-archive-card" type="button" data-ark-archive-open="' + esc(o.name) + '"><span class="ark-archive-ava"><img loading="lazy" src="' + esc(arkAssetUrl(o.avatar || "")) + '" alt="" onerror="this.style.visibility=\'hidden\'"></span><span class="ark-archive-meta"><b>' + esc(o.name) + '</b><em><span class="ark-star">' + esc(String(o.rarity || "")) + '★</span> ' + arkClassIcon(o.profession) + ' ' + esc(o.profession || "") + '</em></span></button>';
    }).join("");
    return '<div class="ark-card ark-archive-sec"><h3 class="home-sec">干员档案报道</h3><p class="plan-note">收录明日方舟干员档案报道：显示星级与职业；点击干员实时从 PRTS 拉取该干员档案资料，打开时更新，不写死旧内容。</p>' +
      '<div class="ark-toolbar"><input type="search" data-ark-arc-q placeholder="搜索干员名 / 星级 / 职业…" value="' + esc(A.arcQ || "") + '"><span class="ark-muted">共 ' + list.length + ' 名干员</span></div>' +
      '<div class="ark-archive-grid">' + (cards || '<div class="ark-card">没有匹配的干员</div>') + '</div>' +
      (list.length > limit ? '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-arc-more="1">加载更多（剩余 ' + (list.length - limit) + '）</button></div>' : '') +
      '<p class="ark-note">档案来源：PRTS 干员页面实时解析；网络受限时请在弹窗中打开 PRTS 原页查看。</p></div>';
  }
  function openArkArchiveModal(name) {
    var o = BY[name] || {}; var m = document.getElementById("ark-archive-modal");
    if (!m) { m = document.createElement("div"); m.id = "ark-archive-modal"; m.className = "modal"; document.body.appendChild(m); }
    var head = '<div class="ef-skill-detail-head"><span class="ark-archive-ava is-big"><img src="' + esc(arkAssetUrl(o.avatar || "")) + '" alt=""></span><div><span class="ark-star">' + esc(String(o.rarity || "")) + '★</span><h3>' + esc(name) + '</h3><p class="ark-note">' + arkClassIcon(o.profession) + ' ' + esc(o.profession || "") + ' · 干员档案报道</p></div></div>';
    m.innerHTML = '<div class="modal-box"><button class="modal-close" type="button" data-ark-archive-close="1">关闭</button>' + head + '<div id="ark-archive-body" class="arc-reader">正在从 PRTS 实时读取 ' + esc(name) + ' 的干员档案…</div></div>';
    m.hidden = false;
    function applyArchive(text) {
      var body = document.getElementById("ark-archive-body"); if (!body) return false;
      if (text) {
        text = String(text).replace(/\r/g, "").replace(/\n[ \t]*\n+/g, "\n\n").replace(/([^\n])\n([^\n])/g, "$1 $2").replace(/[ \t]{2,}/g, " ").trim();
        body.textContent = text; return true;
      }
      return false;
    }
    function fallbackJsonp() {
      arkPrtsJsonp(name, function (j) {
        var text = j && j.parse && j.parse.text ? arkArchiveTextFromHtml(j.parse.text["*"] || j.parse.text) : "";
        if (!applyArchive(text)) {
          var body = document.getElementById("ark-archive-body"); if (body) body.innerHTML = '实时读取失败或 PRTS 暂未返回该干员档案，请稍后重试。<br><br>已读取到的基础信息：' + esc((o.rarity || "") + "★ " + (o.profession || ""));
        }
      });
    }
    fetch("/api/prts-archive?name=" + encodeURIComponent(name) + "&t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.ok && j.html) { if (applyArchive(arkArchiveTextFromHtml(j.html))) return; }
      fallbackJsonp();
    }).catch(function () { fallbackJsonp(); });
  }
  R.story = function () {
    var frameHtml = '<div class="ark-card story-frame-card"><div class="story-frame-head"><h3 class="home-sec">泰拉纪年</h3><a class="fz-more-link" href="https://arknights.luosky.net/" target="_blank" rel="noopener noreferrer">新窗口打开 ↗</a></div><div class="story-frame-wrap"><iframe src="https://arknights.luosky.net/" title="泰拉纪年" loading="lazy" referrerpolicy="no-referrer"></iframe></div></div>';
    return '<div class="ark-head"><h2>剧情</h2><span class="arch-en">ARKNIGHTS · STORY</span></div><p class="plan-note">明日方舟剧情专区：泰拉纪年默认内嵌打开；干员档案报道独立展示，点击干员实时从 PRTS 读取官方干员档案。</p>' + frameHtml + arkArchiveSectionHTML();
  };
  var arkSkinLoading = false;
  function loadArkSkinData() {
    if (window.__ARK_SKINS__ || arkSkinLoading) { if (window.__ARK_SKINS__ && A.view === "skins") render("skins"); return; }
    arkSkinLoading = true;
    var sc = document.createElement("script"); sc.charset = "utf-8"; sc.src = window.__EF_DATA_URL__ ? window.__EF_DATA_URL__("arknights-skin-data.js") : "arknights-skin-data.js";
    sc.onload = function () { arkSkinLoading = false; if (A.view === "skins") render("skins"); };
    sc.onerror = function () { arkSkinLoading = false; if (A.view === "skins") render("skins"); };
    document.body.appendChild(sc);
  }
  R.skins = function () {
    if (!window.__ARK_SKINS__) { loadArkSkinData(); return '<div class="ark-head"><h2>皮肤</h2><span class="arch-en">SKINS</span></div><div class="ark-card">正在加载皮肤数据…</div>'; }
    var all = window.__ARK_SKINS__.items || []; var q = (A.skinQ || "").trim().toLowerCase(); var limit = Number(A.skinLimit) || 60;
    var list = all.filter(function (x) { return !q || (x.skin + " " + x.char + " " + x.group).toLowerCase().indexOf(q) >= 0; }); var shown = list.slice(0, limit);
    var cards = shown.map(function (x, i) { var hasPost = (window.__ARK_SKIN_POSTS__ && (window.__ARK_SKIN_POSTS__.items || []).some(function (p) { return String(p.title || "").indexOf(x.skin) >= 0 && String(p.title || "").indexOf(x.char) >= 0; })); return '<button class="skin-card" type="button" data-ark-skin="' + i + '"><div class="skin-img"><img loading="lazy" src="' + esc(arkImgSrc(x.img)) + '" alt="' + esc(x.skin) + '" onerror="this.onerror=null;this.src=\'' + esc(x.img) + '\';"></div><div class="skin-body"><b>' + esc(x.skin) + '</b><span>' + esc(x.char) + ' · ' + esc(x.group || "时装") + '</span>' + (hasPost ? '<em class="skin-post-tag">官方新增服饰动态</em>' : '') + '</div></button>'; }).join("");
    return '<div class="ark-head"><h2>皮肤</h2><span class="arch-en">SKINS</span></div><p class="plan-note">明日方舟皮肤专区：收录最新皮肤立绘与所属干员，支持搜索，点击查看大图与说明；对应皮肤下方展示官方新增服饰动态。</p>' +
      '<div class="ark-toolbar"><input type="search" data-ark-skin-q placeholder="搜索皮肤 / 干员 / 系列…" value="' + esc(A.skinQ || "") + '"><span class="ark-muted">显示 ' + Math.min(limit, list.length) + ' / ' + list.length + ' · 共 ' + all.length + ' 款</span></div>' +
      '<div class="skin-grid">' + (cards || '<div class="ark-card">没有匹配的皮肤</div>') + '</div>' + (list.length > limit ? '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-skin-more="1">加载更多（剩余 ' + (list.length - limit) + '）</button></div>' : '') +
      '<p class="ark-note">来源：' + esc(window.__ARK_SKINS__.source || "") + ' · 更新 ' + esc(window.__ARK_SKINS__.generated || "") + '；图片版权归鹰角网络所有。</p>';
  };
  function openArkSkinModal(idx) {
    var all = window.__ARK_SKINS__.items || []; var x = all[Number(idx)]; if (!x) return;
    var m = document.getElementById("ark-skin-modal"); if (!m) { m = document.createElement("div"); m.id = "ark-skin-modal"; m.className = "modal"; document.body.appendChild(m); }
    var post = (window.__ARK_SKIN_POSTS__ && (window.__ARK_SKIN_POSTS__.items || []).filter(function (p) { return String(p.title || "").indexOf(x.skin) >= 0 && String(p.title || "").indexOf(x.char) >= 0; })[0]) || null;
    var postHtml = '';
    if (post) { var pb = (post.blocks || []).map(function (b) { return b.t === 'img' ? '<img class="skin-post-img" loading="lazy" src="' + esc(b.src) + '" alt="' + esc(x.skin) + '" referrerpolicy="no-referrer" onclick="if(window.__EF_ZOOM_IMAGE__)window.__EF_ZOOM_IMAGE__(this.src,this.alt)">' : '<p>' + esc(b.x || '').replace(/\n/g, '<br>') + '</p>'; }).join(""); postHtml = '<div class="skin-official-post"><div class="skin-official-head"><b>官方新增服饰动态</b><a href="' + esc(post.url || '#') + '" target="_blank" rel="noopener noreferrer">在 B 站查看原文 ↗</a></div>' + (pb || ('<p>' + esc(post.text || '') + '</p>')) + '</div>'; }
    m.innerHTML = '<div class="modal-box ency-modal-box"><button class="modal-close" type="button" data-ark-skin-close="1">关闭</button><h3>' + esc(x.skin) + ' · ' + esc(x.char) + '</h3><div class="ency-big"><img src="' + esc(arkImgSrc(x.img)) + '" alt="' + esc(x.skin) + '" onerror="this.onerror=null;this.src=\'' + esc(x.img) + '\';"></div><div class="ency-desc">' + esc(x.group || "") + (x.desc ? '\n\n' + x.desc : "") + '</div>' + postHtml + '</div>';
    m.hidden = false;
  }
  var arkSkillLoading = false;
  function loadArkCharSkillData() {
    if (window.__ARK_SKILLS__ || arkSkillLoading) { if (window.__ARK_SKILLS__ && A.view === "charskills") render("charskills"); return; }
    arkSkillLoading = true;
    var sc = document.createElement("script"); sc.charset = "utf-8"; sc.src = window.__EF_DATA_URL__ ? window.__EF_DATA_URL__("arknights-skill-data.js") : "arknights-skill-data.js?v=20261226c";
    sc.onload = function () { arkSkillLoading = false; if (A.view === "charskills") render("charskills"); };
    sc.onerror = function () { arkSkillLoading = false; if (A.view === "charskills") render("charskills"); };
    document.body.appendChild(sc);
  }
  function arkAssetUrl(u) { return window.__EF_IMG_PROXY__ ? window.__EF_IMG_PROXY__(u) : u; }
  function arkImgSrc(u) { return arkAssetUrl(u || ""); }
  function arkSkillIcon(id) { return id ? arkAssetUrl("https://cdn.jsdelivr.net/gh/yuanyan3060/ArknightsGameResource@master/skill/skill_icon_" + encodeURIComponent(id) + ".png") : ""; }
  function arkSkillIconHTML(id, cls) {
    var A = window.__ARK_SKILL_ATLAS__;
    if (A && A.map && id != null && A.map[id] != null) {
      var idx = Number(A.map[id]); var x = -(idx % A.cols) * A.cell, y = -Math.floor(idx / A.cols) * A.cell;
      var scale = cls && cls.indexOf("ef-skill-ico") >= 0 ? 44 / A.cell : 1;
      var w = A.cols * A.cell * scale, h = Math.ceil(Object.keys(A.map).length / A.cols) * A.cell * scale;
      return '<span class="ark-skill-sprite ' + (cls || "") + '" style="background-image:url(' + A.file + ');background-size:' + w + 'px ' + h + 'px;background-position:' + (x * scale) + 'px ' + (y * scale) + 'px"></span>';
    }
    var u = arkSkillIcon(id); return u ? '<img class="' + (cls || "") + '" src="' + esc(u) + '" alt="" loading="lazy">' : "";
  }
  function arkOpDemoGallery(opName) {
    var d = window.__OPERATOR_DEMOS__ && window.__OPERATOR_DEMOS__.arknights && window.__OPERATOR_DEMOS__.arknights[opName];
    var gifs = ((d && d.skillGifs) || []).filter(function (g) { return !!g; });
    if (!gifs.length) return '';
    return '<div class="op-skill-gifs"><div class="op-skill-gifs-head"><b>官方技能演示动图</b><span>共 ' + gifs.length + ' 张 · 按官方公告顺序</span></div><div class="op-skill-gifs-row">' + gifs.map(function (g, i) {
      return '<figure class="skill-demo-fig"><img loading="lazy" src="' + esc(g) + '" alt="' + esc(opName) + ' 官方演示 ' + (i + 1) + '" onclick="if(window.__EF_ZOOM_IMAGE__)window.__EF_ZOOM_IMAGE__(this.src,this.alt)"><figcaption>' + (i + 1) + '/' + gifs.length + '</figcaption></figure>';
    }).join('') + '</div></div>';
  }
  function arkSkillGifsFor(opName, skillIdx, skillCount) {
    var d = window.__OPERATOR_DEMOS__ && window.__OPERATOR_DEMOS__.arknights && window.__OPERATOR_DEMOS__.arknights[opName];
    var gifs = ((d && d.skillGifs) || []).filter(function (g) { return !!g; });
    if (!gifs.length) return [];
    var n = Math.max(1, Number(skillCount) || 1);
    // 官方公告顺序：前若干张为立绘/天赋展示，最后 n 张才是技能演示
    var skills = gifs.length >= n ? gifs.slice(gifs.length - n) : gifs;
    var g = skills[Number(skillIdx) === undefined ? 0 : Number(skillIdx)];
    return g ? [g] : [];
  }
  function openArkSkillModal(opName, idx) {
    var all = (window.__ARK_SKILLS__ && window.__ARK_SKILLS__.items) || []; var x = all.filter(function (o) { return o.name === opName; })[0]; if (!x) return;
    var sk = (x.skills || [])[Number(idx)]; if (!sk) return;
    var m = document.getElementById("ark-skill-modal"); if (!m) { m = document.createElement("div"); m.id = "ark-skill-modal"; m.className = "modal"; document.body.appendChild(m); }
    var icon = arkSkillIcon(sk.id); var q = encodeURIComponent("明日方舟 " + opName + " " + sk.name + " 技能 演示");
    var sgList = (typeof window.__EF_IMG_OK__ === 'function' && !window.__EF_IMG_OK__('skill')) ? [] : arkSkillGifsFor(opName, Number(idx), (x.skills || []).length);
    var spTxt = sk.sp ? (sk.sp.spCost != null ? "消耗 " + sk.sp.spCost + " SP" : "") + (sk.sp.initSp != null ? " · 初始 " + sk.sp.initSp + " SP" : "") : "";
    m.innerHTML = '<div class="modal-box ency-modal-box"><button class="modal-close" type="button" data-ark-skill-close="1">关闭</button><div class="ef-skill-detail-head">' + (icon ? '<img class="ef-skill-detail-ico" src="' + esc(icon) + '" alt="' + esc(sk.name) + '" onerror="this.style.visibility=\'hidden\'">' : '') + '<div><span class="v20-tag">' + esc(sk.type || "技能") + '</span><h3>' + esc(sk.name) + '</h3><p class="ark-note">' + esc(opName) + (spTxt ? " · " + esc(spTxt) : "") + (sk.duration ? " · 持续 " + esc(String(sk.duration)) + " 秒" : "") + '</p></div></div><div class="ef-skill-detail-desc">' + esc(arkCleanDesc(sk.desc) || "暂无技能说明") + '</div>' +
      (sgList.length ? '<div class="skill-demo-gif"><b>官方技能演示动图</b>' + sgList.map(function (g, gi) { return '<figure class="skill-demo-fig"><img src="' + esc(g) + '" alt="' + esc(sk.name) + ' 技能演示动图" loading="lazy" onclick="if(window.__EF_ZOOM_IMAGE__)window.__EF_ZOOM_IMAGE__(this.src,this.alt)"><figcaption>官方演示 · 点击放大</figcaption></figure>'; }).join("") + '</div>' : '<p class="ark-note skill-demo-empty">暂无官方技能演示动图</p>') +
      '<p class="ark-note">技能说明与图标来自 PRTS / ArknightsGameResource。</p></div>';
    m.hidden = false;
  }
  R.charskills = function () {
    if (!window.__ARK_SKILLS__) { loadArkCharSkillData(); return '<div class="ark-head"><h2>角色技能</h2><span class="arch-en">OPERATOR SKILLS</span></div><div class="ark-card">正在加载角色技能数据…</div>'; }
    var D = window.__ARK_SKILLS__; var all = (D.items || []).filter(function (x) { return !isModeOp(x) && !isModeOpName(x.name); }); var q = (A.skillQ || "").trim().toLowerCase(); var rar = A.skillRar || "all"; var cls = A.skillCls || "all";
    var profs = []; all.forEach(function (x) { if (x.cls && profs.indexOf(x.cls) < 0) profs.push(x.cls); });
    var knownProfs = ["先锋", "近卫", "重装", "狙击", "术师", "医疗", "辅助", "特种"];
    profs = profs.filter(function (c) { return knownProfs.indexOf(c) >= 0; });
    profs.sort(function (a, b) { return knownProfs.indexOf(a) - knownProfs.indexOf(b); });
    var list = all.filter(function (x) { if (rar !== "all" && x.rar !== rar) return false; if (cls !== "all" && x.cls !== cls) return false; if (q && ((x.name || "") + " " + (x.cls || "") + " " + x.skills.map(function (sk) { return sk.name + " " + arkCleanDesc(sk.desc); }).join(" ")).toLowerCase().indexOf(q) < 0) return false; return true; });
    try {
      var NO = window.__ARK_NEW_OPS__ || {}; var since = NO.since || NO.date || ""; var t0 = Date.parse(since); var ageDays = t0 ? (Date.now() - t0) / 86400000 : 999;
      if (Array.isArray(NO.ops) && NO.ops.length && ageDays <= 14) {
        var pinNames = NO.ops.map(function (o) { return o.name; });
        list = list.map(function (x, i) { return { x: x, i: i, p: pinNames.indexOf(x.name) }; }).sort(function (a, b) { var pa = a.p < 0 ? 9999 : a.p, pb = b.p < 0 ? 9999 : b.p; return (pa - pb) || (a.i - b.i); }).map(function (z) { return z.x; });
      }
    } catch (e) {}
    var limit = Number(A.skillLimit) || 40; var shown = list.slice(0, limit);
    var cards = shown.map(function (x) {
      var img = arkAssetUrl("https://cdn.jsdelivr.net/gh/yuanyan3060/ArknightsGameResource@main/avatar/" + encodeURIComponent(x.id) + ".png");
      var sks = '<div class="ef-skill-grid ark-skill-grid">' + x.skills.map(function (sk, si) {
        var ico = arkSkillIcon(sk.id);
        return '<button class="ef-skill-btn" type="button" data-ark-sk-op="' + esc(x.name) + '" data-ark-sk-idx="' + si + '">' + arkSkillIconHTML(sk.id, "ef-skill-ico") + '<span><b>' + esc(sk.name) + '</b><em>' + esc(sk.type || "技能") + (sk.sp && sk.sp.spCost ? " · " + esc(String(sk.sp.spCost)) + " SP" : "") + '</em></span></button>';
      }).join("") + '</div>';
      return '<article class="charskill-card"><div class="charskill-head"><div class="acq-img"><img loading="lazy" src="' + esc(img) + '" alt="' + esc(x.name) + '" onerror="this.onerror=null;this.src=\'https://raw.githubusercontent.com/yuanyan3060/ArknightsGameResource/main/avatar/' + esc(x.id) + '.png\';"></div><div><b>' + esc(x.name) + '</b><span><span class="ark-star">' + esc(String(x.rar || "").replace("★", "")) + '★</span> · ' + arkClassIcon(x.cls) + ' ' + esc(x.cls) + '</span></div></div>' + '<div class="ark-op-art"><figure><img loading="lazy" src="' + esc(arkAssetUrl("https://cdn.jsdelivr.net/gh/yuanyan3060/ArknightsGameResource@main/portrait/" + encodeURIComponent(x.id) + "_1.png")) + '" alt="' + esc(x.name) + ' 精一立绘" onerror="this.style.display=\'none\'"><figcaption>精一立绘</figcaption></figure><figure><img loading="lazy" src="' + esc(arkAssetUrl("https://cdn.jsdelivr.net/gh/yuanyan3060/ArknightsGameResource@main/portrait/" + encodeURIComponent(x.id) + "_2.png")) + '" alt="' + esc(x.name) + ' 精二立绘" onerror="this.style.display=\'none\'"><figcaption>精二立绘</figcaption></figure><button class="btn-ghost ark-talent-btn" type="button" data-ark-talent-open="' + esc(x.name) + '">查看天赋</button></div>' + sks + '</article>';
    }).join("");
    var rars = ["all","6★","5★","4★","3★","2★","1★"];
    return '<div class="ark-head"><h2>角色技能</h2><span class="arch-en">OPERATOR SKILLS</span></div>' +
      '<p class="plan-note">明日方舟角色技能一览：收录全部干员的战斗技能（名称、类型、SP、效果说明），数据来自 PRTS character_table / skill_table。</p>' +
      '<div class="ark-toolbar"><span class="ark-muted">星级</span>' + rars.map(function (r) { return '<button class="btn-ghost' + (rar === r ? " is-active" : "") + '" type="button" data-ark-skill-rar="' + r + '">' + (r === "all" ? "全部" : r) + '</button>'; }).join("") + '</div><div class="ark-toolbar"><span class="ark-muted">职业</span><button class="btn-ghost' + (cls === "all" ? " is-active" : "") + '" type="button" data-ark-skill-cls="all">全部</button>' + profs.map(function (c) { return '<button class="btn-ghost' + (cls === c ? " is-active" : "") + '" type="button" data-ark-skill-cls="' + esc(c) + '">' + esc(c) + '</button>'; }).join("") + '<input type="search" data-ark-skill-q placeholder="搜索干员 / 技能名 / 技能效果…" value="' + esc(A.skillQ || "") + '"><span class="ark-muted">显示 ' + Math.min(limit, list.length) + ' / ' + list.length + ' · 共 ' + all.length + ' 名干员</span></div>' +
      '<div class="charskill-grid">' + (cards || '<div class="ark-card">没有匹配的角色技能</div>') + '</div>' + (list.length > limit ? '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-skill-more="1">加载更多（剩余 ' + (list.length - limit) + '）</button></div>' : '') +
      '<p class="ark-note">来源：' + esc(D.source || "PRTS character_table / skill_table") + ' · 更新 ' + esc(D.generated || "") + '。</p>';
  };
  var ARK_MUSIC_ITEMS = [
    { title: "《明日方舟》EP - December Will Shine", bv: "BV1T6S4zeEfK", date: "2026-12-24", tag: "官方 EP" },
    { title: "《明日方舟》EP - 午夜钟敲十三下", bv: "BV16f1izBEZq", date: "2026-12-02", tag: "官方 EP" },
    { title: "《明日方舟》EP - A Necessary Message", bv: "BV16fsf6PEBH", date: "2026-10-29", tag: "官方 EP" },
    { title: "《明日方舟》EP - Heavenly Me", bv: "BV18JGbzjEn4", date: "2025-05-01", tag: "官方 EP" },
    { title: "《明日方舟》EP - Mystic Light Quest", bv: "BV1Ky411q7QC", date: "2024-08-01", tag: "官方 EP" },
    { title: "《明日方舟》EP - 浸春芜", bv: "BV1F7421T7dr", date: "2024-02-01", tag: "官方 EP" }
  ];
  R.music = function () {
    var idx = Math.max(0, Math.min(ARK_MUSIC_ITEMS.length - 1, Number(A.musicIdx) || 0)); var cur = ARK_MUSIC_ITEMS[idx];
    var list = ARK_MUSIC_ITEMS.map(function (x, i) {
      return '<button type="button" class="music-item' + (i === idx ? " is-active" : "") + '" data-ark-music-idx="' + i + '"><span class="music-tag">' + esc(x.tag) + '</span><b>' + esc(x.title) + '</b><em>' + esc(x.date) + '</em></button>';
    }).join("");
    return '<div class="ark-head"><h2>官方音乐</h2><span class="arch-en">OFFICIAL MUSIC</span></div>' +
      '<p class="plan-note">明日方舟官方音乐来自塞壬唱片-MSR：这里嵌入 B 站官方账号发布的 EP 视频，可直接在站内观看收听，也可前往塞壬唱片官网。音频与版权归官方所有，不在本站搬运。</p>' +
      '<div class="music-player-card"><div class="music-now"><span class="music-tag">' + esc(cur.tag) + '</span><b>' + esc(cur.title) + '</b><span>' + esc(cur.date) + '</span></div>' +
      '<div class="music-frame"><iframe id="ark-music-frame" src="https://player.bilibili.com/player.html?bvid=' + esc(cur.bv) + '&page=1&high_quality=1&danmaku=0" title="' + esc(cur.title) + '" loading="lazy" allowfullscreen></iframe></div>' +
      '<div class="ark-toolbar"><a class="btn-ghost" href="https://www.bilibili.com/video/' + esc(cur.bv) + '/" target="_blank" rel="noopener noreferrer">在 B 站打开 ↗</a><a class="btn-ghost" href="https://monster-siren.hypergryph.com/" target="_blank" rel="noopener noreferrer">塞壬唱片官网 ↗</a></div></div>' +
      '<div class="music-list-head"><b>明日方舟官方 EP</b><span>点击切换曲目</span></div><div class="music-list">' + list + '</div>' +
      '<p class="ark-note">视频嵌入自 Bilibili 官方账号；若嵌入播放受限，可点「在 B 站打开」观看。</p>';
  };
  R.fun = function () {
    var brf = window.__SKLAND_BRIDGE__; var lf = !!(brf && brf.loggedIn && brf.loggedIn() && brf.rememberToken && brf.rememberToken());
    if (lf && A.funPersonalError && /登录|同步|授权/.test(A.funPersonalError)) { A.funPersonalTried = false; A.funPersonalError = ""; }
    var F = window.__ARK_FUN__;
    if (!F || !F.chars) { loadArkFunData(); return '<div class="ark-head"><h2>卫戍协议</h2><span class="arch-en">森空岛 · 卫戍协议</span></div><div class="ark-card">正在加载卫戍协议资料与图片…</div>'; }
    var season = (F.season || [])[0] || {}; var vi = F.versionInfo || {};
    var funBr = window.__SKLAND_BRIDGE__; if (funBr && funBr.loggedIn && funBr.loggedIn() && !A.funPersonal && !A.funPersonalLoading && !A.funPersonalTried) setTimeout(function () { fetchFunPersonal(false); }, 30);
    var tab = A.funTab || "chars";
    var funCharsByCid = {}; (F.chars || []).forEach(function (x) { funCharsByCid[x.charId] = x; });
    var tabs = [["chars", "干员", F.chars.length], ["items", "道具", F.items.length], ["strategies", "策略", F.strategies.length], ["bonds", "盟约", F.bonds.length]];
    var q = (A.funQ || "").trim().toLowerCase();
    function hit(arr) { if (!q) return true; return arr.join(" ").toLowerCase().indexOf(q) >= 0; }
    var body = "";
    if (tab === "chars") {
      var profs = {}; F.chars.forEach(function (c) { profs[FUN_PROF[c.charProfession] || c.charProfession || "其他"] = 1; });
      var list = F.chars.filter(function (c) {
        var pn = FUN_PROF[c.charProfession] || c.charProfession || "";
        if (A.funProf !== "all" && pn !== A.funProf) return false;
        if (A.funTier !== "all" && Number(c.shopLevel) !== Number(A.funTier)) return false;
        var bonds = (c.bonds || []).map(function (b) { return b.name || ""; }).join(" ");
        var skills = (c.skills || []).map(function (x) { return x.name || ""; }).join(" ");
        return hit([c.name, pn, c.charSubProfession || "", bonds, skills]);
      });
      var bondById = {}; (F.bonds || []).forEach(function (b) { bondById[b.bondId] = b; });
      body = funTierHTML("chars", 5) + '<div class="ark-toolbar fun-filter"><select data-ark-fun-prof><option value="all">全部职业</option>' + Object.keys(profs).map(function (p) { return '<option value="' + funSafe(p) + '"' + (A.funProf === p ? " selected" : "") + '>' + funSafe(p) + '</option>'; }).join("") + '</select><span class="ark-muted">共 ' + list.length + ' / ' + F.chars.length + ' 名干员</span></div>' +
        '<div class="fun-grid fun-grid-char">' + list.map(function (c) {
          var pn = FUN_PROF[c.charProfession] || c.charProfession || "—";
          return '<article class="fun-card fun-char-card"><button type="button" class="fun-char-open" data-ark-fun-char="' + funSafe(c.charId) + '">' + funImg(c.avatarLocal || c.avatarUrl, "fun-char-ava") + '<span class="fun-card-main"><b>' + funSafe(c.name) + '</b><em>' + funSafe(pn) + ' · 商店' + funSafe(c.shopLevel) + '级 · 售价 ' + funSafe(c.purchasePrice) + '</em><span class="fun-char-bonds">' + funBondChips(c.bonds, bondById) + '</span></span><span class="fun-char-arrow">查看 ›</span></button></article>';
        }).join("") + '</div>';
    } else if (tab === "items") {
      var items = F.items.filter(function (it) { return (A.funTier === "all" || Number(it.shopLevel) === Number(A.funTier)) && hit([it.name, it.effectDesc]); });
      body = funTierHTML("items", 6) + '<div class="ark-muted" style="margin:4px 0">共 ' + items.length + ' / ' + F.items.length + ' 件道具；点击卡片查看完整效果</div><div class="fun-grid">' + items.map(function (it) {
        return '<article class="fun-card fun-card-click"><button type="button" class="fun-card-open" data-ark-fun-detail="item|' + funSafe(it.itemId) + '">' + funImg(it.iconLocal || it.iconUrl, "fun-item-ico") + '<span class="fun-card-main"><b>' + funSafe(it.name) + '</b><em>商店 ' + funSafe(it.shopLevel) + ' 级 · 价格 ' + funSafe(it.purchasePrice) + (it.cannotPurchase ? " · 不可购买" : "") + '</em></span><span class="fun-char-arrow">查看 ›</span></button></article>';
      }).join("") + '</div>';
    } else if (tab === "strategies") {
      var stAll = F.strategies || []; var stType = A.funStratType || "general";
      var genN = stAll.filter(function (x) { return funStrategyType(x) === "general"; }).length;
      var bondN = stAll.filter(function (x) { return funStrategyType(x) === "bond"; }).length;
      var sts = stAll.filter(function (x) { return funStrategyType(x) === stType && hit([x.name, x.initiatorName, x.effect]); });
      body = '<div class="fun-tier-row"><span class="fun-tier-label">策略类型</span><button class="btn-ghost' + (stType === "general" ? " is-active" : "") + '" type="button" data-ark-fun-strat-type="general">泛用性策略 ' + genN + '</button><button class="btn-ghost' + (stType === "bond" ? " is-active" : "") + '" type="button" data-ark-fun-strat-type="bond">盟约型策略 ' + bondN + '</button></div>' +
        '<div class="ark-muted" style="margin:4px 0">共 ' + sts.length + ' / ' + stAll.length + ' 个策略；点击卡片查看完整效果</div><div class="fun-grid">' + sts.map(function (x) {
        return '<article class="fun-card fun-card-click"><button type="button" class="fun-card-open" data-ark-fun-detail="strategy|' + funSafe(x.strategyId) + '">' + funImg(x.iconLocal || x.iconUrl, "fun-strategy-ico") + '<span class="fun-card-main"><b>' + funSafe(x.name) + '</b><em>发起人：' + funSafe(x.initiatorName || "—") + ' · 生命 ' + funSafe(x.hp) + '</em></span><span class="fun-char-arrow">查看 ›</span></button></article>';
      }).join("") + '</div>';
    } else {
      var types = [["all", "全部盟约"], ["1", "核心盟约"], ["2", "附加盟约"]];
      var bonds = F.bonds.filter(function (b) {
        if (A.funBondType !== "all" && String(b.bondType) !== String(A.funBondType)) return false;
        var names = (b.chars || []).map(function (c) { return c.name || (BY[c.charId] || {}).name || ""; }).join(" ");
        return hit([b.name, b.effect, names]);
      });
      body = '<div class="ark-toolbar fun-filter"><select data-ark-fun-bond-type>' + types.map(function (x) { return '<option value="' + x[0] + '"' + (A.funBondType === x[0] ? " selected" : "") + '>' + x[1] + '</option>'; }).join("") + '</select><span class="ark-muted">共 ' + bonds.length + ' / ' + F.bonds.length + ' 个盟约；点击卡片查看完整效果</span></div><div class="fun-grid">' + bonds.map(function (b) {
        return '<article class="fun-card fun-card-click"><button type="button" class="fun-card-open" data-ark-fun-detail="bond|' + funSafe(b.bondId) + '">' + funImg(b.iconLocal || b.iconUrl, "fun-bond-ico") + '<span class="fun-card-main"><b>' + funSafe(b.name) + '</b><em>' + (b.bondType === 1 ? "核心盟约" : b.bondType === 2 ? "附加盟约" : "羁绊") + ' · 激活 ' + funSafe(b.activeCount) + ' 人</em></span><span class="fun-char-arrow">查看 ›</span></button></article>';
      }).join("") + '</div>';
    }
    return '<div class="ark-head"><h2>卫戍协议</h2><span class="arch-en">森空岛 · 卫戍协议</span></div>' +
      '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-share-card="fun-ark">分享一图流</button><button class="btn-ghost" type="button" data-ark-wei-bgm="1">♪ 卫戍协议音乐</button><span class="ark-muted">独立音乐，不加入主音乐盒；播放时其他音乐暂停</span></div>' +
      '<div class="ark-mastery-summary"><div class="ark-card"><span>收录内容</span><b>卫戍协议完整资料</b><em>干员 / 道具 / 策略 / 盟约</em></div><div class="ark-card"><span>赛季 / 版本</span><b>' + funSafe(season.name || "当前赛季") + '</b><em>' + funSafe(vi.phaseName || "当前阶段") + '</em></div><div class="ark-card"><span>干员</span><b>' + F.chars.length + '</b><em>道具 ' + F.items.length + ' · 策略 ' + F.strategies.length + ' · 盟约 ' + F.bonds.length + '</em></div></div>' + funChartsHTML(F) +
      funPersonalHTML(F) +
      '<div class="ark-riic-tabs fun-tabs">' + tabs.map(function (t) { return '<button class="btn-ghost' + (tab === t[0] ? " is-active" : "") + '" type="button" data-ark-fun-tab="' + t[0] + '">' + t[1] + '（' + t[2] + '）</button>'; }).join("") + '</div>' +
      '<div class="ark-toolbar"><input type="search" data-ark-fun-search placeholder="搜索' + (tab === "chars" ? "干员名 / 职业 / 技能 / 盟约" : tab === "items" ? "道具名 / 效果" : tab === "strategies" ? "策略名 / 发起人 / 效果" : "盟约名 / 效果 / 干员") + '" value="' + funSafe(A.funQ || "") + '"></div>' + body +
      '<p class="ark-note">数据来源：森空岛公开资料接口（' + funSafe(F.generated || "") + ' 抓取），展示卫戍协议全部干员/道具/策略/盟约数据；点击卡片在弹窗查看完整效果与成员，列表卡片固定高度不撑开同行。</p>';
  };
  R.skland = function () {
    var br = window.__SKLAND_BRIDGE__; var logged = !!(br && br.loggedIn());
    var acc = br && br.account ? br.account() : null;
    var body = logged
      ? '<div class="ark-card"><b>森空岛已同步</b><p class="ark-note">当前账号：' + esc((acc && (acc.nickname || acc.name)) || "已同步") + '。可在侧边栏 / 首页刷新森空岛信息、抽卡记录与基建数据。</p><div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-act="ark-home-refresh">刷新森空岛信息</button><button class="btn-ghost" type="button" data-ark-login>重新同步森空岛</button></div></div>'
      : '<div class="ark-card"><b>尚未同步森空岛</b><p class="ark-note">同步后可读取账号基础信息、干员与武器 Box、基建设施、抽卡记录等数据；也可继续使用本地 Box / 文件导入。本站不会要求鹰角账号密码或短信验证码。</p><div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-login>森空岛同步</button></div></div>';
    return '<div class="ark-head"><h2>森空岛同步</h2><span class="arch-en">SKLAND SYNC</span></div><p class="plan-note">森空岛扫码或凭证授权入口：凭证仅用于同步和展示你的游戏数据，请勿通过聊天、Issue 或公开渠道发送。</p>' + body;
  };
  var arkGachaSim = { pool: "", total: 0, pity: 0, stats: { "6": 0, "5": 0, "4": 0, "3": 0 }, history: [] };
  try { var _ags = JSON.parse(localStorage.getItem("ark_gacha_sim_v1") || "null"); if (_ags && typeof _ags === "object") arkGachaSim = Object.assign(arkGachaSim, _ags); } catch (e) {}
  function arkGachaSimSave() { try { localStorage.setItem("ark_gacha_sim_v1", JSON.stringify(arkGachaSim)); } catch (e) {} }
  function arkGachaSimAll() { var D = window.__ARK_GACHA_POOLS__ || {}; return (D.banners || []).concat(D.pastBanners || []); }
  function arkGachaSimCur() {
    var list = arkGachaSimAll();
    if (!list.length) return null;
    if (!arkGachaSim.pool || !list.some(function (b) { return b.id === arkGachaSim.pool; })) arkGachaSim.pool = list[0].id;
    return list.filter(function (b) { return b.id === arkGachaSim.pool; })[0] || list[0];
  }
  window.__ARK_GACHA_PULL__ = function (n) {
    var D = window.__ARK_GACHA_POOLS__ || { banners: [], fiveStars: [] }; var cur = arkGachaSimCur(); if (!cur) return [];
    var drawn = []; arkGachaSim.stats = arkGachaSim.stats || { "6": 0, "5": 0, "4": 0, "3": 0 };
    for (var i = 0; i < n; i++) {
      arkGachaSim.total = (arkGachaSim.total || 0) + 1; arkGachaSim.pity = (arkGachaSim.pity || 0) + 1;
      var rate = 2; if (arkGachaSim.pity > 50) rate = 2 + (arkGachaSim.pity - 50) * 2; if (arkGachaSim.pity >= 99) rate = 100;
      var roll = Math.random() * 100, r = 3, name = "3★干员", avatar = "";
      if (roll < rate) { r = 6; arkGachaSim.pity = 0; var allSix = (D.allSixStars && D.allSixStars.length) ? D.allSixStars : null; var six = (cur.sixStars && cur.sixStars.length) ? cur.sixStars : (allSix || [{ name: "6★干员", avatar: "" }]); var pick6 = six[Math.floor(Math.random() * six.length)]; name = pick6.name; avatar = pick6.avatar || ""; }
      else if (roll < rate + 8) { r = 5; var five = D.fiveStars || []; if (five.length) { var p5 = five[Math.floor(Math.random() * five.length)]; name = p5.name; avatar = p5.avatar || ""; } else name = "5★干员"; }
      else if (roll < rate + 58) { r = 4; var four = D.fourStars || []; if (four.length) { var p4 = four[Math.floor(Math.random() * four.length)]; name = p4.name; avatar = p4.avatar || ""; } else name = "4★干员"; }
      else { r = 3; var three = D.threeStars || []; if (three.length) { var p3 = three[Math.floor(Math.random() * three.length)]; name = p3.name; avatar = p3.avatar || ""; } else name = "3★干员"; }
      arkGachaSim.stats[String(r)] = (arkGachaSim.stats[String(r)] || 0) + 1;
      var entry = { r: r, name: name, avatar: avatar };
      drawn.push(entry); (arkGachaSim.history || (arkGachaSim.history = [])).unshift({ r: r, name: name, avatar: avatar, ts: Date.now() });
    }
    arkGachaSim.history = (arkGachaSim.history || []).slice(0, 120); arkGachaSimSave(); return drawn;
  };
  R.gachapool = function () {
    var D = window.__ARK_GACHA_POOLS__; if (!D || !(D.banners || []).length) { if (window.__EF_LOAD_DATA__) window.__EF_LOAD_DATA__("ark-gacha-data.js", function () { if (A.view === "gachapool" && typeof render === "function") render("gachapool"); }); return '<div class="ark-head"><h2>卡池模拟</h2><span class="arch-en">ARKNIGHTS · GACHA</span></div><div class="ark-card">当前卡池数据加载中…</div>'; }
    var cur = arkGachaSimCur(); var banners = D.banners || []; var pasts = D.pastBanners || [];
    var hist = (arkGachaSim.history || []).slice(0, 60).map(function (h) { var r = Number(h.r || 3); return '<div class="gacha-hist-row r' + r + '"><span class="gacha-hist-ava">' + (h.avatar ? '<img loading="lazy" src="' + esc(arkAssetUrl(h.avatar)) + '" alt="" onerror="this.style.display=\'none\'">' : '<em>' + esc((h.name || "?").slice(0, 1)) + '</em>') + '</span><span class="gacha-hist-info"><b>' + esc(h.name || "?") + '</b><em>明日方舟 · ' + r + '★</em></span><span class="gacha-hist-star r' + r + '">' + r + '★</span></div>'; }).join("");
    var sixCards = (cur.sixStars || []).slice(0, 10).map(function (o) { return '<span class="ark-ga-up"><img src="' + esc(arkAssetUrl(o.avatar || "")) + '" alt="" onerror="this.style.display=\'none\'"><b>' + esc(o.name) + '</b></span>'; }).join("");
    return '<div class="ark-head"><h2>卡池模拟</h2><span class="arch-en">ARKNIGHTS · GACHA</span></div><p class="plan-note">明日方舟当前开放卡池与抽卡模拟：卡池来自官方 gacha_table，默认展示当期「' + esc(cur.name) + '」；抽卡动画为官方卡池风格模拟，概率为官方标准（6★ 2% / 5★ 8% / 4★ 50% / 3★ 40%，50 抽后递增）。</p>' +
      '<div class="ark-toolbar"><select data-ark-gachapool-select><optgroup label="当期卡池">' + banners.map(function (b) { return '<option value="' + esc(b.id) + '"' + (b.id === cur.id ? " selected" : "") + '>' + esc(b.name) + '（' + esc(b.open) + ' ~ ' + esc(b.close) + '）</option>'; }).join("") + '</optgroup><optgroup label="往期卡池">' + pasts.map(function (b) { return '<option value="' + esc(b.id) + '"' + (b.id === cur.id ? " selected" : "") + '>' + esc(b.name) + '（' + esc(b.open) + ' ~ ' + esc(b.close) + '）· 往期</option>'; }).join("") + '</optgroup></select><span class="ark-muted">当前卡池：' + esc(cur.name) + (cur.past ? ' · 往期卡池' : '') + '</span></div>' +
      '<div class="fz-side-card gacha-sim">' + (cur.image ? '<div class="ark-gacha-art"><img src="' + esc(cur.image) + '" alt="' + esc(cur.name) + '" referrerpolicy="no-referrer" onerror="this.parentNode.style.display=\'none\'"></div>' : '') + '<div class="ark-ga-banner">' + (cur.sixStars && cur.sixStars[0] ? '<img src="' + esc(arkAssetUrl(cur.sixStars[0].avatar || "")) + '" alt="">' : '') + '<div><b>' + esc(cur.name) + '</b><span>' + (cur.sixStars && cur.sixStars.length ? '当期 UP 干员' : '全 6★ 干员池（' + cur.open + ' ~ ' + cur.close + '）') + '</span><div class="ark-ga-ups">' + sixCards + '</div></div></div>' +
      (pasts.length ? '<div class="ark-past-pools"><div class="ark-past-head"><b>往期卡池</b><span class="ark-muted">共 ' + pasts.length + ' 个（点击切换模拟）</span></div><div class="ark-past-grid">' + pasts.map(function (b) { return '<button class="ark-past-card' + (b.id === cur.id ? ' is-active' : '') + '" type="button" data-ark-gachapool-pick="' + esc(b.id) + '">' + (b.sixStars && b.sixStars[0] ? '<img src="' + esc(arkAssetUrl(b.sixStars[0].avatar || "")) + '" alt="">' : '') + '<b>' + esc(b.name) + '</b><em>' + esc(b.open) + ' ~ ' + esc(b.close) + '</em></button>'; }).join("") + '</div></div>' : '') +      '<div class="gacha-sim-stats"><div><b>' + (arkGachaSim.total || 0) + '</b><span>累计抽数</span></div><div><b>' + (arkGachaSim.pity || 0) + ' / 99</b><span>距离 6★</span></div><div><b>' + (arkGachaSim.stats["6"] || 0) + '</b><span>6★</span></div><div><b>' + (arkGachaSim.stats["5"] || 0) + '</b><span>5★</span></div><div><b>' + (arkGachaSim.stats["4"] || 0) + '</b><span>4★</span></div></div>' +
      '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-gachapool-pull="1">抽 1 次</button><button class="btn-ghost" type="button" data-ark-gachapool-pull="10">十连</button><button class="btn-ghost" type="button" data-ark-gachapool-reset="1">重置模拟</button></div><div class="gacha-history">' + (hist ? '<div class="gacha-hist-list">' + hist + '</div>' : '<span class="ark-muted">暂无抽卡记录</span>') + '</div></div>';
  };
  var arkRidcQ = "";
  window.__ARK_RIDC_RENDER__ = function () { var root = document.getElementById("ark-root-ridc"); if (root) root.innerHTML = R.ridc(); };
  R.ridc = function () {
    arkRidcQ = String(window.__ARK_RIDC_Q__ || "");
    var D = window.__ARK_RHODES_DYNAMIC__; if (!D || !(D.items || []).length) return '<div class="ark-head"><h2>罗德岛动态频道</h2><span class="arch-en">RHODES ISLAND · DYNAMIC</span></div><div class="ark-card">动态数据加载中…</div>';
    var q = String(arkRidcQ || "").trim().toLowerCase();
    var list = (D.items || []).filter(function (x) { if (!q) return true; return ((x.author || "") + " " + (x.text || "")).toLowerCase().indexOf(q) >= 0; });
    var cards = list.map(function (x) {
      var imgs = (x.images || []).map(function (u) { return '<img loading="lazy" src="' + esc(u) + '" alt="' + esc(x.author || "") + ' 的动态配图" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">'; }).join("");
      return '<article class="ridc-card"><header class="ridc-card-head">' + (x.avatar ? '<img class="ridc-ava" loading="lazy" src="' + esc(x.avatar) + '" alt="" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">' : '') + '<div><b>' + esc(x.author || "罗德岛") + '</b><span>' + esc(x.type || "动态") + ' · 罗德岛动态频道</span></div></header><p class="ridc-text">' + esc(x.text || "").replace(/\n/g, "<br>") + '</p>' + (imgs ? '<div class="ridc-imgs">' + imgs + '</div>' : '<div class="ridc-noimg">纯文字动态 · 官方未附带配图</div>') + '<footer class="ridc-foot">' + (imgs ? '点击图片可放大查看' : '该条为纯文字提示') + '</footer></article>';
    }).join("");
    return '<div class="ark-head"><h2>罗德岛动态频道</h2><span class="arch-en">RHODES ISLAND · DYNAMIC</span></div><p class="plan-note">收录《明日方舟》游戏内「罗德岛动态频道」全部干员日常动态：这里是专为干员们分享日常动态而设立的内部通讯频道，博士可以浏览并点赞干员们已发布的日常。当前共 ' + (D.items || []).length + ' 条。</p>' +
      '<div class="ark-toolbar"><input type="search" data-ridc-q placeholder="搜索干员 / 动态内容…" value="' + esc(arkRidcQ) + '" autocomplete="off"><span class="ark-muted">匹配 ' + list.length + ' 条</span><a class="btn-ghost" href="' + esc(D.sourceUrl || "https://wiki.biligame.com/arknights/%E7%BD%97%E5%BE%B7%E5%B2%9B%E5%8A%A8%E6%80%81%E9%A2%91%E9%81%93") + '" target="_blank" rel="noopener noreferrer">前往 BWiki 原页 ↗</a></div>' +
      '<div class="ridc-feed">' + (cards || '<div class="ark-card">没有匹配的动态</div>') + '</div>' +
      '<p class="ark-note">内容来源：Bilibili Wiki「罗德岛动态频道」 · 共 ' + (D.items || []).length + ' 条；表情、配图与原频道一致。</p>';
  };
  window.__ARK_COMIC_RENDER__ = function () { var root = document.getElementById("ark-root-comic"); if (!root) return; if (window.__EF_COMIC_RENDER_ROOT__) window.__EF_COMIC_RENDER_ROOT__("arknights"); };
  R.comic = function () { if (!window.__ARK_COMIC__ && window.__EF_LOAD_DATA__) window.__EF_LOAD_DATA__("ark-comic-data.js", function () { if (A.view === "comic" && typeof render === "function") render("comic"); }); return (window.__EF_COMIC_HTML__ ? window.__EF_COMIC_HTML__("arknights") : '<div class="ark-card">漫画数据加载中…</div>'); };
  R.gacha = function () {
    var br = window.__SKLAND_BRIDGE__; var logged = !!(br && br.loggedIn());
    var head = '<div class="ark-head"><h2>抽卡分析</h2><span class="arch-en">GACHA ANALYSIS</span></div><p class="plan-note">数据来自森空岛同步：统计六星数、出率、各卡池分布与当前保底进度；未登录时只显示登录提示。</p>';
    if (!logged) {
      return head + '<div class="ark-card">尚未完成森空岛同步：抽卡分析需要读取你的真实抽卡记录。</div><div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-login>森空岛同步（扫码 / 凭证）</button></div>';
    }
    if (!(br.rememberToken && br.rememberToken())) return head + '<div class="ark-card">森空岛授权已过期，请重新同步森空岛后再查看抽卡记录。</div><div class="ark-toolbar"><button class="btn-ghost" type="button" data-ark-login>重新同步森空岛</button></div>';
    setTimeout(loadArkGacha, 0);
    return head + '<div class="ark-toolbar"><button class="btn-ghost" type="button" data-share-card="gacha">分享一图流</button><button class="btn-ghost" type="button" data-ark-act="gacha-refresh">刷新抽卡数据</button></div><div id="ark-gacha-result" class="ark-card">正在从森空岛读取抽卡记录…</div>';
  };
  var ARK_SLIDES = [["riic", "基建排班"], ["check", "账号体检"], ["mastery", "专精规划"], ["cost", "养成计算"], ["recruit", "公招计算"], ["wiki", "基建技能"]];
  var arkCarIdx = 0, arkCarTimer = null;
  function arkCarUpdate() {
    var root = document.getElementById("ark-carousel"); if (!root) return;
    var els = root.querySelectorAll(".fx-slide"); var n = els.length; if (!n) return;
    arkCarIdx = ((arkCarIdx % n) + n) % n;
    els.forEach(function (el, i) { el.classList.remove("is-active", "is-prev", "is-next", "is-hidden"); var diff = (i - arkCarIdx + n) % n; if (diff === 0) el.classList.add("is-active"); else if (diff === 1) el.classList.add("is-next"); else if (diff === n - 1) el.classList.add("is-prev"); else el.classList.add("is-hidden"); });
    var bg = root.querySelector(".fx-carousel-bg");
    if (bg) bg.style.background = "radial-gradient(ellipse at " + (25 + arkCarIdx * 14) + "% 20%,rgba(" + [124, 224, 180, 196][arkCarIdx % 4] + "," + [196, 180, 124, 140][arkCarIdx % 4] + ",255,.12),transparent 62%)";
    root.querySelectorAll(".fx-carousel-tab").forEach(function (tb, i) { tb.classList.toggle("is-active", i === arkCarIdx); });
  }
  function arkCarInit() {
    var root = document.getElementById("ark-carousel"); if (!root) return;
    var stage = root.querySelector(".fx-carousel-stage"); if (!stage) return;
    stage.innerHTML = ARK_SLIDES.map(function (x, i) { return '<button type="button" class="fx-slide" data-ark-view="' + x[0] + '"><h4>' + esc(x[1]) + '</h4><p>明日方舟 · 本地工具模块</p><span>点击进入 · 3D 透视切换</span></button>'; }).join("");
    var tabs = root.querySelector(".fx-carousel-tabs");
    if (tabs) tabs.innerHTML = ARK_SLIDES.map(function (x, i) { return '<button type="button" class="fx-carousel-tab" data-ark-view="' + x[0] + '">' + esc(x[1]) + '</button>'; }).join("");
    arkCarUpdate();
    if (arkCarTimer) clearInterval(arkCarTimer);
    arkCarTimer = setInterval(function () { if (document.getElementById("ark-carousel") && !document.getElementById("view-ark-home").hidden) { arkCarIdx++; arkCarUpdate(); } }, 4200);
  }
  var VIEWS = [
    ["home", "首页"],
    ["riic", "基建计算器"], ["grow", "练卡建议"],
    ["check", "账号体检"], ["cost", "养成计算"], ["mastery", "专精规划"], ["recruit", "公招计算"],
    ["cc", "危机合约"], ["rogue", "集成战略"], ["wiki", "基建技能"], ["charskills", "角色技能"], ["stages", "关卡"], ["story", "剧情"], ["gallery", "插图册"], ["skins", "皮肤"], ["encyclopedia", "百科全书"], ["items", "道具"], ["music", "音乐"], ["fun", "卫戍协议"],
    ["video", "影片"], ["gamenews", "游戏动态"], ["skland", "森空岛同步"], ["gacha", "抽卡分析"], ["gachapool", "卡池模拟"], ["comic", "123罗德岛"], ["ridc", "罗德岛动态"], ["pull", "攒抽计算器"], ["mat", "材料收益"], ["data", "数据工具"], ["medals", "蚀刻章"]
  ];
  function ensure() {
    var main = document.getElementById("main"); if (!main) return;
    var nav = document.getElementById("ark-nav");
    if (!nav) {
      nav = document.createElement("nav"); nav.id = "ark-nav"; nav.className = "site-nav ark-nav"; nav.hidden = true; nav.setAttribute("aria-label", "明日方舟导航");
      var nico = (typeof window.__EF_NAV_ICON__ === "function") ? window.__EF_NAV_ICON__ : function (k) { return ""; };
      function navBtn(k) { return '<button class="nav-item" type="button" data-ark-view="' + k + '">' + nico(k) + labelOf(k) + '</button>'; }
      nav.innerHTML = '<div class="ark-nav-group">首页</div>' + navBtn("home") +
        '<div class="ark-nav-group">干员与资料</div>' + ["charskills", "gallery", "skins", "encyclopedia", "items", "story", "music"].map(navBtn).join("") +
        '<div class="ark-nav-group">基建与养成</div>' + ["riic", "wiki", "grow", "check", "cost", "mastery", "recruit", "stages", "mat"].map(navBtn).join("") +
        '<div class="ark-nav-group">活动专区</div>' + ["cc", "rogue", "fun", "gachapool"].map(navBtn).join("") +
        '<div class="ark-nav-group">影片</div>' + navBtn("video") +
        '<div class="ark-nav-group">漫画与频道</div>' + ["comic", "ridc"].map(navBtn).join("") +
        '<div class="ark-nav-group">账号与工具</div>' + ["skland", "gacha", "pull", "data", "medals"].map(navBtn).join("");
      var siteNav = document.getElementById("site-nav"); if (siteNav && siteNav.parentNode) siteNav.parentNode.insertBefore(nav, siteNav.nextSibling); else (document.getElementById("admin-sidebar") || document.body).appendChild(nav);
    }
    VIEWS.forEach(function (v) {
      var id = "view-ark-" + v[0]; var sec = document.getElementById(id);
      if (!sec) { sec = document.createElement("section"); sec.id = id; sec.className = "view"; sec.hidden = true; sec.setAttribute("aria-label", "明日方舟 " + v[1]); sec.innerHTML = '<div id="ark-root-' + v[0] + '"></div>'; main.appendChild(sec); }
    });
  }
  function labelOf(k) { for (var i = 0; i < VIEWS.length; i++) if (VIEWS[i][0] === k) return VIEWS[i][1]; return k; }
  function render(id) {
    ensure(); A.view = id; if (id !== "cc") { try { if (window.__EF_CC_MUSIC__) window.__EF_CC_MUSIC__.stop(); } catch (e) {} }
    var sec = document.getElementById("view-ark-" + id); if (!sec) return;
    var root = document.getElementById("ark-root-" + id); if (!root) return;
    try { root.innerHTML = (R[id] || function () { return ""; })(); } catch (e) { root.innerHTML = '<div class="ark-err">渲染出错：' + esc(e.message || e) + '</div>'; }
    if (id === "gamenews" && typeof window.__EF_RENDER_GAME_NEWS__ === "function") window.__EF_RENDER_GAME_NEWS__("arknights", "ark-gamenews-root", window.__EF_GAME_NEWS_SELECTED__ || "");
    if (id === "video") { try { if (window.__EF_BGM_PAUSE__) window.__EF_BGM_PAUSE__(true); var _ab = document.getElementById("ark-bgm"); if (_ab) _ab.pause(); } catch (e) {} }
    $$(".nav-item", document.getElementById("ark-nav")).forEach(function (b) { b.classList.toggle("is-active", b.getAttribute("data-ark-view") === id); });
    if (id === "home") setTimeout(arkCarInit, 0);
    if (typeof window.__STOP_HIDDEN_MEDIA__ === "function") window.__STOP_HIDDEN_MEDIA__();
    if (typeof window.__ARK_FUN_BGM_SYNC__ === "function") window.__ARK_FUN_BGM_SYNC__(id === "fun");
  }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function showAll() {
    ensure(); $$("#main > .view").forEach(function (v) { v.hidden = true; v.classList.remove("is-active"); });
    var sec = document.getElementById("view-ark-" + A.view); if (sec) { sec.hidden = false; sec.classList.add("is-active"); }
    var nav = document.getElementById("ark-nav"); if (nav) nav.hidden = false;
    var sn = document.getElementById("site-nav"); if (sn) sn.hidden = true;
    render(A.view);
    if (typeof window.__STOP_HIDDEN_MEDIA__ === "function") window.__STOP_HIDDEN_MEDIA__();
  }
  function hideAll() {
    try { if (window.__EF_CC_MUSIC__) window.__EF_CC_MUSIC__.stop(); } catch (e) {}
    $$("#main > .view").forEach(function (v) { if (v.id.indexOf("view-ark-") === 0) { v.hidden = true; v.classList.remove("is-active"); } });
    var nav = document.getElementById("ark-nav"); if (nav) nav.hidden = true;
    var sn = document.getElementById("site-nav"); if (sn) sn.hidden = false;
  }
  function parseGacha(raw) {
    var arr = Array.isArray(raw) ? raw : (raw.gacha || raw.data || raw.list || raw.records || null);
    if (!Array.isArray(arr)) return null;
    var total = arr.length, six = 0, pity = 0, up = {}, anyRarity = false;
    arr.forEach(function (it) {
      var r = Number(it.rarity || it.star || it.rarityLevel || 0); if (r) anyRarity = true;
      if (r >= 6) { six++; pity = 0; } else if (anyRarity) pity++;
      var pool = it.pool || it.poolName || it.gacha || ""; var isUp = it.isUp || it.up || (it.upChar && String(it.char || it.name || it.charName) === String(it.upChar));
      var nm = it.char || it.name || it.charName || "";
      if (isUp && nm) up[pool || "UP"] = (up[pool || "UP"] || 0) + 1;
    });
    var upText = Object.keys(up).map(function (k) { return k + "：" + up[k]; }).join("；");
    return { total: total, six: six, pity: anyRarity ? pity : null, upText: upText || "待补（记录缺少 UP 字段）", file: A.gachaFile || "" };
  }
  document.addEventListener("click", function (ev) {
    var t = ev.target; if (!t || !t.closest) return;
    var ac = t.closest("[data-ark-carousel]");
    if (ac) { arkCarIdx += (ac.getAttribute("data-ark-carousel") === "prev" ? -1 : 1); arkCarUpdate(); return; }
    if (t.closest("[data-ark-wei-bgm]")) {
      var wa = document.getElementById("ark-wei-bgm"), ma = document.getElementById("ark-bgm");
      if (wa) { if (wa.paused) { if (ma) { try { ma.pause(); } catch (e) {} } try { var p = wa.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} } else { try { wa.pause(); wa.currentTime = 0; } catch (e) {} } }
      return;
    }
    if (t.closest("[data-ark-video-more]")) { arkVideoLimit += 36; render("video"); return; }
    var vtab = t.closest("[data-ark-video-tab]");
    if (vtab) { arkVideoTab = vtab.getAttribute("data-ark-video-tab") || "ops"; arkVideoQ = ""; arkVideoLimit = 36; render("video"); return; }
    var vopen = t.closest("[data-ark-video-open]");
    if (vopen) { openArkVideoGallery(vopen.getAttribute("data-ark-video-open")); return; }
    if (t.closest("[data-ark-video-close]")) {
      var avm = document.getElementById("ark-video-modal");
      if (avm) { var _vs = avm.querySelectorAll("video"); for (var _vi = 0; _vi < _vs.length; _vi++) { try { _vs[_vi].pause(); _vs[_vi].currentTime = 0; _vs[_vi].removeAttribute("src"); _vs[_vi].load(); } catch (e) {} } avm.hidden = true; avm.innerHTML = ""; }
      try { if (window.__EF_BGM_PAUSE__) window.__EF_BGM_PAUSE__(true); } catch (e) {}
      return;
    }
    var vimg = t.closest("[data-ark-video-img]");
    if (vimg) { if (window.__EF_ZOOM_IMAGE__) window.__EF_ZOOM_IMAGE__(vimg.getAttribute("data-ark-video-img"), vimg.getAttribute("data-ark-video-title") || ""); return; }
    var av = t.closest("[data-ark-view]");
    if (av) { var _avv = av.getAttribute("data-ark-view"); if (_avv !== A.view && _avv !== "gamenews" && typeof window.__EF_PLAY_PAGE_CUTSCENE__ === "function") { window.__EF_PLAY_PAGE_CUTSCENE__("arknights", _avv, function () { A.view = _avv; showAll(); }); return; } A.view = _avv; showAll(); return; }
    if (t.closest("[data-ark-login]")) { if (window.__EF_SITE_ACCOUNT_ENABLED__ !== false && typeof window.__EF_SITE_LOGGED_IN__ === "function" && !window.__EF_SITE_LOGGED_IN__()) { if (typeof window.__EF_OPEN_SITE_AUTH__ === "function") window.__EF_OPEN_SITE_AUTH__("register"); showToast("请先注册并登录站内账号，再同步森空岛"); return; } var br0 = window.__SKLAND_BRIDGE__; if (br0 && br0.openLogin) br0.openLogin(); return; }
    if (t.closest('[data-ark-act="gacha-refresh"]')) { render("gacha"); return; }
    if (t.closest('[data-ark-act="ark-home-refresh"]')) { loadArkHomeInfo(); return; }
    if (t.closest("[data-ark-wiki-clear]")) { A.wikiRar = "all"; A.wikiCls = "all"; A.wikiRoom = "all"; A.wikiTag = "all"; A.wikiUnlock = "all"; A.wikiQ = ""; render("wiki"); return; }
    var q = t.closest("[data-ark-quick]"); if (q) { A.chatQ = q.getAttribute("data-ark-quick"); A.chat = assistantReply(A.chatQ, "assistant"); render(A.view); return; }
    var kq = t.closest("[data-ark-krooster-quick]"); if (kq) { A.kroosterQ = kq.getAttribute("data-ark-krooster-quick"); A.krooster = assistantReply(A.kroosterQ, "krooster"); render(A.view); return; }
    var gitem = t.closest("[data-ark-gallery-img]");
    if (gitem) {
      var gv = String(gitem.getAttribute("data-ark-gallery-img") || "").split("|"); var gi = Number(gv[0]) || 0, ii = Number(gv[1]) || 0;
      var G = window.__ARK_GALLERY__; var gg = (G && G.groups || [])[gi]; if (!gg || !gg.items[ii]) return;
      var curList = arkGalleryFlat();
      var gt = A.galleryType || "all", grp = A.galleryGroup || "all", q = (A.galleryQ || "").trim().toLowerCase();
      var filtered = curList.filter(function (x) { if (gt !== "all" && x.type !== gt) return false; if (grp !== "all" && x.group !== grp) return false; if (q && (x.group + " " + x.alt).toLowerCase().indexOf(q) < 0) return false; return true; });
      var targetIdx = -1; for (var k = 0; k < filtered.length; k++) { if (filtered[k].gi === gi && filtered[k].ii === ii) { targetIdx = k; break; } }
      if (targetIdx < 0) filtered = curList;
      arkGalleryView.list = filtered; arkGalleryOpenAt(targetIdx < 0 ? 0 : targetIdx); return;
    }
    if (t.closest("[data-ark-gallery-prev]")) { arkGalleryOpenAt(arkGalleryView.idx - 1); return; }
    if (t.closest("[data-ark-gallery-next]")) { arkGalleryOpenAt(arkGalleryView.idx + 1); return; }
    if (t.closest("[data-ark-gallery-close]")) { var gm2 = document.getElementById("ark-gallery-modal"); if (gm2) gm2.hidden = true; return; }
    if (t.closest("[data-ark-gallery-type]")) { A.galleryType = t.closest("[data-ark-gallery-type]").getAttribute("data-ark-gallery-type") || "all"; A.galleryGroup = "all"; A.galleryLimit = 48; render("gallery"); return; }
    if (t.closest("[data-ark-gallery-refresh]")) { A.galleryLiveMsg = ""; A.galleryLiveTried = false; showToast("正在尝试从 PRTS 实时同步最新插图…"); fetchPrtsGallery(true); loadArkGalleryData(null, true); setTimeout(function () { if (A.view === "gallery") render("gallery"); }, 1200); return; }
    if (t.closest("[data-ark-gallery-more]")) { A.galleryLimit = (Number(A.galleryLimit) || 48) + 48; render("gallery"); return; }
    var stg = t.closest("[data-ark-stage-group]"); if (stg) { A.stageGroup = stg.getAttribute("data-ark-stage-group") || "all"; render("stages"); return; }
    var ste = t.closest("[data-ark-stage-enemy]"); if (ste) { var sp = String(ste.getAttribute("data-ark-stage-enemy")).split("|"); stageEnemyModal(sp[0], sp[1], sp[2]); return; }
    if (t.closest("[data-ark-stage-enemy-close]")) { var sem = document.getElementById("ark-stage-enemy-modal"); if (sem) sem.hidden = true; return; }
    if (t.closest("[data-ark-story-reload]")) { var fr = document.getElementById("ark-story-frame"); var ld = document.getElementById("ark-story-loading"); if (fr) { if (ld) ld.style.display = ""; fr.src = "https://arknights.luosky.net/?t=" + Date.now(); } return; }
    var sbid = t.closest("[data-ark-story-id]"); if (sbid) { A.storyId = sbid.getAttribute("data-ark-story-id"); A.storyLine = 0; A.storyTyped = ""; render("story"); return; }
    var sbm = t.closest("[data-ark-story-mode]"); if (sbm) { A.storyMode = sbm.getAttribute("data-ark-story-mode") === "anim" ? "anim" : "text"; A.storyLine = 0; A.storyTyped = ""; render("story"); return; }
    var sbn = t.closest("[data-ark-story-next]"); if (sbn) { A.storyLine = (Number(A.storyLine) || 0) + 1; A.storyTyped = ""; render("story"); return; }
    var sbp = t.closest("[data-ark-story-prev]"); if (sbp) { A.storyLine = Math.max(0, (Number(A.storyLine) || 0) - 1); A.storyTyped = ""; render("story"); return; }
    var sbs = t.closest("[data-ark-story-skip]"); if (sbs) { A.storyTyped = ""; var stt = window.__ARK_STORY__ && (window.__ARK_STORY__.stories || []).filter(function (x) { return x.id === A.storyId; })[0]; var ln = stt && stt.lines[Number(A.storyLine) || 0]; if (ln) { var le = document.getElementById("ark-story-line"); if (le) le.textContent = ln.t; } return; }
    var sba = t.closest("[data-ark-story-auto]"); if (sba) { A.storyAuto = !A.storyAuto; if (A.storyAuto) { if (!window.__arkStoryAutoTimer) window.__arkStoryAutoTimer = setInterval(function () { if (A.view !== "story" || !A.storyAuto) { clearInterval(window.__arkStoryAutoTimer); window.__arkStoryAutoTimer = null; return; } A.storyLine = (Number(A.storyLine) || 0) + 1; A.storyTyped = ""; render("story"); }, 2400); } else if (window.__arkStoryAutoTimer) { clearInterval(window.__arkStoryAutoTimer); window.__arkStoryAutoTimer = null; } render("story"); return; }

    var skr = t.closest("[data-ark-skill-rar]"); if (skr) { A.skillRar = skr.getAttribute("data-ark-skill-rar") || "all"; A.skillLimit = 40; render("charskills"); return; }
    if (t.closest("[data-ark-skill-more]")) { A.skillLimit = (Number(A.skillLimit) || 40) + 40; render("charskills"); return; }
    var skCard = t.closest("[data-ark-skin]"); if (skCard) { openArkSkinModal(skCard.getAttribute("data-ark-skin")); return; }
    if (t.closest("[data-ark-skin-close]")) { var skm = document.getElementById("ark-skin-modal"); if (skm) skm.hidden = true; return; }
    var arkMedalOpen = t.closest("[data-ark-medal-open]"); if (arkMedalOpen) { openArkMedalModal(arkMedalOpen.getAttribute("data-ark-medal-open")); return; }
    if (t.closest("[data-ark-medal-close]")) { var amm = document.getElementById("ark-medal-modal"); if (amm) amm.hidden = true; return; }
    var arkMedalToggle = t.closest("[data-ark-medal-toggle]"); if (arkMedalToggle) { var key0 = arkMedalToggle.getAttribute("data-ark-medal-toggle"); var oo = arkMedalOwnedMap(); if (oo[key0]) delete oo[key0]; else oo[key0] = 1; arkMedalOwnedSave(oo); var am2 = document.getElementById("ark-medal-modal"); if (am2) am2.hidden = true; render("medals"); return; }
    var aik = t.closest("[data-ark-item-id]"); if (aik) { openArkItemModal(aik.getAttribute("data-ark-item-kind") || "item", aik.getAttribute("data-ark-item-id")); return; }
    if (t.closest("[data-ark-item-close]")) { var aim = document.getElementById("ark-item-modal"); if (aim) aim.hidden = true; return; }
    if (t.closest("[data-ark-items-refresh]")) { loadArkItemsData(true); try { showToast("正在刷新道具/家具数据…"); } catch (e) {} return; }
    var itTab = t.closest("[data-ark-items-tab]"); if (itTab) { A.itemsTab = itTab.getAttribute("data-ark-items-tab") === "furn" ? "furn" : "items"; A.itemsLimit = 80; render("items"); return; }
    if (t.closest("[data-ark-items-more]")) { A.itemsLimit = (Number(A.itemsLimit) || 80) + 80; render("items"); return; }
    var agPick = t.closest("[data-ark-gachapool-pick]"); if (agPick) { arkGachaSim.pool = agPick.getAttribute("data-ark-gachapool-pick") || arkGachaSim.pool; arkGachaSimSave(); render("gachapool"); return; }
    var agSel = t.closest("[data-ark-gachapool-select]"); if (agSel) { arkGachaSim.pool = agSel.value; arkGachaSimSave(); render("gachapool"); return; }
    var agPull = t.closest("[data-ark-gachapool-pull]"); if (agPull) { var agN = Number(agPull.getAttribute("data-ark-gachapool-pull")) || 1; var agDrawn = window.__ARK_GACHA_PULL__(agN); var agCur = arkGachaSimCur(); if (typeof window.__EF_PLAY_GACHA_ANIM__ === "function" && agDrawn.length) { var agSix = (agCur.sixStars || []).slice(0, 3).map(function (x) { return x.name; }).join(" / "); window.__EF_PLAY_GACHA_ANIM__("arknights", { name: agCur.name, up: agSix, image: (agCur.sixStars[0] && agCur.sixStars[0].avatar) || "", icon: (agCur.sixStars[0] && agCur.sixStars[0].avatar) || "" }, agDrawn, function () { if (A.view === "gachapool") render("gachapool"); }); } else render("gachapool"); return; }
    if (t.closest("[data-ark-gachapool-reset]")) { arkGachaSim = { pool: arkGachaSim.pool, total: 0, pity: 0, stats: { "6": 0, "5": 0, "4": 0, "3": 0 }, history: [] }; arkGachaSimSave(); render("gachapool"); return; }
    var arkMedalGroup = t.closest("[data-ark-medal-group]"); if (arkMedalGroup) { A.medalGroup = arkMedalGroup.getAttribute("data-ark-medal-group") || "all"; render("medals"); return; }
    var arkVoicePlayBtn = t.closest("[data-ark-voice-play]"); if (arkVoicePlayBtn) { arkVoicePlay(arkVoicePlayBtn.getAttribute("data-ark-voice-play")); return; }
    if (t.closest("[data-ark-voice-reload]")) { var vn = A.voiceOp || "阿米娅"; if (A.voiceCache) delete A.voiceCache[vn]; A.voiceError = ""; render("voice"); return; }
    var arkArc = t.closest("[data-ark-archive-open]"); if (arkArc) { openArkArchiveModal(arkArc.getAttribute("data-ark-archive-open")); return; }
    if (t.closest("[data-ark-archive-close]")) { var aam = document.getElementById("ark-archive-modal"); if (aam) aam.hidden = true; return; }
    if (t.closest("[data-ark-arc-more]")) { A.arcLimit = (Number(A.arcLimit) || 48) + 48; render("story"); return; }
    if (t.closest("[data-ark-talent-open]")) { openArkTalentModal(t.closest("[data-ark-talent-open]").getAttribute("data-ark-talent-open")); return; }
    if (t.closest("[data-ark-talent-close]")) { var atm = document.getElementById("ark-talent-modal"); if (atm) atm.hidden = true; return; }
    var arkSkOpen = t.closest("[data-ark-sk-op]"); if (arkSkOpen) { openArkSkillModal(arkSkOpen.getAttribute("data-ark-sk-op"), arkSkOpen.getAttribute("data-ark-sk-idx")); return; }
    if (t.closest("[data-ark-skill-close]")) { var aksm = document.getElementById("ark-skill-modal"); if (aksm) aksm.hidden = true; return; }
    if (t.closest("[data-ark-skin-more]")) { A.skinLimit = (Number(A.skinLimit) || 60) + 60; render("skins"); return; }
    var amEncy = t.closest("[data-ark-ency]"); if (amEncy) { openArkEnemyModal(amEncy.getAttribute("data-ark-ency")); return; }
    if (t.closest("[data-ark-ency-close]")) { var aem = document.getElementById("ark-ency-modal"); if (aem) aem.hidden = true; return; }
    if (t.closest("[data-ark-ency-more]")) { A.encyLimit = (Number(A.encyLimit) || 60) + 60; render("encyclopedia"); return; }
    var amusic = t.closest("[data-ark-music-idx]"); if (amusic) { A.musicIdx = Number(amusic.getAttribute("data-ark-music-idx")) || 0; render("music"); return; }
    if (t.closest("[data-ark-fun-char]")) { openFunChar(t.closest("[data-ark-fun-char]").getAttribute("data-ark-fun-char")); return; }
    var fdetail = t.closest("[data-ark-fun-detail]");
    if (fdetail) { var fv = String(fdetail.getAttribute("data-ark-fun-detail") || "").split("|"); openFunDetail(fv[0], fv[1]); return; }
    if (t.closest("[data-ark-fun-char-close]")) { closeFunChar(); return; }
    var funtab = t.closest("[data-ark-fun-tab]"); if (funtab) { A.funTab = funtab.getAttribute("data-ark-fun-tab") || "chars"; A.funQ = ""; A.funProf = "all"; A.funBondType = "all"; A.funTier = "all"; A.funStratType = "general"; render(A.view); return; }
    var funtier = t.closest("[data-ark-fun-tier]"); if (funtier) { A.funTier = funtier.getAttribute("data-ark-fun-tier") || "all"; render(A.view); return; }
    var funst = t.closest("[data-ark-fun-strat-type]"); if (funst) { A.funStratType = funst.getAttribute("data-ark-fun-strat-type") || "general"; render(A.view); return; }
    var funjump = t.closest("[data-ark-fun-jump-char]"); if (funjump) { var jcid = funjump.getAttribute("data-ark-fun-jump-char"); funCharReturn = funCurrentDetail && funCurrentDetail.kind === "bond" ? { kind: "bond", id: funCurrentDetail.id } : null; openFunChar(jcid, true); return; }
    var riicv = t.closest("[data-ark-riic-view]"); if (riicv) { A.riicView = riicv.getAttribute("data-ark-riic-view") || "grid"; render(A.view); return; }
    var mtab = t.closest("[data-ark-mat-tab]"); if (mtab) { A.matTab = mtab.getAttribute("data-ark-mat-tab") || "stage"; render("mat"); return; }
    var mgo = t.closest("[data-ark-mat-go]"); if (mgo) { A.matTab = "stage"; A.matItem = mgo.getAttribute("data-ark-mat-go"); render("mat"); return; }
    var slotBtn = t.closest("[data-ark-slot]");
    if (slotBtn) { A.calcSlot = slotBtn.getAttribute("data-ark-slot"); A.pickQ = ""; render(A.view); return; }
    if (t.closest("[data-ark-pick-clear]")) { if (A.calcSlot) { var pp = String(A.calcSlot).split("|"); var mm = calcEnsureRooms(); if (mm[pp[0]]) mm[pp[0]][Number(pp[1]) || 0] = ""; save("ark_calc_rooms_v1", mm); } A.calcSlot = null; render(A.view); return; }
    var pickBtn = t.closest("[data-ark-pick]");
    if (pickBtn) { if (A.calcSlot) { var pp2 = String(A.calcSlot).split("|"); var m2 = calcEnsureRooms(); if (m2[pp2[0]]) m2[pp2[0]][Number(pp2[1]) || 0] = pickBtn.getAttribute("data-ark-pick") || ""; save("ark_calc_rooms_v1", m2); } A.calcSlot = null; render(A.view); return; }
    var act = t.closest("[data-ark-act]"); if (!act) return;
    var a = act.getAttribute("data-ark-act");
    if (a === "calc-layout") { A.layout = act.getAttribute("data-ark-layout") || "243"; save("ark_layout_v1", A.layout); A.calcRooms = null; A.calcSlot = null; render("calc"); return; }
    if (a === "calc-recommend") { if (!calcRecommend()) { showToast("请先导入或勾选本地 Box"); } render("calc"); return; }
    if (a === "calc-clear") { A.calcRooms = {}; A.calcCleared = true; try { localStorage.removeItem("ark_calc_rooms_v1"); } catch (e) {} A.calcSlot = null; render("calc"); return; }
    if (a === "calc-picker-close") { A.calcSlot = null; render(A.view); return; }
    if (a === "fun-personal-refresh") { A.funPersonalTried = false; fetchFunPersonal(true); return; }
    if (a === "ark-info-load") { loadArkInfo(); return; }
    if (a === "cost-refresh") { A.arkOpsTried = false; fetchArkOps(); return; }
    if (a === "act-store-refresh") { fetchActivityStore(true); if (A.view === "mat" && A.matTab === "shop") render("mat"); return; }
    if (a === "pack-refresh") { A.packStoreTried = false; A.packStore = null; fetchPackStore(); return; }
    if (a === "mat-shop-calc") { var sp = document.querySelector('[data-ark-shop-price]'), sq = document.querySelector('[data-ark-shop-qty]'); A.shopPrice = sp ? sp.value : ""; A.shopQty = sq ? sq.value : "1"; render("mat"); return; }
    if (a === "pull-calc") { render("pull"); return; }
    if (a === "box-clear") { A.box = []; save("ark_box_v1", A.box); if (A.view === "riic" || A.view === "calc") { A.calcRooms = {}; A.calcCleared = false; calcRecommend(); } render(A.view); return; }
    if (a === "box-export") { try { var blob = new Blob([JSON.stringify({ game: "arknights", owned: A.box }, null, 2)], { type: "application/json" }); var dl = document.createElement("a"); dl.href = URL.createObjectURL(blob); dl.download = "arknights-box.json"; document.body.appendChild(dl); dl.click(); dl.remove(); } catch (e) {} return; }
    if (a === "riic-refresh-box") { A.arkOpsTried = false; A.arkOpsError = ""; A.arkOpsLoading = false; fetchArkOps(); render("riic"); return; }
    if (a === "riic-use-all") { A.riicUseAll = true; calcRecommend(); render("riic"); return; }
    if (a === "riic-generate" || a === "riic-auto") { A.calcCleared = false; calcRecommend(); render(A.view); return; }
    if (a === "riic-config-toggle") { var cp = document.getElementById("riic-config-panel"); if (cp) { cp.open = !cp.open; cp.scrollIntoView({ block: "nearest" }); } return; }
    if (a === "riic-clear") { A.calcRooms = {}; A.calcCleared = false; A.calcSlot = null; calcRecommend(); render(A.view); return; }
    if (a === "riic-export-maa") { downloadMaaExport(); return; }
    if (a === "riic-save") { A.schedule = A.schedule || generateSchedule(); save("ark_schedule_v1", { layout: A.layout, schedule: A.schedule }); save("ark_calc_rooms_v1", calcEnsureRooms()); showToast("已保存排班"); return; }
    if (a === "riic-load") { try { var sv = JSON.parse(localStorage.getItem("ark_schedule_v1") || "null"); if (sv && Array.isArray(sv.schedule)) { A.layout = sv.layout || A.layout; A.schedule = sv.schedule; render("riic"); showToast("已恢复上次保存的排班"); } } catch (e) {} return; }
    if (a === "manual-save") { collectManual(); save("ark_manual_v1", A.manual); render(A.view); return; }
    if (a === "manual-export") { collectManual(); var blob2 = new Blob([JSON.stringify(A.manual, null, 2)], { type: "application/json" }); var dl2 = document.createElement("a"); dl2.href = URL.createObjectURL(blob2); dl2.download = "arknights-manual-schedule.json"; document.body.appendChild(dl2); dl2.click(); dl2.remove(); return; }
    if (a === "manual-check") { collectManual(); save("ark_manual_v1", A.manual); render(A.view); return; }
    if (a === "plan-add") { var sel = document.querySelector("[data-ark-plan-op]"), tg = document.querySelector("[data-ark-plan-target]"); if (sel && !A.plan.some(function (x) { return x.name === sel.value && x.target === tg.value; })) { A.plan.push({ name: sel.value, target: tg.value }); save("ark_plan_v1", A.plan); } render(A.view); return; }
    if (a === "plan-remove") { var idx = Number(act.getAttribute("data-ark-idx")); A.plan.splice(idx, 1); save("ark_plan_v1", A.plan); render(A.view); return; }
    if (a === "recruit-clear") { A.recruitSel = []; render(A.view); return; }
    if (a === "assistant-ask") { var inp = document.querySelector("[data-ark-chat-input]"); A.chatQ = inp ? inp.value : ""; A.chat = assistantReply(A.chatQ, "assistant"); render(A.view); return; }
    if (a === "krooster-ask") { var ki = document.querySelector("[data-ark-krooster-input]"); A.kroosterQ = ki ? ki.value : ""; A.krooster = assistantReply(A.kroosterQ, "krooster"); render(A.view); return; }
    if (a === "ark-clear-data") { try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf("ark_") === 0) localStorage.removeItem(k); }); } catch (e) {} A.box = []; A.plan = []; A.manual = { rooms: {} }; A.schedule = null; save("ark_box_v1", []); render(A.view); return; }
  });
  document.addEventListener("change", function (ev) {
    var t = ev.target; if (!t) return;
    if (t.matches && t.matches("[data-ark-box]")) { var n = t.getAttribute("data-ark-box"); if (t.checked) { if (A.box.indexOf(n) < 0) A.box.push(n); } else A.box = A.box.filter(function (x) { return x !== n; }); save("ark_box_v1", A.box); if (A.view === "riic" || A.view === "calc") { A.calcRooms = {}; A.calcCleared = false; calcRecommend(); render(A.view); } return; }
    if (t.matches && t.matches("[data-ark-file]")) {
      var kind = t.getAttribute("data-ark-file"); var f = t.files && t.files[0]; if (!f) return;
      var rd = new FileReader(); rd.onload = function () {
        try {
          if (kind === "box") {
          var j = JSON.parse(rd.result);
          var raw = Array.isArray(j) ? j : (j.chars || j.operators || j.owned || j.names || []);
          var idToName = {}; OPS.forEach(function (o) { if (o.id) idToName[o.id] = o.name; });
          var picks = [];
          raw.forEach(function (x) {
            if (typeof x === "string") { if (BY[x]) picks.push(x); return; }
            if (!x || x.own === false) return;
            var nm = x.name || idToName[x.id] || idToName[x.charId] || "";
            if (nm && BY[nm]) picks.push(nm);
          });
          A.box = picks.filter(function (n, i) { return picks.indexOf(n) === i; });
          save("ark_box_v1", A.box);
          if (A.view === "riic" || A.view === "calc") { A.calcRooms = {}; A.calcCleared = false; calcRecommend(); }
        }
          else if (kind === "manual") { var j2 = JSON.parse(rd.result); if (j2 && j2.rooms) { A.manual = j2; save("ark_manual_v1", A.manual); } }
          else if (kind === "gacha") { var j3 = JSON.parse(rd.result); A.gachaFile = f.name; A.gacha = parseGacha(j3); }
        } catch (e) { showToast("文件解析失败：请检查 JSON 格式"); }
        render(A.view);
      }; rd.readAsText(f, "utf-8"); return;
    }
    if (t.matches && t.matches("[data-ark-manual]")) { var p = String(t.getAttribute("data-ark-manual")).split("|"); setManual(p[0], p[1], t.value); return; }
    if (t.matches && t.matches("[data-ark-voice-op]")) {
      A.voiceOp = t.value || "阿米娅"; A.voiceError = "";
      var va = document.getElementById("ark-voice-audio"); if (va) { try { va.pause(); va.removeAttribute("src"); va.load(); } catch (e) {} }
      if (A.view === "voice") render("voice");
      return;
    }
    if (t.matches && t.matches("[data-ark-fun-prof]")) { A.funProf = t.value; render(A.view); return; }
    if (t.matches && t.matches("[data-ark-fun-bond-type]")) { A.funBondType = t.value; render(A.view); return; }
    if (t.matches && t.matches("[data-ark-pack-scope]")) { A.packScope = t.value === "all" ? "all" : "active"; render("mat"); return; }
    if (t.matches && t.matches("[data-ark-select]")) {
      var k = t.getAttribute("data-ark-select");
      if (k === "layout") { A.layout = t.value; save("ark_layout_v1", A.layout); A.schedule = null; }
      else if (k === "shifts") { A.shifts = Number(t.value) || 1; save("ark_shifts_v1", A.shifts); showToast("导出班次已设为 " + A.shifts + " 班"); }
      else if (k.indexOf("level:") === 0) { A.levels[k.slice(6)] = Number(t.value); save("ark_levels_v1", A.levels); }
      render(A.view); return;
    }
    if (t.matches && t.matches("[data-ark-cost-op]")) { A.costOp = t.value; render(A.view); return; }

    if (t.matches && t.matches("[data-ark-skill-q]")) { clearTimeout(A.skillT); var skq = t.value; A.skillT = setTimeout(function () { A.skillQ = skq; A.skillLimit = 40; render("charskills"); }, 220); return; }
    if (t.matches && t.matches("[data-ark-items-q]")) { clearTimeout(A.itemsT); var iqv = t.value; A.itemsT = setTimeout(function () { A.itemsQ = iqv; A.itemsLimit = 80; render("items"); }, 220); return; }
    if (t.matches && t.matches("[data-ark-medal-q]")) { clearTimeout(A.medalT); var mq = t.value; A.medalT = setTimeout(function () { A.medalQ = mq; render("medals"); }, 220); return; }
    if (t.matches && t.matches("[data-ark-arc-q]")) { clearTimeout(A.arcT); var aq = t.value; A.arcT = setTimeout(function () { A.arcQ = aq; A.arcLimit = 48; render("story"); }, 220); return; }
    if (t.matches && t.matches("[data-ark-skin-q]")) { clearTimeout(A.skinT); var sq = t.value; A.skinT = setTimeout(function () { A.skinQ = sq; A.skinLimit = 60; render("skins"); }, 220); return; }
    if (t.matches && t.matches("[data-ark-ency-level]")) { A.encyLevel = t.value || "all"; A.encyLimit = 60; render("encyclopedia"); return; }
    if (t.matches && t.matches("[data-ark-ency-q]")) { clearTimeout(arkEncyTimer); var eq = t.value; arkEncyTimer = setTimeout(function () { A.encyQ = eq; A.encyLimit = 60; render("encyclopedia"); }, 220); return; }
    if (t.matches && t.matches("[data-ark-gallery-group]")) { A.galleryGroup = t.value || "all"; A.galleryLimit = 48; render("gallery"); return; }
    if (t.matches && t.matches("[data-ark-gallery-q]")) { clearTimeout(A.galleryT); var gq = t.value; A.galleryT = setTimeout(function () { A.galleryQ = gq; A.galleryLimit = 48; render("gallery"); }, 220); return; }
    if (t.matches && t.matches("[data-ark-mat-item]")) { A.matItem = t.value; render(A.view); return; }
    if (t.matches && t.matches("[data-ark-mat-cost-op]")) { A.matCostOp = t.value; render(A.view); return; }
    if (t.matches && t.matches("[data-ark-mat-cost-kind]")) { A.matCostKind = t.value; render(A.view); return; }
    if (t.matches && t.matches("[data-ark-mat-cost-star]")) { A.matCostStar = t.value; render(A.view); return; }
    if (t.matches && t.matches("[data-ark-cost-target]")) { A.costTarget = t.value; render(A.view); return; }
    if (t.matches && t.matches("[data-ark-cost-skill]")) { A.costSkill = t.value; render(A.view); return; }
    if (t.matches && t.matches("[data-ark-stock]")) { A.stock[t.getAttribute("data-ark-stock")] = Math.max(0, Number(t.value) || 0); save("ark_stock_v1", A.stock); render(A.view); return; }
    if (t.matches && t.matches("[data-ark-mastery-rar]")) { A.masteryRar = t.value || "all"; A.masteryOp = ""; A.masterySkill = 0; render(A.view); return; }
    if (t.matches && t.matches("[data-ark-mastery-prof]")) { A.masteryProf = t.value || "all"; A.masteryOp = ""; A.masterySkill = 0; render(A.view); return; }
    if (t.matches && t.matches("[data-ark-mastery-op]")) { A.masteryOp = t.value; A.masterySkill = 0; render(A.view); return; }
    if (t.matches && t.matches("[data-ark-mastery-skill]")) { A.masterySkill = t.value; render(A.view); return; }
    if (t.matches && t.matches("[data-ark-mastery-target]")) { A.masteryTarget = t.value; render(A.view); return; }
    if (t.matches && t.matches("[data-ark-mastery-bonus]")) { A.masteryBonus = Number(t.value) || 0; render(A.view); return; }
    if (t.matches && t.matches("[data-ark-wiki]")) { var wk = t.getAttribute("data-ark-wiki"); if (wk === "rar") A.wikiRar = t.value; if (wk === "cls") A.wikiCls = t.value; if (wk === "room") A.wikiRoom = t.value; if (wk === "tag") A.wikiTag = t.value; if (wk === "unlock") A.wikiUnlock = t.value; render(A.view); return; }
    if (t.matches && t.matches("[data-ark-recruit-tag]")) { var tg = t.getAttribute("data-ark-recruit-tag"); A.recruitSel = A.recruitSel || []; if (t.checked) { if (A.recruitSel.indexOf(tg) < 0) A.recruitSel.push(tg); } else A.recruitSel = A.recruitSel.filter(function (x) { return x !== tg; }); render(A.view); return; }
  });
  document.addEventListener("input", function (ev) {
    var t = ev.target; if (!t) return;
    if (t.matches && t.matches("[data-ark-video-q]")) { clearTimeout(A.arkVideoT); var vq = t.value; A.arkVideoT = setTimeout(function () { arkVideoQ = vq; arkVideoLimit = 36; render("video"); }, 220); return; }
    if (t.matches && t.matches("[data-ark-pack-search]")) { clearTimeout(A.packT); var pq = t.value; A.packT = setTimeout(function () { A.packQ = pq; render("mat"); }, 220); return; }
    if (t.matches && t.matches("[data-ark-mat-q]")) { clearTimeout(A.matT); A.matT = setTimeout(function () { A.matQ = t.value; render("mat"); }, 250); return; }
    if (t.matches && t.matches("[data-pull-vg]")) {
      var pv = String(t.getAttribute("data-pull-vg") || "").split("|"); var rows = pullVersionState();
      rows.forEach(function (x) { if (x.key === pv[0]) { x[pv[1]] = Number(t.value) || 0; } });
      pullVersionSave(rows);
      var vbox = document.getElementById("ark-version-gain-result"); if (vbox) vbox.innerHTML = pullVersionResultHTML(rows);
      return;
    }
    if (t.matches && t.matches("[data-ark-pull]")) {
      var k = t.getAttribute("data-ark-pull"); A.pull[k] = t.value;
      var vals = {}; $$("[data-ark-pull]").forEach(function (inp) { vals[inp.getAttribute("data-ark-pull")] = inp.value; });
      var box = document.getElementById("ark-pull-result"); if (box) box.innerHTML = pullResultHTML(vals);
      return;
    }
    if (t.matches && t.matches("[data-ark-fun-search]")) { clearTimeout(A.funT); var fv = t.value; A.funT = setTimeout(function () { A.funQ = fv; render(A.view); }, 220); return; }
    if (t.matches && t.matches("[data-ark-riic-search]")) { A.riicSearch = t.value; var qv = t.value.trim().toLowerCase(); document.querySelectorAll(".riic-base-room").forEach(function (c) { var hit = !qv || (c.textContent || "").toLowerCase().indexOf(qv) >= 0; c.style.opacity = hit ? "1" : ".2"; }); return; }
    if (t.matches && t.matches("[data-ark-pick-search]")) { A.pickQ = t.value; var picker = document.querySelector(".ark-picker-list"); if (picker) { clearTimeout(A.pickT); A.pickT = setTimeout(function () { render("calc"); }, 220); } return; }
    if (t.matches && t.matches("[data-ark-wiki-q]")) { clearTimeout(A.wikiT); A.wikiT = setTimeout(function () { A.wikiQ = t.value; render("wiki"); }, 250); return; }
    if (t.matches && t.matches("[data-ark-box-filter]")) {
      var q = t.value.trim().toLowerCase(); var grid = document.getElementById("ark-box-grid"); if (!grid) return;
      var bs = boxSet(); var list = OPS.filter(function (o) { return !q || (o.name + " " + o.profession + " " + o.rarity).toLowerCase().indexOf(q) >= 0; }).slice(0, 120);
      grid.innerHTML = list.map(function (o) { return '<label class="ark-box-item"><input type="checkbox" data-ark-box="' + esc(o.name) + '"' + (bs[o.name] ? " checked" : "") + '> ' + esc(o.name) + ' <em>' + o.rarity + '★ ' + esc(o.profession) + '</em></label>'; }).join("");
    }
  });
  function setManual(key, shift, val) { A.manual.rooms = A.manual.rooms || {}; A.manual.rooms[key] = A.manual.rooms[key] || {}; A.manual.rooms[key][shift] = String(val || "").split(/[、,，;；\s]+/).map(function (x) { return x.trim(); }).filter(Boolean); }
  function collectManual() {
    $$("[data-ark-manual]").forEach(function (inp) { var p = String(inp.getAttribute("data-ark-manual")).split("|"); setManual(p[0], p[1], inp.value); });
  }
  load();
  ensure();
  window.__ARK_APP__ = { show: function (view) { if (view) A.view = view; showAll(); }, hide: hideAll, render: render, state: A };
  (function () {
    if (window.__ARK_OP_TIP_BOUND__) return; window.__ARK_OP_TIP_BOUND__ = true;
    function tipEl() { var t = document.getElementById("ark-op-tip"); if (!t) { t = document.createElement("div"); t.id = "ark-op-tip"; t.className = "ark-op-tip"; t.hidden = true; document.body.appendChild(t); } return t; }
    function showTip(name, x, y) {
      var o = BY[name]; if (!o) return; var t = tipEl();
      var bs = (o.base || []).map(function (b) { return '<div class="ark-op-tip-skill"><b>' + esc(b.name || "基建技能") + '</b> <span>' + esc(b.room || "") + (b.unlock ? ' · ' + esc(b.unlock) : "") + '</span><p>' + esc(b.desc || "") + '</p></div>'; }).join("");
      if (!bs) bs = '<div class="ark-op-tip-skill"><span>暂无基建技能数据</span></div>';
      t.innerHTML = '<div class="ark-op-tip-head"><b>' + esc(o.name) + '</b><span>' + (o.rarity || "") + '★ ' + esc(o.profession || "") + '</span></div>' + bs;
      t.hidden = false;
      var w = 300, vw = window.innerWidth || 1200, vh = window.innerHeight || 800;
      var left = Math.min(vw - w - 10, Math.max(8, x + 14)), top = y + 14;
      var h = t.offsetHeight || 120; if (top + h > vh - 8) top = Math.max(8, y - h - 12);
      t.style.left = left + "px"; t.style.top = top + "px";
    }
    document.addEventListener("mouseover", function (e) { var el = e.target.closest && e.target.closest("[data-ark-op-tip]"); if (el) showTip(el.getAttribute("data-ark-op-tip"), e.clientX, e.clientY); });
    document.addEventListener("mousemove", function (e) { var el = e.target.closest && e.target.closest("[data-ark-op-tip]"); if (el) showTip(el.getAttribute("data-ark-op-tip"), e.clientX, e.clientY); else { var t = document.getElementById("ark-op-tip"); if (t) t.hidden = true; } });
    document.addEventListener("mouseout", function (e) { var el = e.target.closest && e.target.closest("[data-ark-op-tip]"); if (el) { var t = document.getElementById("ark-op-tip"); if (t) t.hidden = true; } });
    document.addEventListener("focusin", function (e) { var el = e.target.closest && e.target.closest("[data-ark-op-tip]"); if (el) { var r = el.getBoundingClientRect(); showTip(el.getAttribute("data-ark-op-tip"), r.left, r.bottom); } });
    document.addEventListener("focusout", function (e) { var el = e.target.closest && e.target.closest("[data-ark-op-tip]"); if (el) { var t = document.getElementById("ark-op-tip"); if (t) t.hidden = true; } });
  })();
  window.__ARK_READY__ = true;
})();
