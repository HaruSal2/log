"""TRPG 책장(/trpglogbookcase/) 시험.  python3 tests/check.py
로그 읽기, 세 디자인, 쪽 넘기기, 공유 링크(잠그기·열기·그만두기), 계정(두 기기 맞추기), 내보내기, 백업을 실제 브라우저로 눌러 본다.
Firestore 는 가짜(FAKE)로 바꿔 끼운다. 시험용 로그는 지어낸 것만 쓴다(실제 로그를 이 저장소에 넣지 않는다).
크롬 위치가 다르면 CHROME=경로 로 알려 준다."""
import functools, http.server, json, os, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = os.environ.get('CHROME') or next((p for p in ('/usr/bin/google-chrome', '/usr/bin/chromium') if os.path.exists(p)), None)

# cloud.js 와 같은 창구. 서버 내용은 localStorage 'srv' 에 두고, 올릴 때 firestore.rules 의 logshare 조건을 확인한다
FAKE = '''(() => {
  const all = () => JSON.parse(localStorage.srv || '{}'), put = x => { localStorage.srv = JSON.stringify(x); };
  const b64 = u => { let s = ''; for (const b of u) s += String.fromCharCode(b); return btoa(s); }, un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  let user = JSON.parse(localStorage.fakeUser || 'null'); const set = u => { user = u; localStorage.fakeUser = JSON.stringify(u); };
  const call = async (op, ...a) => { const r = await window.__srv(user?.uid || '', op, JSON.stringify(a)); if (r.err) throw { code: r.err }; return r.v; };
  window.__logfb = {
    fetch: async id => { const d = all()[id]; return d ? { adult: d.adult, salt: un(d.salt), iv: un(d.iv), load: async () => un(d.data) } : null; },
    user: () => user, signIn: async () => set({ uid: window.FAKE_UID || 'haru', mail: (window.FAKE_UID || 'haru') + '@example.com', ok: !window.FAKE_STRANGER }), signOut: async () => set(null),
    confirm: async () => {}, leave: async () => { await call('leave'); set(null); },
    shelf: {
      changed: async since => (await call('changed', since || null)).map(r => ({ ...r, m: r.m && un(r.m) })), put: (id, m, n) => call('put', id, b64(m), n), putPart: (id, i, c) => call('putPart', id, i, b64(c)),
      body: async (id, n) => { const a = []; for (let i = 0; i < n; i++) a.push(...un(await call('part', id, i))); return new Uint8Array(a); }, del: (id, n) => call('del', id, n), pos: () => call('pos'), putPos: p => call('putPos', p),
    },
    put: async (id, x, o) => { if (!user?.ok || !/^[A-Za-z0-9]{20}$/.test(id) || Math.ceil(x.data.length / 900000) > 8 || typeof o.adult !== 'boolean') throw { code: 'permission-denied' }; const a = all(); a[id] = { salt: b64(x.salt), iv: b64(x.iv), data: b64(x.data), adult: o.adult, title: o.title, at: Date.now() }; put(a); },
    list: async () => Object.entries(all()).map(([id, d]) => ({ id, title: d.title, at: d.at, n: 1 })),
    del: async ({ id }) => { const a = all(); delete a[id]; put(a); },
  };
})()'''

