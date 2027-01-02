# -*- coding: utf-8 -*-
import sys, os, time, base64, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import smoke_cdp as S
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
env = S.Env(keep=False)
try:
    env.server, env.url, env.port = env.start_server(ROOT)
    env.start_browser()
    env.open(env.url)
    cdp = env.cdp
    cdp.js("localStorage.setItem('ef_ai_points_v1', JSON.stringify({balance:5,paid:true,lastCheckin:'',totalUsed:0,createdAt:Date.now()})); localStorage.setItem('ef_onboarding_v1', JSON.stringify({done:{},dismissed:false,docsRead:false,current:0})); return 1;")
    # 打开 AI（侧边栏入口）
    ok = cdp.js("const b=document.getElementById('ai-side-entry'); if(b) b.click(); return !!b;")
    time.sleep(0.6)
    print('open', ok, 'hidden', cdp.js("const m=document.getElementById('ai-modal'); return m ? m.hidden : 'no-modal';"))
    # 输入并发送
    q = "请用一句话介绍《明日方舟：终末地》的佩丽卡，并告诉我你是谁。"
    cdp.js("const t=document.getElementById('ai-input'); t.value=%s; t.dispatchEvent(new Event('input',{bubbles:true})); return 1;" % json.dumps(q, ensure_ascii=False))
    cdp.js("const b=document.querySelector('[data-ai-send]'); if(b) b.click(); return 1;")
    # 等 assistant 回复，最多 45 秒
    end = time.time() + 45
    reply = None
    while time.time() < end:
        time.sleep(0.8)
        reply = cdp.js("const c=document.getElementById('ai-chat'); if(!c) return ''; const ms=[...c.querySelectorAll('.ai-msg.assistant')]; return ms.length ? ms[ms.length-1].textContent : '';")
        if reply and len(reply.strip()) > 0 and '思考中' not in reply:
            break
    time.sleep(0.5)
    print('reply:', (reply or '')[:400])
    # 截图
    shot = cdp.send('Page.captureScreenshot', {'format':'png','captureBeyondViewport': False})
    out = os.path.join(ROOT, 'verify-out', 'ai-test.png')
    with open(out, 'wb') as f: f.write(base64.b64decode(shot['data']))
    print('shot', out)
finally:
    env.stop()
