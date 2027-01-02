// 图片代理：仅允许官方皮肤资源域名，避免浏览器访问被墙/限流的图床
const ALLOW = [
  /^https:\/\/wsrv\.nl\/\?url=/i,
  /^https:\/\/raw\.githubusercontent\.com\/yuanyan3060\/ArknightsGameResource\//i,
  /^https:\/\/cdn\.jsdelivr\.net\/gh\/yuanyan3060\/ArknightsGameResource@/i,
  /^https:\/\/ghproxy\.net\/https:\/\/raw\.githubusercontent\.com\/yuanyan3060\/ArknightsGameResource\//i
];
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36";
function cors(origin) {
  const allowed = ["https://arknights-endfield-tools-n1kb.netlify.app", "https://arknights-endfield-tools-gb7r.netlify.app", "https://arknights-endfield-tools-8cqd.netlify.app", "https://arknights-endfield-tools-epos.netlify.app", "https://arknights-endfield-tools-i26e.netlify.app", "https://resilient-kangaroo-7e467d.netlify.app", "https://gggg2456.github.io"];
  return (allowed.includes(origin) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin || "")) ? origin : allowed[0];
}
async function fetchImg(u) {
  const r = await fetch(u, { headers: { "User-Agent": UA, "Referer": "https://www.bilibili.com/", "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8" }, redirect: "follow" });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const ct = r.headers.get("content-type") || "image/jpeg";
  if (!/^image\//i.test(ct)) throw new Error("not image");
  return { buf: Buffer.from(await r.arrayBuffer()), ct };
}
export default async function handler(request) {
  const origin = request.headers.get("origin") || "*";
  const headers = { "Access-Control-Allow-Origin": cors(origin), "Cache-Control": "public, max-age=2592000, immutable" };
  if (request.method === "OPTIONS") return new Response("", { status: 204, headers });
  const u = new URL(request.url).searchParams.get("u") || "";
  if (!ALLOW.some(re => re.test(u))) return new Response(JSON.stringify({ error: "不允许的图片地址" }), { status: 400, headers: { ...headers, "Content-Type": "application/json" } });
  const candidates = [u];
  try {
    if (/^https:\/\/wsrv\.nl\//i.test(u)) {
      const inner = decodeURIComponent((u.match(/[?&]url=([^&]+)/) || [])[1] || "");
      if (/^raw\.githubusercontent\.com\/yuanyan3060\/ArknightsGameResource\//i.test(inner)) {
        candidates.push("https://images.weserv.nl/?url=" + encodeURIComponent(inner) + "&w=360&h=420&fit=cover&output=jpg&q=80");
        candidates.push("https://" + inner);
      }
      // wsrv output jpg via GitHub path without fit params
      if (/^raw\.githubusercontent\.com\/yuanyan3060\/ArknightsGameResource\//i.test(inner)) candidates.push("https://cdn.jsdelivr.net/gh/yuanyan3060/ArknightsGameResource@main/" + inner.split("/").slice(4).join("/"));
    }
  } catch (e) {}
  for (const c of candidates) {
    try { const { buf, ct } = await fetchImg(c); return new Response(buf, { status: 200, headers: { ...headers, "Content-Type": ct } }); } catch (e) {}
  }
  return new Response(JSON.stringify({ error: "图片获取失败" }), { status: 502, headers: { ...headers, "Content-Type": "application/json" } });
}
export const config = { path: ["/api/img"] };
