// 代理 PRTS 干员档案，绕过浏览器跨域/网络限制；每次实时拉取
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
  const name = String(u0.searchParams.get("name") || "").trim().slice(0, 80);
  const wantRaw = u0.searchParams.get("raw") === "1";
  if (!name) return new Response(JSON.stringify({ ok: false, error: "缺少干员名" }), { status: 400, headers });
  if (wantRaw && (name === "光荣之路" || name === "蚀刻章")) {
    try {
      const rr = await fetch("https://prts.wiki/index.php?title=" + encodeURIComponent("光荣之路/data") + "&action=raw", { headers: { "User-Agent": UA, "Accept": "application/json,text/plain,*/*", "Referer": "https://prts.wiki/w/%E5%85%89%E8%8D%A3%E4%B9%8B%E8%B7%AF" } });
      const text = await rr.text();
      if (rr.ok && text.trim().startsWith("{")) return new Response(JSON.stringify({ ok: true, raw: text }), { status: 200, headers });
      return new Response(JSON.stringify({ ok: false, error: "PRTS 未返回蚀刻章数据", status: rr.status }), { status: 200, headers });
    } catch (e) { return new Response(JSON.stringify({ ok: false, error: String(e && e.message || e) }), { status: 200, headers }); }
  }
  const pages = [name, "干员/" + name];
  for (const page of pages) {
    const api = "https://prts.wiki/api.php?action=parse&page=" + encodeURIComponent(page) + "&prop=text&format=json&formatversion=2&t=" + Date.now();
    try {
      const r = await fetch(api, { headers: { "User-Agent": UA, "Accept": "application/json" }, redirect: "follow" });
      const text = await r.text();
      let j = null; try { j = JSON.parse(text); } catch (e) {}
      const html = j && j.parse && j.parse.text ? (j.parse.text["*"] || j.parse.text) : "";
      if (html) return new Response(JSON.stringify({ ok: true, html, page: "https://prts.wiki/w/" + encodeURIComponent(page), updated: new Date().toISOString() }), { status: 200, headers });
    } catch (e) {}
  }
  return new Response(JSON.stringify({ ok: false, error: "PRTS 未返回该干员档案" }), { status: 200, headers });
}
export const config = { path: ["/api/prts-archive"] };