class Server:  # 계정 책장 서버 흉내. 기기(브라우저 창)들이 같이 쓴다. down 이면 연결이 끊긴 것
    def __init__(s): s.u, s.t, s.down, s.log = {}, 0, False, []
    def __call__(s, uid, op, a):
        if s.down: return {'err': 'unavailable'}
        if not uid: return {'err': 'permission-denied'}
        a = json.loads(a); s.log.append(op); d = s.u.setdefault(uid, {'books': {}, 'parts': {}, 'pos': {}}); s.t += 1
        if op == 'changed': return {'v': sorted(({'id': i, **b} for i, b in d['books'].items() if not a[0] or b['t'] > a[0]), key=lambda b: b['t'])}
        if op == 'put':
            if len(a[1]) * 3 / 4 > 950000 or not 1 <= a[2] <= 12: return {'err': 'permission-denied'}
            d['books'][a[0]] = {'m': a[1], 'n': a[2], 't': [s.t, 0]}
        if op == 'putPart': d['parts'][f'{a[0]}/{a[1]}'] = a[2]
        if op == 'part': return {'v': d['parts'][f'{a[0]}/{a[1]}']} if f'{a[0]}/{a[1]}' in d['parts'] else {'err': 'missing'}
        if op == 'del': [d['parts'].pop(f'{a[0]}/{i}', 0) for i in range(a[1])]; d['books'][a[0]] = {'del': True, 'n': 0, 't': [s.t, 0]}
        if op == 'pos': return {'v': d['pos']}
        if op == 'putPos': d['pos'].update(a[0])
        if op == 'leave': s.u.pop(uid)
        return {'v': None}

def cc(rows):  # 코코포리아 모양
    esc = lambda s: s.replace('&', '&amp;').replace('<', '&lt;').replace('\n', '<br>')
    return '<html><head><title>ccfolia - logs</title></head><body>' + ''.join(f'<p style="color:{c};">\n  <span> [{t}]</span>\n  <span>{esc(n)}</span> :\n  <span>\n    {esc(x)} \n  </span>\n</p>\n' for t, n, x, c in rows) + '</body></html>'
W, N, A, B = '#ffffff', '#f68ea7', '#dcaa3c', '#c8d7eb'
STORY = cc([('main', '【 유리 온실 】', '', W), ('main', '【 유리 온실 】', 'KPC ─ 도이수\nPC ─ 윤재하\n2026.05.30~', W), ('main', '𝐍𝐚𝐫𝐚𝐭𝐢𝐨𝐧', '.', N), ('main', '𝐍𝐚𝐫𝐚𝐭𝐢𝐨𝐧', '.', N), ('main', '【 1. 문 】', '', W)]
  + [r for i in range(60) for r in [('main', '𝐍𝐚𝐫𝐚𝐭𝐢𝐨𝐧', f'온실의 {i}번째 칸은 비어 있습니다. 유리 너머로 해가 기웁니다.', N), ('main', '윤재하', f'{i}번 화분이 없네. (고개를 갸웃한다.)', A), ('main', '도이수 ', f'(어제까지는 있었는데, {i}번.)', B)]]
  + [('main', '【 ! 】', '【 관찰력 판정 】', W), ('main', '윤재하', 'CC<=60  관찰력 (1D100<=60) 보너스, 페널티 주사위[0] ＞ 21 ＞ 21 ＞ 어려운 성공', A), ('main', '도이수', 'CC<=45  행운 (1D100<=45) 보너스, 페널티 주사위[0] ＞ 97 ＞ 97 ＞ 실패', B), ('main', 'system', '[ 도이수 ] 이성 : 60 → 58', '#888888'),
     ('other', '구경꾼', '잡담비밀단어 ㅋㅋ', '#9e9e9e'), ('main', '【 ENDING 】', '둘 다 생환 <img src=x onerror=window.PWN=1>', W)])
ROLL20 = '''<html><title>Chat Log for 연습 캠페인</title><div id="textchat"><div class="message general"><span class="by">GM (마스터):</span>문이 <b>열린다</b>.</div><div class="message general"><span class="by">엘라:</span>들어갈게요. <span class="inlinerollresult" title="Rolling 1d20 = 17">17</span></div>
<div class="message rollresult"><span class="by">엘라:</span><div class="formula">rolling 1d20+3</div><div class="rolled">14</div></div><div class="message general"><span class="by">엘라:</span><div class="sheet-rolltemplate-coc-1"><table><caption>듣기</caption><tr><td>기준치:</td><td>65/32/13</td></tr><tr><td>굴림:</td><td>42</td></tr><tr><td>판정결과:</td><td>보통 성공</td></tr></table></div></div></div></html>'''
TEXT = '[main] KP : 시작합니다\n[main] 아리 : 안녕\n둘째 줄\n[main] 아리 : CCB<=70 【듣기】 (1D100<=70) ＞ 100 ＞ 致命的失敗'

