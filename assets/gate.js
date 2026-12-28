/* 입장 확인: QR 에서 학번을 읽어 재학생 명단과 대조하고 입장/퇴장을 적는다.
   서버 없이 기기끼리 맞춘다. 모든 기기가 기록 전체를 나눠 갖고, 서로 빠진 기록을 채워 준다. 기록은 암호화해서 주고받는다. */
(()=>{
"use strict";
const L=window.LIVE,$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],esc=t=>String(t??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),f=n=>Number(n).toLocaleString('ko-KR'),p2=n=>String(n).padStart(2,'0'),hm=t=>{const d=new Date(t);return p2(d.getHours())+':'+p2(d.getMinutes())},full=t=>{const d=new Date(t);return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())+' '+hm(t)+':'+p2(d.getSeconds())};
const mem={get(k){try{return localStorage.getItem('kwg_'+k)}catch(e){return null}},set(k,v){try{v===null?localStorage.removeItem('kwg_'+k):localStorage.setItem('kwg_'+k,v)}catch(e){}}};
/* ── 기록 ── [기기, 순번, 시각, 학번, 종류(1 입장, 0 퇴장, 2 취소, 9 초기화), 방법, QR 표식, 취소할 기록, 봉한 학번]. 학번은 변환값으로만 적는다 */
const ME=Math.random().toString(36).slice(2,9),log=new Map(),vec={},id=e=>e[0]+'.'+e[1];let my=0,inside=new Map(),live=[],gone=new Set(),visited=new Set(),resetAt=0,changed=0,open=false,since0=Date.now();
const okEv=e=>Array.isArray(e)&&typeof e[0]==='string'&&Number.isInteger(e[1])&&e[1]>0&&typeof e[2]==='number'&&[0,1,2,9].includes(e[4]);
function add(list){let n=0;for(const e of list)if(okEv(e)&&!log.has(id(e))){log.set(id(e),e);n++;while(log.has(e[0]+'.'+((vec[e[0]]||0)+1)))vec[e[0]]=(vec[e[0]]||0)+1}if(n)derive();return n}
function derive(){resetAt=0;gone=new Set();for(const e of log.values()){if(e[4]===9)resetAt=Math.max(resetAt,e[2]);if(e[4]===2)gone.add(e[7])}
 live=[...log.values()].filter(e=>e[4]<2&&e[2]>resetAt).sort((a,b)=>a[2]-b[2]||(id(a)<id(b)?-1:1));inside=new Map();visited=new Set();
 for(const e of live){if(gone.has(id(e)))continue;if(e[4]===1){visited.add(e[3]);if(!inside.has(e[3]))inside.set(e[3],e[2])}else inside.delete(e[3])}changed=Date.now()}
const save=()=>{if(!open)return;try{add(JSON.parse(mem.get('log2')||'[]'))}catch(e){}mem.set('log2',JSON.stringify([...log.values()]))};
const lastOf=s=>{for(let i=live.length-1;i>=0;i--)if(live[i][3]===s&&!gone.has(id(live[i])))return live[i]};
function write(s,k,m,u,r,z){const prev=s?lastOf(s):null,e=[ME,++my,Math.max(Date.now(),(prev?prev[2]:0)+1,k===9?Math.max(0,...[...log.values()].map(x=>x[2]))+1:0,resetAt+1),s,k,m||'',u||'',r||'',z||''];add([e]);save();say([e]);tell();draw();return e}
/* ── 기기끼리 맞추기 ── */
const peers={};let lastFill={};
async function say(ev){try{L.raw('g',await L.gateSeal({i:ME,v:vec,e:ev||[]}))}catch(e){}}
async function fill(who){const p=peers[who];if(!p)return;const miss=[];for(const e of log.values())if(e[1]>(p.v[e[0]]||0))miss.push(e);for(let i=0;i<miss.length;i+=200)await say(miss.slice(i,i+200))}
L.onGate=async b=>{if(!open)return;let m;try{m=await L.gateOpen(b)}catch(e){return}if(!m||m.i===ME||typeof m.v!=='object')return;peers[m.i]={v:m.v,at:Date.now()};
 if(add(m.e||[])){save();tell();draw()}
 const lacks=Object.keys(vec).some(d=>vec[d]>(m.v[d]||0)),n=Date.now();if(lacks&&n-(lastFill[m.i]||0)>1500){lastFill[m.i]=n;setTimeout(()=>fill(m.i),80+Math.random()*500)}
 if(Object.keys(m.v).some(d=>m.v[d]>(vec[d]||0))&&n-(lastFill._||0)>700){lastFill._=n;say()}};
