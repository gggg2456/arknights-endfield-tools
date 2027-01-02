#!/usr/bin/env node
// 实时抓取官方终末地公告/新闻，优先搜索最新「研发通讯」，生成新闻正文与 GIF 数据
import fs from "node:fs";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36";
const base = "https://web-news.hypergryph.com/api/bulletin";
const listUrl = base + "?lang=zh-cn&code=endfield_web&page=1&pageSize=40";
const r = await fetch(listUrl, { headers: { "User-Agent": UA, "Referer": "https://endfield.hypergryph.com/news" } });
if (!r.ok) { console.error("list failed", r.status); process.exit(1); }
const lj = await r.json(); const list = (lj.data && lj.data.list) || [];
const dev = list.filter(x => /研发通讯/.test(x.title || ""));
const pick = dev[0] || list.find(x => x.tab === "news") || list[0];
if (!pick) { console.error("no news"); process.exit(1); }
const dr = await fetch(base + "/" + encodeURIComponent(pick.cid) + "?lang=zh-cn&code=endfield_web", { headers: { "User-Agent": UA, "Referer": "https://endfield.hypergryph.com/news" } });
if (!dr.ok) { console.error("detail failed", dr.status); process.exit(1); }
const dj = await dr.json(); const d = dj.data || {};
const html = String(d.data || "");
function decode(s) { return s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'"); }
function plain(t) { return decode(t.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ")).replace(/[ \t]+/g, " ").replace(/\n\s*/g, "\n").trim(); }
const blocks = [];
const re = /<(h[1-4]|p|img)([^>]*)>([\s\S]*?)<\/\1>|<img([^>]*)>/gi; let m;
while ((m = re.exec(html))) {
  if (m[4] !== undefined) { const sm = /src=["']([^"']+)["']/i.exec(m[4]); if (sm) blocks.push({ t: "img", src: sm[1], alt: "" }); continue; }
  const tag = (m[1] || "").toLowerCase(); const attrs = m[2] || ""; const inner = m[3] || "";
  if (tag === "img") { const sm = /src=["']([^"']+)["']/i.exec(attrs); if (sm) blocks.push({ t: "img", src: sm[1], alt: "" }); continue; }
  if (/^h/.test(tag)) { const x = plain(inner); if (x) blocks.push({ t: "h", x }); }
  else { const x = plain(inner); if (x) blocks.push({ t: "p", x }); }
}
// 去重连续完全重复段落
const clean = []; for (const b of blocks) { const last = clean[clean.length - 1]; if (b.t === "p" && last && last.t === "p" && last.x === b.x) continue; clean.push(b); }
const updated = new Date(Number(d.displayTime || pick.displayTime || 0) * 1000).toISOString().slice(0, 10);
const out = { title: d.title || pick.title || "", fullTitle: d.title || pick.title || "", desc: d.brief || pick.brief || "", updated, url: "", cover: d.cover || pick.cover || "", generated: new Date().toISOString(), blocks: clean };
fs.writeFileSync("endfield-news-data.js", "window.__ENDFIELD_NEWS__ = " + JSON.stringify(out) + ";\n", "utf8");
console.log("news", out.title, "blocks", clean.length, "gifs", clean.filter(b => b.t === "img" && /\.gif/i.test(b.src || "")).length, "cid", pick.cid);
