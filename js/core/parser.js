// 로그 파일을 읽어 { title, date, book } 으로 바꾼다. (코코포리아 / Roll20 / 그 밖의 HTML·텍스트)
// book.msgs 한 줄: { t: 탭 번호, k: 종류, s: 인물 번호, x: 글, d: 주사위 }
// 종류 k: hd 장 제목 / card 제목 밑 안내 / note 판정 안내 / say 대사 / nar 이름 없는 지문 / whis 귓속말 / roll 주사위 / stat 수치 변화 / gap 여백
const BLOCK=/^(P|DIV|LI|TR|H[1-6]|DT|DD|SECTION|BLOCKQUOTE)$/;
const DEAD='SCRIPT,STYLE,.avatar,.by,.tstamp,.spacer,.flyout'.toLowerCase();
export const hexOf=s=>{s=(s||'').trim();let m=/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);if(m){let h=m[1];return '#'+(h.length<6?[...h].map(c=>c+c).join(''):h).toLowerCase()}
  m=/^rgba?\((\d+)\D+(\d+)\D+(\d+)/.exec(s);return m?'#'+m.slice(1,4).map(n=>(+n).toString(16).padStart(2,'0')).join(''):''};
const colOf=el=>hexOf((/(?:^|;)\s*color\s*:\s*([^;]+)/i.exec(el.getAttribute('style')||'')||[])[1]);
export const txt=x=>typeof x==='string'?x:x.map(s=>s.x).join('');
function rich(el){
  const out=[];const same=(a,b)=>['b','i','s','c','u','d'].every(k=>a[k]===b[k]);
  const put=(x,s)=>{const p=out[out.length-1];p&&same(p,s)?p.x+=x:out.push({...s,x})};
  const pre=!el.querySelector('br')&&/\S\s*\n\s*\S/.test(el.textContent)&&!el.children.length;
  (function walk(n,s){for(const c of n.childNodes){
    if(c.nodeType===3){put(pre?c.data.trim().replace(/[ \t]*\n[ \t]*/g,'\n'):c.data.replace(/\s+/g,' '),s);continue}
    if(c.nodeType!==1||c.matches(DEAD))continue;
    const t=c.tagName;
    if(t==='BR'){put('\n',s);continue}
    if(t==='IMG'){const u=c.getAttribute('src')||'';if(/^https:/.test(u))put(c.alt||'그림',{...s,u});continue}
    if(c.classList.contains('inlinerollresult')){const h=c.getAttribute('title')||c.getAttribute('original-title')||'';put(c.textContent.trim(),{...s,d:new DOMParser().parseFromString(h,'text/html').body.textContent.trim()||'주사위'});continue}
    const q={...s};
    if(t==='B'||t==='STRONG')q.b=1;if(t==='I'||t==='EM')q.i=1;if(t==='S'||t==='DEL')q.s=1;
    if(t==='A'&&/^https?:/.test(c.getAttribute('href')||''))q.u=c.getAttribute('href');
    const k=colOf(c);if(k)q.c=k;
    if(BLOCK.test(t))put('\n',s);walk(c,q);if(BLOCK.test(t))put('\n',s);
    if(t==='TD'||t==='TH')put(' ',s);
  }})(el,{});
  if(!out.length)return '';
  out[0].x=out[0].x.trimStart();out[out.length-1].x=out[out.length-1].x.trimEnd();
  for(const o of out)o.x=o.x.replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n');
  const r=out.filter(o=>o.x);
  if(!r.length)return '';
  return r.every(o=>Object.keys(o).length===1)?r.map(o=>o.x).join(''):r;
}
const judge=s=>/대성공|クリティカル|決定的|critical/i.test(s)?'c':/대실패|펌블|致命的|ファンブル|fumble/i.test(s)?'x':/실패|失敗|fail/i.test(s)?'f':/성공|成功|スペシャル|success/i.test(s)?'s':'';
function rollLine(line){
  const p=line.split(/\s*[＞→]\s*|\s+>\s+/);
  if(p.length<2||!/＞|\s>\s/.test(line)||!/\d*[dDbB]\d+|^s?(CC|RES|CBR|SAN|FAR|DX|SW|K\d|NC|AL|ET|RT|ST|FT|choice)/i.test(p[0]))return null;
  const h=p[0].replace(/^#\d+\s*/,''),tg=(/[<＜]=?\s*(\d+)/.exec(h)||[])[1];
  let l=(/【\s*(.+?)\s*】/.exec(h)||[])[1];
  if(!l){const rest=h.replace(/^\s*(?:(?:x|rep|repeat)\d+\s+)?\S+\s*/i,'').replace(/\([^()]*\d[dDbB<＜][^()]*\)[\s\S]*$/,'').trim();l=/^\(/.test(rest)?'':rest}
  let v,i=p.length;while(--i>0){const m=/^(-?\d+)(?!\s*[,，]\s*\d)/.exec(p[i]);if(m){v=+m[1];break}}
  const last=p[p.length-1].trim(),r=/^-?\d[\d,\[\]+\-*\s]*$/.test(last)?'':last;
  const f=(h.match(/\d*[dDbB]\d+[^\s)]*/)||[h.trim().split(/\s/)[0]])[0];
  return {l:l||'',f,tg:tg?+tg:null,v:v===undefined?null:v,r:v!==undefined&&r===String(v)?'':r,j:judge(r)};
}
export const NAR=/^(nar+at(?:ion|or|er)|나레이션|내레이션|나레|해설|지문|ナレーション|kp|gm|dm|키퍼|수호자|마스터|keeper)$/i,isNar=n=>[n,n.replace(/\s*\(.*?\)\s*/g,''),(/\((.+?)\)/.exec(n)||[])[1]||''].some(x=>NAR.test(x)&&!/^\((to|from)/i.test(n));
const CH={main:'메인','メイン':'메인',info:'정보','情報':'정보',other:'잡담','雑談':'잡담'};
export class Book{
  constructor(src){this.src=src;this.spk=[];this.col=[];this.chans=[];this.msgs=[];this.card=''}
  chan(t){t=(t||'main').trim();t=CH[t.toLowerCase()]||t;let i=this.chans.indexOf(t);return i<0?this.chans.push(t)-1:i}
  who(n){let i=this.spk.indexOf(n);if(i<0){i=this.spk.push(n)-1;this.col.push({})}return i}
  add(ch,name,x,color,o={}){
    const n=(name||'').normalize('NFKC').replace(/\s+/g,' ').trim(),t=this.chan(ch),s=txt(x).trim(),push=m=>this.msgs.push({t,...m});
    const br=/^(?:【\s*(.*?)\s*】|《\s*(.*?)\s*》|〈\s*(.*?)\s*〉|\[\s*(.*?)\s*\]|[■◆▼●]\s*(.+))$/.exec(n);
    const lines=s.split('\n'),rolls=[],rest=[];
    if(!o.d)for(const l of lines){const r=rollLine(l);r?rolls.push(r):rest.push(l)}
    if(br&&!rolls.length){const h=br.slice(1).find(z=>z!==undefined)||'';
      if(/[\p{L}\p{N}]/u.test(h)&&!/^(system|info|시스템|안내|정보|판정)$/i.test(h)){if(this.card!==h){push({k:'hd',x:h});this.card=h}if(s)push({k:'card',x})}
      else if(s)push({k:'note',x:/^【[^】]*】$/.test(s)?s.slice(1,-1).trim():x});
      return}
    if(!s&&!o.d)return;
    this.card='';
    const st=/^\[\s*(.+?)\s*\]\s*(.+?)\s*[:：]\s*(-?\d+)\s*→\s*(-?\d+)$/.exec(s);
    if(st){push({k:'stat',x:s,a:st.slice(1,5)});return}
    const nar=!n||isNar(n)||/^(system|시스템)$/i.test(n);
    if(nar&&/^[.。·]$/.test(s)){const p=this.msgs[this.msgs.length-1];if(p&&p.k!=='gap')push({k:'gap',x:''});return}
    if(nar&&s.length<44&&!s.includes('\n')&&!/판정|주사위/.test(s)&&/^(■|◆|▼|◇|□|#{1,3} |={2,}|[─━―-]{3,}|【.+】$|《.+》$)/.test(s)){const h=s.replace(/^[■◆▼◇□#=─━―\-【《\s]+|[=─━―\-】》\s]+$/g,'');if(h)push({k:'hd',x:h});else push({k:'gap',x:''});return}
    const w=n?this.who(n):-1;
    if(w>=0&&color){const c=this.col[w];c[color]=(c[color]||0)+1}
    if(o.d){push({k:'roll',s:w,x:'',d:o.d});return}
    if(rolls.length){const a=rest.join('\n').trim();if(a)push({k:'say',s:w,x:a});push({k:'roll',s:w,x:'',d:rolls});return}
    push({k:w<0?'nar':o.k||'say',s:w,x,...(o.at?{at:o.at}:{})});
  }
}
function ccfolia(doc){
  const ps=[...doc.querySelectorAll('p,div,li')].filter(p=>p.children.length>=3&&[0,1,2].every(i=>p.children[i].tagName==='SPAN')&&/^\s*\[.*\]\s*$/.test(p.children[0].textContent));
  if(!ps.length)return null;
  const b=new Book('코코포리아');
  for(const p of ps)b.add(p.children[0].textContent.trim().slice(1,-1),p.children[1].textContent,rich(p.children[2]),colOf(p));
  return b;
}
function roll20(doc){
  const ms=[...doc.querySelectorAll('.message')].filter(m=>/\b(general|emote|desc|rollresult|whisper|private)\b/.test(m.className));
  if(!ms.length)return null;
  const b=new Book('Roll20');let who='';b.ava={};
  for(const m of ms){
    const by=m.querySelector('.by'),c=m.classList;
    if(by)who=by.textContent.replace(/[:：]\s*$/,'').trim();
    const av=m.querySelector('.avatar img');if(av&&who){const u=av.getAttribute('src')||'';if(/^(https:|data:image\/)/.test(u)&&u.length<90000)b.ava[who.normalize('NFKC').replace(/\s+/g,' ')]=u}
    const at=(m.querySelector('.tstamp')||{}).textContent||'';
    const rolled=m.querySelector('.rolled');
    if(c.contains('rollresult')&&rolled){const f=(m.querySelector('.formula')||{}).textContent||'';b.add('main',who,'','',{d:[{l:'',f:f.replace(/^\s*rolling\s*/i,'').trim(),tg:null,v:+rolled.textContent.trim()||0,r:'',j:''}]});continue}
    const tp=m.querySelector('[class*=sheet-rolltemplate]');
    if(tp){
      const rows=[...tp.querySelectorAll('tr')].map(r=>[...r.children].map(x=>x.textContent.replace(/\s+/g,' ').trim()).filter(Boolean)),kv=rows.filter(r=>r.length>1),pick=re=>(kv.find(r=>re.test(r[0]))||[])[1];
      const v=pick(/굴림|주사위|roll|ロール|出目/i),r=pick(/결과|판정|result/i)||'',tg=pick(/기준|목표|value|target|技能/i);
      const l=((rows.find(r=>r.length===1)||[])[0]||(tp.querySelector('caption')||{}).textContent||'').trim();
      if(v&&/\d/.test(v)){b.add('main',who,'','',{d:[{l,f:'',tg:tg?parseInt((/\d+/.exec(tg)||[])[0])||null:null,v:+/-?\d+/.exec(v)[0],r,j:judge(r)}]});continue}
      if(rows.length){b.add('main',who,rows.map(r=>r.join('  ')).join('\n'),'');continue}
    }
    const nameless=c.contains('desc')||c.contains('emote');
    b.add('main',nameless?'':who,rich(m),'',{at,k:c.contains('private')||c.contains('whisper')?'whis':'say'});
  }
  return b;
}
function plain(lines,src){
  const b=new Book(src),A=/^\[([^\]\n]{1,24})\]\s*(.{0,40}?)\s*[:：]\s*([\s\S]*)$/,B=/^([^\s:：()（）"“][^:：\n]{0,22}?)\s*[:：]\s+([\s\S]+)$/;
  const tab=lines.filter(l=>A.test(l.s)).length>lines.length*.25;
  for(const l of lines){let m;
    if((m=A.exec(l.s)))b.add(m[1],m[2],m[3].trim(),l.c);
    else if(tab&&b.msgs.length&&l.t){const p=b.msgs[b.msgs.length-1];if(typeof p.x==='string'&&p.k!=='roll')p.x+='\n'+l.s}
    else if((m=B.exec(l.s))&&!/^https?$/.test(m[1]))b.add('main',m[1],m[2],l.c);
    else b.add('main','',l.s,l.c)}
  return b;
}
export function parseLog(text,name){
  let b,title='';
  if(/\.html?$/i.test(name)||/^\s*<(!doctype|html|head|body|p|div|meta)/i.test(text)){
    const doc=new DOMParser().parseFromString(text,'text/html');
    title=doc.title.trim();
    b=ccfolia(doc)||roll20(doc);
    if(!b){
      doc.querySelectorAll('script,style,nav,button').forEach(e=>e.remove());
      const sel='p,div,li,tr,dt,dd,h1,h2,h3,h4,h5,h6';
      let ls=[...doc.body.querySelectorAll(sel)].filter(e=>!e.querySelector(sel)).map(e=>({s:txt(rich(e)),c:colOf(e)})).filter(l=>l.s);
      if(ls.length<3)ls=txt(rich(doc.body)).split('\n').filter(s=>s.trim()).map(s=>({s:s.trim(),t:1}));
      b=plain(ls,'HTML');
    }
  }else b=plain(text.split(/\r?\n/).filter(s=>s.trim()).map(s=>({s:s.trim(),t:1})),'텍스트');
  while(b.msgs.length&&b.msgs[b.msgs.length-1].k==='gap')b.msgs.pop();
  let t=name.replace(/\.(html?|txt)$/i,'').replace(/_/g,' ').replace(/\s*\(\d+\)\s*$/,'').replace(/\s*\[(main|all|info|other|메인|전체|정보|잡담|メイン|全体)\]\s*$/i,'').replace(/^Chat Log for /i,'').trim();
  if(b.msgs[0]&&b.msgs[0].k==='hd'&&!/^\d|도입|오프닝|opening/i.test(b.msgs[0].x))t=b.msgs[0].x;
  else if(title&&!/^ccfolia|chat log|^logs?$/i.test(title))t=title;
  const d=/(20\d\d)\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/.exec(b.msgs.slice(0,12).map(m=>txt(m.x)).join('\n'));
  return {title:t||'제목 없는 로그',date:d?`${d[1]}-${d[2].padStart(2,0)}-${d[3].padStart(2,0)}`:'',book:b};
}