setInterval(()=>{if(open)say()},3000);
/* ── 중계 화면에 인원 보내기: 숫자와 시각만 나간다 ── */
let ct=0,off=0,rep=0;const at=()=>hm(Math.max(resetAt,live.length?live[live.length-1][2]:0,...(gone.size?[changed]:[])));
let tt=0;const tell=()=>{if(!tt)tt=setTimeout(()=>{tt=0;send_()},120)};
function send_(){if(!open||!log.size)return;ct=Math.max(Date.now(),L.gateTs()+1);L.count({now:inside.size,at:at()},ct)}
setInterval(()=>{if(!open||!log.size)return;const g=L.get().gate;if(g.now!==inside.size){off=off||Date.now();if(Date.now()-off>1400&&Date.now()-since0>6000){off=0;tell()}}else{off=0;if(ct&&++rep%5===0)L.count({now:g.now,at:g.at},L.gateTs())}},700+Math.random()*200);
/* ── QR ── */
const QR=/_KW\s*0?(\d{10})(\d{8})(\d{6})(\d+)/,NUM=/^0?(20\d{8})(20\d{6})(\d{6})(\d+)$/;let roster=new Set(),salt='',known={};try{known=JSON.parse(mem.get('known')||'{}')}catch(e){}
function parse(raw){const d=raw.replace(/\D/g,''),m=raw.match(QR)||d.match(NUM);if(m){const[,s,y,h,u]=m,t=new Date(+y.slice(0,4),y.slice(4,6)-1,+y.slice(6),+h.slice(0,2),+h.slice(2,4),+h.slice(4)).getTime();return{s,t,u:y+h+u}}return d.length===10?{s:d}:null}
/* 빠르게 이어 찍어도 순서대로 처리한다 */
let line=Promise.resolve();const scan=raw=>{const into=mode==='in';line=line.then(()=>scan_(raw,into)).catch(()=>show('no','처리 안 됨','다시 찍어 주세요.'))};
async function scan_(raw,into){const q=parse(raw.trim().slice(0,200));if(!q)return show('no','인식 실패','QR을 다시 찍거나 학번 10자리를 입력하세요.');const st={s:q.s},k=await L.token(q.s,salt),w=[];
 if(!roster.has(k))return show('no',into?'입장 불가':'명단에 없음','재학생 명단에 없는 학번입니다.',st);
 if(q.t&&Math.abs(Date.now()-q.t)>6e5)w.push('QR 생성 시각이 '+full(q.t).slice(5,16)+'입니다. 캡처 화면인지 확인하세요.');
 if(into&&inside.has(k))return show('warn','이미 입장함',hm(inside.get(k))+'에 입장한 학생입니다. 인원은 늘지 않습니다.',st,w);
 if(!into&&!inside.has(k))return show('warn','입장 기록 없음','퇴장 처리하지 않았습니다. 인원은 줄지 않습니다.',st,w);
 if(into&&q.u&&live.some(e=>e[6]===q.u&&e[4]===1&&!gone.has(id(e))))w.push('전에 입장할 때 쓴 QR과 같은 코드입니다.');
 known[k]=q.s;mem.set('known',JSON.stringify(known));const e=write(k,into?1:0,q.u?'qr':'manual',q.u,'',await L.seal(q.s));show(into?'in':'out',into?'입장':'퇴장',into?'재학생 확인 완료':'참석 인원에서 뺐습니다',st,w,id(e))}
