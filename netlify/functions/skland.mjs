// Netlify Functions v2 入口：普通接口复用 server/skland-core.mjs；
// 扫码流程使用 Netlify Blobs 持久化中间会话，并拆成短请求：
// create -> check(1 次上游) -> exchange(3 次) -> box/fetch(2 次)，避免单请求超时与跨实例丢内存。
import crypto from "node:crypto";
import { createSklandCore } from "../../server/skland-core.mjs";
import { createClient, STORAGE_CREDENTIAL_KEY, STORAGE_OAUTH_TOKEN_KEY, STORAGE_DID_KEY, STORAGE_USER_ID_KEY } from "skland-kit";
import { getStore } from "@netlify/blobs";
// deploy-trigger: gacha+ark-info+endfield-sanity

const store = getStore({ name: "skland", consistency: "strong" });
const authStore = getStore({ name: "site-auth", consistency: "strong" });
const TTL = 10 * 60 * 1000;
const REMEMBER_TTL = 30 * 24 * 3600 * 1000;
const core = createSklandCore({ statelessQr: true, onSession: async (s) => ({ rememberToken: await makeRemember(s) }) });
const QR_PATHS = ["/api/skland/qr/create", "/api/skland/qr/check", "/api/skland/auth/exchange", "/api/skland/box/fetch", "/api/skland/clear", "/api/skland/session/restore", "/api/skland/session/forget", "/api/skland/gacha", "/api/skland/ark-info", "/api/skland/ark-token", "/api/skland/ark-garrison", "/api/skland/endfield-war-echoes", "/api/skland/cloud-get", "/api/skland/cloud-save"];
const REMEMBER_RE = /^[0-9a-f-]{20,60}$/i;
async function makeRemember(s) {
  if (!s || !s.cred || !s.token) return "";
  const token = crypto.randomUUID();
  await store.setJSON("remember:" + token, { cred: s.cred, token: s.token, did: s.did || "", userId: s.userId || "", hytoken: s.hytoken || "", createdAt: Date.now(), lastUsedAt: Date.now() });
  return token;
}
async function getRemember(token) {
  if (!REMEMBER_RE.test(token || "")) return null;
  try {
    const v = await store.get("remember:" + token, { type: "json" });
    if (!v || !v.cred || !v.token) return null;
    if (Date.now() - (v.lastUsedAt || v.createdAt || 0) > REMEMBER_TTL) { await store.delete("remember:" + token); return null; }
    return v;
  } catch { return null; }
}

async function siteAccountByToken(tok) {
  if (!tok) return null;
  try {
    const sess = await authStore.get("sess:" + String(tok), { type: "json" });
    if (!sess || !sess.email || (sess.exp && sess.exp < Date.now())) return null;
    const ukey = "user:" + crypto.createHash("sha256").update(String(sess.email).trim().toLowerCase()).digest("hex");
    const u = await authStore.get(ukey, { type: "json" });
    if (!u) return null;
    return { email: String(sess.email).trim().toLowerCase(), nick: u.nick || "" };
  } catch (e) { return null; }
}
function cloudSklandKey(email) { return "sklandcloud:" + crypto.createHash("sha256").update(String(email)).digest("hex"); }

function allowOrigin(origin) {
  if (origin === "https://gggg2456.github.io" || origin === "https://gilded-vacherin-d51c84.netlify.app" || origin === "https://endfield-comps-17.netlify.app" || origin === "https://arknights-endfield-tools-9wlz.netlify.app" || origin === "https://resilient-kangaroo-7e467d.netlify.app" || origin === "https://arknights-endfield-tools-i26e.netlify.app" || origin === "https://arknights-endfield-tools-epos.netlify.app" || origin === "https://arknights-endfield-tools-n1kb.netlify.app" || origin === "https://arknights-endfield-tools-gb7r.netlify.app" || origin === "https://endfield-comps-17.netlify.app") return origin;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin;
  return "";
}
function json(status, obj, origin, extra) {
  const h = { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": allowOrigin(origin), "Access-Control-Allow-Headers": "Content-Type, Accept, X-Session-Id", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Max-Age": "600", ...(extra || {}) };
  if (!h["Access-Control-Allow-Origin"]) delete h["Access-Control-Allow-Origin"];
  return new Response(JSON.stringify(obj), { status, headers: h });
}
function mapStatus(err) {
  const c = err && typeof err === "object" && "cause" in err ? err.cause : null;
  if (!c || typeof c !== "object") return null;
  const st = Number(c.status);
  if (st === 100) return "pending";
  if (st === 101) return "scanned";
  if (st === 102) return "expired";
  return null;
}
async function readBody(request) {
  try { const t = await request.text(); return t ? JSON.parse(t) : {}; } catch { return null; }
}
function sidOf(request) {
  const sid = (request.headers.get("x-session-id") || "").trim();
  return /^[A-Za-z0-9_-]{8,100}$/.test(sid) ? sid : "";
}
async function getJSON(key) {
  try {
    const v = await store.get(key, { type: "json" });
    if (!v) return null;
    if (v.createdAt && Date.now() - v.createdAt > TTL) { try { await store.delete(key); } catch {} return null; }
    return v;
  } catch { return null; }
}
async function del(key) { try { await store.delete(key); } catch {} }


