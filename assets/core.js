/* 송출 화면과 조작판이 함께 쓰는 부분: 상태, 저장, 실시간 연결 */
(()=>{
"use strict";
const CFG={room:'lmsz8yTGNKuRZT0l',aes:'G6gBJ2QIqzuyKrzJaRBOuVfkYgQBo7sZg7xxoTqk-Es',x:'zU4d7KdqykdZD_yxRuXUjQswe_UXiifgO4eGB60uof4',y:'XVbMexliEa-fMLhrPAeMVnDiOnMuIJT8Lzc62EpJ_-0',gx:'K8e_oACT_lgCRMfGOVDeb1gtSYrxvlG93q8st3xfuok',gy:'PAi7jB7O-sIYj1vkSxWuGaX6xwPipHcjnEG8tebhJuA',gpin:'RXsZlpYZvZVgcu6971h4t8vfIW5pi1sxDBeYe2rJMYQcY-DSBEJZ1x-PlP3iKpUag6q01nUay7B4sxmJn2gCbcnUS2LWnY8yviUxYfVpmN1eQm04wN9t',ox:'GbB9sfmTScKGlY9N8vCJa00ifM3JSnoiqp1AvHGf3ZQ',oy:'8ve_DLD3I0uIhlJxWK3_MLuppmqzR9Npj7_N_VWk4vE',pin:'g7kyD-Txu55UBSRlYoDV5DAy9-Q-Fa3MEAEyL62fbArrhWRCX_pKoiSK7FvPt7HDOHJtQjumhJIMR8SDPbXalIZiWrxQMqJ_oRD0FqFQNbx-nsS-mILQ'};
/* 서로 다른 중계 서버 네 곳에 동시에 붙는다. 한 곳만 살아 있어도 된다. 내용은 암호화해서 보내므로 서버에서는 읽을 수 없다. */
const RELAYS=window.__relays||[{n:'서버 1',u:'wss://broker.emqx.io:8084/mqtt'},{n:'서버 2',u:'wss://broker.hivemq.com:8884/mqtt'},{n:'서버 3',u:'wss://test.mosquitto.org:8081/mqtt'},{n:'서버 4',u:'wss://public.cloud.shiftr.io:443/mqtt',user:'public',pass:'public'}];
const BILLS=[{tag:'제1호 의안',text:'국회의 대법원장 탄핵소추안 가결에 대한 규탄 결의의 건'},{tag:'제2호 의안',text:'차기 중앙운영위원회로의 후속 대응 권한 위임의 건'}];
const CGS=[['01','시작 전 대기',0],['02','시청 유의사항',0],['03','정족수 현황',0],['04','정족수 충족',0],['05','진행 순서',0],['06','전체 안건',1],['07','제1호 의안',1],['08','제2호 의안',1],['09','표결 중',1],['10','개표 중',1],['11','제1호 결과',1],['12','제2호 결과',1],['13','정회',2],['14','화면 조정',2],['15','중계 중단',2],['16','정족수 미달',2],['17','중계 종료',2]].map(([n,label,g])=>({k:'cg'+n,n,label,g}));
const RES=()=>({yes:0,no:0,etc:0,total:0,pass:''});
const INIT=()=>({scene:'cam',key:'alpha',brand:true,live:true,stepOn:false,step:'개회 전 자유발언',lower:null,name:{tag:'자유발언',name:'',org:''},bill:Object.assign({},BILLS[0]),timerOn:false,timer:{dur:180,left:180,end:null,by:''},quorumOn:false,quorum:{now:0,need:766,at:'',atOn:true,atMan:false},noticeOn:false,notice:'본 중계 영상의 무단 편집 및 재송출을 금합니다.',recess:'',own:{h:'',s:''},res1:RES(),res2:RES(),gate:{now:-1,at:''},gateOff:false});
const KEYS=Object.keys(INIT()),STORE='kwl5_'+CFG.room,rnd=()=>Math.random().toString(36).slice(2,10),ID=rnd();
/* DEV는 기기마다 하나(시계 차이용), ID는 창마다 하나 */
let DEV=rnd();try{DEV=localStorage.getItem('kwl5_dev')||DEV;localStorage.setItem('kwl5_dev',DEV)}catch(e){}
/* 항목마다 마지막으로 바뀐 때를 따로 적어, 두 사람이 동시에 다른 항목을 고쳐도 서로 지우지 않는다 */
const S={v:INIT(),ts:{}},subs=[],emit=()=>subs.forEach(f=>f(S.v));
const top=()=>Math.max(0,...KEYS.map(k=>S.ts[k]||0)),sum=()=>KEYS.reduce((n,k)=>n+(S.ts[k]||0),0);
const ok=(k,v)=>{const d=INIT()[k];return v===null?(k==='lower'):d===null?typeof v==='string':typeof v===typeof d};
/* 입장 확인 페이지(gate.html)가 보내는 인원(gate)이 있으면 정족수 숫자를 그 값으로 맞춘다. gateOff 면 직접 입력한 숫자를 쓴다 */
const linked=()=>S.v.gate.now>=0&&!S.v.gateOff,link=()=>{if(linked())S.v.quorum=Object.assign({},S.v.quorum,{now:S.v.gate.now},S.v.quorum.atMan?{}:{at:S.v.gate.at})};
function merge(o){const ch=[];if(!o||!o.v||!o.ts)return ch;for(const k of KEYS){const t=o.ts[k];if(typeof t==='number'&&t>(S.ts[k]||0)&&k in o.v&&ok(k,o.v[k])){const v=o.v[k];S.v[k]=v&&typeof v==='object'?Object.assign(INIT()[k],v):v;S.ts[k]=t;ch.push(k)}}if(ch.length)link();return ch}
const save=()=>{try{localStorage.setItem(STORE,JSON.stringify(S))}catch(e){}};
const load=()=>{try{return JSON.parse(localStorage.getItem(STORE))}catch(e){return null}};
merge(load());
/* 같은 컴퓨터 안에서는 인터넷 없이도 바로 전달 */
const offs={};let bc=null;try{bc=new BroadcastChannel(STORE)}catch(e){}
const local=m=>{if(bc)try{bc.postMessage(Object.assign({id:ID,dev:DEV},m))}catch(e){}};
const got=o=>{const c=merge(o);if(c.length){save();emit()}return c};
if(bc)bc.onmessage=e=>{const m=e.data||{};if(m.dev)offs[m.dev]={v:0,local:true};if(m.S)got(m.S);if(m.ask)local({S});if(m.a&&api.onScreen)api.onScreen(Object.assign({local:true},m.a))};
addEventListener('storage',e=>{if(e.key===STORE)got(load())});
setInterval(()=>got(load()),1000);local({ask:1});
/* 다른 기기의 시계가 빠르거나 느려도 타이머가 맞도록 차이를 잰다 */
function clock(id,now,retained){if(!id||id===DEV||retained||(offs[id]&&offs[id].local))return;const d=Date.now()-now,o=offs[id]||(offs[id]={l:[]});if(!o.l)return;o.l.push(d);if(o.l.length>40)o.l.shift();o.v=Math.min(...o.l)}
const left=t=>t.end?Math.max(0,(t.end-(Date.now()-((offs[t.by]||{}).v||0)))/1000):t.left;
const fmt=s=>{s=Math.max(0,Math.ceil(s-.03));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
/* ── 암호화와 서명 ── */
const sub=window.crypto&&crypto.subtle,te=new TextEncoder(),td=new TextDecoder();
const ub=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const cat=(...a)=>{const r=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let p=0;for(const x of a){r.set(x,p);p+=x.length}return r};
const EC={name:'ECDSA',namedCurve:'P-256'},SG={name:'ECDSA',hash:'SHA-256'};let aes=null,pub=null,priv=null;
const ready=(async()=>{if(!sub)return false;aes=await sub.importKey('raw',ub(CFG.aes),'AES-GCM',false,['encrypt','decrypt']);pub=await sub.importKey('jwk',{kty:'EC',crv:'P-256',x:CFG.x,y:CFG.y,ext:true},EC,false,['verify']);gpub=await sub.importKey('jwk',{kty:'EC',crv:'P-256',x:CFG.gx,y:CFG.gy,ext:true},EC,false,['verify']);return true})().catch(()=>false);
async function unlock(d){if(!await ready)return'insecure';try{const k=await sub.importKey('jwk',{kty:'EC',crv:'P-256',x:CFG.x,y:CFG.y,d,ext:true},EC,false,['sign']),m=te.encode('kw'),g=await sub.sign(SG,k,m);if(!await sub.verify(SG,pub,g,m))return'bad';priv=k;return'ok'}catch(e){return'bad'}}
/* 입장 확인 페이지는 따로 만든 키로 인원수(n)만 서명해 보낸다. 이 키로는 자막을 바꿀 수 없다 */
let gpub=null,gpriv=null,gaes=null;const sha=t=>sub.digest('SHA-256',te.encode(t));
async function gateUnlock(d){if(!await ready)return'insecure';try{const k=await sub.importKey('jwk',{kty:'EC',crv:'P-256',x:CFG.gx,y:CFG.gy,d,ext:true},EC,false,['sign']),m=te.encode('kw'),g=await sub.sign(SG,k,m);if(!await sub.verify(SG,gpub,g,m))return'bad';gpriv=k;gaes=await sub.importKey('raw',await sha('kw-gate:'+d),'AES-GCM',false,['encrypt','decrypt']);return'ok'}catch(e){return'bad'}}
const gateSeal=async o=>{const iv=crypto.getRandomValues(new Uint8Array(12));return cat(iv,new Uint8Array(await sub.encrypt({name:'AES-GCM',iv},gaes,te.encode(JSON.stringify(o)))))},gateOpen=async b=>JSON.parse(td.decode(await sub.decrypt({name:'AES-GCM',iv:b.slice(0,12)},gaes,b.slice(12))));
/* 짧은 비밀번호로 관리 키를 연다. 입장 확인(door)은 다른 키를 연다 */
async function pin(p,door){if(!await ready)return'';try{const b=ub(door?CFG.gpin:CFG.pin),k=await sub.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:b.slice(0,16),iterations:1000000},await sub.importKey('raw',te.encode(p),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['decrypt']);return td.decode(await sub.decrypt({name:'AES-GCM',iv:b.slice(16,28)},k,b.slice(28)))}catch(e){return''}}
/* 참석한 학번은 주최 쪽 열람 키로만 풀리게 봉해서 주고받는다 */
const EH={name:'ECDH',namedCurve:'P-256'};let eph=null;
async function seal(t){if(!eph){const k=await sub.generateKey(EH,false,['deriveKey']),pub=await sub.importKey('jwk',{kty:'EC',crv:'P-256',x:CFG.ox,y:CFG.oy,ext:true},EH,false,[]);eph={p:new Uint8Array(await sub.exportKey('raw',k.publicKey)),k:await sub.deriveKey({name:'ECDH',public:pub},k.privateKey,{name:'AES-GCM',length:256},false,['encrypt'])}}const iv=crypto.getRandomValues(new Uint8Array(12));return btoa(String.fromCharCode(...cat(eph.p,iv,new Uint8Array(await sub.encrypt({name:'AES-GCM',iv},eph.k,te.encode(t))))))}
async function unsealer(d){try{const k=await sub.importKey('jwk',{kty:'EC',crv:'P-256',x:CFG.ox,y:CFG.oy,d,ext:true},EH,false,['deriveKey']),c={};return async t=>{const b=ub(t),h=t.slice(0,86);c[h]=c[h]||await sub.deriveKey({name:'ECDH',public:await sub.importKey('raw',b.slice(0,65),EH,false,[])},k,{name:'AES-GCM',length:256},false,['decrypt']);return td.decode(await sub.decrypt({name:'AES-GCM',iv:b.slice(65,77)},c[h],b.slice(77)))}}catch(e){return null}}
/* 학번 -> 변환값. 일부러 느리게 만든 단방향 변환이라 값만 보고 학번을 바로 알 수 없다 */
async function token(sid,salt){const k=await sub.importKey('raw',te.encode(sid),'PBKDF2',false,['deriveBits']);return btoa(String.fromCharCode(...new Uint8Array(await sub.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:ub(salt),iterations:100000},k,48))))}
const SIGNED={s:1,b:1,n:1};
async function pack(type,obj){const iv=crypto.getRandomValues(new Uint8Array(12)),ct=new Uint8Array(await sub.encrypt({name:'AES-GCM',iv},aes,te.encode(JSON.stringify(obj))));let out=cat(iv,ct);if(SIGNED[type]){const p=type==='n'?gpriv:priv;if(!p)return null;out=cat(out,new Uint8Array(await sub.sign(SG,p,cat(te.encode(type),iv,ct))))}return out}
async function unpack(type,b){if(SIGNED[type]){const n=b.length-64;if(n<28||!await sub.verify(SG,type==='n'?gpub:pub,b.slice(n),cat(te.encode(type),b.slice(0,n))))return null;b=b.slice(0,n)}if(b.length<28)return null;return JSON.parse(td.decode(await sub.decrypt({name:'AES-GCM',iv:b.slice(0,12)},aes,b.slice(12))))}
/* ── 중계 서버 연결 (MQTT over WebSocket) ── */
const str=s=>{const b=te.encode(s);return cat(new Uint8Array([b.length>>8,b.length&255]),b)};
const pk=(h,body)=>{const l=[];let n=body.length;do{let d=n%128;n=Math.floor(n/128);l.push(n>0?d|128:d)}while(n>0);return cat(new Uint8Array([h,...l]),body)};
const BASE='kwl/'+CFG.room+'/',seen=[];
class Relay{constructor(r){this.r=r;this.up=false;this.wait=1000;this.last=0;this.go()}
 go(){clearTimeout(this.t);this.buf=new Uint8Array(0);let ws;try{ws=new WebSocket(this.r.u,'mqtt')}catch(e){return this.retry()}this.ws=ws;ws.binaryType='arraybuffer';const guard=setTimeout(()=>{if(ws===this.ws&&!this.up){this.drop();this.retry()}},9000);
  ws.onopen=()=>{const u=this.r.user;ws.send(pk(0x10,cat(str('MQTT'),new Uint8Array([4,u?0xC2:2,0,120]),str('kw'+Math.random().toString(36).slice(2,14)),...(u?[str(u),str(this.r.pass)]:[]))))};
  ws.onmessage=e=>{if(ws===this.ws)this.data(new Uint8Array(e.data))};
  ws.onclose=ws.onerror=()=>{clearTimeout(guard);if(ws===this.ws){this.drop();this.retry()}}}
 /* 닫힘 신호를 기다리지 않고 바로 버린다 (와이파이가 바뀌면 신호가 오지 않는다) */
 drop(){const w=this.ws,was=this.up;this.ws=null;this.up=false;clearInterval(this.p);try{w&&w.close()}catch(e){}if(was)api.net()}
 retry(){clearTimeout(this.t);this.t=setTimeout(()=>this.go(),this.wait);this.wait=Math.min(8000,this.wait*1.7)}
 ping(){this.asked=Date.now();this.raw(new Uint8Array([0xC0,0]))}
 /* 4초 넘게 조용하면 살아 있는지 묻고, 답이 없으면 새로 붙는다 */
 watch(){const n=Date.now();if(this.asked>this.last){if(n-this.asked>4000){this.drop();this.wait=1000;this.go()}}else if(n-this.last>4000)this.ping()}
 probe(){if(!this.up)return this.kick();const t=this.last;this.ping();setTimeout(()=>{if(this.up&&this.last===t){this.drop();this.go()}},2000)}
 kick(){if(!this.up){this.wait=1000;this.drop();this.go()}}
 data(d){this.last=Date.now();this.buf=cat(this.buf,d);for(;;){const b=this.buf;if(b.length<2)return;let n=0,m=1,i=1;for(;;){if(i>=b.length)return;const x=b[i++];n+=(x&127)*m;m*=128;if(!(x&128))break;if(i>5){this.drop();return this.retry()}}if(b.length<i+n)return;this.pkt(b[0],b.slice(i,i+n));this.buf=b.slice(i+n)}}
 pkt(h,b){const k=h>>4;if(k===2){if(b[1]!==0){this.drop();return this.retry()}this.raw(pk(0x82,cat(new Uint8Array([0,1]),str(BASE+'+'),new Uint8Array([0]))))}
  else if(k===9){this.up=true;this.wait=1000;this.asked=0;clearInterval(this.p);this.p=setInterval(()=>this.watch(),2500);api.net();api.joined()}
  else if(k===3){const n=b[0]<<8|b[1],topic=td.decode(b.slice(2,2+n)),q=(h>>1)&3;api.recv(topic.slice(BASE.length),b.slice(2+n+(q?2:0)),h&1)}}
 raw(b){if(this.ws&&this.ws.readyState===1)try{this.ws.send(b);return true}catch(e){}return false}
 pub(type,b,keep){return this.up&&this.raw(pk(keep?0x31:0x30,cat(str(BASE+type),b)))}}