/* ── 화면 ── */
let mode=new URLSearchParams(location.search).get('mode')||mem.get('mode')||'in',tab='scan',only=false;
const touch=matchMedia('(pointer:coarse)').matches,focus_=()=>{if(tab==='scan'&&open&&!touch)$('#in').focus()};
const idle=t=>{$('#res').className='idle';$('#res').innerHTML='<div class="st">'+(t||(mode==='in'?'입장할':'퇴장할')+' 학생의 도서관 QR을 찍으세요')+'</div>'};
const setMode=m=>{mode=m==='out'?'out':'in';mem.set('mode',mode);document.body.className=mode;$$('[data-m]').forEach(b=>{b.classList.toggle('on',b.dataset.m===mode);b.setAttribute('aria-pressed',b.dataset.m===mode)});$('#in').placeholder=(mode==='in'?'입장':'퇴장')+'할 학생의 도서관 QR을 리더기로 찍으세요';idle();focus_()};
let ac;const beep=k=>{try{ac=ac||new AudioContext();ac.resume();const t=ac.currentTime;(k==='in'?[[880,0],[1320,.09]]:k==='out'?[[880,0],[590,.09]]:[[240,0],[240,.2]]).forEach(([h,d])=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=h;o.type=k==='no'?'square':'sine';g.gain.value=.14;o.connect(g);g.connect(ac.destination);o.start(t+d);o.stop(t+d+(k==='no'?.15:.08))});navigator.vibrate&&navigator.vibrate(k==='in'||k==='out'?60:[90,60,90])}catch(e){}};
function show(c,t,d,s,w,u){const e=$('#res');e.className=c;e.innerHTML='<div class="st">'+t+'</div><div class="ds">'+esc(d)+'</div>'+(s?'<div class="nm">'+esc(s.n||s.s)+'</div>'+(s.n?'<div class="mt">'+esc(s.s+'  '+s.d)+'</div>':''):'')+(w||[]).map(x=>'<div class="wr">'+esc(x)+'</div>').join('')+(u?'<button data-u="'+u+'">방금 처리 취소</button>':'');beep(c==='warn'?'no':c)}
function draw(){const n=inside.size,need=L.get().quorum.need||766,d=need-n;$('#n').textContent=f(n);$('.bar').classList.toggle('full',d<=0);$('.bar i').style.width=Math.min(100,n/need*100)+'%';$('#left').textContent=(d>0?'개회까지 '+f(d)+'명 남았습니다.':'개회 정족수를 채웠습니다.')+' (정족수 '+f(need)+'명)';
 $('#rc').innerHTML=live.slice(-30).reverse().map(e=>{const s={n:known[e[3]]||'다른 기기에서 '+(e[4]?'입장':'퇴장'),d:''},x=gone.has(id(e));return'<div class="ri'+(x?' cx':'')+'"><span class="k'+(e[4]?'':' o')+'">'+(e[4]?'입장':'퇴장')+'</span><b>'+esc(s.n)+'</b><span class="d">'+esc(s.d)+'</span><span class="sub">'+hm(e[2])+'</span>'+(x?'':'<button data-u="'+id(e)+'">취소</button>')+'</div>'}).join('')||'<p class="sub">아직 기록이 없습니다.</p>'}
