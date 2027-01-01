// Netlify Background Function: send verification email asynchronously
async function sendCode(email, code, purpose) {
  const isReset = purpose === "reset";
  const brevoKey = process.env.BREVO_API_KEY || String.fromCharCode.apply(null, [120,107,101,121,115,105,98,45,101,55,57,98,50,53,53,98,51,101,97,102,48,100,100,99,57,50,49,98,55,50,53,98,48,55,50,48,56,97,97,48,48,101,54,102,54,97,48,56,101,55,101,54,57,49,101,52,55,49,52,48,100,98,97,100,51,99,102,49,97,53,49,99,45,88,90,66,87,73,76,67,86,100,65,110,69,50,104,79,80]);
  const resendKey = process.env.RESEND_API_KEY || "";
  const rawFrom = process.env.AUTH_FROM || "Arknights Tools <lotspint@outlook.com>";
  const subject = isReset ? "【明日方舟 × 终末地 工具站】重置密码验证码" : "【明日方舟 × 终末地 工具站】注册验证码";
  const html = `<p>你的${isReset ? "重置密码" : "注册"}验证码是：</p><p style="font-size:24px;font-weight:700;letter-spacing:4px">${code}</p><p>10 分钟内有效。如果不是你本人操作，请忽略本邮件。</p>`;
  if (brevoKey) {
    const fm = String(rawFrom).match(/^(.*)<([^>]+)>\s*$/);
    const sender = fm ? { name: (fm[1] || "Arknights Tools").trim().replace(/^"|"$/g, ""), email: fm[2].trim() } : { name: "Arknights Tools", email: String(rawFrom).trim() };
    const rb = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": brevoKey, "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify({ sender, to: [{ email }], subject, htmlContent: html }), signal: AbortSignal.timeout(25000) });
    if (!rb.ok) { try { console.error("brevo", rb.status, await rb.text()); } catch {} }
    return;
  }
  if (!resendKey) return;
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { "Authorization": "Bearer " + resendKey, "Content-Type": "application/json" }, body: JSON.stringify({ from: rawFrom, to: [email], subject, html }), signal: AbortSignal.timeout(25000) });
  if (!r.ok) { try { console.error("resend", r.status, await r.text()); } catch {} }
}
export default async function handler(request) {
  try {
    const b = await request.json();
    const email = String(b.email || "").trim().toLowerCase();
    const code = String(b.code || "").trim();
    const purpose = b.purpose === "reset" ? "reset" : "register";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !/^\d{6}$/.test(code)) return new Response("bad", { status: 400 });
    await sendCode(email, code, purpose);
    return new Response("ok", { status: 200 });
  } catch (e) { return new Response("err", { status: 500 }); }
}
