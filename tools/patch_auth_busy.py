# -*- coding: utf-8 -*-
import pathlib

p = pathlib.Path("app.js")
s = p.read_text(encoding="utf-8")

# busy helpers before submitSiteAuth
anchor = "  function submitSiteAuth(mode) {"
helpers = r'''  var siteAuthBusy = false;
  function siteAuthSetBusy(on) {
    siteAuthBusy = !!on;
    var bs = document.querySelectorAll("#site-auth-modal [data-site-auth-submit]");
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i];
      if (on) {
        if (!b.getAttribute("data-label")) b.setAttribute("data-label", b.textContent || "");
        b.disabled = true; b.textContent = "处理中…";
      } else {
        b.disabled = false;
        var lab = b.getAttribute("data-label"); if (lab) b.textContent = lab;
      }
    }
  }
'''
assert anchor in s
s = s.replace(anchor, helpers + anchor, 1)

# guard at top of submitSiteAuth after agree check
old = '''  function submitSiteAuth(mode) {
    var agreeEl = document.getElementById("site-auth-agree"); if (!agreeEl || !agreeEl.checked) { showToast("请先勾选同意《服务条款》和《隐私政策》"); return; }'''
new = '''  function submitSiteAuth(mode) {
    if (siteAuthBusy) return;
    var agreeEl = document.getElementById("site-auth-agree"); if (!agreeEl || !agreeEl.checked) { showToast("请先勾选同意《服务条款》和《隐私政策》"); return; }'''
assert old in s
s = s.replace(old, new, 1)

# begin busy before each request and end after chain
repls = [
("""      siteAuthPending = { email: email, nick: nick, pw: pwd, invite: invCode };
      showToast("正在发送验证码…");""",
 """      siteAuthPending = { email: email, nick: nick, pw: pwd, invite: invCode };
      siteAuthSetBusy(true);
      showToast("正在发送验证码…");"""),
("""      if (!siteAuthPending || !/^\\d{6}$/.test(code)) { siteAuthError("请输入 6 位邮箱验证码"); return; }
      siteAuthError("");
      showToast("正在验证…");""",
 """      if (!siteAuthPending || !/^\\d{6}$/.test(code)) { siteAuthError("请输入 6 位邮箱验证码"); return; }
      siteAuthError("");
      siteAuthSetBusy(true);
      showToast("正在验证…");"""),
("""      siteAuthError(""); showToast("正在发送重置验证码…");""",
 """      siteAuthError(""); siteAuthSetBusy(true); showToast("正在发送重置验证码…");"""),
("""      if (!siteAuthResetPending || !/^\\d{6}$/.test(rcode)) { siteAuthError("请输入 6 位重置验证码"); return; }
      if (rpwd.length < 6) { siteAuthError("新密码至少 6 位"); return; }
      siteAuthError(""); showToast("正在重置密码…");""",
 """      if (!siteAuthResetPending || !/^\\d{6}$/.test(rcode)) { siteAuthError("请输入 6 位重置验证码"); return; }
      if (rpwd.length < 6) { siteAuthError("新密码至少 6 位"); return; }
      siteAuthError(""); siteAuthSetBusy(true); showToast("正在重置密码…");"""),
("""      siteAuthError("");
      showToast("正在登录…");""",
 """      siteAuthError("");
      siteAuthSetBusy(true);
      showToast("正在登录…");"""),
]
for a, b in repls:
    assert a in s, a[:40]
    s = s.replace(a, b, 1)

# append siteAuthSetBusy(false) to every siteApi('/api/auth/...') chain in submitSiteAuth region
start = s.index("  function submitSiteAuth(mode) {")
end = s.index("  function siteRefreshMe()", start)
seg = s[start:end]
import re
# chains end with "      });\n      return;" or similar. Find siteApi(...) and append before return by matching ".catch(...)" blocks is hard.
# Instead wrap all siteApi(...) calls in submitSiteAuth using a helper wrapper.
seg = seg.replace('siteApi("/api/auth/register/request",', 'siteAuthApi("/api/auth/register/request",')
seg = seg.replace('siteApi("/api/auth/register/verify",', 'siteAuthApi("/api/auth/register/verify",')
seg = seg.replace('siteApi("/api/auth/reset/request",', 'siteAuthApi("/api/auth/reset/request",')
seg = seg.replace('siteApi("/api/auth/reset/verify",', 'siteAuthApi("/api/auth/reset/verify",')
seg = seg.replace('siteApi("/api/auth/login",', 'siteAuthApi("/api/auth/login",')
s = s[:start] + seg + s[end:]

# add helper siteAuthApi before submitSiteAuth (calls siteApi, always releases busy)
anchor2 = "  function submitSiteAuth(mode) {"
helper2 = '''  function siteAuthApi(path, opts) { return siteApi(path, opts).then(function (r) { siteAuthSetBusy(false); return r; }, function (e) { siteAuthSetBusy(false); throw e; }); }
'''
assert anchor2 in s
s = s.replace(anchor2, helper2 + anchor2, 1)

p.write_text(s, encoding="utf-8")
print("auth busy/loading state added")
