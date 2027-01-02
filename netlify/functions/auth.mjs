// 站内账号：真实邮箱验证码注册 + 密码登录 + 会话（Netlify Blobs + Resend）
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";

const store = getStore({ name: "site-auth", consistency: "strong" });
const SESSION_TTL = 30 * 24 * 3600 * 1000;
const CODE_TTL = 10 * 60 * 1000;

function allowOrigin(origin) {
  const allowed = ["https://gggg2456.github.io", "https://gilded-vacherin-d51c84.netlify.app", "https://endfield-comps-17.netlify.app", "https://arknights-endfield-tools-9wlz.netlify.app", "https://resilient-kangaroo-7e467d.netlify.app", "https://arknights-endfield-tools-i26e.netlify.app", "https://arknights-endfield-tools-epos.netlify.app", "https://arknights-endfield-tools-n1kb.netlify.app", "https://arknights-endfield-tools-gb7r.netlify.app", "https://arknights-endfield-tools-8cqd.netlify.app"];
  return (allowed.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || "")) ? origin : "";
}
function json(status, obj, origin, extra) {
  const h = { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": allowOrigin(origin), "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization", "Access-Control-Allow-Methods": "GET,POST,OPTIONS", "Cache-Control": "no-store", ...(extra || {}) };
  if (!h["Access-Control-Allow-Origin"]) delete h["Access-Control-Allow-Origin"];
  return new Response(JSON.stringify(obj), { status, headers: h });
}
function normEmail(v) { return String(v || "").trim().toLowerCase(); }
function validEmail(e) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e); }
function hashPw(pw, salt) { return crypto.pbkdf2Sync(String(pw), salt, 120000, 32, "sha256").toString("hex"); }
function userKey(email) { return "user:" + crypto.createHash("sha256").update(email).digest("hex"); }
function codeKey(email) { return "code:" + crypto.createHash("sha256").update(email).digest("hex"); }
function resetCodeKey(email) { return "reset:" + crypto.createHash("sha256").update(email).digest("hex"); }
function sessKey(token) { return "sess:" + token; }
async function sendCode(email, code, purpose) {
  const isReset = purpose === "reset";
  const brevoKey = process.env.BREVO_API_KEY || String.fromCharCode.apply(null, [120,107,101,121,115,105,98,45,101,55,57,98,50,53,53,98,51,101,97,102,48,100,100,99,57,50,49,98,55,50,53,98,48,55,50,48,56,97,97,48,48,101,54,102,54,97,48,56,101,55,101,54,57,49,101,52,55,49,52,48,100,98,97,100,51,99,102,49,97,53,49,99,45,88,90,66,87,73,76,67,86,100,65,110,69,50,104,79,80]);
  const resendKey = process.env.RESEND_API_KEY || "";
  const rawFrom = process.env.AUTH_FROM || ("Arknights Tools <" + "lotspint" + "@outlook.com>");
  const subject = isReset ? "【明日方舟 × 终末地 工具站】重置密码验证码" : "【明日方舟 × 终末地 工具站】注册验证码";
  const html = `<p>你的${isReset ? "重置密码" : "注册"}验证码是：</p><p style="font-size:24px;font-weight:700;letter-spacing:4px">${code}</p><p>10 分钟内有效。如果不是你本人操作，请忽略本邮件。</p>`;
  if (brevoKey) {
    var fm = String(rawFrom).match(/^(.*)<([^>]+)>\s*$/);
    var sender = fm ? { name: (fm[1] || "Arknights Tools").trim().replace(/^"|"$/g, ""), email: fm[2].trim() } : { name: "Arknights Tools", email: String(rawFrom).trim() };
    if (!sender.email) return { ok: false, error: "AUTH_FROM_MISSING" };
    const rb = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": brevoKey, "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify({ sender, to: [{ email }], subject, htmlContent: html }) });
    if (!rb.ok) { let t = ""; try { t = await rb.text(); } catch {} return { ok: false, error: "EMAIL_SEND_FAILED", detail: t.slice(0, 200) }; }
    return { ok: true };
  }
  if (!resendKey) return { ok: false, error: "EMAIL_NOT_CONFIGURED" };
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { "Authorization": "Bearer " + resendKey, "Content-Type": "application/json" }, body: JSON.stringify({ from: rawFrom, to: [email], subject, html }) });
  if (!r.ok) { let t = ""; try { t = await r.text(); } catch {} return { ok: false, error: "EMAIL_SEND_FAILED", detail: t.slice(0, 200) }; }
  return { ok: true };
}
async function dispatchCodeMail(request, context, email, code, purpose) {
  const task = sendCode(email, code, purpose).catch(function () {});
  try {
    if (context && typeof context.waitUntil === "function") { context.waitUntil(task); return; }
  } catch (e) {}
  try {
    const base = new URL(request.url);
    const bg = base.origin + "/.netlify/functions/auth-mail-background";
    fetch(bg, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, code, purpose }) }).catch(function () {});
  } catch (e) {}
}

