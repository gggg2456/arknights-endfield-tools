import crypto from "node:crypto";

const GAMES = [
  { key: "endfield", mid: "1265652806", name: "明日方舟终末地" },
  { key: "arknights", mid: "161775300", name: "明日方舟" }
];
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
let cache = { ts: 0, data: null };
const PV_RE = /PV|宣传|概念CG|版本|定档|活动|先导|预告|特别节目/i;

function cors(origin) {
  const allowed = ["https://arknights-endfield-tools-n1kb.netlify.app", "https://arknights-endfield-tools-gb7r.netlify.app", "https://arknights-endfield-tools-8cqd.netlify.app", "https://arknights-endfield-tools-epos.netlify.app", "https://arknights-endfield-tools-i26e.netlify.app", "https://resilient-kangaroo-7e467d.netlify.app", "https://gggg2456.github.io", "https://arknights-endfield-tools-9wlz.netlify.app", "https://endfield-comps-17.netlify.app"];
  let ok = allowed.includes(origin) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin || "");
  return ok ? origin : allowed[0];
}
async function biliGet(url, cookie, ref) {
  const r = await fetch(url, { headers: { "User-Agent": UA, "Referer": ref || "https://www.bilibili.com/", "Accept": "application/json, text/plain, */*", ...(cookie ? { Cookie: cookie } : {}) } });
  if (!r.ok) throw new Error("B站接口 " + r.status);
  return await r.json();
}
async function biliCookie() {
  try {
    const r = await fetch("https://www.bilibili.com/", { headers: { "User-Agent": UA } });
    const raw = typeof r.headers.getSetCookie === "function" ? r.headers.getSetCookie() : String(r.headers.get("set-cookie") || "").split(/,(?=\s*[A-Za-z_]+=)/);
    const jar = {};
    raw.forEach(x => { const m = /^([^=]+)=([^;]+)/.exec(String(x).trim()); if (m) jar[m[1]] = m[2]; });
    return Object.keys(jar).map(k => k + "=" + jar[k]).join("; ");
  } catch (e) { return ""; }
}
async function wbiKeys(cookie) {
  const j = await biliGet("https://api.bilibili.com/x/web-interface/nav", cookie, "https://www.bilibili.com/");
  const wi = (j.data || {}).wbi_img || {};
  const img = String(wi.img_url || "").split("/").pop().split(".")[0];
  const sub = String(wi.sub_url || "").split("/").pop().split(".")[0];
  return img && sub ? { img, sub } : null;
}
function mixinKey(img, sub) {
  const table = [46,47,18,2,53,8,23,32,15,50,10,31,58,3,45,35,27,43,5,49,33,9,42,19,29,28,14,39,12,38,41,13,37,48,7,16,24,55,40,61,26,17,0,1,60,51,30,4,22,25,54,21,56,59,6,63,57,62,11,36,20,34,44,52];
  const raw = img + sub; return table.map(i => raw[i] || "").join("").slice(0, 32);
}
function wbiSign(params, key) {
  const p = { ...params, wts: Math.floor(Date.now() / 1000) };
  const q = Object.keys(p).sort().map(k => encodeURIComponent(k) + "=" + encodeURIComponent(String(p[k]).replace(/[!'()*]/g, ""))).join("&");
  return q + "&w_rid=" + crypto.createHash("md5").update(q + key).digest("hex");
}
async function latestVideos(mid, cookie, wbi) {
  const out = [];
  const now = Math.floor(Date.now() / 1000); const from = now - 365 * 24 * 3600;
  // 1) WBI 投稿列表
  if (wbi) {
    try {
      const key = mixinKey(wbi.img, wbi.sub);
      const q = wbiSign({ mid, ps: 30, pn: 1, order: "pubdate", platform: "web", web_location: 1550101 }, key);
      const j = await biliGet("https://api.bilibili.com/x/space/wbi/arc/search?" + q, cookie, "https://space.bilibili.com/" + mid + "/video");
      const vl = (((j.data || {}).list) || {}).vlist || [];
      vl.forEach(v => { if (v && v.bvid) out.push({ bvid: v.bvid, title: v.title || "", desc: v.description || "", pic: v.pic || "", pubdate: Number(v.created || v.pubdate || 0), owner: v.author || "", source: "space" }); });
    } catch (e) {}
  }
  // 2) 动态流（部分账号可用）
  try {
    const j = await biliGet("https://api.bilibili.com/x/polymer/web-dynamic/v1/feed/space?host_mid=" + mid, cookie, "https://space.bilibili.com/" + mid + "/dynamic");
    const items = (j.data || {}).items || [];
    items.forEach(it => {
      const m = it.modules || {}; const a = ((m.module_dynamic || {}).major || {}).archive;
      if (a && a.bvid) out.push({ bvid: a.bvid, title: a.title || "", desc: a.desc || "", pic: a.cover || "", pubdate: Number(a.pubdate || 0), owner: "官方", source: "dynamic" });
    });
  } catch (e) {}
  // 去重
  const seen = new Set(); const uniq = [];
  for (const x of out) { if (!x.bvid || seen.has(x.bvid)) continue; seen.add(x.bvid); uniq.push(x); }
  uniq.sort((a, b) => (b.pubdate || 0) - (a.pubdate || 0));
  let pick = uniq.find(x => PV_RE.test(x.title) && x.bvid);
  if (!pick && uniq.length) pick = uniq[0];
  if (!pick) return null;
  // 用 view 接口取准确标题/封面
  try {
    const v = await biliGet("https://api.bilibili.com/x/web-interface/view?bvid=" + pick.bvid, cookie, "https://www.bilibili.com/video/" + pick.bvid + "/");
    if (v && v.data) pick = { ...pick, title: v.data.title || pick.title, desc: v.data.desc || pick.desc, pic: v.data.pic || pick.pic, pubdate: Number(v.data.pubdate || pick.pubdate), owner: (v.data.owner || {}).name || pick.owner };
  } catch (e) {}
  if (pick.pic && pick.pic.startsWith("//")) pick.pic = "https:" + pick.pic;
  pick.pic = String(pick.pic || "").replace(/^http:\/\//, "https://");
  return pick;
}
export default async function handler(request) {
  const origin = request.headers.get("origin") || "*";
  const headers = { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": cors(origin), "Access-Control-Allow-Methods": "GET, OPTIONS", "Cache-Control": "no-store" };
  if (request.method === "OPTIONS") return new Response("", { status: 204, headers });
  try {
    const u = new URL(request.url);
    if (u.searchParams.get("refresh") === "1") cache.ts = 0;
    if (cache.data && Date.now() - cache.ts < 5 * 60 * 1000) return new Response(JSON.stringify({ ok: true, ...cache.data, cached: true }), { status: 200, headers });
    const cookie = await biliCookie();
    let wbi = null; try { wbi = await wbiKeys(cookie); } catch (e) {}
    const pv = {};
    await Promise.all(GAMES.map(async g => {
      try { const v = await latestVideos(g.mid, cookie, wbi); if (v) pv[g.key] = { ...v, name: g.name, url: "https://www.bilibili.com/video/" + v.bvid + "/" }; } catch (e) {}
    }));
    if (Object.keys(pv).length) {
      cache = { ts: Date.now(), data: { pv, updated: new Date().toISOString(), source: "bilibili" } };
      return new Response(JSON.stringify({ ok: true, ...cache.data }), { status: 200, headers });
    }
    // B 站接口在 Netlify 出口可能被限流：回退到 GitHub Actions 每 30 分钟更新的 pv-data.js 快照
    try {
      const rr = await fetch("https://raw.githubusercontent.com/gggg2456/arknights-endfield-tools/main/pv-data.js?t=" + Date.now(), { headers: { "User-Agent": UA, "Cache-Control": "no-cache" } });
      if (rr.ok) {
        const text = await rr.text();
        const m = text.match(/window\.__EF_PV_DATA__\s*=\s*(\{[\s\S]*\});?\s*$/);
        if (m) {
          const snap = JSON.parse(m[1]);
          if (snap && snap.pv && Object.keys(snap.pv).length) {
            cache = { ts: Date.now(), data: { pv: snap.pv, updated: snap.updated || new Date().toISOString(), source: "github-pv-data" } };
            return new Response(JSON.stringify({ ok: true, ...cache.data }), { status: 200, headers });
          }
        }
      }
    } catch (e2) {}
    return new Response(JSON.stringify({ ok: false, error: "暂时无法从B站获取最新PV" }), { status: 200, headers });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: String(e && e.message || e) }), { status: 200, headers });
  }
}
export const config = { path: ["/api/pv"] };