async function gachaFetchJson(url, opts) {
  const r = await fetch(url, { ...(opts || {}), headers: { "User-Agent": "Skland/1.32.1 (com.hypergryph.skland; build:103201004; Android 33; ) Okhttp/4.11.0", "Accept-Encoding": "gzip", "Connection": "close", ...(opts && opts.headers ? opts.headers : {}) } });
  const txt = await r.text();
  let j = null; try { j = JSON.parse(txt); } catch {}
  return { status: r.status, json: j || {}, headers: r.headers };
}
async function hypergryphWebToken(sklandToken) {
  const r = await gachaFetchJson("https://as.hypergryph.com/user/oauth2/v2/grant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ appCode: "be36d44aa36bfb5b", token: sklandToken, type: 1 }) });
  return r.json && r.json.data && r.json.data.token ? r.json.data.token : "";
}
async function roleTokenByUid(uid, webToken) {
  const r = await gachaFetchJson("https://binding-api-account-prod.hypergryph.com/account/binding/v1/u8_token_by_uid", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: String(uid), token: webToken }) });
  return r.json && r.json.data && r.json.data.token ? r.json.data.token : "";
}
function summarizeGacha(records) {
  const list = records.slice().sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
  const pools = {}, sixPools = {};
  let six = 0, five = 0, lastSixIndex = -1;
  const history = [];
  list.forEach(function (r, i) {
    const rarity = Number(r.rarity) || 0;
    if (rarity >= 6) { six++; sixPools[r.poolName || "未知卡池"] = (sixPools[r.poolName || "未知卡池"] || 0) + 1; }
    if (rarity === 5) five++;
    pools[r.poolName || "未知卡池"] = (pools[r.poolName || "未知卡池"] || 0) + 1;
    const sinceSix = i - lastSixIndex;
    let gap = null;
    if (rarity >= 6) { gap = sinceSix; lastSixIndex = i; }
    history.push({ name: r.name || "", rarity: rarity, poolName: r.poolName || "未知卡池", ts: r.ts || 0, game: r.game || "", kind: r.kind || "", charId: r.charId || "", poolId: r.poolId || "", isNew: !!r.isNew, pullIndex: i + 1, gap: gap, sinceSix: sinceSix });
  });
  const total = list.length;
  const pity = total ? (lastSixIndex < 0 ? total : total - 1 - lastSixIndex) : 0;
  return { total: total, six: six, five: five, rate: total ? Number((six / total * 100).toFixed(2)) : 0, avg: six ? Number((total / six).toFixed(1)) : null, pity: pity, pools: pools, sixPools: sixPools, history: history.reverse() };
}
async function fetchArknightsGacha(webToken, uid) {
  const roleToken = await roleTokenByUid(uid, webToken);
  if (!roleToken) return null;
  const login = await gachaFetchJson("https://ak.hypergryph.com/user/api/role/login", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ token: roleToken }) });
  let cookie = ""; try { const sc = login.headers.getSetCookie ? login.headers.getSetCookie() : [login.headers.get("set-cookie") || ""]; for (const c of sc) { const m = /ak-user-center=([^;]+)/.exec(c || ""); if (m) cookie = "ak-user-center=" + m[1]; } } catch {}
  if (!cookie) return null;
  const headers = { "X-Account-Token": webToken, "X-Role-Token": roleToken, "Cookie": cookie, "Accept": "application/json" };
  const cateRes = await gachaFetchJson("https://ak.hypergryph.com/user/api/inquiry/gacha/cate?uid=" + encodeURIComponent(uid), { headers });
  const cates = (cateRes.json && cateRes.json.data) || [];
  const records = [];
  for (const cate of cates) {
    let gachaTs = "", pos = "";
    for (let page = 0; page < 30; page++) {
      let url = "https://ak.hypergryph.com/user/api/inquiry/gacha/history?uid=" + encodeURIComponent(uid) + "&category=" + encodeURIComponent(cate.id || "") + "&size=100";
      if (gachaTs && pos !== "") url += "&gachaTs=" + encodeURIComponent(gachaTs) + "&pos=" + encodeURIComponent(pos);
      const r = await gachaFetchJson(url, { headers });
      const data = (r.json && r.json.data) || {}; const list = Array.isArray(data.list) ? data.list : [];
      list.forEach(function (x) { var rawR = Number(x.rarity) || 0; var rar = (rawR >= 2 && rawR <= 5) ? rawR + 1 : rawR; records.push({ name: x.charName || x.charId || "", rarity: rar, rawRarity: rawR, poolName: x.poolName || cate.name || "", ts: Math.floor(Number(x.gachaTs) / 1000) || 0, game: "arknights", charId: x.charId || "", poolId: cate.id || "", isNew: !!(x.isNew || x.isUp) }); });
      if (!data.hasMore || !list.length) break;
      const last = list[list.length - 1]; gachaTs = String(last.gachaTs || ""); pos = String(last.pos !== undefined ? last.pos : "");
      if (!gachaTs) break;
    }
  }
  return records;
}
async function fetchEndfieldGacha(webToken, roleId, serverId) {
  const roleToken = await roleTokenByUid(roleId, webToken);
  if (!roleToken) return null;
  const records = [];
  const base = "https://ef-webview.hypergryph.com";
  const qBase = "lang=zh-cn&token=" + encodeURIComponent(roleToken) + "&server_id=" + encodeURIComponent(serverId);
  function pushRecord(x, kind, fallbackPool) {
    if (!x || typeof x !== "object") return;
    if (x.kind && x.kind !== "draw") return;
    const nm = kind === "weapon" ? (x.weaponName || x.nameText || x.weaponId || "") : (x.charName || x.nameText || x.charId || "");
    if (!nm) return;
    const ts = Math.floor(Number(x.gachaTs) / 1000) || 0;
    records.push({ name: nm, rarity: Number(x.rarity) || 0, poolName: x.poolName || fallbackPool || (kind === "weapon" ? "武器池" : "角色池"), ts: ts, game: "endfield", kind: kind, charId: kind === "weapon" ? (x.weaponId || "") : (x.charId || ""), poolId: x.poolId || "", isNew: !!x.isNew });
  }
  // 角色池：元数据 + 联合池 + 固定基础池
  const charTypes = new Set(["E_CharacterGachaPoolType_Special", "E_CharacterGachaPoolType_Rerun", "E_CharacterGachaPoolType_Standard", "E_CharacterGachaPoolType_Beginner"]);
  try { const meta = await gachaFetchJson(base + "/api/record/char/meta?" + qBase); const tabs = (meta.json && meta.json.data && meta.json.data.tabs) || []; tabs.forEach(function (t) { if (t && t.poolType) charTypes.add(String(t.poolType)); }); } catch (e) {}
  try { const pools = await gachaFetchJson(base + "/api/record/char/pool?" + qBase); const arr = (pools.json && pools.json.data) || []; if (Array.isArray(arr) && arr.length) charTypes.add("E_CharacterGachaPoolType_Joint"); } catch (e) {}
  for (const type of charTypes) {
    await fetchEndfieldCharPages(base + "/api/record/char?" + qBase + "&pool_type=" + encodeURIComponent(type), pushRecord, records);
  }
  // 武器池：先取池列表（含已下线），逐池拉取
  try {
    const pools = await gachaFetchJson(base + "/api/record/weapon/pool?" + qBase);
    const arr = (pools.json && pools.json.data) || [];
    if (Array.isArray(arr)) {
      for (const p of arr.slice(0, 30)) {
        if (!p || !p.poolId) continue;
        await fetchEndfieldWeaponPages(base + "/api/record/weapon?" + qBase + "&pool_id=" + encodeURIComponent(p.poolId), p.poolName || "武器池", pushRecord, records);
      }
    }
  } catch (e) {}
  return records;
}
async function fetchEndfieldCharPages(urlBase, pushRecord, records) {
  let seq = "";
  for (let page = 0; page < 20; page++) {
    const url = urlBase + (seq ? "&seq_id=" + encodeURIComponent(seq) : "");
    const r = await gachaFetchJson(url); const j = r.json || {};
    if (j.code && j.code !== 0) break;
    const data = j.data || {}; const list = Array.isArray(data.list) ? data.list : [];
    for (const x of list) pushRecord(x, "char", "");
    if (!data.hasMore || !list.length) break;
    const last = list[list.length - 1]; seq = String(last.seqId || "");
    if (!seq) break;
  }
}
async function fetchEndfieldWeaponPages(urlBase, poolName, pushRecord, records) {
  let seq = "";
  for (let page = 0; page < 20; page++) {
    const url = urlBase + (seq ? "&seq_id=" + encodeURIComponent(seq) : "");
    const r = await gachaFetchJson(url); const j = r.json || {};
    if (j.code && j.code !== 0) break;
    const data = j.data || {}; const list = Array.isArray(data.list) ? data.list : [];
    for (const x of list) pushRecord(x, "weapon", poolName);
    if (!data.hasMore || !list.length) break;
    const last = list[list.length - 1]; seq = String(last.seqId || "");
    if (!seq) break;
  }
}
async function skSignedGet(rem, path, queryObj) {
  const query = new URLSearchParams(queryObj || {}).toString();
  const timestamp = String(Math.floor(Date.now() / 1000));
  const cred = String(rem.cred || "");
  if (!cred) throw new Error("缺少森空岛凭证，请重新同步");
  const refresh = await fetch("https://zonai.skland.com/web/v1/auth/refresh", { headers: { cred, platform: "3", vname: "1.0.0", timestamp } });
  const rj = await refresh.json().catch(function () { return {}; });
  const apiToken = rj && rj.data && rj.data.token ? String(rj.data.token) : "";
  if (!apiToken) throw new Error("登录状态已失效，请重新同步森空岛");
  const hdr = { platform: "3", timestamp, dId: "", vName: "1.0.0" };
  const raw = path + query + timestamp + JSON.stringify(hdr);
  const hmac = crypto.createHmac("sha256", apiToken).update(raw).digest("hex");
  const sign = crypto.createHash("md5").update(hmac).digest("hex");
  const headers = { "Accept": "application/json", "platform": "3", "timestamp": timestamp, "vName": "1.0.0", "sign": sign, "cred": cred };
  const r = await fetch("https://zonai.skland.com" + path + (query ? "?" + query : ""), { headers });
  const j = await r.json().catch(function () { return {}; });
  return j;
}
function decodeB64Json(s) {
  try { return JSON.parse(Buffer.from(String(s || ""), "base64").toString("utf8")); } catch (e) { return null; }
}
function arkRolesFromBinding(binding) {
  const out = [], seen = new Set();
  const walk = (x) => {
    if (!x || typeof x !== "object") return;
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (/^\d{1,24}$/.test(String(x.uid || "")) && (x.nickName || x.nickname || x.name || x.channelName || x.roleName)) {
      const uid = String(x.uid);
      if (!seen.has(uid)) { seen.add(uid); out.push({ uid, name: x.nickName || x.nickname || x.name || x.roleName || "", channel: x.channelName || "", isDefault: !!x.isDefault }); }
    }
    Object.values(x).forEach(walk);
  };
  walk(binding);
  return out;
}
async function garrisonPayload(rem, body) {
  const seasonId = String(body.seasonId || "act3autochess");
  let uid = String(body.uid || "").trim();
  let name = "";
  let roles = [];
  const binding = await skSignedGet(rem, "/api/v1/game/player/binding", {});
  if (binding.code !== 0) throw new Error("binding " + (binding.message || binding.code));
  roles = arkRolesFromBinding((binding.data || {}).list || binding.data || {});
  if (uid) { const hit = roles.find(function (r) { return r.uid === uid; }); if (hit) name = hit.name; }
  else if (roles.length) { const pick = roles.find(function (r) { return r.isDefault; }) || roles[0]; uid = pick.uid; name = pick.name; }
  if (!uid) throw new Error("NO_ARK_ROLE");
  const careerRaw = await skSignedGet(rem, "/api/ms/game/arknights/garrison/info", { uid, activityId: seasonId });
  if (careerRaw.code !== 0) throw new Error("career " + (careerRaw.message || careerRaw.code));
  let careerData = careerRaw.data || {};
  if (typeof careerData.content === "string") { const decoded = decodeB64Json(careerData.content); if (decoded) careerData = decoded; }
  const career = careerData.career || careerData;
  const history = (careerData && careerData.history && typeof careerData.history === "object") ? careerData.history : {};
  let records = Array.isArray(history.records) ? history.records.slice() : [];
  if (!records.length) {
    try {
      const histRaw = await skSignedGet(rem, "/api/v1/game/garrison/guide/history-log", { uid, seasonId });
      if (histRaw && histRaw.code === 0) records = ((histRaw.data || {}).records || []).slice();
    } catch (e) {}
  }
  records = records.filter(function (r) { return r && (!r.activityId || String(r.activityId) === seasonId); });
  return { ok: true, uid, name, roles, seasonId, career, records };
}
function endfieldRolesFromBinding(binding) {
  const out = [], seen = new Set();
  const add = (x, parent) => {
    if (!x || typeof x !== "object" || !x.roleId) return;
    const roleId = String(x.roleId), serverId = String(x.serverId || x.channelMasterId || (parent && parent.channelMasterId) || "");
    const key = roleId + "|" + serverId;
    if (!seen.has(key)) {
      seen.add(key);
      out.push({ roleId, serverId, uid: String((parent && (parent.uid || parent.userId)) || x.uid || x.userId || roleId), name: x.nickname || x.roleName || x.name || x.nickName || (parent && (parent.nickname || parent.nickName)) || "", isDefault: !!x.isDefault });
    }
  };
  const walk = (x, parent) => {
    if (!x || typeof x !== "object") return;
    if (Array.isArray(x)) { x.forEach(function (v) { walk(v, parent); }); return; }
    if (Array.isArray(x.roles) && x.roles.some(function (r) { return r && r.roleId; })) { x.roles.forEach(function (r) { add(r, x); }); }
    if (x.roleId) add(x, parent);
    Object.values(x).forEach(function (v) { if (v && typeof v === "object") walk(v, x); });
  };
  walk(binding, null);
  return out;
}
async function enrichWarTeamNames(rem, role, warEchoes) {
  try {
    const client = createClient({ timeout: 30000 });
    const items = [{ key: STORAGE_CREDENTIAL_KEY, value: rem.cred }, { key: STORAGE_OAUTH_TOKEN_KEY, value: rem.token }, { key: STORAGE_DID_KEY, value: rem.did || "" }];
    if (rem.userId) items.push({ key: STORAGE_USER_ID_KEY, value: rem.userId });
    await client.storage.setItems(items);
    const payload = await core.fetchPayload(client, { roleId: role.roleId, serverId: role.serverId, name: role.name || "", isDefault: true });
    const map = {};
    (payload.operatorDetails || []).forEach(function (op) { if (op && op.charId) map[String(op.charId)] = { name: op.name || "", weapon: op.weapon || "" }; });
    (warEchoes.seasons || []).forEach(function (se) { (se.weeks || []).forEach(function (wk) { (wk.dungeonGroups || []).forEach(function (g) { ["normalDungeon", "hardDungeon", "cruelDungeon"].forEach(function (dk) { const d = g && g[dk]; const chars = d && d.bestRecord && d.bestRecord.chars; if (Array.isArray(chars)) chars.forEach(function (c) { if (!c || !c.charId) return; const m = map[String(c.charId)]; if (!m) return; if (m.name) c.name = m.name; if (!c.weapon && m.weapon) c.weapon = m.weapon; }); }); }); }); });
  } catch (e) {}
  return warEchoes;
}
async function endfieldWarPayload(rem, body) {
  const binding = await skSignedGet(rem, "/api/v1/game/player/binding", {});
  if (binding.code !== 0) throw new Error("binding " + (binding.message || binding.code));
  const roles = endfieldRolesFromBinding((binding.data || {}).list || binding.data || {});
  if (!roles.length) throw new Error("NO_ENDFIELD_ROLE");
  let role = null;
  if (body.roleId) role = roles.find(function (r) { return r.roleId === String(body.roleId) && (!body.serverId || r.serverId === String(body.serverId)); });
  if (!role) role = roles.find(function (r) { return r.isDefault; }) || roles[0];
  const userId = String(rem.userId || body.userId || "");
  const q = { roleId: role.roleId, serverId: role.serverId };
  if (userId) q.userId = userId;
  // 先取战争回响专用接口（含全部赛季、轮换、关卡组与最佳记录）
  // userId 是可选的 otherUid，若拿到的 userId 不准确会失败：先用 roleId/serverId 试，失败再带 userId
  let warErr = "";
  try {
    const qs = [{ roleId: role.roleId, serverId: role.serverId }];
    if (userId) qs.push({ roleId: role.roleId, serverId: role.serverId, userId: userId });
    if (role.uid && role.uid !== userId) qs.push({ roleId: role.roleId, serverId: role.serverId, userId: role.uid });
    qs.push({ roleId: role.roleId, serverId: role.serverId, uid: role.uid || userId });
    for (const qq of qs) {
      const raw = await skSignedGet(rem, "/api/v1/game/endfield/card/war-echoes", qq);
      if (raw && raw.code === 0) {
        const warEchoes = (raw.data || {}).warEchoes || (raw.data || {});
        if (warEchoes && Array.isArray(warEchoes.seasons) && warEchoes.seasons.length) {
          await enrichWarTeamNames(rem, role, warEchoes);
          return { ok: true, role, roles, userId, warEchoes, source: "war-echoes" };
        }
        warErr = "empty seasons";
      } else if (raw) warErr = String(raw.message || raw.code || "error");
    }
  } catch (e) { warErr = String(e && e.message || e); }
  // 回退：从角色卡 detail 的 warEchoes 摘要读取
  try {
    const client = createClient({ timeout: 30000 });
    const items = [{ key: STORAGE_CREDENTIAL_KEY, value: rem.cred }, { key: STORAGE_OAUTH_TOKEN_KEY, value: rem.token }, { key: STORAGE_DID_KEY, value: rem.did || "" }];
    if (rem.userId) items.push({ key: STORAGE_USER_ID_KEY, value: rem.userId });
    await client.storage.setItems(items);
    const payload = await core.fetchPayload(client, { roleId: role.roleId, serverId: role.serverId, name: (role && role.name) || "", isDefault: true });
    const warEchoes = (payload && payload.fields && payload.fields.warEchoes) || (payload && payload.warEchoes) || {};
    return { ok: true, role, roles, userId, warEchoes, source: "detail", warError: warErr };
  } catch (e) { throw e; }
}
async function handleQr(request, url, path, origin) {
  if (request.method === "OPTIONS") {
    const h = { "Access-Control-Allow-Origin": allowOrigin(origin), "Access-Control-Allow-Headers": "Content-Type, Accept, X-Session-Id", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Max-Age": "600" };
    if (!h["Access-Control-Allow-Origin"]) delete h["Access-Control-Allow-Origin"];
    return new Response(null, { status: 204, headers: h });
  }
  const sid = sidOf(request);
  if (!sid) return json(400, { error: "缺少会话标识" }, origin);
  const store_ = { store, get: getJSON, set: (k, v) => store.setJSON(k, v), del };
  if (path === "/api/skland/qr/create" && request.method === "POST") {
    try {
      const client = createClient({ timeout: 30000 });
      const data = await client.collections.hypergryph.generateScanLoginUrl();
      const ticket = data.scanId || data.scan_id || data.ticket;
      const qrUrl = data.scanUrl || data.scan_url || data.qrUrl || data.url;
      if (!ticket || !qrUrl) return json(502, { error: "扫码接口返回异常" }, origin);
      const device = (await client.storage.getItem(STORAGE_DID_KEY)) || "skland-kit";
      await store_.set("scan:" + sid + ":" + ticket, { ticket, device, createdAt: Date.now() });
      return json(200, { ticket, qrUrl, device }, origin);
    } catch { return json(502, { error: "扫码上游不可用，请稍后重试" }, origin); }
  }
  if (path === "/api/skland/qr/check" && request.method === "GET") {
    const ticket = url.searchParams.get("ticket") || "";
    const scan = await store_.get("scan:" + sid + ":" + ticket);
    if (!scan) return json(404, { error: "会话不存在或已过期" }, origin);
    try {
      const client = createClient({ timeout: 30000 });
      await client.storage.setItems([{ key: STORAGE_DID_KEY, value: scan.device }]);
      const st = await client.collections.hypergryph.getScanStatus(ticket);
      const raw = String(st?.scanStatus ?? st?.status ?? "").toLowerCase();
      const scanCode = st?.scanCode || st?.scan_code || "";
      let status = "pending";
      if (scanCode) status = "confirmed";
      else if (raw.includes("scan")) status = "scanned";
      else if (raw.includes("expire")) status = "expired";
      else if (raw.includes("cancel")) status = "canceled";
      else if (raw.includes("fail") || raw.includes("error")) status = "failed";
      if (scanCode) await store_.set("scan:" + sid + ":" + ticket, { ...scan, scanCode });
      return json(200, { status }, origin);
    } catch (e) {
      const m = mapStatus(e);
      if (m) return json(200, { status: m }, origin);
      return json(502, { error: "扫码状态查询失败，请刷新重试" }, origin);
    }
  }
  if (path === "/api/skland/auth/exchange" && request.method === "POST") {
    const body = await readBody(request);
    if (body === null) return json(400, { error: "请求体不是合法 JSON" }, origin);
    const ticket = String(body.ticket || "");
    const scan = await store_.get("scan:" + sid + ":" + ticket);
    if (!scan) return json(404, { error: "会话不存在或已过期" }, origin);
    if (!scan.scanCode) return json(409, { error: "请等待扫码确认后再继续" }, origin);
    try {
      const client = createClient({ timeout: 30000 });
      await client.storage.setItems([{ key: STORAGE_DID_KEY, value: scan.device }]);
      const oauth = await client.collections.hypergryph.getOAuthTokenByScanCode(scan.scanCode);
      const grant = await client.collections.hypergryph.grantAuthorizeCode(oauth);
      const auth = await client.signIn(grant.code);
      const cred = await client.storage.getItem(STORAGE_CREDENTIAL_KEY);
      const token = await client.storage.getItem(STORAGE_OAUTH_TOKEN_KEY);
      const did = (await client.storage.getItem(STORAGE_DID_KEY)) || scan.device;
      const userId = auth?.userId || (await client.storage.getItem(STORAGE_USER_ID_KEY)) || "";
      const hytoken = typeof oauth === "string" ? oauth : String((oauth && (oauth.token || oauth.oauthToken || (oauth.data && oauth.data.token))) || "");
      if (!cred || !token) return json(502, { error: "换取会话失败，请刷新二维码重试" }, origin);
      const sessionId = crypto.randomUUID();
      await store_.set("sess:" + sid + ":" + sessionId, { cred, token, did, userId, hytoken, createdAt: Date.now() });
      await store_.del("scan:" + sid + ":" + ticket);
      const rememberToken = await makeRemember({ cred, token, did, userId, hytoken });
      return json(200, { ok: true, sessionId, rememberToken }, origin);
    } catch { return json(502, { error: "换取会话失败，请刷新二维码重试" }, origin); }
  }
  if (path === "/api/skland/box/fetch" && request.method === "POST") {
    const body = await readBody(request);
    if (body === null) return json(400, { error: "请求体不是合法 JSON" }, origin);
    const sessionId = String(body.sessionId || "");
    const sess = await store_.get("sess:" + sid + ":" + sessionId);
    if (!sess) return json(404, { error: "会话不存在或已过期，请重新扫码" }, origin);
    try {
      const client = createClient({ timeout: 30000 });
      const items = [
        { key: STORAGE_CREDENTIAL_KEY, value: sess.cred },
        { key: STORAGE_OAUTH_TOKEN_KEY, value: sess.token },
        { key: STORAGE_DID_KEY, value: sess.did },
      ];
      if (sess.userId) items.push({ key: STORAGE_USER_ID_KEY, value: sess.userId });
      await client.storage.setItems(items);
      const payload = await core.fetchPayload(client);
      if (!payload.characters.length) return json(404, { error: "该账号终末地角色未返回干员列表" }, origin);
      await store_.del("sess:" + sid + ":" + sessionId);
      return json(200, { ...payload, sessionId }, origin);
    } catch (e) {
      const stage = (e && e.qrStage) || "处理角色数据";
      let detail = "";
      try { const c = e && e.cause; if (c) detail = String(c.msg || c.message || (c.code !== undefined ? ("code " + c.code) : "")).replace(/[A-Za-z0-9+/=_-]{24,}/g, "").slice(0, 40); } catch {}
      return json(502, { error: "获取账号信息失败（" + stage + (detail ? "：" + detail : "") + "），请刷新二维码重试" }, origin);
    }
  }
  if (path === "/api/skland/ark-token" && request.method === "POST") {
    const body = await readBody(request);
    if (body === null) return json(400, { error: "请求体不是合法 JSON" }, origin);
    let raw = String(body.cred || "").trim();
    if (!raw) return json(400, { error: "缺少凭证代码" }, origin);
    try { if (raw.startsWith("{")) { const j = JSON.parse(raw); raw = String(j?.data?.content || j?.content || "").trim(); } } catch (e) {}
    if (raw.length >= 2 && ((raw[0] === '"' && raw.endsWith('"')) || (raw[0] === "'" && raw.endsWith("'")))) raw = raw.slice(1, -1).trim();
    if (!raw) return json(400, { error: "缺少凭证代码" }, origin);
    const parts = raw.split(",");
    try {
      const client = createClient({ timeout: 30000 });
      let userId = "";
      if (parts.length === 2 && parts[0].trim() && parts[1].trim()) {
        await client.storage.setItems([{ key: STORAGE_CREDENTIAL_KEY, value: parts[0].trim() }, { key: STORAGE_OAUTH_TOKEN_KEY, value: parts[1].trim() }]);
      } else {
        const grant = await client.collections.hypergryph.grantAuthorizeCode(raw);
        const auth = await client.signIn(grant.code);
        userId = (auth && auth.userId) || "";
      }
      const binding = await client.collections.player.getBinding();
      const bsrc = (binding && typeof binding === "object") ? (binding.list ? binding : (binding.data ? binding.data : binding)) : {};
      const roles = arkRolesFromBinding(bsrc);
      if (!roles.length) return json(404, { error: "该森空岛账号未绑定明日方舟角色" }, origin);
      const role = roles.find(function (r) { return r.isDefault; }) || roles[0];
      const cred = await client.storage.getItem(STORAGE_CREDENTIAL_KEY) || parts[0] || "";
      const token = await client.storage.getItem(STORAGE_OAUTH_TOKEN_KEY) || parts[1] || "";
      const did = (await client.storage.getItem(STORAGE_DID_KEY)) || "";
      const uid = userId || (await client.storage.getItem(STORAGE_USER_ID_KEY)) || "";
      if (!cred || !token) return json(502, { error: "换取会话失败，请重新获取凭证" }, origin);
      const rem = await makeRemember({ cred, token, did, userId: uid });
      return json(200, { ok: true, sessionId: crypto.randomUUID(), rememberToken: rem, account: { nickname: role.name || "", uid: role.uid || "", server: role.channel || "" }, arknightsRoles: roles, fields: {} }, origin);
    } catch (e) { return json(502, { error: "获取明日方舟森空岛信息失败，请检查凭证是否有效" }, origin); }
  }
  if (path === "/api/skland/gacha" && request.method === "POST") {
    const body = await readBody(request);
    if (body === null) return json(400, { error: "请求体不是合法 JSON" }, origin);
    const remTok = String(body.token || "");
    const rem = await getRemember(remTok);
    if (!rem) return json(401, { error: "请先登录账户", code: "LOGIN_REQUIRED" }, origin);
    const game = String(body.game || "endfield") === "arknights" ? "arknights" : "endfield";
    try {
      const client = createClient({ timeout: 30000 });
      await client.storage.setItems([
        { key: STORAGE_CREDENTIAL_KEY, value: rem.cred },
        { key: STORAGE_OAUTH_TOKEN_KEY, value: rem.token },
        { key: STORAGE_DID_KEY, value: rem.did || "" },
        ...(rem.userId ? [{ key: STORAGE_USER_ID_KEY, value: rem.userId }] : [])
      ]);
      const hyt = String(rem.hytoken || "");
      const webToken = await hypergryphWebToken(hyt || rem.token);
      if (!webToken) return json(502, { error: hyt ? "通行证令牌换取失败，请重新扫码同步森空岛" : "抽卡分析需要扫码登录森空岛（当前凭证导入不含通行证令牌），请重新扫码同步", code: "GACHA_TOKEN_FAILED" }, origin);
      let records = null; var profile = { name: "", uid: "", server: "" };
      if (game === "arknights") {
        let role = null;
        try {
          const binding = await client.collections.player.getBinding();
          const bsrc = (binding && typeof binding === "object") ? (binding.list ? binding : (binding.data ? binding.data : binding)) : {};
          const roles = arkRolesFromBinding(bsrc);
          role = roles.find(function (r) { return r.isDefault; }) || roles[0] || null;
        } catch (e) { role = null; }
        if (!role) return json(404, { error: "该账号未绑定明日方舟角色", code: "NO_ROLE" }, origin);
        profile = { name: role.name || "", uid: role.uid || "", server: role.channel || "" };
        records = await fetchArknightsGacha(webToken, role.uid);
      } else {
        const payload = await core.fetchPayload(client);
        const role = payload.selectedRole || (payload.roles || [])[0];
        if (!role) return json(404, { error: "该账号未绑定终末地角色", code: "NO_ROLE" }, origin);
        profile = { name: role.name || role.nickname || "", uid: role.roleId || "", server: role.serverName || role.serverId || "" };
        records = await fetchEndfieldGacha(webToken, (role.uid || role.roleId), role.serverId);
      }
      if (!records) return json(502, { error: "通行证角色令牌获取失败，请重新扫码同步森空岛", code: "GACHA_FETCH_FAILED" }, origin);
      const summary = summarizeGacha(records);
      return json(200, { ok: true, game: game, profile: profile, summary: summary, recordCount: records.length }, origin);
    } catch (e) { return json(502, { error: "拉取抽卡记录失败：" + String((e && e.message) || e || "").slice(0, 90), code: "GACHA_FAILED" }, origin); }
  }
  if (path === "/api/skland/ark-garrison" && request.method === "POST") {
    const body = await readBody(request);
    if (body === null) return json(400, { error: "请求体不是合法 JSON" }, origin);
    const rem = await getRemember(String(body.token || ""));
    if (!rem) return json(401, { error: "请先登录账户", code: "LOGIN_REQUIRED" }, origin);
    try {
      const payload = await garrisonPayload(rem, body);
      return json(200, payload, origin);
    } catch (e) {
      const msg = String(e && e.message || "");
      if (msg === "NO_ARK_ROLE") return json(404, { error: "该森空岛账号未绑定明日方舟角色", code: "NO_ROLE" }, origin);
      return json(502, { error: "获取卫戍协议数据失败：" + msg.slice(0, 80) }, origin);
    }
  }
  if (path === "/api/skland/endfield-war-echoes" && request.method === "POST") {
    const body = await readBody(request);
    if (body === null) return json(400, { error: "请求体不是合法 JSON" }, origin);
    const rem = await getRemember(String(body.token || ""));
    if (!rem) return json(401, { error: "请先登录账户", code: "LOGIN_REQUIRED" }, origin);
    try {
      return json(200, await endfieldWarPayload(rem, body), origin);
    } catch (e) {
      const msg = String(e && e.message || "");
      if (msg === "NO_ENDFIELD_ROLE") return json(404, { error: "该森空岛账号未绑定终末地角色", code: "NO_ROLE" }, origin);
      return json(502, { error: "获取战争回响数据失败：" + msg.slice(0, 80) }, origin);
    }
  }
  if (path === "/api/skland/ark-info" && request.method === "POST") {
    const body = await readBody(request);
    if (body === null) return json(400, { error: "请求体不是合法 JSON" }, origin);
    const rem = await getRemember(String(body.token || ""));
    if (!rem) return json(401, { error: "请先登录账户", code: "LOGIN_REQUIRED" }, origin);
    try {
      const client = createClient({ timeout: 30000 });
      await client.storage.setItems([{ key: STORAGE_CREDENTIAL_KEY, value: rem.cred }, { key: STORAGE_OAUTH_TOKEN_KEY, value: rem.token }, { key: STORAGE_DID_KEY, value: rem.did || "" }, ...(rem.userId ? [{ key: STORAGE_USER_ID_KEY, value: rem.userId }] : [])]);
      let role = null;
      try {
        const binding = await client.collections.player.getBinding();
        const bsrc = (binding && typeof binding === "object") ? (binding.list ? binding : (binding.data ? binding.data : binding)) : {};
        const roles = arkRolesFromBinding(bsrc);
        role = (body.uid && roles.find(function (r) { return String(r.uid) === String(body.uid); })) || roles.find(function (r) { return r.isDefault; }) || roles[0] || null;
      } catch (e) { role = null; }
      if (!role) return json(404, { error: "该账号未绑定明日方舟角色", code: "NO_ROLE" }, origin);
      const info = await client.collections.player.getInfo({ uid: role.uid });
      const st = info.status || {}; const ap = st.ap || {}; const b = info.building || {};
      const roomsOf = (arr) => Array.isArray(arr) ? arr.map(function (r) { return { level: r.level, chars: (r.chars || []).map(function (c) { return c.name || c.charId || ""; }), speed: r.speed, comfort: r.comfort, formulaId: r.formulaId, state: r.state }; }) : [];
      return json(200, { ok: true, game: "arknights", summary: {
        name: st.name || role.name || "", level: st.level, ap: { current: ap.current, max: ap.max, completeRecoveryTime: ap.completeRecoveryTime, lastApAddTime: ap.lastApAddTime },
        charsCount: Array.isArray(info.chars) ? info.chars.length : null,
        building: { control: roomsOf(b.control ? [b.control] : [])[0] || null, powers: roomsOf(b.powers), manufactures: roomsOf(b.manufactures), tradings: roomsOf(b.tradings), dormitories: roomsOf(b.dormitories), hire: b.hire ? { level: b.hire.level, state: b.hire.state, refreshCount: b.hire.refreshCount, completeWorkTime: b.hire.completeWorkTime } : null, training: b.training ? { level: b.training.level, state: b.training.state, remainSecs: b.training.remainSecs, remainPoint: b.training.remainPoint, trainee: b.training.trainee ? { name: b.training.trainee.name || "", targetSkill: b.training.trainee.targetSkill } : null, trainer: b.training.trainer ? { name: b.training.trainer.name || "" } : null } : null, meeting: b.meeting ? { level: b.meeting.level } : null, labor: b.labor || null, tiredChars: Array.isArray(b.tiredChars) ? b.tiredChars.length : null, furniture: b.furniture || null },
        operators: (Array.isArray(info.chars) ? info.chars : []).map(function (c) { var ci = (info.charInfoMap || {})[c.charId] || {}; var pr = (c.potentialRank != null) ? c.potentialRank : c.potential; return { charId: c.charId, name: ci.name || c.charId || "", rarity: Number(ci.rarity || 0) + 1, level: c.level, elite: c.evolvePhase, potentialRank: pr == null ? null : Number(pr), potential: pr == null ? null : Number(pr), mainSkillLvl: c.mainSkillLvl, skills: (c.skills || []).map(function (sk) { return { id: sk.id, sp: sk.specializeLevel }; }), equip: (c.equip || []).map(function (eq) { return { id: eq.id, level: eq.level }; }) }; }).filter(function (o) { return o.name; }),
        routines: info.routine || null, recruit: Array.isArray(info.recruit) ? info.recruit.map(function (r) { return { startTs: r.startTs, finishTs: r.finishTs, state: r.state }; }) : [],
        campaign: info.campaign ? { reward: info.campaign.reward || null } : null,
        tower: info.tower ? { reward: info.tower.reward || null } : null,
        currentTs: info.currentTs || null
      } }, origin);
    } catch (e) { return json(502, { error: "获取明日方舟森空岛信息失败，请稍后重试" }, origin); }
  }
  if (path === "/api/skland/cloud-get" && request.method === "POST") {
    const b0 = await request.json().catch(() => ({}));
    const acc = await siteAccountByToken(b0.siteToken || (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, ""));
    if (!acc) return json(401, { error: "请先登录站内账号，才能读取云端森空岛同步信息" }, origin);
    let rec = null; try { rec = await store.get(cloudSklandKey(acc.email), { type: "json" }); } catch {}
    const games = (rec && rec.games) || {};
    const data = (rec && rec.data) || null;
    return json(200, { ok: true, games, data, updatedAt: (rec && rec.updatedAt) || 0, account: { email: acc.email, nick: acc.nick } }, origin);
  }
  if (path === "/api/skland/cloud-save" && request.method === "POST") {
    const b0 = await request.json().catch(() => ({}));
    const acc = await siteAccountByToken(b0.siteToken || (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, ""));
    if (!acc) return json(401, { error: "请先登录站内账号，才能保存云端森空岛同步信息" }, origin);
    const games = {};
    let rec = null; try { rec = await store.get(cloudSklandKey(acc.email), { type: "json" }); } catch {}
    if (rec && rec.games) Object.assign(games, rec.games);
    let data = (rec && rec.data) || null;
    let changed = false;
    if (b0.data && typeof b0.data === "object") { data = b0.data; changed = true; }
    const g = String(b0.game || "").trim();
    if (b0.rememberToken && (g === "endfield" || g === "arknights")) {
      const rem = await getRemember(String(b0.rememberToken));
      if (!rem) return json(400, { error: "森空岛同步凭证已失效，请重新同步" }, origin);
      games[g] = { rememberToken: String(b0.rememberToken), updatedAt: Date.now() }; changed = true;
    } else if (g === "both" && b0.tokens && typeof b0.tokens === "object") {
      for (const k of ["endfield", "arknights"]) {
        if (b0.tokens[k]) { const rem = await getRemember(String(b0.tokens[k])); if (rem) { games[k] = { rememberToken: String(b0.tokens[k]), updatedAt: Date.now() }; changed = true; } }
      }
    } else if (!changed) {
      return json(400, { error: "缺少同步信息" }, origin);
    }
    await store.setJSON(cloudSklandKey(acc.email), { email: acc.email, games, data, updatedAt: Date.now() });
    return json(200, { ok: true, games, data, updatedAt: Date.now() }, origin);
  }
  if (path === "/api/skland/session/restore" && request.method === "POST") {
    const body = await readBody(request);
    if (body === null) return json(400, { error: "请求体不是合法 JSON" }, origin);
    const token = String(body.token || "");
    const rem = await getRemember(token);
    if (!rem) return json(404, { error: "登录信息已失效，请重新同步", code: "REMEMBER_EXPIRED" }, origin);
    try {
      const client = createClient({ timeout: 30000 });
      await client.storage.setItems([
        { key: STORAGE_CREDENTIAL_KEY, value: rem.cred },
        { key: STORAGE_OAUTH_TOKEN_KEY, value: rem.token },
        { key: STORAGE_DID_KEY, value: rem.did || "" },
        ...(rem.userId ? [{ key: STORAGE_USER_ID_KEY, value: rem.userId }] : [])
      ]);
      const game = String(body.game || "").toLowerCase();
      let payload = null;
      if (game === "arknights") {
        let roles = [];
        try {
          const binding = await client.collections.player.getBinding();
          const bsrc = (binding && typeof binding === "object") ? (binding.list ? binding : (binding.data ? binding.data : binding)) : {};
          roles = arkRolesFromBinding(bsrc);
        } catch (e) { roles = []; }
        if (!roles.length) {
          try { await client.refresh(); } catch (e2) {}
          try {
            const binding2 = await client.collections.player.getBinding();
            const bsrc2 = (binding2 && typeof binding2 === "object") ? (binding2.list ? binding2 : (binding2.data ? binding2.data : binding2)) : {};
            roles = arkRolesFromBinding(bsrc2);
          } catch (e3) { roles = []; }
        }
        if (!roles.length) return json(404, { error: "该森空岛账号未绑定明日方舟角色", code: "NO_ARK_ROLE" }, origin);
        const role = roles.find(function (r) { return r.isDefault; }) || roles[0];
        let nm = role.name || "";
        try { const info = await client.collections.player.getInfo({ uid: role.uid }); if (info && info.status && info.status.name) nm = info.status.name; } catch (e) {}
        payload = { account: { nickname: nm, uid: role.uid, server: role.channel || "" }, arknightsRoles: roles, fields: {}, characters: [], weapons: [], operatorDetails: [] };
      } else {
        try { payload = await core.fetchPayload(client); } catch (e) {
          try {
            await client.refresh();
            payload = await core.fetchPayload(client);
          } catch (e2) { return json(502, { error: "自动恢复登录失败，请重新同步", code: "REMEMBER_FAILED" }, origin); }
        }
      }
      const cred = await client.storage.getItem(STORAGE_CREDENTIAL_KEY) || rem.cred;
      const newToken = await client.storage.getItem(STORAGE_OAUTH_TOKEN_KEY) || rem.token;
      const did = (await client.storage.getItem(STORAGE_DID_KEY)) || rem.did || "";
      await store.setJSON("remember:" + token, { ...rem, cred, token: newToken, did, lastUsedAt: Date.now() });
      return json(200, { ...payload, sessionId: crypto.randomUUID(), rememberToken: token }, origin);
    } catch { return json(502, { error: "自动恢复登录失败，请重新同步" }, origin); }
  }
  if (path === "/api/skland/session/forget" && request.method === "POST") {
    const body = await readBody(request) || {};
    const token = String(body.token || "");
    if (REMEMBER_RE.test(token)) await store.del("remember:" + token);
    return json(200, { ok: true }, origin);
  }
  if (path === "/api/skland/clear" && request.method === "POST") {
    try {
      const body = await readBody(request) || {};
      if (body.sessionId) await store_.del("sess:" + sid + ":" + String(body.sessionId));
      if (body.ticket) await store_.del("scan:" + sid + ":" + String(body.ticket));
      if (body.rememberToken && REMEMBER_RE.test(String(body.rememberToken))) await store_.del("remember:" + String(body.rememberToken));
    } catch {}
    return json(200, { ok: true }, origin);
  }
  return json(404, { error: "not found" }, origin);
}

export default async function handler(request, context) {
  const origin = request.headers.get("origin") || "";
  try {
    const url = new URL(request.url);
    if (QR_PATHS.includes(url.pathname)) return await handleQr(request, url, url.pathname, origin);
    return await core.handleWeb(request);
  } catch (e) {
    return json(502, { error: "代理暂时不可用" }, origin);
  }
}

export const config = { path: ["/api/skland/*", "/health"] };
