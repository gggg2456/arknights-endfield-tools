import crypto from "node:crypto";
import fs from "node:fs";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const GAMES = [
  { key: "endfield", mid: "1265652806" },
  { key: "arknights", mid: "161775300" }
];
const PV_RE = /PV|宣传|概念CG|版本|定档|活动|先导|预告|特别节目/i;
async function get(url, cookie, ref) {
  const r = await fetch(url, { headers: { "User-Agent": UA, Referer: ref || "https://www.bilibili.com/", Accept: "application/json, text/plain, */*", ...(cookie ? { Cookie: cookie } : {}) } });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return await r.json();
}
async function getCookie() {
  try {
    const r = await fetch("https://www.bilibili.com/", { headers: { "User-Agent": UA } });
    const arr = typeof r.headers.getSetCookie === "function" ? r.headers.getSetCookie() : String(r.headers.get("set-cookie") || "").split(/,(?=\s*[A-Za-z_]+=)/);
    const jar = {};
    arr.forEach(x => { const m = /^([^=]+)=([^;]+)/.exec(String(x).trim()); if (m) jar[m[1]] = m[2]; });
    return Object.keys(jar).map(k => k + "=" + jar[k]).join("; ");
  } catch { return ""; }
}
async function wbi(cookie) {
  const j = await get("https://api.bilibili.com/x/web-interface/nav", cookie, "https://www.bilibili.com/");
  const wi = (j.data || {}).wbi_img || {};
  const img = String(wi.img_url || "").split("/").pop().split(".")[0];
  const sub = String(wi.sub_url || "").split("/").pop().split(".")[0];
  return img && sub ? { img, sub } : null;
}
const TABLE = [46,47,18,2,53,8,23,32,15,50,10,31,58,3,45,35,27,43,5,49,33,9,42,19,29,28,14,39,12,38,41,13,37,48,7,16,24,55,40,61,26,17,0,1,60,51,30,4,22,25,54,21,56,59,6,63,57,62,11,36,20,34,44,52];
function mixin(img, sub) { const raw = img + sub; return TABLE.map(i => raw[i] || "").join("").slice(0, 32); }
function sign(params, key) {
  const p = { ...params, wts: Math.floor(Date.now() / 1000) };
  const q = Object.keys(p).sort().map(k => encodeURIComponent(k) + "=" + encodeURIComponent(String(p[k]).replace(/[!'()*]/g, ""))).join("&");
  return q + "&w_rid=" + crypto.createHash("md5").update(q + key).digest("hex");
}
async function latest(g, cookie, wk) {
  const out = [];
  if (wk) {
    try {
      const q = sign({ mid: g.mid, ps: 30, pn: 1, order: "pubdate", platform: "web", web_location: 1550101 }, mixin(wk.img, wk.sub));
      const j = await get("https://api.bilibili.com/x/space/wbi/arc/search?" + q, cookie, "https://space.bilibili.com/" + g.mid + "/video");
      ((j.data || {}).list || {}).vlist?.forEach(v => out.push({ bvid: v.bvid, title: v.title || "", desc: v.description || "", pic: v.pic || "", pubdate: Number(v.created || v.pubdate || 0) }));
    } catch (e) {}
  }
  try {
    const j = await get("https://api.bilibili.com/x/polymer/web-dynamic/v1/feed/space?host_mid=" + g.mid, cookie, "https://space.bilibili.com/" + g.mid + "/dynamic");
    ((j.data || {}).items || []).forEach(it => { const a = (((it.modules || {}).module_dynamic || {}).major || {}).archive; if (a && a.bvid) out.push({ bvid: a.bvid, title: a.title || "", desc: a.desc || "", pic: a.cover || "", pubdate: Number(a.pubdate || 0) }); });
  } catch (e) {}
  const seen = new Set(); const uniq = [];
  for (const x of out) { if (!x.bvid || seen.has(x.bvid)) continue; seen.add(x.bvid); uniq.push(x); }
  uniq.sort((a, b) => (b.pubdate || 0) - (a.pubdate || 0));
  let pick = uniq.find(x => PV_RE.test(x.title)) || uniq[0];
  if (!pick) return null;
  try {
    const v = await get("https://api.bilibili.com/x/web-interface/view?bvid=" + pick.bvid, cookie, "https://www.bilibili.com/video/" + pick.bvid + "/");
    if (v && v.data) pick = { ...pick, title: v.data.title || pick.title, desc: (v.data.desc || pick.desc || "").slice(0, 200), pic: v.data.pic || pick.pic, pubdate: Number(v.data.pubdate || pick.pubdate) };
  } catch (e) {}
  pick.pic = String(pick.pic || "").replace(/^http:\/\//, "https://");
  return { ...pick, url: "https://www.bilibili.com/video/" + pick.bvid + "/" };
}
const cookie = await getCookie();
let wk = null; try { wk = await wbi(cookie); } catch (e) {}
const pv = {};
// 保留上一次成功的条目，单个游戏抓取失败时不被覆盖掉
try {
  const oldText = fs.readFileSync("pv-data.js", "utf8");
  const m = oldText.match(/window\.__EF_PV_DATA__\s*=\s*(\{[\s\S]*\});?\s*$/);
  if (m) { const old = JSON.parse(m[1]); if (old && old.pv) Object.keys(old.pv).forEach(k => { pv[k] = old.pv[k]; }); }
} catch (e) {}
for (const g of GAMES) {
  try { const v = await latest(g, cookie, wk); if (v) pv[g.key] = v; } catch (e) { console.error(g.key, e.message); }
}
if (!Object.keys(pv).length) { console.error("no pv fetched"); process.exit(1); }
// download covers
for (const k of Object.keys(pv)) {
  try {
    const r = await fetch(pv[k].pic, { headers: { "User-Agent": UA, Referer: "https://www.bilibili.com/" } });
    if (r.ok) { fs.mkdirSync("images/pv", { recursive: true }); fs.writeFileSync("images/pv/" + k + ".jpg", Buffer.from(await r.arrayBuffer())); pv[k].pic = "images/pv/" + k + ".jpg"; }
  } catch (e) {}
}
const out = { updated: new Date().toISOString(), pv };
fs.writeFileSync("pv-data.js", "window.__EF_PV_DATA__ = " + JSON.stringify(out) + ";\n");
console.log(JSON.stringify(out));