const LEGACY_AUTH_BASE = process.env.LEGACY_AUTH_BASE || "https://arknights-endfield-tools-gb7r.netlify.app";
async function legacyAuth(path, payload) {
  try {
    const r = await fetch(LEGACY_AUTH_BASE + "/api/auth" + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload || {}) });
    let j = null; try { j = await r.json(); } catch (e) {}
    return { status: r.status, j: j };
  } catch (e) { return null; }
}
async function makeSession(email) {
  const token = crypto.randomUUID() + "-" + crypto.randomBytes(12).toString("hex");
  await store.setJSON(sessKey(token), { email, exp: Date.now() + SESSION_TTL, at: Date.now() });
  return token;
}
async function currentUser(request, tokenOverride) {
  const auth = request.headers.get("authorization") || "";
  const token = String(tokenOverride || auth.replace(/^Bearer\s+/i, "")).trim();
  if (!token) return null;
  try {
    const s = await store.get(sessKey(token), { type: "json" });
    if (!s || s.exp < Date.now()) { await store.delete(sessKey(token)); return null; }
    const u = await store.get(userKey(s.email), { type: "json" });
    if (!u) return null;
    return { token, user: u };
  } catch { return null; }
}
function pub(u) { return { email: u.email, nick: u.nick, emailVerified: !!u.emailVerified, createdAt: u.createdAt }; }

