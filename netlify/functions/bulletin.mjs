// 官方公告代理：返回游戏官网动态与游戏公告（鹰角公告接口）
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36";
function cors(origin) {
  const allowed = ["https://arknights-endfield-tools-n1kb.netlify.app", "https://arknights-endfield-tools-gb7r.netlify.app", "https://arknights-endfield-tools-8cqd.netlify.app", "https://arknights-endfield-tools-epos.netlify.app", "https://arknights-endfield-tools-i26e.netlify.app", "https://resilient-kangaroo-7e467d.netlify.app", "https://gggg2456.github.io"];
  return (allowed.includes(origin) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin || "")) ? origin : allowed[0];
}
export default async function handler(request) {
  const origin = request.headers.get("origin") || "*";
  const headers = { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": cors(origin), "Cache-Control": "no-store" };
  if (request.method === "OPTIONS") return new Response("", { status: 204, headers });
  const u0 = new URL(request.url);
  const game = u0.searchParams.get("game") === "arknights" ? "arknights" : "endfield_web";
  const host = game === "arknights" ? "https://ak.hypergryph.com/news/" : "https://endfield.hypergryph.com/news/";
  const detailId = u0.searchParams.get("id");
  if (detailId) {
    try {
      const r = await fetch("https://web-news.hypergryph.com/api/bulletin/" + encodeURIComponent(detailId) + "?lang=zh-cn&code=" + encodeURIComponent(game), { headers: { "User-Agent": UA, "Referer": host } });
      const j = await r.json(); const d = (j && j.data) || {};
      const rawHtml = String(d.data || "");
      const cleanText = (t) => String(t || "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/[ \t]+/g, " ").replace(/\n[ \t]*/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
      const blocks = []; let last = 0; const re = /<img[^>]*src=["']([^"']+)["'][^>]*>/gi; let m;
      while ((m = re.exec(rawHtml))) {
        const chunk = rawHtml.slice(last, m.index); const tx = cleanText(chunk); if (tx) blocks.push({ t: "p", x: tx });
        let src = m[1].trim(); if (src.startsWith("//")) src = "https:" + src; else if (src.startsWith("/")) src = "https://web.hycdn.cn" + src;
        blocks.push({ t: "img", src }); last = re.lastIndex;
      }
      const tail = cleanText(rawHtml.slice(last)); if (tail) blocks.push({ t: "p", x: tail });
      let html = blocks.filter((b) => b.t === "p").map((b) => b.x).join("\n\n").trim();
      const ts = Number(d.displayTime || 0) * 1000; const dt = ts ? new Date(ts) : null;
      const date = dt ? dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0") : "";
      return new Response(JSON.stringify({ ok: true, item: { id: detailId, title: d.title || "", date, plain: html, blocks, url: host + detailId } }), { status: 200, headers });
    } catch (e) {
      return new Response(JSON.stringify({ ok: false, error: String(e && e.message || e) }), { status: 200, headers });
    }
  }
  const items = [];
  for (let page = 1; page <= 2; page++) {
    try {
      const url = "https://web-news.hypergryph.com/api/bulletin?lang=zh-cn&code=" + encodeURIComponent(game) + "&page=" + page + "&pageSize=50";
      const r = await fetch(url, { headers: { "User-Agent": UA, "Referer": host } });
      const j = await r.json();
      const list = (j && j.data && j.data.list) || [];
      for (const x of list) {
        const cid = String(x.cid || "");
        if (!cid) continue;
        const ts = Number(x.displayTime || 0) * 1000;
        const d = ts ? new Date(ts) : null;
        const date = d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : "";
        items.push({ id: cid, title: x.title || "", date, ts: ts, tab: String(x.tab || ""), url: host + cid, brief: String(x.brief || "").slice(0, 200) });
      }
    } catch (e) {}
  }
  const seen = {};
  const uniq = items.filter((x) => { if (seen[x.id]) return false; seen[x.id] = 1; return true; }).sort((a, b) => b.ts - a.ts);
  return new Response(JSON.stringify({ ok: uniq.length > 0, items: uniq }), { status: 200, headers });
}
export const config = { path: ["/api/bulletin"] };