function link(){const up=L.relays().filter(r=>r.up).length,k=1+Object.values(peers).filter(p=>Date.now()-p.at<9000).length,t=up?'중계와 연동 중, 입장 확인 기기 '+k+'대':navigator.onLine===false?'인터넷 끊김. 기록은 저장되고, 연결되면 반영됩니다':'연결하는 중';$('#rl').className=up?'ok':'';if($('#rl span').textContent!==t)$('#rl span').textContent=t}setInterval(link,500);
$$('[data-m]').forEach(b=>b.onclick=()=>setMode(b.dataset.m));
$$('[data-t]').forEach(b=>b.onclick=()=>{tab=b.dataset.t;$$('[data-t]').forEach(x=>x.classList.toggle('on',x===b));['scan','manage'].forEach(t=>$('#t-'+t).hidden=t!==tab);if(tab!=='scan')camOff();focus_()});
document.addEventListener('click',e=>{const u=e.target.dataset&&e.target.dataset.u;if(u){const x=log.get(u),in_=!!e.target.closest('#rc');if(!x||gone.has(u))return;if(lastOf(x[3])!==x)return alert('이 학생의 가장 최근 기록부터 취소하세요.');if(in_&&!confirm('이 기록을 취소할까요?'))return;write(x[3],2,'','',u);if(!in_)idle('취소했습니다')}if(!e.target.closest('button,input,a'))focus_()});
/* QR 리더기: 글자를 빠르게 치고 Enter 를 누르는 키보드로 잡힌다. Enter 를 안 보내는 리더기와 커서가 다른 곳에 있는 경우도 받아 준다 */
let it=0;const take=()=>{clearTimeout(it);const v=$('#in').value;$('#in').value='';if(v.trim())scan(v)};
$('#in').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();take()}});
$('#in').addEventListener('input',()=>{clearTimeout(it);if($('#in').value.replace(/\D/g,'').length>=25)it=setTimeout(take,250)});
document.addEventListener('keydown',e=>{if(open&&tab==='scan'&&!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)&&(e.key.length===1||e.key==='Enter'&&$('#in').value)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){if(e.key===' '&&e.target.tagName==='BUTTON')return;$('#in').focus()}},true);
const csv=(name,rows)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(c=>'"'+String(c??'').replace(/"/g,'""').replace(/^[=+\-@]/,"'$&")+'"').join(',')).join('\r\n')],{type:'text/csv'}));a.download=name+'_'+full(Date.now()).slice(5,16).replace(/\D/g,'')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
/* 내려받기: 이 기기에서 찍은 학생은 바로, 다른 기기까지 합친 전체는 열람 키가 있어야 학번이 풀린다 */
const rows=name=>{const by=new Map();for(const e of live)if(!gone.has(id(e))){if(!by.has(e[3]))by.set(e[3],[]);by.get(e[3]).push(e)}return[...by].map(([k,ev])=>{const n=name(k);if(!n)return null;const i=ev.find(e=>e[4]===1),o=ev.filter(e=>e[4]===0).pop();return[n,inside.has(k)?'참석 중':'퇴장',i?full(i[2]):'',o?full(o[2]):'']}).filter(Boolean).sort((a,b)=>a[0]<b[0]?-1:1)},HD=['학번','현재','첫 입장','마지막 퇴장'];
$('#x1').onclick=()=>csv('총회_이기기에서찍은명단',[HD].concat(rows(k=>known[k])));
$('#x2').onclick=async()=>{const u=await L.unsealer($('#ok').value.trim()),m={};if(u)for(const e of live)if(e[8]&&!m[e[3]])try{m[e[3]]=await u(e[8])}catch(x){}if(!u||live.length&&!Object.keys(m).length)return alert('열람 키가 맞지 않습니다.');csv('총회_전체참석명단',[HD].concat(rows(k=>m[k]||known[k]||'확인 불가')))};
$('#rst').onclick=()=>{if(prompt('모든 기기의 입퇴장 기록을 지웁니다. 계속하려면 초기화 라고 입력하세요.')!=='초기화')return;write('',9);idle();alert('초기화했습니다.')};
$('#bye').onclick=()=>{if(!confirm('이 기기에 저장된 키와 기록을 지우고 나갈까요?'))return;open=false;mem.set('key',null);mem.set('log2',null);mem.set('known',null);location.replace(location.pathname)};
/* ── 카메라 ── */
let stream=null,seen='',seenAt=0;const cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true}),vd=$('#cam video');
function camOff(){if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;$('#cam').hidden=true;$('#cb').textContent='카메라로'}
$('#cb').onclick=async()=>{if(stream)return camOff();try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1280},height:{ideal:960}},audio:false})}catch(e){return show('no','카메라 안 됨','브라우저에서 카메라 사용을 허용해 주세요.')}vd.srcObject=stream;await vd.play().catch(()=>{});$('#cam').hidden=false;$('#cb').textContent='카메라 끄기';look()};
let det=null;if('BarcodeDetector'in window)BarcodeDetector.getSupportedFormats().then(a=>{if(a.includes('qr_code'))det=new BarcodeDetector({formats:['qr_code']})}).catch(()=>{});
async function look(){if(!stream)return;let t='';if(vd.videoWidth){try{if(det){const r=await det.detect(vd);t=r[0]&&r[0].rawValue||''}}catch(e){det=null}if(!det&&window.jsQR){const k=Math.min(1,800/vd.videoWidth);cv.width=vd.videoWidth*k;cv.height=vd.videoHeight*k;cx.drawImage(vd,0,0,cv.width,cv.height);const r=jsQR(cx.getImageData(0,0,cv.width,cv.height).data,cv.width,cv.height,{inversionAttempts:'attemptBoth'});t=r?r.data:''}}
 /* 같은 QR 을 계속 비추고 있으면 한 번만 처리한다 */
 if(t){if(t!==seen||Date.now()-seenAt>3000)scan(t);seen=t;seenAt=Date.now()}setTimeout(look,120)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)camOff()});
/* ── 들어오기 ── */
async function enter(k,quiet){k=(k||'').trim();if(!k)return;if(k.length<20){$('#lm').textContent='여는 중입니다.';k=await L.pin(k,true)||k}const r=await L.gateUnlock(k);if(r!=='ok'){if(!quiet||r==='insecure')$('#lm').textContent=r==='insecure'?'https로 시작하는 주소로 열어 주세요.':'비밀번호가 맞지 않습니다.';return}
 if(!window.ROSTER){$('#lm').textContent='사이트에 assets/roster.js 파일이 없습니다. zip 안의 파일을 모두 다시 올려 주세요.';return}salt=ROSTER.salt;roster=new Set(ROSTER.list.match(/.{8}/g));
 mem.set('key',k);if(location.hash)history.replaceState(null,'',location.pathname+location.search);open=true;since0=Date.now();try{add(JSON.parse(mem.get('log2')||'[]'))}catch(e){}$('#lock').hidden=true;setMode(mode);draw();link();if(L.role!=='gate')L.start('gate');L.on(()=>draw());setTimeout(say,800);
 if(navigator.wakeLock){const w=()=>{if(!document.hidden)navigator.wakeLock.request('screen').catch(()=>{})};w();document.addEventListener('visibilitychange',w)}if('serviceWorker'in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('sw.js').catch(()=>{})}
$('#lock form').onsubmit=e=>{e.preventDefault();enter($('#lk').value)};
(async()=>{mem.set('log',null);await enter(mem.get('key'),true)})();
})();
