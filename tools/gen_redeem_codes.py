#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generate Afdian redeem codes. Usage: python tools/gen_redeem_codes.py --secret <SECRET> --count 50"""
import argparse, base64, hashlib, hmac, os, secrets, pathlib
ap = argparse.ArgumentParser()
ap.add_argument("--secret", default=os.environ.get("REDEEM_SECRET", ""))
ap.add_argument("--count", type=int, default=50)
ap.add_argument("--out", default="redeem-codes.txt")
a = ap.parse_args()
if not a.secret: raise SystemExit("need --secret or REDEEM_SECRET")
def b64u(b): return base64.urlsafe_b64encode(b).decode().rstrip("=")
def make(tier):
 raw = bytes([tier]) + secrets.token_bytes(8)
 payload = b64u(raw)
 sig = b64u(hmac.new(a.secret.encode(), payload.encode(), hashlib.sha256).digest())[:8]
 return "EFAI-%s-%s" % (payload, sig)
lines = []
used = set()
for tier, pts in enumerate([50, 110, 300]):
    lines.append("# %d 积分兑换码（每行一个，粘贴到对应方案的自动随机回复）" % pts)
    for _ in range(a.count):
        c = make(tier)
        while c in used: c = make(tier)
        used.add(c); lines.append(c)
    lines.append("")
pathlib.Path(a.out).write_text("\n".join(lines), encoding="utf-8")
print("generated", len(used), "codes ->", a.out)
