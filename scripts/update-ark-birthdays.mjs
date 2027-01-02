#!/usr/bin/env node
// 抓取 PRTS 干员页面生日资料，生成 ark-birthdays-data.js（供首页即将过生日干员卡片）
import fs from "node:fs";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36";
const dataText = fs.readFileSync("arknights-data.js", "utf8");
const m = dataText.match(/window\.__ARK_DATA__\s*=\s*(\{[\s\S]*\});?\s*$/);
const ops = m ? ((JSON.parse(m[1]).operators || []).filter(o => !String(o.name || "").startsWith("预备干员"))) : [];
async function fetchOne(o) {
  const url = "https://arknights-endfield-tools-n1kb.netlify.app/api/prts-archive?name=" + encodeURIComponent(o.name) + "&t=" + Date.now();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA } });
      if (!r.ok) continue;
      const j = await r.json(); const html = j && j.ok ? (j.html || "") : ""; if (!html) continue;
      const txt = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
      const bm = /生日[】\s:：]*(\d{1,2})月(\d{1,2})日/.exec(txt);
      if (bm) return { name: o.name, month: Number(bm[1]), day: Number(bm[2]), avatar: o.avatar || "" };
    } catch (e) {}
  }
  return null;
}
const out = [];
let idx = 0;
async function worker() { while (idx < ops.length) { const o = ops[idx++]; const r = await fetchOne(o); if (r) out.push(r); } }
await Promise.all(Array.from({ length: 6 }, worker));
out.sort((a, b) => a.month - b.month || a.day - b.day);
if (!out.length) { console.error("no birthdays found"); process.exit(1); }
fs.writeFileSync("ark-birthdays-data.js", "window.__ARK_BIRTHDAYS__ = " + JSON.stringify({ source: "PRTS 干员页面生日资料", total: out.length, items: out }) + ";\n", "utf8");
console.log("birthdays", out.length);
