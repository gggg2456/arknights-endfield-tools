# -*- coding: utf-8 -*-
import pathlib

p = pathlib.Path("app.js")
s = p.read_text(encoding="utf-8")

old = """    var sgList = (((_demo.skillByType || {})[sk.type]) || []).slice(0, 2);"""
new = """    var sgList = (((_demo.skillByType || {})[sk.type]) || []).slice(0, 2);
    if (!sgList.length) {
      var order = ["普通攻击", "战技", "连携技", "终结技"];
      var gi0 = order.indexOf(sk.type || "");
      var sc = (_demo.showcase || []);
      if (gi0 >= 0 && sc.length === order.length && sc[gi0]) sgList = [sc[gi0]];
    }"""
assert old in s, "sgList anchor missing"
s = s.replace(old, new, 1)
p.write_text(s, encoding="utf-8")
print("app.js: 4-clip fallback mapping added")
