// 代理鹰角官方漫画接口（泰拉记事社 / 塔卫二记事社），避免浏览器跨域
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36";
function cors(origin) {
  const allowed = ["https://arknights-endfield-tools-n1kb.netlify.app", "https://arknights-endfield-tools-gb7r.netlify.app", "https://arknights-endfield-tools-8cqd.netlify.app", "https://arknights-endfield-tools-epos.netlify.app", "https://arknights-endfield-tools-i26e.netlify.app", "https://resilient-kangaroo-7e467d.netlify.app", "https://gggg2456.github.io"];
  return (allowed.includes(origin) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin || "")) ? origin : allowed[0];
}
function json(status, obj, origin) {
  return new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": cors(origin), "Cache-Control": "no-store" } });
}
export default async function handler(request) {
  const origin = request.headers.get("origin") || "*";
  if (request.method === "OPTIONS") return new Response("", { status: 204, headers: { "Access-Control-Allow-Origin": cors(origin), "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "GET, OPTIONS" } });
  const u = new URL(request.url);
  const id = String(u.searchParams.get("id") || "").replace(/[^0-9]/g, "").slice(0, 8);
  const ep = String(u.searchParams.get("episode") || "").replace(/[^0-9]/g, "").slice(0, 8);
  const page = String(u.searchParams.get("page") || "").replace(/[^0-9]/g, "").slice(0, 4);
  if (!id) return json(400, { code: -1, msg: "缺少漫画 ID" }, origin);
  let target = "https://comic.hypergryph.com/api/comic/" + id;
  if (ep) target += "/episode/" + ep;
  if (ep && page) target += "/page?pageNum=" + page;
  try {
    const r = await fetch(target, { headers: { "User-Agent": UA, "Referer": "https://comic.hypergryph.com/" } });
    const text = await r.text();
    let j = null; try { j = JSON.parse(text); } catch (e) {}
    if (!r.ok || !j) return json(502, { code: -1, msg: "官方漫画接口暂时不可用" }, origin);
    return new Response(JSON.stringify(j), { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": cors(origin), "Cache-Control": "public, max-age=300" } });
  } catch (e) {
    return json(502, { code: -1, msg: "官方漫画接口请求失败" }, origin);
  }
}
export const config = { path: ["/api/comic"] };