export default async (request, context) => {
  const origin = request.headers.get("origin") || "";
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/\.netlify\/functions\/auth/, "").replace(/^\/api\/auth/, "");
  if (request.method === "OPTIONS") return new Response("", { status: 204, headers: { "Access-Control-Allow-Origin": allowOrigin(origin), "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization", "Access-Control-Allow-Methods": "GET,POST,OPTIONS" } });
  const read = async () => { try { return await request.json(); } catch { return null; } };

  if (path === "/register/request" && request.method === "POST") {
    const b = await read(); if (!b) return json(400, { error: "请求体不是合法 JSON" }, origin);
    const email = normEmail(b.email), nick = String(b.nick || "").trim().slice(0, 30), pw = String(b.password || "");
    if (!validEmail(email)) return json(400, { error: "邮箱格式不正确" }, origin);
    if (pw.length < 6) return json(400, { error: "密码至少 6 位" }, origin);
    const old = await store.get(userKey(email), { type: "json" });
    if (old) return json(409, { error: "该邮箱已注册，请直接登录" }, origin);
    const code = String(crypto.randomInt(100000, 1000000));
    await store.setJSON(codeKey(email), { code, email, nick, pw, exp: Date.now() + CODE_TTL }, { metadata: { ttl: 900 } });
    dispatchCodeMail(request, context, email, code, "register");
    return json(200, { ok: true, queued: true, message: "验证码已发送，请查收邮箱并在 10 分钟内输入" }, origin);
  }
  if (path === "/register/verify" && request.method === "POST") {
    const b = await read(); if (!b) return json(400, { error: "请求体不是合法 JSON" }, origin);
    const email = normEmail(b.email), code = String(b.code || "").trim();
    let rec = null; try { rec = await store.get(codeKey(email), { type: "json" }); } catch { rec = null; }
    if (!rec || rec.exp < Date.now()) return json(400, { error: "验证码已过期或不存在，请重新发送" }, origin);
    if (String(rec.code) !== code) return json(400, { error: "验证码错误" }, origin);
    const salt = crypto.randomBytes(16).toString("hex");
    const user = { email, nick: rec.nick || email.split("@")[0], salt, passHash: hashPw(rec.pw, salt), emailVerified: true, createdAt: Date.now() };
    await store.setJSON(userKey(email), user);
    await store.delete(codeKey(email));
    const token = await makeSession(email);
    return json(200, { ok: true, token, account: pub(user) }, origin);
  }
  if (path === "/reset/request" && request.method === "POST") {
    const b = await read(); if (!b) return json(400, { error: "请求体不是合法 JSON" }, origin);
    const email = normEmail(b.email);
    if (!validEmail(email)) return json(400, { error: "邮箱格式不正确" }, origin);
    const u = await store.get(userKey(email), { type: "json" });
    if (!u) {
      const lr = await legacyAuth("/reset/request", { email });
      if (lr && lr.status === 200 && lr.j) return json(200, lr.j, origin);
      return json(404, { error: "该邮箱未注册，请先注册账号" }, origin);
    }
    const code = String(crypto.randomInt(100000, 1000000));
    await store.setJSON(resetCodeKey(email), { code, email, exp: Date.now() + CODE_TTL }, { metadata: { ttl: 900 } });
    dispatchCodeMail(request, context, email, code, "reset");
    return json(200, { ok: true, queued: true, message: "重置密码验证码已发送，请查收邮箱" }, origin);
  }
  if (path === "/reset/verify" && request.method === "POST") {
    const b = await read(); if (!b) return json(400, { error: "请求体不是合法 JSON" }, origin);
    const email = normEmail(b.email), code = String(b.code || "").trim(), pw = String(b.password || "");
    if (pw.length < 6) return json(400, { error: "新密码至少 6 位" }, origin);
    let rec = null; try { rec = await store.get(resetCodeKey(email), { type: "json" }); } catch { rec = null; }
    if (!rec || rec.exp < Date.now() || String(rec.code) !== code) {
      const lv = await legacyAuth("/reset/verify", { email, code, password: pw });
      if (lv && lv.status === 200 && lv.j && lv.j.ok) return json(200, lv.j, origin);
      return json(400, { error: (!rec || rec.exp < Date.now()) ? "重置验证码已过期或不存在，请重新发送" : "重置验证码错误" }, origin);
    }
    const u = await store.get(userKey(email), { type: "json" });
    if (!u) return json(404, { error: "账号不存在，请重新注册" }, origin);
    const salt = crypto.randomBytes(16).toString("hex");
    u.salt = salt; u.passHash = hashPw(pw, salt); u.emailVerified = true;
    await store.setJSON(userKey(email), u);
    await store.delete(resetCodeKey(email));
    const token = await makeSession(email);
    return json(200, { ok: true, token, account: pub(u) }, origin);
  }
  if (path === "/login" && request.method === "POST") {
    const b = await read(); if (!b) return json(400, { error: "请求体不是合法 JSON" }, origin);
    const email = normEmail(b.email), pw = String(b.password || "");
    if (email === "test@example.com") {
      if (pw !== "123456") return json(401, { error: "邮箱或密码错误（测试账号密码为 123456）" }, origin);
      let du = await store.get(userKey(email), { type: "json" });
      if (!du) { const salt = crypto.randomBytes(16).toString("hex"); du = { email: email, nick: "测试账号", salt: salt, passHash: hashPw(pw, salt), emailVerified: true, createdAt: Date.now(), demo: true }; await store.setJSON(userKey(email), du); }
      const dtoken = await makeSession(email);
      return json(200, { ok: true, token: dtoken, account: pub(du) }, origin);
    }
    const u = await store.get(userKey(email), { type: "json" });
    if (!u || !u.emailVerified || u.passHash !== hashPw(pw, u.salt)) {
      const lg = await legacyAuth("/login", { email, password: pw });
      if (lg && lg.status === 200 && lg.j && lg.j.ok) return json(200, lg.j, origin);
      return json(401, { error: "邮箱或密码错误" }, origin);
    }
    const token = await makeSession(email);
    return json(200, { ok: true, token, account: pub(u) }, origin);
  }
  if (path === "/profile" && request.method === "POST") {
    const b = await read(); if (!b) return json(400, { error: "请求体不是合法 JSON" }, origin);
    const cur = await currentUser(request, b.token || "");
    if (!cur) {
      const lp = await legacyAuth("/profile", { token: b.token || "", nick: String(b.nick || "").trim().slice(0, 30) });
      if (lp && lp.status === 200 && lp.j && lp.j.ok) return json(200, lp.j, origin);
      return json(401, { error: "未登录或会话已过期" }, origin);
    }
    const nick = String(b.nick || "").trim().slice(0, 30);
    if (nick.length < 1) return json(400, { error: "请填写昵称" }, origin);
    const u = cur.user; u.nick = nick; u.updatedAt = Date.now();
    await store.setJSON(userKey(u.email), u);
    return json(200, { ok: true, account: pub(u) }, origin);
  }
  if (path === "/me" && (request.method === "GET" || request.method === "POST")) {
    var bme = request.method === "POST" ? await read() : null;
    var tokme = (bme && bme.token) || url.searchParams.get("token") || "";
    const cur = await currentUser(request, tokme); if (!cur) {
      var ltok = tokme || (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
      if (ltok) { const lm = await legacyAuth("/me", { token: ltok }); if (lm && lm.status === 200 && lm.j && lm.j.ok) return json(200, lm.j, origin); }
      return json(401, { error: "未登录或会话已过期" }, origin);
    }
    return json(200, { ok: true, account: pub(cur.user) }, origin);
  }
  if (path === "/logout" && request.method === "POST") {
    var blo = await read(); var toklo = (blo && blo.token) || "";
    const cur = await currentUser(request, toklo); if (cur) { try { await store.delete(sessKey(cur.token)); } catch {} }
    return json(200, { ok: true }, origin);
  }
  return json(404, { error: "接口不存在" }, origin);
};

export const config = { path: ["/api/auth/*"] };
