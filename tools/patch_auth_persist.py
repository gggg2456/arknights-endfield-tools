# -*- coding: utf-8 -*-
import pathlib

# ---------- auth.mjs: fallback to legacy site for old accounts ----------
p = pathlib.Path("netlify/functions/auth.mjs")
s = p.read_text(encoding="utf-8")
helper = '''
const LEGACY_AUTH_BASE = process.env.LEGACY_AUTH_BASE || "https://arknights-endfield-tools-gb7r.netlify.app";
async function legacyAuth(path, payload) {
  try {
    const r = await fetch(LEGACY_AUTH_BASE + "/api/auth" + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload || {}) });
    let j = null; try { j = await r.json(); } catch (e) {}
    return { status: r.status, j: j };
  } catch (e) { return null; }
}
'''
marker = "async function makeSession(email) {"
assert marker in s
s = s.replace(marker, helper + marker, 1)

# login fallback
old = '''    const u = await store.get(userKey(email), { type: "json" });
    if (!u || !u.emailVerified || u.passHash !== hashPw(pw, u.salt)) return json(401, { error: "邮箱或密码错误" }, origin);
    const token = await makeSession(email);
    return json(200, { ok: true, token, account: pub(u) }, origin);'''
new = '''    const u = await store.get(userKey(email), { type: "json" });
    if (!u || !u.emailVerified || u.passHash !== hashPw(pw, u.salt)) {
      const lg = await legacyAuth("/login", { email, password: pw });
      if (lg && lg.status === 200 && lg.j && lg.j.ok) return json(200, lg.j, origin);
      return json(401, { error: "邮箱或密码错误" }, origin);
    }
    const token = await makeSession(email);
    return json(200, { ok: true, token, account: pub(u) }, origin);'''
assert old in s; s = s.replace(old, new, 1)

# me fallback
old = '''    const cur = await currentUser(request, tokme); if (!cur) return json(401, { error: "未登录或会话已过期" }, origin);
    return json(200, { ok: true, account: pub(cur.user) }, origin);'''
new = '''    const cur = await currentUser(request, tokme); if (!cur) {
      var ltok = tokme || (request.headers.get("authorization") || "").replace(/^Bearer\\s+/i, "").trim();
      if (ltok) { const lm = await legacyAuth("/me", { token: ltok }); if (lm && lm.status === 200 && lm.j && lm.j.ok) return json(200, lm.j, origin); }
      return json(401, { error: "未登录或会话已过期" }, origin);
    }
    return json(200, { ok: true, account: pub(cur.user) }, origin);'''
assert old in s; s = s.replace(old, new, 1)

# profile fallback
old = '''    const cur = await currentUser(request, b.token || "");
    if (!cur) return json(401, { error: "未登录或会话已过期" }, origin);'''
new = '''    const cur = await currentUser(request, b.token || "");
    if (!cur) {
      const lp = await legacyAuth("/profile", { token: b.token || "", nick: String(b.nick || "").trim().slice(0, 30) });
      if (lp && lp.status === 200 && lp.j && lp.j.ok) return json(200, lp.j, origin);
      return json(401, { error: "未登录或会话已过期" }, origin);
    }'''
assert old in s; s = s.replace(old, new, 1)

# reset/request fallback when old account only exists on legacy
old = '''    const u = await store.get(userKey(email), { type: "json" });
    if (!u) return json(404, { error: "该邮箱未注册，请先注册账号" }, origin);'''
new = '''    const u = await store.get(userKey(email), { type: "json" });
    if (!u) {
      const lr = await legacyAuth("/reset/request", { email });
      if (lr && lr.status === 200 && lr.j) return json(200, lr.j, origin);
      return json(404, { error: "该邮箱未注册，请先注册账号" }, origin);
    }'''
assert old in s; s = s.replace(old, new, 1)

# reset/verify fallback
old = '''    if (!rec || rec.exp < Date.now()) return json(400, { error: "重置验证码已过期或不存在，请重新发送" }, origin);
    if (String(rec.code) !== code) return json(400, { error: "重置验证码错误" }, origin);'''
new = '''    if (!rec || rec.exp < Date.now() || String(rec.code) !== code) {
      const lv = await legacyAuth("/reset/verify", { email, code, password: pw });
      if (lv && lv.status === 200 && lv.j && lv.j.ok) return json(200, lv.j, origin);
      return json(400, { error: (!rec || rec.exp < Date.now()) ? "重置验证码已过期或不存在，请重新发送" : "重置验证码错误" }, origin);
    }'''
assert old in s; s = s.replace(old, new, 1)
p.write_text(s, encoding="utf-8")
print("auth.mjs legacy account fallback added")

# ---------- local preview: try current then legacy ----------
p = pathlib.Path("tools/local_preview.py")
s = p.read_text(encoding="utf-8")
start = s.index("    def _proxy_post(self):")
end = s.index("    def _json(self, code, obj):", start)
newfn = '''    def _proxy_post(self):
        u = urllib.parse.urlparse(self.path)
        if not (u.path.startswith('/api/auth/') or u.path.startswith('/api/skland/')):
            return self._json(404, {'error': '接口不存在'})
        ln = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(ln) if ln else b''
        hosts = ['https://arknights-endfield-tools-8cqd.netlify.app', 'https://arknights-endfield-tools-gb7r.netlify.app']
        allow_fallback = (u.path.startswith('/api/skland/') or any(u.path.endswith(x) for x in ('/login', '/me', '/profile', '/reset/request', '/reset/verify', '/logout')))
        last_err = None
        for idx, base in enumerate(hosts):
            try:
                headers = {'Content-Type': self.headers.get('Content-Type') or 'text/plain', 'Accept': 'application/json', 'User-Agent': 'Mozilla/5.0'}
                sid = self.headers.get('X-Session-Id')
                if sid: headers['X-Session-Id'] = sid
                req = urllib.request.Request(base + self.path, data=body, headers=headers, method='POST')
                r = urllib.request.urlopen(req, timeout=40)
                data = r.read()
                self.send_response(r.status)
                self.send_header('Content-Type', r.headers.get('Content-Type', 'application/json; charset=utf-8'))
                self.send_header('Content-Length', str(len(data)))
                self.send_header('Cache-Control', 'no-store')
                self.end_headers(); self.wfile.write(data)
                return
            except urllib.error.HTTPError as e:
                data = e.read()
                last_err = (e.code, e.headers.get('Content-Type', 'application/json; charset=utf-8'), data)
                # 账号不存在/未登录等错误时尝试旧站点，保留老用户账号
                if allow_fallback and idx == 0 and e.code in (400, 401, 404):
                    continue
                self.send_response(e.code)
                self.send_header('Content-Type', last_err[1])
                self.send_header('Content-Length', str(len(data)))
                self.end_headers(); self.wfile.write(data)
                return
            except Exception:
                last_err = (502, 'application/json; charset=utf-8', b'{"error":"\\u540e\\u7aef\\u670d\\u52a1\\u6682\\u65f6\\u4e0d\\u53ef\\u7528"}')
                if allow_fallback and idx == 0:
                    continue
                self._json(502, {'error': '后端服务暂时不可用'})
                return
        if last_err:
            self.send_response(last_err[0])
            self.send_header('Content-Type', last_err[1])
            self.send_header('Content-Length', str(len(last_err[2])))
            self.end_headers(); self.wfile.write(last_err[2])
        else:
            self._json(502, {'error': '后端服务暂时不可用'})
'''
s = s[:start] + newfn + s[end:]
p.write_text(s, encoding="utf-8")
print("local auth/skland legacy fallback added")
