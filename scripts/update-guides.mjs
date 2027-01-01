#!/usr/bin/env node
// 全网搜索终末地攻略视频（不限定单个 UP），按热度排序，失败保留旧数据
import fs from "node:fs";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const OUT = "guides.json";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (s) => String(s || "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
const QUERIES = {
  defense: ["终末地 预警终端 攻略", "终末地 据点防守 摆完挂机", "终末地 塔防 干员介入 自动防御", "终末地 预警终端 全难度"],
  zip: ["终末地 滑索 摆放 攻略", "终末地 滑索 全图 收菜", "终末地 滑索 送货 点位", "终末地 滑索 好看 毕业"],
  activity: ["终末地 醚质 全收集", "终末地 宝箱 全收集 攻略", "终末地 活动 攻略", "终末地 地图 收集 攻略"]
};
const UA_COOKIE = async () => {
  try {
    const r = await fetch("https://www.bilibili.com/", { headers: { "User-Agent": UA } });
    const arr = typeof r.headers.getSetCookie === "function" ? r.headers.getSetCookie() : String(r.headers.get("set-cookie") || "").split(/,(?=\s*[A-Za-z_]+=)/);
    const jar = {};
    arr.forEach((x) => { const m = /^([^=]+)=([^;]+)/.exec(String(x).trim()); if (m) jar[m[1]] = m[2]; });
    return Object.keys(jar).map((k) => k + "=" + jar[k]).join("; ");
  } catch { return ""; }
};
const cookie = await UA_COOKIE();
async function get(url, ref) {
  await sleep(450);
  const r = await fetch(url, { headers: { "User-Agent": UA, Referer: ref || "https://www.bilibili.com/", Accept: "application/json, text/plain, */*", ...(cookie ? { Cookie: cookie } : {}) } });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { throw new Error("HTTP " + r.status + " non-json"); }
  if (j.code !== 0) throw new Error("code " + j.code + " " + (j.message || ""));
  return j;
}
function modeOf(text) {
  const t = text;
  if (/自动防御|摆完挂机|挂机/.test(t) && !/干员介入/.test(t)) return "auto";
  if (/干员介入/.test(t)) return "intervene";
  return "all";
}
function areaOf(text) {
  for (const a of ["四号谷地", "武陵", "应龙关", "北部禁区", "水坝", "枢纽区", "供能高地", "天王坪", "景玉谷", "谷地通道", "基建前站", "源石工业园", "盈天台"]) if (text.includes(a)) return a;
  return "终末地";
}
function fmtDuration(sec) { sec = Number(sec || 0); if (!sec) return ""; const m = Math.floor(sec / 60), s = sec % 60; return m + ":" + String(s).padStart(2, "0"); }
const out = { updated: new Date().toISOString(), source: "Bilibili 全站搜索", defense: [], zip: [], activity: [] };
try { const old = JSON.parse(fs.readFileSync(OUT, "utf8")); if (old) { out.defense = old.defense || []; out.zip = old.zip || []; out.activity = old.activity || []; } } catch {}
for (const cat of Object.keys(QUERIES)) {
  const seen = new Set(out[cat].map((x) => x.bv));
  const fresh = [];
  for (const q of QUERIES[cat]) {
    for (const order of ["click", "pubdate"]) {
      let list = [];
      try { const j = await get("https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=" + encodeURIComponent(q) + "&order=" + order + "&page=1&page_size=20", "https://search.bilibili.com/all?keyword=" + encodeURIComponent(q)); list = ((j.data && j.data.result) || []); } catch (e) { console.error("[search]", q, String(e.message || e)); }
      for (const r of list.slice(0, 12)) {
        const bv = r.bvid; if (!bv || seen.has(bv)) continue; seen.add(bv);
        try {
          const v = (await get("https://api.bilibili.com/x/web-interface/view?bvid=" + bv, "https://www.bilibili.com/video/" + bv)).data || {};
          const title = strip(v.title || r.title || ""); const author = strip((v.owner && v.owner.name) || r.author || "");
          const text = title + " " + (v.desc || "");
          const stat = v.stat || {};
          const base = { bv, title, author, duration: fmtDuration(v.duration || r.duration), date: v.pubdate ? new Date(v.pubdate * 1000).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" }) : "", hot: { play: stat.view || 0, like: stat.like || 0, favorite: stat.favorite || 0 } };
          if (cat === "defense") out.defense.push({ ...base, area: areaOf(text), level: (text.match(/等级?\s*[一二三四1-4]/) || [""])[0] || "全难度", mode: modeOf(text), modeLabel: modeOf(text) === "auto" ? "自动防御 / 挂机" : (modeOf(text) === "intervene" ? "干员介入 / 自动防御" : "全方式"), note: "B站全站搜索命中，点击查看原视频。" });
          else if (cat === "zip") out.zip.push({ ...base, area: areaOf(text), modeLabel: /美观|毕业/.test(text) ? "美观 / 毕业" : (/送货/.test(text) ? "送货 / 资源点" : "点位攻略"), note: "B站全站搜索命中，点击查看原视频。" });
          else out.activity.push({ ...base, area: areaOf(text), modeLabel: /醚质/.test(text) ? "醚质收集" : (/宝箱/.test(text) ? "宝箱收集" : "活动 / 地图攻略"), note: "B站全站搜索命中，点击查看原视频。" });
        } catch (e) { console.error("[video]", bv, String(e.message || e)); }
      }
    }
  }
  const score = (x) => ((x.hot && x.hot.play) || 0) + 8 * ((x.hot && x.hot.like) || 0);
  out[cat] = (out[cat] || []).sort((a, b) => score(b) - score(a)).slice(0, 80);
  console.error("[guides]", cat, out[cat].length);
}
if (!out.defense.length && !out.zip.length && !out.activity.length) { console.error("no guides fetched"); process.exit(1); }
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n", "utf8");
console.log("guides updated", out.defense.length, out.zip.length, out.activity.length);