passed, failed = 0, []
def ok(name, cond, got=''):
    global passed
    if cond: passed += 1
    else: failed.append(name); print('  실패:', name, got)
f = lambda name, body, enc='utf-8': {'name': name, 'mimeType': 'text/html', 'buffer': body.encode(enc)}

def main():
    H = type('H', (http.server.SimpleHTTPRequestHandler,), {'log_message': lambda *a: None, 'translate_path': lambda s, p: http.server.SimpleHTTPRequestHandler.translate_path(s, p.removeprefix('/trpglogbookcase'))})
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{srv.server_port}/trpglogbookcase/'
    with sync_playwright() as p:
        br = p.chromium.launch(executable_path=CHROME); cloud = Server()
        def visit(w=1280, h=800, extra='', state=None, fake=FAKE):
            c = br.new_context(viewport={'width': w, 'height': h}, locale='ko-KR', storage_state=state, permissions=['clipboard-read', 'clipboard-write']); c.route('**/*', lambda r: r.continue_() if '127.0.0.1' in r.request.url else r.abort())
            c.expose_function('__srv', cloud); c.add_init_script(extra + fake); g = c.new_page(); g.on('pageerror', lambda e: ok('화면 오류 없음', False, e)); return g
        S = lambda g, js: g.evaluate("async js => { const S = (await import('/trpglogbookcase/js/data/state.js')).S, R = await import('/trpglogbookcase/js/views/reader.js'), L = await import('/trpglogbookcase/js/views/lines.js'), P = await import('/trpglogbookcase/js/views/pager.js'); return eval('(async()=>{' + js + '})()'); }", js)
        def put(g, *files, **fields):
            g.set_input_files('#file', list(files)); g.wait_for_selector('#igo')
            for k, v in fields.items(): g.fill('#' + k, v)
            g.click('#igo')

        print('로그 읽기'); g = visit(); g.goto(url); g.wait_for_selector('.empty'); ok('빈 책장에 견본', '비 그친 뒤, 세탁소' in g.inner_text('#shelves')); ok('제목', g.inner_text('h1') == 'TRPG 책장' and g.title() == 'TRPG 책장')
        put(g, f('[연습] 온실[main] (1).html', STORY), iser='온실'); g.wait_for_selector('#read:not([hidden])')
        m = S(g, "const {m,b}=S.cur;return {t:m.title,d:m.date,c:m.chars.map(c=>[c.n,c.r]),ch:m.chans,k:b.msgs.reduce((o,x)=>(o[x.k]=(o[x.k]||0)+1,o),{}),r:b.msgs.filter(x=>x.k==='roll').map(x=>x.d[0])}")
        ok('제목은 첫 【 】', m['t'] == '유리 온실', m['t']); ok('날짜', m['d'] == '2026-05-30'); ok('탭 이름', m['ch'] == ['메인', '잡담'])
        ok('인물 (이름 뒤 빈칸·특수 글꼴 정리)', m['c'] == [['Naration', 'nar'], ['윤재하', 'pc'], ['도이수', 'pc'], ['구경꾼', 'pc']], m['c'])
        ok('장 제목·여백·수치', m['k']['hd'] == 3 and m['k']['gap'] == 1 and m['k']['stat'] == 1, m['k'])
        ok('판정', [(r['l'], r['tg'], r['v'], r['j']) for r in m['r']] == [('관찰력', 60, 21, 's'), ('행운', 45, 97, 'f')], m['r'])
        g.click('#back'); g.wait_for_selector('#lib:not([hidden])')
        put(g, f('2화.html', ROLL20), f('10화.txt', TEXT, 'euc-kr' if False else 'utf-8'), iser='캠페인'); g.wait_for_timeout(400); ok('여러 권은 시리즈로', '캠페인' in g.inner_text('#shelves'))
        r = g.evaluate("import('/trpglogbookcase/js/core/parser.js').then(P=>[P.parseLog(%r,'a.html'),P.parseLog(%r,'b.txt')].map(x=>x.book.msgs))" % (ROLL20, TEXT))
        ok('Roll20 판정표', [x['d'][0]['v'] for x in r[0] if x['k'] == 'roll'] == [14, 42], r[0]); ok('텍스트 이어지는 줄·대실패', r[1][1]['x'] == '안녕\n둘째 줄' and r[1][2]['d'][0]['j'] == 'x', r[1])
        g.set_input_files('#file', [f('b.html', cc([('main', '가나', '한글 확인', W)]), 'euc-kr')]); g.wait_for_selector('#igo'); ok('EUC-KR', '1줄' in g.inner_text('dialog')); g.click('dialog [data-x]')

        print('디자인'); ids = g.evaluate("import('/trpglogbookcase/js/designs/index.js').then(d=>Object.keys(d.DESIGNS))")
        for i in ids:
            for k in ('lib', 'read'): ok(f'미리보기 그림 {k}-{i}', (ROOT / f'img/{k}-{i}.jpg').exists())
        for w in (1280, 390):
            v = visit(w, 800, state=None); v.goto(url); put(v, f('a.html', STORY)); v.wait_for_selector('#read:not([hidden])')
            for i in ids:
                v.evaluate(f"import('/trpglogbookcase/js/data/state.js').then(s=>{{s.setPref('lib','{i}');s.setPref('read','{i}')}})"); v.reload(); v.wait_for_timeout(350)
                ok(f'{i} {w} 읽기', v.locator('#log .m').count() > 100 or v.locator('.book .m').count() > 0); ok(f'{i} {w} 넘침 없음', v.evaluate('document.documentElement.scrollWidth<=innerWidth'))
                S(v, "R.jump(100)"); v.wait_for_timeout(350); at = S(v, 'return S.cur.at'); ok(f'{i} {w} 줄로 가기', 85 <= at <= 101, at)
                v.click('[data-pn=toc]'); v.wait_for_timeout(300); v.keyboard.press('Escape'); v.wait_for_timeout(300); at = S(v, 'return S.cur.at'); ok(f'{i} {w} 판을 여닫아도 자리 유지', 80 <= at <= 101, at)
                v.click('#back'); v.wait_for_timeout(150); ok(f'{i} {w} 책장 넘침 없음', v.evaluate('document.documentElement.scrollWidth<=innerWidth')); v.locator('[data-open]').last.click(); v.wait_for_timeout(150)
            v.context.close()

        v = visit(extra="localStorage['shelf:pref2'] ??= '{\"lib\":\"d\",\"read\":\"d\"}';"); v.goto(url); v.wait_for_selector('.empty'); ok('없어진 디자인은 회지로', v.get_attribute('html', 'data-d') == 'a'); v.context.close()

        print('쪽 넘기기'); g.click('#shelves [aria-label="유리 온실 읽기"]'); g.wait_for_function("!document.getElementById('pgr')?.disabled")
        miss = S(g, "P.gotoPage(1);const seen=new Set(),B=()=>document.querySelector('.book:not(.meas)');for(let n=0;n<200;n++){B().querySelector('.flow').style.transition='none';B().offsetWidth;const v=B().querySelector('.view').getBoundingClientRect();B().querySelectorAll('.flow .m').forEach(e=>{for(const r of e.getClientRects())if(r.left>=v.left-2&&r.left<v.right-2)seen.add(+e.dataset.i)});if(B().querySelector('.nxt').disabled)break;P.turn(1)}return S.cur.b.msgs.map((m,i)=>i).filter(i=>L.visible(S.cur.b.msgs[i])&&!seen.has(i))"); ok('빠지는 줄 없음', miss == [], miss)
        ok('로그 속 태그는 글자로', g.evaluate('window.PWN') is None)

        print('계정'); wait = lambda v, js: v.evaluate("async js => { const S = (await import('/trpglogbookcase/js/data/state.js')).S, A = (await import('/trpglogbookcase/js/data/sync.js')).acct; for (let i = 0; i < 100 && !eval(js); i++) await new Promise(y => setTimeout(y, 50)); }", js)
        def login(v): v.click('#acBtn'); v.click('[data-do=login]:not([disabled])'); v.wait_for_selector('[data-do=logout]')
        nudge = lambda v: v.evaluate("import('/trpglogbookcase/js/data/sync.js').then(s => s.sync())"); names = lambda v: sorted(S(v, 'return S.logs.map(m=>m.title)'))
        g.click('[data-pn=share]'); g.click('#lin'); g.click('[data-do=login]:not([disabled])'); g.wait_for_selector('.mv'); ok('로그인 전 책이 몇 권인지 알림', '책 3권' in g.inner_text('.mv')); ok('옮기기 전에는 서버에 없음', cloud.u['haru']['books'] == {})
        g.click('[data-do=move]'); g.wait_for_selector('.mv', state='detached'); wait(g, "A.state === 'on' && !A.left"); ok('계정으로 옮김', len(cloud.u['haru']['books']) == 3 and len(cloud.u['haru']['parts']) == 3, g.inner_text('#acf'))
        ok('옮긴 책은 로그인 전 책장에서 빠짐', g.evaluate("import('/trpglogbookcase/js/data/storage.js').then(s => s.guest.all()).then(a => a.length)") == 0); ok('다 저장됐다고 알림', '모두 계정에' in g.inner_text('#acst')); g.click('dialog [data-x]')
        ph = visit(390, 800); ph.goto(url); login(ph); ok('옮길 책이 없으면 안 물어봄', ph.locator('.mv').count() == 0); ok('계정 창 넘침 없음', ph.evaluate("(d => d.scrollWidth <= d.clientWidth)(document.getElementById('dlg'))")); ph.click('dialog [data-x]')
        ok('다른 기기에 같은 책장', names(ph) == names(g) and len(names(ph)) == 3, names(ph)); ok('본문은 펼칠 때 받음', 'part' not in cloud.log); ok('폰 책장 넘침 없음', ph.evaluate('document.documentElement.scrollWidth<=innerWidth'))
        ph.click('#shelves [aria-label="유리 온실 읽기"]'); ph.wait_for_selector('#read:not([hidden])'); ok('다른 기기에서 본문이 보임', '번 화분이 없네' in S(ph, 'return JSON.stringify(S.cur.b)'))
        S(ph, 'R.toggleMark(9);R.jump(120)'); ph.wait_for_timeout(600); nudge(ph); ph.click('#back'); nudge(g); at = g.evaluate("(async()=>{const S=(await import('/trpglogbookcase/js/data/state.js')).S;return JSON.parse(localStorage['shelf:pos:'+S.logs.find(m=>m.title==='유리 온실').id]).i})()")
        ok('책갈피가 건너옴 (읽는 중인 책에도)', S(g, 'return S.cur.m.marks.length') == 1 and S(g, 'return S.logs.includes(S.cur.m)')); ok('읽던 자리가 건너옴', 100 <= at <= 121, at)
        cloud.down = True; S(ph, "const m=S.logs.find(m=>m.title!=='유리 온실');m.memo='끊긴 동안';(await import('/trpglogbookcase/js/data/storage.js')).save(m,1)"); wait(ph, "A.state === 'net' && A.left === 1"); ok('연결이 끊기면 알림', '연결하지 못했어요' in ph.inner_text('#where'))
        ph.reload(); ph.wait_for_selector('#shelves .open, #shelves [data-open]'); ok('끊긴 채 다시 열어도 책장이 보임', len(names(ph)) == 3); cloud.down = False; nudge(ph); nudge(g); ok('다시 연결되면 올라감', S(g, "return S.logs.some(m=>m.memo==='끊긴 동안')"))
        S(ph, "const m=S.logs.find(m=>m.memo);m.memo='폰';(await import('/trpglogbookcase/js/data/storage.js')).save(m,1)"); ph.wait_for_timeout(30); S(g, "const m=S.logs.find(m=>m.memo);m.memo='컴퓨터';(await import('/trpglogbookcase/js/data/storage.js')).save(m,1)"); nudge(ph); nudge(g); nudge(ph)
        ok('같은 책을 둘 다 고치면 나중 것', S(ph, 'return S.logs.find(m=>m.memo).memo') == '컴퓨터' == S(g, 'return S.logs.find(m=>m.memo).memo'))
        put(ph, f('폰.html', cc([('main', '폰', '폰에서 넣은 로그', W)]))); ph.wait_for_selector('#read:not([hidden])'); ph.click('#back'); nudge(ph); nudge(g); ok('새로 넣은 책이 건너옴', len(names(g)) == 4)
        ph.click('[aria-label="폰 책 정보"]'); ph.click('#del'); ph.click('#del'); ph.wait_for_timeout(200); nudge(ph); nudge(g); ok('버린 책은 양쪽에서 사라짐', len(names(g)) == 3 and len(cloud.u['haru']['parts']) == 3, names(g))
        ot = visit(extra="window.FAKE_UID='other';"); ot.goto(url); login(ot); ot.click('dialog [data-x]'); ok('다른 사람 계정에는 안 보임', names(ot) == []); put(ot, f('남.html', TEXT)); ot.wait_for_selector('#read:not([hidden])'); ot.click('#back'); nudge(ot); nudge(g); ok('남의 책이 섞이지 않음', len(names(g)) == 3)
        ot.click('#acBtn'); ot.click('[data-do=leave]'); ok('탈퇴는 한 번 더 물어봄', 'other' in cloud.u); ot.click('[data-do=leave]'); ot.wait_for_selector('dialog', state='hidden'); ok('탈퇴하면 서버에서 지움', 'other' not in cloud.u and names(ot) == []); ot.context.close()
        ph.click('#acBtn'); ph.click('[data-do=logout]'); ph.wait_for_selector('dialog', state='hidden'); ok('로그아웃하면 이 기기에서 치움', names(ph) == [] and ph.inner_text('#acBtn') == '로그인' and not any('haru' in d['name'] for d in ph.evaluate('indexedDB.databases()'))); ok('로그아웃해도 서버에는 남음', len(cloud.u['haru']['parts']) == 3)
        login(ph); ok('다시 로그인하면 돌아옴', len(names(ph)) == 3); ph.context.close()

        print('공유'); g.wait_for_selector('#lf'); g.click('#pn .x')
        g.click('[data-pn=cast]'); g.locator('.who2', has=g.locator('input[value="도이수"]')).locator('input[type=checkbox]').check(); g.click('[data-pn=share]'); g.wait_for_selector('#lf')
        g.locator('#lf .ckl', has_text='잡담').locator('input').uncheck(); g.check('#lad'); g.fill('#lpw', '유리온실60번'); g.click('#lgo'); g.wait_for_selector('.made', timeout=20000); link = g.input_value('#lurl')
        g.click('#cp2'); ok('링크와 비밀번호 복사', '유리온실60번' in g.evaluate('navigator.clipboard.readText()')); srv_raw = g.evaluate('localStorage.srv')
        ok('서버에는 암호문만', '화분' not in g.evaluate('atob(Object.values(JSON.parse(localStorage.srv))[0].data)') and '유리온실60번' not in srv_raw)
        st = {'cookies': [], 'origins': [{'origin': url[:-5], 'localStorage': [{'name': 'srv', 'value': srv_raw}, {'name': 'shelf:pref2', 'value': '{"read":"b"}'}]}]}
        v = visit(390, 800, state=st); v.goto(link); v.wait_for_selector('#gpw'); ok('성인용 알림', '성인' in v.inner_text('#gate')); ok('열기 전에는 제목도 안 보임', '유리 온실' not in v.content())
        v.fill('#gpw', '틀린비밀번호'); v.click('#ggo'); v.wait_for_function("document.getElementById('ger').textContent"); ok('틀린 비밀번호', '맞지 않아요' in v.inner_text('#ger'))
        v.fill('#gpw', '유리온실60번'); v.click('#ggo'); v.wait_for_selector('#read:not([hidden])', timeout=20000); body = S(v, 'return JSON.stringify([S.cur.m,S.cur.b])')
        ok('내용이 보임', '번 화분이 없네' in body); ok('고르지 않은 탭은 빠짐', '잡담비밀단어' not in body and '구경꾼' not in body); ok('숨긴 인물은 이름까지 빠짐', '어제까지는' not in body and '[ 도이수 ]' not in body and '"n":"도이수"' not in body)
        ok('보낸 사람의 디자인', v.get_attribute('html', 'data-d') == 'a'); ok('공유받은 책은 다시 공유 못 함', v.locator('[data-pn=share]').is_hidden())
        v.reload(); v.wait_for_selector('#read:not([hidden])', timeout=20000); ok('새로고침해도 다시 안 묻음', True); v.click('#back'); v.wait_for_selector('#lib:not([hidden])'); ok('내 디자인은 그대로', S(v, "return (await import('/trpglogbookcase/js/data/state.js')).pref.read") == 'b'); ok('내 책장에 안 섞임', S(v, 'return S.logs.length') == 0)
        v.goto(url + '#s-' + 'x' * 20); v.wait_for_timeout(300); ok('없는 링크', '없는 링크' in v.inner_text('#gate')); v.context.close()
        g.click('#ls [data-r]'); g.click('#ls [data-r]'); g.wait_for_timeout(300); ok('그만 공유', g.evaluate('localStorage.srv') == '{}')
        v = visit(extra='window.FAKE_STRANGER=1;'); v.goto(url); put(v, f('a.html', STORY)); v.click('[data-pn=share]'); v.click('#lin'); v.click('[data-do=login]:not([disabled])'); v.click('[data-do=move]'); v.wait_for_selector('.mv', state='detached'); v.click('dialog [data-x]'); v.wait_for_timeout(200); ok('주인이 아니면 링크 못 만듦', '사이트 주인만' in v.inner_text('#lk') and v.locator('#exp').count() == 1); v.context.close()

        v = visit(fake=''); v.route('**/trpglogbookcase/config.js', lambda r: r.fulfill(content_type='text/javascript', body='export const FIREBASE_CONFIG = null, ADMIN_UID = "";')); v.goto(url); put(v, f('a.html', STORY)); v.click('[data-pn=share]'); v.wait_for_timeout(300)
        ok('Firebase 없이도 파일 내보내기는 됨', '준비 중' in v.inner_text('#lk') and v.locator('#exp').count() == 1); v.goto(url + '#s-' + 'x' * 20); v.wait_for_timeout(300); ok('Firebase 없을 때 링크', '열 수 없는 링크' in v.inner_text('#gate')); v.context.close()

        print('파일')
        with g.expect_download() as d: g.click('#exp')
        html = Path(d.value.path()).read_text(); ok('HTML 내보내기', d.value.suggested_filename == '유리 온실.html' and '번 화분이 없네' in html and '<script' not in html)
        g.click('#back')
        with g.expect_download() as d: g.click('#backup')
        v = visit(); v.goto(url); v.set_input_files('#jfile', d.value.path()) if str(d.value.path()).endswith('.json') else v.set_input_files('#jfile', {'name': 'b.json', 'mimeType': 'application/json', 'buffer': Path(d.value.path()).read_bytes()}); v.wait_for_timeout(500); ok('백업 되돌리기', S(v, 'return S.logs.length') == 3, S(v, 'return S.logs.length')); v.context.close()
        g.locator('.more').first.click(); g.click('#del'); g.click('#del'); g.wait_for_timeout(300); ok('책 버리기', S(g, 'return S.logs.length') == 2)
        br.close()
    srv.shutdown(); print(f'{passed}개 통과, {len(failed)}개 실패'); raise SystemExit(bool(failed))

if __name__ == '__main__': main()
