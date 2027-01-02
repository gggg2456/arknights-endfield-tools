# -*- coding: utf-8 -*-
import sys, os, time, base64, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import smoke_cdp as S
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def assistant_count(cdp):
    return cdp.js("const c=document.getElementById('ai-chat'); return c ? c.querySelectorAll('.ai-msg.assistant').length : 0;")

def wait_reply(cdp, prev_count, timeout=40):
    end = time.time() + timeout
    while time.time() < end:
        time.sleep(1.0)
        r = cdp.js("const c=document.getElementById('ai-chat'); if(!c) return ''; const ms=[...c.querySelectorAll('.ai-msg.assistant')]; return ms.length ? ms[ms.length-1].textContent : '';")
        if r and r.strip() and ('请求失败' in r):
            return r
        if assistant_count(cdp) > prev_count and r and r.strip():
            time.sleep(0.5)
            r2 = cdp.js("const c=document.getElementById('ai-chat'); if(!c) return ''; const ms=[...c.querySelectorAll('.ai-msg.assistant')]; return ms.length ? ms[ms.length-1].textContent : '';")
            if r2 == r: return r
    return "TIMEOUT"

def ask(cdp, q, timeout=40):
    prev = assistant_count(cdp)
    cdp.js("const t=document.getElementById('ai-input'); t.value=%s; t.dispatchEvent(new Event('input',{bubbles:true})); return 1;" % json.dumps(q, ensure_ascii=False))
    cdp.js("const b=document.querySelector('[data-ai-send]'); if(b) b.click(); return 1;")
    return wait_reply(cdp, prev, timeout)

def shot(cdp, path):
    s = cdp.send('Page.captureScreenshot', {'format':'png','captureBeyondViewport': False})
    with open(path,'wb') as f: f.write(base64.b64decode(s['data']))

env = S.Env(keep=False)
try:
    env.server, env.url, env.port = env.start_server(ROOT)
    env.start_browser(); env.open(env.url)
    cdp = env.cdp
    cdp.js("localStorage.setItem('ef_ai_points_v1', JSON.stringify({balance:30,paid:true,totalUsed:0,createdAt:Date.now()})); return 1;")
    time.sleep(0.4)
    cdp.js("const b=document.getElementById('ai-side-entry'); if(b) b.click(); return 1;")
    time.sleep(0.5)
    q1 = "终末地基建排班有什么技巧？请简短回答。"
    a1 = ask(cdp, q1)
    print('perlica q1 done', len(a1), flush=True)
    time.sleep(47)
    q2 = "除了游戏，推荐一部适合周末看的电影，并说明理由。"
    a2 = ask(cdp, q2)
    print('perlica q2 done', len(a2), flush=True)
    open(os.path.join(ROOT,'verify-out','ai-perlica.txt'),'w',encoding='utf-8').write("Q1: "+q1+"\nA1: "+a1+"\n\nQ2: "+q2+"\nA2: "+a2+"\n")
    shot(cdp, os.path.join(ROOT,'verify-out','ai-test-perlica.png'))
    cdp.js("const b=document.querySelector('[data-ai-close]'); if(b) b.click(); return 1;")
    time.sleep(0.3)
    cdp.js("const b=document.querySelector('.game-btn[data-game=\"arknights\"]'); if(b) b.click(); return 1;")
    cdp.wait_for("document.body.dataset.game === 'arknights' && document.getElementById('ai-side-label') && document.getElementById('ai-side-label').textContent.indexOf('阿米娅') >= 0", 10)
    time.sleep(0.8)
    cdp.js("const b=document.getElementById('ai-side-entry'); if(b) b.click(); return 1;")
    time.sleep(0.5)
    cdp.js("const b=document.querySelector('[data-ai-clear]'); if(b) b.click(); return 1;")
    time.sleep(0.3)
    time.sleep(47)
    q3 = "明日方舟基建排班有什么技巧？请简短回答。"
    a3 = ask(cdp, q3)
    print('amiya q3 done', len(a3), flush=True)
    time.sleep(47)
    q4 = "给我讲一个轻松的小笑话。"
    a4 = ask(cdp, q4)
    print('amiya q4 done', len(a4), flush=True)
    open(os.path.join(ROOT,'verify-out','ai-amiya.txt'),'w',encoding='utf-8').write("Q3: "+q3+"\nA3: "+a3+"\n\nQ4: "+q4+"\nA4: "+a4+"\n")
    shot(cdp, os.path.join(ROOT,'verify-out','ai-test-amiya.png'))
finally:
    env.stop()