let relays=[];
async function send(type,obj,keep){if(!relays.length||!await ready)return;const b=await pack(type,obj);if(!b)return;for(const r of relays)r.pub(type,b,keep)}
/* 항목마다 그 값을 담고 있던 서명된 원본을 기억해 두었다가, 새로 켜진 기기에 그대로 전해 준다 */
const src={};let pt=0,pl=0;
const api=window.LIVE={ID,DEV,BILLS,CGS,INIT,left,fmt,top,relays:()=>relays.map(r=>({n:r.r.n,up:r.up})),secure:!!sub,
 get:()=>S.v,linked,gateUnlock,gateSeal,gateOpen,pin,seal,unsealer,token,onGate:null,gateTs:()=>S.ts.gate||0,
 raw(type,b){let n=0;for(const r of relays)if(r.pub(type,b))n++;return n},
 count(v,t){got({v:{gate:v},ts:{gate:t}});local({S});send('n',{id:ID,v,t})},on(f){subs.push(f)},onScreen:null,onPeer:null,onNet:null,role:'live',unlock,
 put(patch){const t=Math.max(Date.now(),top()+1);for(const k in patch){S.v[k]=patch[k];S.ts[k]=t}link();save();local({S});emit();this.push();return t},
 /* 연달아 눌러도 서버에 몰리지 않게 0.12초에 한 번씩, 마지막 것은 반드시 보낸다 */
 push(){const n=Date.now(),go=()=>{pl=Date.now();send('s',{id:ID,dev:DEV,now:Date.now(),S},true)};clearTimeout(pt);n-pl>=120?go():pt=setTimeout(go,120-(n-pl))},
 /* 미리보기 창에 지금 상태를 직접 건네기 */
 give:()=>({S,off:Object.fromEntries(Object.entries(offs).map(([k,o])=>[k,o.v||0]))}),
 take(m){for(const k in m.off||{})offs[k]={v:m.off[k],local:true};got(m.S)},
 net(){this.onNet&&this.onNet()},
 joined(){if(this.role==='live')this.ack(true);send('q',{id:ID,m:top(),u:sum()})},
 mine(){return{id:ID,m:top(),u:sum(),w:innerWidth,h:innerHeight,vis:!document.hidden}},
 ack(force){if(this.role!=='live')return;const n=Date.now();clearTimeout(this._at);if(!force&&!document.hidden&&n-(this._a||0)<200){this._at=setTimeout(()=>this.ack(true),220);return}this._a=n;const a=this.mine();send('a',a);local({a})},
 async recv(type,b,old){if(type==='g'&&!this.onGate)return;const iv=b.slice(0,12).join();if(seen.includes(iv))return;seen.push(iv);if(seen.length>400)seen.splice(0,200);if(!await ready)return;if(type==='g')return this.onGate(b);if(type==='r'){type='s';old=1}let m;try{m=await unpack(type,b)}catch(e){return}if(!m||m.id===ID)return;const ctl=this.role==='control';
  if(type==='s'){clock(m.dev,m.now,old);for(const k of got(m.S))src[k]=b;if(!ctl)this.ack();else if(!m.gate&&KEYS.some(k=>(S.ts[k]||0)>((m.S.ts||{})[k]||0)))this.again()}
  else if(type==='n'){const c=got({v:{gate:m.v},ts:{gate:m.t}});if(c.length&&!ctl)this.ack();if(this.onPeer)this.onPeer({gate:1})}
  else if(type==='b'){clock(m.dev,m.now);if(m.m>top()||m.u>sum())this.ask();if(!ctl&&Date.now()-(this._a||0)>2500)this.ack();if(this.onPeer)this.onPeer(m)}
  else if(type==='a'){if(this.onScreen)this.onScreen(m);if(ctl){if(m.u<sum())this.again();else if(m.u>sum())this.ask()}}
  else if(type==='q'){if(m.u<sum()){if(ctl)this.again();else setTimeout(()=>{for(const b of new Set(Object.values(src)))for(const r of relays)r.pub('r',b)},250+Math.random()*400)}if(!ctl)this.ack()}},
 ask(){const n=Date.now();if(n-(this._q||0)>700){this._q=n;send('q',{id:ID,m:top(),u:sum()})}},
 again(){const n=Date.now();if(n-(this._g||0)>600){this._g=n;this.push()}},
 beat(){send('b',{id:ID,dev:DEV,now:Date.now(),m:top(),u:sum()})},
 async start(role){this.role=role;const probe=()=>relays.forEach(r=>r.probe());addEventListener('online',probe);addEventListener('offline',()=>this.net());const c=navigator.connection;if(c&&c.addEventListener)c.addEventListener('change',probe);addEventListener('pageshow',e=>{if(e.persisted)probe()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){probe();role==='control'?this.beat():this.ack(true)}});
  if(role==='live'){setInterval(()=>this.ack(true),3000);this.on(()=>local({a:this.mine()}));this.ack(true)}else setInterval(()=>this.beat(),2000);
  if(await ready)relays=RELAYS.map(r=>new Relay(r));this.net()}};
})();
