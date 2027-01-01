{
const $=i=>document.getElementById(i);
const dec=b=>{const s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new Int16Array(u.buffer)};
const N=DATA.n,DS=10,PX=Float64Array.from(dec(DATA.x),v=>v/4+7500),PY=Float64Array.from(dec(DATA.y),v=>v/4+7500),QX=PX.filter((_,i)=>i%2==0),QY=PY.filter((_,i)=>i%2==0)/* P 每 5 公尺、Q 每 10 公尺 */,PZ=Float64Array.from(dec(DATA.z),v=>v/10);
const GR=Float32Array.from(dec(DATA.g),v=>v/10),{G,nx,ny}=DATA,LEN=(N-1)*DS;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),lerp=(a,b,t)=>a+(b-a)*t,sst=(a,b,v)=>{if(a>b)return 1-sst(b,a,v);v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
const rnd=(a,b=0)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v)};
const at=(A,s)=>{const f=clamp(s/LEN*(A.length-1),0,A.length-1.001),i=Math.floor(f);return lerp(A[i],A[i+1],f-i)};
const cr=(A,s)=>{const f=clamp(s/LEN*(A.length-1),0,A.length-1.001),i=Math.floor(f),t=f-i,a=A[Math.max(0,i-1)],b=A[i],c=A[i+1],d=A[Math.min(A.length-1,i+2)];return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))};
/* U 型彎：80 公尺內轉超過 125 度 */
const HP=[];{const n=PX.length,h=new Float64Array(n);let p=0;for(let i=0;i<n;i++){const a=Math.max(0,i-1),b=Math.min(n-1,i+1),t=Math.atan2(PX[b]-PX[a],PY[b]-PY[a]);h[i]=i?p+((t-p)%6.2832+9.4248)%6.2832-3.1416:t;p=h[i]}
const T8=i=>h[Math.min(n-1,i+8)]-h[Math.max(0,i-8)];let run=[];const end=()=>{if(run.length){let m=run[0];for(const i of run)if(Math.abs(T8(i))>Math.abs(T8(m)))m=i;const mid=run.filter(i=>Math.abs(T8(i))>Math.abs(T8(m))-.06);HP.push({s:mid[mid.length>>1]*5,d:Math.sign(T8(m))})}run=[]};
for(let i=8;i<n-8;i++){if(Math.abs(T8(i))>2.18&&(!run.length||Math.sign(T8(i))==Math.sign(T8(run[0]))))run.push(i);else end()}end();
let g=[];const fin=()=>{g.forEach((h,i)=>{h.i=i+1;h.n=g.length;h.g=g});g=[]};for(const h of HP){if(g.length&&h.s-g[g.length-1].s>450)fin();g.push(h)}fin()}
const hpAt=s=>{let w=0,b=null;for(const h of HP){const e=h.s-s;if(e>-60&&e<110){const v=sst(85,45,e)*sst(-50,-22,e);if(!b||v>w){w=v;b=h}}}return[w,b]};
const grade=(s,w=100)=>{const a=Math.max(0,s-w/2),b=Math.min(LEN,s+w/2);return (at(PZ,b)-at(PZ,a))/(b-a)*100};
const avg=(a,b)=>(at(PZ,b)-at(PZ,a))/(b-a)*100;
const gain=(a,b)=>{let t=0;for(let i=Math.round(a/DS);i<Math.round(b/DS);i++)t+=Math.max(0,PZ[i+1]-PZ[i]);return t};
const B=[[-99,-3,'#6fb7d9','下坡'],[-3,3,'#b9c9bd','平路'],[3,6,'#f2d94e','緩坡'],[6,9,'#f59a3c','有感'],[9,12,'#e5483a','很陡'],[12,99,'#d23bb0','極陡']];
const bk=g=>{let i=0;while(i<5&&g>=B[i][1])i++;return i},col=g=>B[bk(Math.round(g))][2];
const roadAt=s=>{let r=DATA.names[0][0];for(const[n,k]of DATA.names)if(k*1000<=s+1)r=n;return r};
const peak=(a,b)=>{let m=a;for(let s=a;s<=b;s+=10)if(at(PZ,s)>at(PZ,m))m=s;return m};
const P=[{t:'1P 小油坑',a:2280,b:peak(9000,18000)},{t:'2P 風櫃嘴',a:35100,b:peak(45000,57000)},{t:'3P 冷水坑',a:60360,b:peak(66000,LEN)}];
/* [公尺, 右正左負的距離, 名稱, 模型, 說明] */
const LM=[[10,100,'天母棒球場','stad','起點旁邊的球場，還是平路'],[4450,24,'行義路溫泉區','spa','路邊開始冒白煙，坡度正要變硬'],[5410,-12,'行義橋','','過橋接東昇路，最硬的兩段就在後面'],[9370,24,'陽明山花鐘','clock','左轉中興路，又是 1 公里 9%'],[11100,-24,'陽明書屋','hall','中興路快結束了'],[12590,30,'竹子湖','lily','接上陽金公路，海芋田就在旁邊'],[13840,-9,'小油坑橋','','前方山坡的白煙就是小油坑'],[13880,253,'小油坑','fum','噴氣孔和黃白色的裸露山壁'],[14900,14,'小觀音停車場','park','這裡是全程最高點，接著長下坡'],[19300,0,'馬槽橋','arch','陽金公路的紅色拱橋，下坡中段'],[27790,-26,'八煙溫泉','spa','下坡快結束，準備進金山'],[33350,-20,'金山老街','temple','全程最好補給的地方，接著就是 2P'],[34270,-17,'最後一間超商','shop','水和食物在這裡補滿，地圖上到終點前沒有超商了'],[36170,-9,'員潭橋','','全程最陡的 1 公里快到了'],[40200,-34,'天祥寶塔禪寺','pagoda','大坪的寶塔，最陡的一段已經過了'],[41870,30,'大坪國小','school','過了這裡會先下坡，再接北28'],[50260,-20,'靈泉寺','temple','2P 最後 3 公里的硬坡從這附近開始'],[53240,13,'風櫃嘴','pav','2P 山頂的觀景台，接著是陡下坡'],[54020,0,'佛字山壁','fo','你是下坡經過，過了它坡會越來越陡'],[57130,26,'聖人瀑布','fall','再撐幾百公尺，陡下坡就結束'],[58420,-9,'楓林橋','','接至善路，3P 前最後的平緩路段'],[65010,27,'平等國小','pd','看到彩繪圍牆，3P 第一段就快爬完了'],[70650,-12,'絹絲瀑布步道口','','最後一段 10% 的硬坡從這裡開始'],[73170,24,'冷水坑','cold','終點：遊客服務站、牛奶湖和溫泉白煙'],
[1310,-22,'三玉宮','temple','天母的廟，還在平路，慢慢暖身'],[3020,-13,'明山宮','shrine','行義路爬坡中，再 1 公里多到溫泉區'],[5940,10,'十八份福德宮','shrine','東昇路連續硬坡，到 7.5 公里才緩下來'],[6560,26,'泉源國小','school','東昇路最陡的 1 公里就在這附近'],[39800,14,'大坪福德宮','shrine','最陡的已經過了，但還有 2 公里上坡'],[47040,22,'大坪國小溪底分校','school','北28 中段很平緩，在這裡恢復體力'],[48270,18,'溪底新興宮','temple','平緩路段只剩約 2 公里'],[52150,-15,'瑞泉手工豆花','shop2','離風櫃嘴只剩 1 公里'],[57760,24,'妙法寺','temple','陡下坡走完了，可以鬆開煞車'],[58240,15,'溪山派出所','police','快到至善路，接著是 3P 前的緩下坡'],[58700,24,'溪山國小','school','3P 起點不到 2 公里，先吃點東西'],[62350,-13,'平溪福德宮','shrine','3P 第一段硬坡，平均 8% 到 9%'],[65265,-15,'平等里派出所','police','車友說可以在這裡補水，對面有雜貨店'],[65790,18,'平菁街42巷 櫻花','sakura','賞櫻的巷口，接著是小下坡'],[67240,-20,'菁礐橋','stall','小下坡到底，最後 6 公里爬坡從這裡開始'],[69970,15,'路口商店','shop2','菁山路口，最後硬坡前的商店，不確定有沒有開']].map(a=>({s:a[0],o:a[1],n:a[2],m:a[3],d:a[4]})).sort((a,b)=>a.s-b.s);
const f1=v=>v.toFixed(1),esc=s=>s;
/* ---- saved state ---- */
let st={s:0,kg:68,w:170,c:{j:'#f2d94e',h:'#f6f6f0',p:'#20262a',f:'#c8372d'},got:[],at:'07:00',rest:40,ch:34,cs:30};
try{Object.assign(st,JSON.parse(localStorage.getItem('yj3p')||'{}'))}catch{}
let S=clamp(+st.s||0,0,LEN),run=false,mult=15,view=0,started=false;
const save=()=>{try{localStorage.setItem('yj3p',JSON.stringify({s:Math.round(S),kg:st.kg,w:st.w,c:st.c,got:st.got,at:st.at,rest:st.rest,ch:st.ch,cs:st.cs}))}catch{}};
const FN=['kg','w','rest','ch','cs'],fill=()=>{for(const k of[...FN,'at'])$(k).value=st[k]};fill();
/* ---- physics ---- */
/* 衝刺與體力：遊戲用的簡化模型，不是生理數據 */
const E0=20000;let en=1,tired=false,push=false,lat=1.9,latT=1.9,vel=0,ward=false,ct=null,cP=-1;
const spd=(g,w)=>{g/=100;const m=st.kg+9,F=m*9.81*(g+.005)*Math.cos(Math.atan(g));let lo=.5,hi=(push&&g<-.03?42:38)/3.6;for(let k=0;k<18;k++){const v=(lo+hi)/2;(F+.21*v*v)*v>w*.97?hi=v:lo=v}return lo};
const BT=[];for(let s=2700,i=0;s<LEN-300;s+=100)if(grade(s)>3&&(!BT.length||s-BT[BT.length-1].s>=700))BT.push({s,o:i++%2?2.8:.95,t:false});
let T=new Float64Array(N),VV=new Float32Array(N);
const calc=()=>{const m=st.kg+9;for(let i=0;i<N;i++){const g=grade(i*DS)/100,c=Math.cos(Math.atan(g)),F=m*9.81*(g+.005)*c;let lo=.5,hi=38/3.6;for(let k=0;k<22;k++){const v=(lo+hi)/2;(F+.21*v*v)*v>st.w*.97?hi=v:lo=v}VV[i]=lo;if(i)T[i]=T[i-1]+DS/((VV[i]+VV[i-1])/2)}};
const hm=t=>{t=Math.round(t/60);return t>=60?`${Math.floor(t/60)} 小時 ${t%60} 分`:`${t} 分`};
/* ---- lower page ---- */
const fresh=()=>{en=1;tired=false;latT=1.9;for(const b of BT)b.t=false;cP=P.findIndex(p=>Math.abs(p.a-S)<30);ct=cP<0?null:0};
const jump=(s,go=true)=>{S=clamp(s,0,LEN);fresh();if(ward)shop(false);begin();if(go)run=true;dirty=true;last={};ui();$('game').scrollIntoView({behavior:'smooth'})};
{const t=[];for(let i=0;i+100<N;i++)t.push([i*DS,(PZ[i+100]-PZ[i])/10]);t.sort((a,b)=>b[1]-a[1]);const u=[];for(const x of t){if(u.every(y=>Math.abs(y[0]-x[0])>=1000))u.push(x);if(u.length==8)break}
u.sort((a,b)=>a[0]-b[0]);$('hard').innerHTML=u.map(([s,g])=>{const p=P.findIndex(p=>s>=p.a-600&&s<=p.b);let mx=0;for(let k=s;k<s+1000;k+=10)mx=Math.max(mx,grade(k));return`<li><button data-s="${s-200}"><span class="n">${f1(s/1000)}<small>公里處</small></span><span>${p<0?'':P[p].t.slice(0,2)+' '}${roadAt(s+500)}<small>其中最陡 100 公尺約 ${Math.round(mx)}%</small><span class="bar" style="width:${g/12*100}%;background:${col(g)}"></span></span><span class="n p">${f1(g)}%</span></button></li>`}).join('')}
const stamps=()=>{$('lms').innerHTML=LM.map(l=>`<li><button data-s="${Math.max(0,l.s-260)}"><span class="n">${f1(l.s/1000)}<small>公里處</small></span><span>${l.n}${st.got.includes(l.n)?' <span class="ok">已蓋章</span>':''}<small>${l.d}</small></span><span class="n p" style="font-size:19px">${Math.round(at(PZ,l.s))} m</span></button></li>`).join('');$('got').textContent=`已蓋 ${st.got.length} / ${LM.length} 個章`};st.got=(st.got||[]).filter(n=>LM.some(l=>l.n==n));stamps();
const drawP=()=>{$('ps').innerHTML=P.map((p,j)=>{let h='';const k=[];for(let s=p.a;s<p.b-150;s+=1000){const e=Math.min(p.b,s+1000);k.push(avg(s,e))}
h=k.map(g=>`<div class="n">${Math.round(g)}<i style="height:${Math.max(2,g*11)}px;background:${col(g)}"></i></div>`).join('');
return`<article><header><h3>${p.t}</h3><button data-s="${p.a}">從這裡騎</button></header><div class="st"><span><b class="n">${f1((p.b-p.a)/1000)}</b>公里</span><span>爬升 <b class="n">${Math.round(gain(p.a,p.b))}</b>公尺</span><span>平均 <b class="n">${f1(avg(p.a,p.b))}</b>%</span><span>約 <b class="n">${hm(T[Math.round(p.b/DS)]-T[Math.round(p.a/DS)])}</b></span></div><div class="km">${h}</div><div class="ax"><span>${f1(p.a/1000)} 公里處，海拔 ${Math.round(at(PZ,p.a))} 公尺</span><span>${f1(p.b/1000)} 公里處，${Math.round(at(PZ,p.b))} 公尺</span></div></article>`}).join('')};
{const c=[0,0,0,0,0,0];for(let s=0;s+100<=LEN;s+=100)c[bk(avg(s,s+100))]+=.1;const m=Math.max(...c);
$('dist').innerHTML=B.map((b,i)=>`<div><span>${b[3]} ${i?i==5?'12% 以上':i==1?'±3%':b[0]+'–'+b[1]+'%':''}</span><span><i style="width:${c[i]/m*76}%;background:${b[2]}"></i><b class="n">${f1(c[i])} km</b></span></div>`).join('');
$('dp').textContent=`全程 ${f1(LEN/1000)} 公里裡，6% 以上的爬坡有 ${f1(c[3]+c[4]+c[5])} 公里，9% 以上有 ${f1(c[4]+c[5])} 公里。`}
$('kpi').innerHTML=[[f1(LEN/1000),'公里'],[Math.round(gain(0,LEN)/10)*10,'公尺爬升'],[Math.round(Math.max(...PZ)),'公尺最高點']].map(a=>`<div><b>${a[0].toLocaleString()}</b><span>${a[1]}</span></div>`).join('');
const card=()=>{const[h,m]=st.at.split(':').map(Number),t0=h*60+m,tk=(s,q)=>t0+T[Math.round(s/DS)]/60+st.rest*q,hh=t=>{t=Math.round(t);return`${Math.floor(t/60)%24}:${String(t%60).padStart(2,'0')}${t>=1440?' 隔天':''}`};
const R=[[0,0,'出發','天母，3.4 公里處有超商'],[P[0].b,0,'1P 最高點','先穿外套，接著約 17 公里長下坡'],[34270,.25,'金山最後超商','水和食物補滿再上 2P'],[P[1].b,.75,'風櫃嘴','手休息一下，後面下坡最陡到 12%'],[P[2].a,1,'3P 起點','還有 12.7 公里上坡，別一開始就衝'],[70650,1,'最後硬坡','菁山路101巷，1 公里平均 10%'],[P[2].b,1,'冷水坑','終點，記得還要留力下山']];
$('card').innerHTML=R.map(([s,q,n,d])=>`<li><b class="n">${hh(tk(s,q))}</b><span><b>${n}</b><small>${f1(s/1000)} 公里，${d}</small></span></li>`).join('');
const e=tk(LEN,1),L=17*60+18-e;$('tot').innerHTML=`騎乘約 <b class="n">${hm(T[N-1])}</b>，加休息 ${st.rest} 分。`+(L<0?`<br>到終點時已經天黑（1 月初日落約 17:18），要早點出發或帶車燈。`:L<90?`<br>到終點離日落只剩 ${Math.round(L)} 分鐘，下山請帶車燈。`:`<br>到終點離日落（1 月初約 17:18）還有 ${hm(L*60)}。`);
let b=0;for(let i=0;i+100<N;i++)if(PZ[i+100]-PZ[i]>PZ[b+100]-PZ[b])b=i;const roll=2.1*st.ch/st.cs,v=1000/(T[b+100]-T[b]),rp=Math.round(v/roll*60),g=(PZ[b+100]-PZ[b])/1000,v6=roll,w6=(( (st.kg+9)*9.81*(g+.005)+.21*v6*v6)*v6)/.97;
$('gear').innerHTML=`全程最陡的 1 公里（${f1(b/100)} 公里處，平均 ${f1(g*100)}%），用 ${st.ch}×${st.cs} 大約是 <b class="n">${f1(v*3.6)}</b> km/h、每分鐘 <b class="n">${rp}</b> 轉。${rp<45?'會非常重，考慮換更大的飛輪，或有心理準備站著踩、停下來休息。':rp<60?'會踩得很重，前面的坡要先留力。':'還轉得動，照自己的節奏就好。'}想維持 60 轉，這段要約 ${Math.round(w6/5)*5} 瓦。`};
{const t=[];for(let i=0;i+100<N;i++)t.push([i*DS,(PZ[i+100]-PZ[i])/10]);t.sort((a,b)=>a[1]-b[1]);const u=[];for(const x of t){if(u.every(y=>Math.abs(y[0]-x[0])>=1000))u.push(x);if(u.length==4)break}
$('down').innerHTML=u.sort((a,b)=>a[0]-b[0]).map(([s,g])=>{let mx=0;for(let k=s;k<s+1000;k+=10)mx=Math.min(mx,grade(k));return`<li><button data-s="${s-200}"><span class="n">${f1(s/1000)}<small>公里處</small></span><span>${roadAt(s+500)}<small>其中最陡 100 公尺約 ${Math.round(-mx)}%</small><span class="bar" style="width:${-g/12*100}%;background:#6fb7d9"></span></span><span class="n p">${f1(g)}%</span></button></li>`}).join('')}
$('uturn').innerHTML=HP.filter(h=>h.i==1&&h.n>2).map(h=>{const e=h.g[h.n-1],g=avg(h.s-40,e.s+40);return`<li><button data-s="${h.s-120}"><span class="n">${f1(h.s/1000)}<small>公里處</small></span><span>${roadAt(h.s+20)}<small>${f1((e.s-h.s)/1000)} 公里內連續 ${h.n} 個，${g<-1?'下坡':'上坡'}平均 ${f1(Math.abs(g))}%</small></span><span class="n p">${h.n} 彎</span></button></li>`}).join('');
const re=()=>{calc();drawP();card()};re();
for(const k of FN)$(k).addEventListener('input',e=>{const v=+e.target.value,l=e.target;if(l.value!==''&&v>=+l.min&&v<=+l.max){st[k]=v;re();save()}});$('at').addEventListener('input',e=>{if(/^\d\d:\d\d/.test(e.target.value)){st.at=e.target.value.slice(0,5);card();save()}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(b)jump(+b.dataset.s);const j=e.target.closest('[data-j]');if(j)jump(P[+j.dataset.j].a)});
/* ---- terrain ---- */
const W=(nx-1)*G,H=(ny-1)*G;
const dem=(x,y)=>{const u=clamp(x/G,0,nx-1.001),v=clamp(y/G,0,ny-1.001),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*nx+i;return lerp(lerp(GR[k],GR[k+1],a),lerp(GR[k+nx],GR[k+nx+1],a),b)};
const hash=new Map(),HC=50;for(let i=0;i<N;i++){const k=Math.floor(QX[i]/HC)*4096+Math.floor(QY[i]/HC);hash.has(k)?hash.get(k).push(i):hash.set(k,[i])}
const near=(x,y)=>{const a=Math.floor(x/HC),b=Math.floor(y/HC);let m=1e9,q=-1;for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){const l=hash.get(i*4096+j);if(l)for(const k of l){const d=(QX[k]-x)**2+(QY[k]-y)**2;if(d<m){m=d;q=k}}}
if(q<0)return[999,0];let bd=1e9,bz=0;for(const k of[q-1,q]){if(k<0||k>=N-1)continue;const dx=QX[k+1]-QX[k],dy=QY[k+1]-QY[k],t=clamp(((x-QX[k])*dx+(y-QY[k])*dy)/(dx*dx+dy*dy||1),0,1),d=Math.hypot(QX[k]+dx*t-x,QY[k]+dy*t-y);if(d<bd){bd=d;bz=lerp(PZ[k],PZ[k+1],t)}}return[bd,bz]};
const hdg=s=>Math.atan2(at(PX,s+6)-at(PX,s-6),at(PY,s+6)-at(PY,s-6)),L2=(s,o)=>{const a=hdg(s);return[at(PX,s)+Math.cos(a)*o,at(PY,s)-Math.sin(a)*o]};
const FU=L2(13880,253),MQ=L2(19300,0);for(const l of LM)[l.x,l.y]=L2(l.s,l.o);
/* 山坡不能蓋過附近較低的路 */
const low=(x,y)=>{const a=Math.floor(x/HC),b=Math.floor(y/HC);let m=1e9;for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){const l=hash.get(i*4096+j);if(l)for(const k of l){const d=Math.hypot(QX[k]-x,QY[k]-y);if(d<50)m=Math.min(m,PZ[k]-.3+Math.max(0,d-11)*1.1)}}return m};
const hgt=(x,y)=>{const[d,z]=near(x,y),h=dem(x,y);if(Math.hypot(x-MQ[0],y-MQ[1])<66)return[Math.min(h,z)-17*sst(66,40,Math.hypot(x-MQ[0],y-MQ[1])),d];if(d>60)return[h+(rnd(Math.round(x),Math.round(y))-.5)*2,d];return[Math.min(lerp(z-.3,h,sst(9,55,d)),low(x,y)),d]};
/* ---- three ---- */
let gl;try{gl=new THREE.WebGLRenderer({canvas:$('gl'),antialias:true})}catch{$('start').querySelector('p').textContent='這台裝置開不了 3D 畫面，下面的坡度資料仍然可以看。'}
let dirty=true,last={},upd=()=>{},dress=()=>{},size=()=>{};
if(gl){
gl.setPixelRatio(Math.min(devicePixelRatio,2));
const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(62,1,.3,14000),C=c=>new THREE.Color(c);
sc.fog=new THREE.Fog('#d9cdb4',350,6500);
sc.add(new THREE.HemisphereLight('#cfe6ee','#54603a',1.7));const sun=new THREE.DirectionalLight('#ffdfae',2.3);sun.position.set(-.8,.75,.35);sc.add(sun);
{const c=document.createElement('canvas');c.width=4;c.height=256;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,'#3f86a6');g.addColorStop(.3,'#8fbcc0');g.addColorStop(.47,'#f0dcb0');g.addColorStop(.52,'#d9cdb4');x.fillStyle=g;x.fillRect(0,0,4,256);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
var sky=new THREE.Mesh(new THREE.SphereGeometry(9000,24,24),new THREE.MeshBasicMaterial({map:t,side:THREE.BackSide,fog:false,depthWrite:false}));sky.renderOrder=-9;
const sg=new THREE.Mesh(new THREE.CircleGeometry(420,32),new THREE.MeshBasicMaterial({color:'#fff1c9',fog:false,depthWrite:false}));sg.position.set(-6200,2600,2700);sg.lookAt(0,0,0);sg.renderOrder=-8;sky.add(sg);sc.add(sky);
const cm=new THREE.MeshBasicMaterial({color:'#fff6e2',fog:false,transparent:true,opacity:.55,depthWrite:false});for(let i=0;i<16;i++){const a=rnd(i,3)*6.28,m=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),cm);m.position.set(Math.cos(a)*7500,1300+rnd(i)*1900,Math.sin(a)*7500);m.scale.set(500+rnd(i,7)*900,70+rnd(i,8)*90,300);m.lookAt(0,m.position.y,0);m.renderOrder=-7;sky.add(m)}}
const K=['#2c5a33','#3b6e38','#4d7d3e','#8a9a4e','#3f7f92','#8d8f78','#c9c3ae','#d9c855'].map(C),tc=new THREE.Color();
const tint=(x,y,h,d)=>{if(h<.8&&d>20)return tc.copy(K[4]);const r=rnd(Math.round(x/7),Math.round(y/7));tc.copy(K[0]).lerp(K[r>.5?1:2],r);tc.lerp(K[3],sst(480,760,h)*(.35+r*.5));const fd=Math.hypot(x-FU[0],y-FU[1]);if(fd<210)tc.lerp(K[r>.62?7:6],sst(210,110,fd)*.95);if(d<8)tc.lerp(K[5],.75);return tc};
const mkGrid=(n,m,mat)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*m*3),3));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(n*m*3),3));const q=[];for(let j=0;j<m-1;j++)for(let i=0;i<n-1;i++){const a=j*n+i;q.push(a,a+1,a+n,a+1,a+n+1,a+n)}g.setIndex(q);const o=new THREE.Mesh(g,mat);o.frustumCulled=false;return o};
const tm=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
const far=mkGrid(nx,ny,tm),fp=far.geometry.attributes.position,fc=far.geometry.attributes.color;
for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=j*nx+i;fp.setXYZ(k,i*G,GR[k],-j*G);const c=tint(i*G,j*G,GR[k],99);fc.setXYZ(k,c.r,c.g,c.b)}sc.add(far);
const sea=new THREE.Mesh(new THREE.PlaneGeometry(60000,60000),new THREE.MeshLambertMaterial({color:'#4c8a9b'}));sea.rotation.x=-Math.PI/2;sea.position.set(W/2,-4,-H/2);sc.add(sea);
const Q=121,R=600,pat=mkGrid(Q,Q,tm),pp=pat.geometry.attributes.position,pc=pat.geometry.attributes.color;sc.add(pat);
// road
const RN=660,ribbon=(mat,uv)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(RN*6),3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(RN*4),2));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(RN*6).fill(1),3));const n=new Float32Array(RN*6);for(let i=1;i<n.length;i+=3)n[i]=1;g.setAttribute('normal',new THREE.BufferAttribute(n,3));const q=[];for(let i=0;i<RN-1;i++){const a=i*2;q.push(a,a+1,a+2,a+1,a+3,a+2)}g.setIndex(q);const m=new THREE.Mesh(g,mat);m.frustumCulled=false;sc.add(m);return m};
const tex=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
const rt=tex(256,256,x=>{x.fillStyle='#55585a';x.fillRect(0,0,256,256);for(let i=0;i<1800;i++){x.fillStyle=i%2?'#62666788':'#47494b88';x.fillRect(rnd(i)*256,rnd(i,2)*256,3,3)}x.fillStyle='#eee';x.fillRect(10,0,5,256);x.fillRect(241,0,5,256);x.fillStyle='#e8b93a';x.fillRect(121,0,4,256);x.fillRect(131,0,4,256)});rt.wrapT=THREE.RepeatWrapping;
const at2=tex(64,128,x=>{x.fillStyle='#fff';x.beginPath();x.moveTo(32,8);x.lineTo(64,58);x.lineTo(64,104);x.lineTo(32,54);x.lineTo(0,104);x.lineTo(0,58);x.fill()});at2.wrapT=THREE.RepeatWrapping;
const road=ribbon(new THREE.MeshLambertMaterial({map:rt,side:2})),arr=ribbon(new THREE.MeshBasicMaterial({map:at2,vertexColors:true,transparent:true,alphaTest:.3,side:2,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));
// instanced props
/* 路肩下的駁坎 */
const wl=[-3.7,3.7].map(()=>ribbon(new THREE.MeshBasicMaterial({color:'#85877a',side:2})));
const inst=(g,m,n)=>{const o=new THREE.InstancedMesh(g,m,n);o.frustumCulled=false;o.setColorAt(0,C('#fff'));o.instanceColor.array.fill(1);sc.add(o);return o};
const lam=(c,o)=>new THREE.MeshLambertMaterial({color:c,flatShading:true,...o});
const tree=inst(new THREE.IcosahedronGeometry(1,1),lam('#fff'),2600),trunk=inst(new THREE.CylinderGeometry(.12,.2,1,5),lam('#5b4a36'),2600),grass=inst(new THREE.ConeGeometry(.5,1,5),lam('#fff'),2600),rail=inst(new THREE.BoxGeometry(.22,.5,4.4),lam('#fff'),1100);
const wt=tex(64,64,x=>{x.fillStyle='#fff';x.fillRect(0,0,64,64);x.fillStyle='#5c6a70';for(let i=0;i<3;i++)for(let j=0;j<3;j++)x.fillRect(6+i*20,8+j*19,12,11)});
const hou=inst(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial({map:wt}),500);
const M4=new THREE.Matrix4(),V=new THREE.Vector3(),V2=new THREE.Vector3(),QT=new THREE.Quaternion(),UP=new THREE.Vector3(0,1,0);
const TR=['#2f6b35','#3f7d3a','#5a8c42','#27593a'].map(C),GS=['#c9bf8a','#b3ad68','#8f9c55'].map(C),HS=['#e6ded0','#cfc4b2','#b9c4c4','#d9b99a'].map(C),RW=C('#f4f2ea'),RR=C('#c9493d');
const sign=new Map(),post=lam('#8b8f8c');
const mkSign=k=>{const s=k*1000,g=avg(s,Math.min(LEN,s+1000)),t=tex(256,150,x=>{x.fillStyle='#1d6b4b';x.fillRect(0,0,256,150);x.strokeStyle='#fff';x.lineWidth=6;x.strokeRect(6,6,244,138);x.fillStyle='#fff';x.textAlign='center';x.font='700 50px "Barlow Condensed",sans-serif';x.fillText(k+' km',128,60);x.font='700 32px sans-serif';x.fillText('下 1 km '+f1(g)+'%',128,116)});const o=new THREE.Group(),b=new THREE.Mesh(new THREE.PlaneGeometry(2.2,1.3),new THREE.MeshBasicMaterial({map:t,side:2}));b.position.y=2.5;const p=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,3),post);p.position.set(0,1.4,.06);o.add(b,p);place(o,s,5.3);sc.add(o);return o};
const head=s=>Math.atan2(at(PX,s+6)-at(PX,s-6),at(PY,s+6)-at(PY,s-6));
function place(o,s,off){const a=head(s);o.position.set(at(PX,s)+Math.cos(a)*off,at(PZ,s),-(at(PY,s)-Math.sin(a)*off));o.rotation.y=-a}
for(const p of P){const o=new THREE.Group(),t=tex(1024,160,x=>{x.fillStyle='#f2d94e';x.fillRect(0,0,1024,160);x.fillStyle='#1b2410';x.textAlign='center';x.font='900 100px "Noto Sans TC","PingFang TC",sans-serif';x.fillText(p.t.slice(0,2)+' 最高點 '+Math.round(at(PZ,p.b))+' m',512,116)});const b=new THREE.Mesh(new THREE.BoxGeometry(10.4,1.6,.2),[post,post,post,post,new THREE.MeshBasicMaterial({map:t}),post]);b.position.y=5.6;o.add(b);for(const k of[-5.1,5.1]){const q=new THREE.Mesh(new THREE.BoxGeometry(.3,6.4,.3),lam('#f3f6ee'));q.position.set(k,3.2,0);o.add(q)}place(o,Math.min(p.b,LEN-30),0);sc.add(o)}
/* ---- landmarks ---- */
const CR={stad:60,spa:16,clock:26,hall:22,lily:34,shop:14,shop2:13,shrine:10,police:13,sakura:26,stall:18,pd:32,fum:190,park:12,arch:74,temple:22,pagoda:30,school:28,pav:16,fo:15,fall:24,cold:34},CZ=LM.map(l=>[l.x,l.y,CR[l.m]||6]);{const a=L2(73240,120);CZ.push([a[0],a[1],46]);const b=L2(13880,120);CZ.push([b[0],b[1],60])}
const bx=(g,w,h,d,c,x=0,y=0,z=0)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),typeof c=='string'?lam(c):c);o.position.set(x,y,z);g.add(o);return o},cy=(g,a,b,h,c,x=0,y=0,z=0,n=14)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(a,b,h,n),lam(c));o.position.set(x,y,z);g.add(o);return o};
const pn=(g,w,h,t,x,y,z)=>{const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshLambertMaterial({map:t}));o.position.set(x,y,z);g.add(o);return o};
const FT='"Noto Sans TC","PingFang TC",sans-serif';
const word=(t,bg,fg,w=512,h=128,f=84)=>tex(w,h,x=>{x.fillStyle=bg;x.fillRect(0,0,w,h);x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';x.font=`900 ${f}px ${FT}`;x.fillText(t,w/2,h/2+4,w-30)});
const pf=tex(64,64,x=>{const g=x.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'#fffc');g.addColorStop(.5,'#fff6');g.addColorStop(1,'#fff0');x.fillStyle=g;x.fillRect(0,0,64,64)}),puffs=[];
const steam=(s,o,n,sz,ht,sp)=>{const[a,b]=L2(s,o);for(let i=0;i<n;i++){const q=new THREE.Sprite(new THREE.SpriteMaterial({map:pf,transparent:true,depthWrite:false,color:'#fbfaf2'})),x=a+(rnd(i%5,s)-.5)*sp,y=b+(rnd(i%5,s+7)-.5)*sp;q.userData={x,y:hgt(x,y)[0],z:-y,p:i/n,sz,ht};puffs.push(q);sc.add(q)}};
steam(13880,253,60,46,120,150);steam(4450,40,14,9,22,24);steam(19160,46,14,11,26,26);steam(27790,-50,14,10,24,24);steam(73240,125,24,15,36,50);
const roof=(g,w,d,y,c,h=2)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(.45,.75,h,4,1),lam(c));o.rotation.y=Math.PI/4;const q=new THREE.Group();q.add(o);q.scale.set(w,1,d);q.position.y=y;g.add(q);for(const k of[-1,1])bx(g,w*.16,.35,.5,c,k*w*.5,y+h*.1,d*.5).rotation.z=k*.5};
const hgt2=(g,x,z)=>{const c=Math.cos(g.rotation.y),q=Math.sin(g.rotation.y);return hgt(g.position.x+x*c+z*q,-(g.position.z-x*q+z*c))[0]-g.position.y};
const MK={
stad(g){const o=new THREE.Mesh(new THREE.CylinderGeometry(72,62,11,36,1,true),new THREE.MeshLambertMaterial({color:'#d5d9d6',side:2}));o.position.y=5;g.add(o);cy(g,60,60,.5,'#4f9a4a',0,.6,0,36);for(let i=0;i<6;i++){const a=i*1.047+.3,x=Math.cos(a)*68,z=Math.sin(a)*68;cy(g,.5,.7,30,'#8b8f8c',x,15,z,6);bx(g,9,5,1,'#fff7d8',x,31,z).lookAt(g.position.x,g.position.y+10,g.position.z)}},
spa(g){bx(g,13,5,9,'#8a5f3d',0,2.5);roof(g,15,11,6,'#3d4b47');pn(g,7,1.9,word('溫泉','#f3ead2','#b3261e',320,90,70),0,3.6,4.6)},
clock(g){const t=tex(512,512,x=>{x.translate(256,256);x.fillStyle='#4d8b3e';x.beginPath();x.arc(0,0,254,0,7);x.fill();for(let i=0;i<150;i++){const a=rnd(i)*6.28,r=rnd(i,2)>.5?215+rnd(i,3)*28:60+rnd(i,3)*60;x.fillStyle=['#e2557a','#f2d94e','#fff','#e5483a'][i%4];x.beginPath();x.arc(Math.cos(a)*r,Math.sin(a)*r,11,0,7);x.fill()}x.fillStyle='#fff';x.font='700 60px sans-serif';x.textAlign='center';x.textBaseline='middle';for(let i=1;i<13;i++)x.fillText(i,Math.sin(i*.5236)*170,-Math.cos(i*.5236)*170);x.strokeStyle='#fff';x.lineCap='round';x.lineWidth=18;x.beginPath();x.moveTo(0,0);x.lineTo(-60,-70);x.stroke();x.lineWidth=11;x.beginPath();x.moveTo(0,0);x.lineTo(85,-110);x.stroke()}),o=new THREE.Mesh(new THREE.CircleGeometry(9,40),new THREE.MeshLambertMaterial({map:t}));o.rotation.x=-.65;o.position.y=6.5;g.add(o);const m=cy(g,9.4,11,2,'#6b7a55',0,5.2,-.9,30);m.rotation.x=Math.PI/2-.65},
tree1(g,x,z,k=1){const h=hgt2(g,x,z);cy(g,.16*k,.26*k,2.4*k,'#5a4038',x,h+1.2*k,z,6);for(let i=0;i<4;i++){const o=new THREE.Mesh(new THREE.IcosahedronGeometry((1.1+rnd(i,x)*.7)*k,1),lam(['#f4a9c4','#ee8db2','#f9c6d8'][i%3]));o.position.set(x+(rnd(i,z)-.5)*2.2*k,h+(3+rnd(i,5)*1.1)*k,z+(rnd(i,z+3)-.5)*2.2*k);g.add(o)}},
sakura(g){for(let i=0;i<9;i++)MK.tree1(g,(i%3-1)*8+rnd(i)*3,(Math.floor(i/3)-1)*8+rnd(i,2)*3,1.2)},
shrine(g){bx(g,6,.6,5,'#b9b3a6',0,.2);bx(g,4.6,2.8,3.4,'#b3382c',0,1.9);roof(g,7,6,3.3,'#d9782d',1.6);pn(g,3.6,.8,word(g.t,'#26343a','#f2d94e',420,94,Math.min(70,380/g.t.length)),0,2.9,1.78);cy(g,.5,.4,.8,'#8d8579',0,.9,3,10)},
police(g){bx(g,11,6.4,8,'#e8ebe6',0,3.2);bx(g,11.2,.9,8.2,'#1f57a5',0,3.5);bx(g,11.4,.4,8.4,'#8b8f8c',0,6.5);for(const k of[-3.6,3.6])for(const y of[1.8,5])bx(g,2,1.5,.1,'#5f7d86',k,y,4.05);bx(g,1.8,2.4,.1,'#3a4a50',0,1.3,4.05);pn(g,8.6,1.1,word(g.t,'#1f57a5','#fff',700,90,Math.min(66,640/g.t.length)),0,3.5,4.16);const l=new THREE.Mesh(new THREE.SphereGeometry(.45,12,8),new THREE.MeshLambertMaterial({color:'#e5392d',emissive:'#8a1208'}));l.position.set(2.2,4.6,4.4);g.add(l)},
stall(g){bx(g,16,1,3,'#9a9d96',-2,.1,-9);for(let i=0;i<4;i++){const x=i*4.6-7,h=hgt2(g,x,2);cy(g,.05,.05,2.8,'#8b8f8c',x,h+1.4,2,6);const u=cy(g,.05,2,.8,['#e5483a','#f2d94e','#2c7bd1','#f59a3c'][i],x,h+2.9,2,8);bx(g,2.4,.9,1.2,'#a5754a',x,h+.45,2);for(let k=0;k<5;k++)bx(g,.35,.3,.35,['#4f9a4a','#e5483a','#f2d94e'][k%3],x-.9+k*.45,h+1.05,2)}},
shop2(g){bx(g,9,4,7,'#d8cdb8',0,2);bx(g,9.6,.3,8.4,'#7f8a8c',0,4.2,.5);bx(g,9.2,.2,2.4,'#c8502f',0,3,4.4).rotation.x=.25;for(const k of[-2.8,0,2.8])bx(g,2.2,2,.1,'#4f6468',k,1.3,3.55);pn(g,Math.min(8.4,g.t.length*1.3),1.1,word(g.t,'#fff7e0','#b3261e',Math.round(Math.min(8.4,g.t.length*1.3)*90),99,70),0,4.95,3.6)},
pd(g){for(const[x,z,w,d,c]of[[-4,-9,30,8,'#f0e2c2'],[14,-3,8,14,'#e9d3a4']]){bx(g,w,7,d,c,x,3.5,z);bx(g,w+1,.6,d+1,'#b5533c',x,7.3,z)}for(let f=0;f<2;f++)for(let i=0;i<9;i++)bx(g,2,1.6,.15,'#5f8fa0',-17+i*3.2,2.1+f*3.1,-4.95);
const t=tex(1536,128,x=>{const C5=['#3fa35b','#2c7bd1','#e5392d','#f2c430','#20262a'];x.fillStyle='#fdf6e3';x.fillRect(0,0,1536,128);for(let i=0;i<48;i++){x.fillStyle=C5[i%5];x.beginPath();x.arc(i*33+10,128,26+rnd(i)*34,Math.PI,0);x.fill()}for(let i=0;i<12;i++){const X=60+i*128,Y=40;x.fillStyle='#3fa35b';x.beginPath();x.ellipse(X,Y,26,17,0,0,7);x.fill();x.fillStyle='#2c7bd1';x.beginPath();x.arc(X+22,Y-9,12,0,7);x.fill();x.fillStyle='#f2c430';x.beginPath();x.arc(X+25,Y-16,6,0,7);x.fill();x.fillStyle='#e5392d';x.beginPath();x.arc(X+17,Y+2,5,0,7);x.fill();x.fillStyle='#20262a';x.fillRect(X+32,Y-10,10,4)}});
bx(g,30,2.2,.4,'#d8cfb8',-5,1,8);pn(g,30,2.2,t,-5,1.05,8.24);for(const k of[11.2,17.4])bx(g,1.1,4,1.1,'#c8502f',k,1.9,8);bx(g,8,1.5,.8,'#2f8f6b',14.3,4.5,8);pn(g,7.4,1.25,word('平等國小','#2f8f6b','#fff',560,95,78),14.3,4.5,8.44);for(const[x,z]of[[-17,4],[-9,3],[0,4],[7,3]])MK.tree1(g,x,z,1.15)},
shop(g){bx(g,13,4.6,9,'#eef1ec',0,2.3);bx(g,13.2,1.3,9.2,'#2f8f6b',0,4.6);pn(g,7,1.1,word('超商','#2f8f6b','#fff',500,84,70),0,4.6,4.66);for(const k of[-4,0,4])bx(g,3.4,2.6,.1,'#bfe3ea',k,1.9,4.52)},
hall(g){bx(g,22,6,12,'#6f8a72',0,3);roof(g,26,15,7,'#2f5a48',2.6);for(let i=-2;i<3;i++)bx(g,2,2.4,.2,'#dfe6d8',i*4,3.2,6.1)},
lily(g){const a=new THREE.InstancedMesh(new THREE.ConeGeometry(.28,.5,7),lam('#fffdf2'),420),b=new THREE.InstancedMesh(new THREE.ConeGeometry(.5,1,5),lam('#4f9440'),420);for(let i=0;i<420;i++){const x=(rnd(i,1)-.5)*50,z=(rnd(i,2)-.5)*34,[h]=hgt(g.position.x+x,-g.position.z-z),y=h-g.position.y;M4.makeTranslation(x,y+.4,z);b.setMatrixAt(i,M4);M4.makeRotationX(Math.PI).setPosition(x,y+1.15,z);a.setMatrixAt(i,M4)}a.frustumCulled=b.frustumCulled=false;g.add(a,b)},
fum(g){for(let i=0;i<46;i++){const a=rnd(i)*6.28,r=rnd(i,4)*120,x=Math.cos(a)*r,z=Math.sin(a)*r,[h]=hgt(g.position.x+x,-g.position.z-z),o=new THREE.Mesh(new THREE.DodecahedronGeometry(1.5+rnd(i,5)*4),lam(i%3?'#b9b3a0':'#e0cb3f'));o.position.set(x,h-g.position.y,z);g.add(o)}},
park(g){bx(g,3,3,.25,'#2a62a8',0,3.4);pn(g,2.5,2.5,word('P','#2a62a8','#fff',128,128,110),0,3.4,.14);cy(g,.08,.08,4,'#8b8f8c',0,1.8,0,6)},
arch(g){const c=lam('#c8322b');for(const k of[-4.9,4.9]){const n=18,R0=58,H0=17;for(let i=0;i<n;i++){const u=i/n*2-1,v=(i+1)/n*2-1,A0=new THREE.Vector3(k,H0*(1-u*u),u*R0),B0=new THREE.Vector3(k,H0*(1-v*v),v*R0),l=A0.distanceTo(B0),o=new THREE.Mesh(new THREE.BoxGeometry(.9,1.3,l+.3),c);o.position.copy(A0).add(B0).multiplyScalar(.5);o.lookAt(B0);g.add(o);if(i>1&&i%2==0)bx(g,.18,A0.y,.18,c,k,A0.y/2,A0.z)}bx(g,.5,1,118,c,k,.2,0)}for(const z of[-24,-8,8,24])bx(g,9.8,.6,.6,c,0,17*(1-(z/58)**2),z);bx(g,9.4,1.2,118,'#8b8f8c',0,-.75,0);for(const z of[-30,30])bx(g,6,18,2.4,'#a7a9a2',0,-10,z)},
temple(g){bx(g,16,1,12,'#b9b3a6',0,.4);bx(g,13,6,8,'#b3382c',0,3.6);for(let i=-2;i<3;i++)cy(g,.35,.35,6,'#8f2018',i*3.1,3.6,5.2,8);roof(g,19,14,8,'#d9782d',2.8);roof(g,12,8,10.6,'#d9782d',2.2);bx(g,7,.4,.5,'#2f8f6b',0,12,0);pn(g,5,1.4,word(g.t,'#26343a','#f2d94e',420,118,g.t.length>3?74:88),0,5.9,5.65)},
pagoda(g){let y=0;for(let i=0;i<7;i++){const r=8-i*.8;cy(g,r,r,5,i%2?'#efe3c8':'#e6d5ae',0,y+2.5,0,8);cy(g,r*.5,r+2.2,1.7,'#c9812d',0,y+5.6,0,8);y+=6}cy(g,.1,.7,6,'#e0b93f',0,y+2,0,8)},
school(g){bx(g,36,8,9,'#e9dcc0',0,4);for(let f=0;f<2;f++)for(let i=-5;i<6;i++)bx(g,2.2,1.8,.2,'#5f7d86',i*3.1,2.4+f*3.5,4.55);bx(g,37,.6,10,'#a8523c',0,8.2);pn(g,11,1.9,word(g.t,'#2f6b4f','#fff',640,110,84),0,10.2,4.6);bx(g,11.4,2.3,.3,'#dfe6d8',0,10.2,4.4);cy(g,.1,.1,13,'#c9cdc9',-15,6,9,6)},
pav(g){for(const[x,z]of[[-3,-3],[3,-3],[-3,3],[3,3]])cy(g,.22,.22,4,'#7a5233',x,2,z,8);roof(g,9,9,5,'#5a6e62',2.4);bx(g,7,.3,7,'#a79f8d',0,.1);bx(g,5,.5,.8,'#7a5233',0,.7,-2);const o=new THREE.Mesh(new THREE.DodecahedronGeometry(2.1),lam('#9a968a'));o.scale.set(1.5,1.3,.5);o.position.set(-8.5,2,2);g.add(o);pn(g,3.7,1.6,word('風櫃嘴','#8f8b80','#b3261e',330,142,96),-8.5,2.1,3.22)},
fo(g){for(let i=0;i<16;i++){const o=new THREE.Mesh(new THREE.DodecahedronGeometry(2.6+rnd(i)*1.6),lam(i%2?'#77786c':'#86877a'));o.position.set((rnd(i,2)-.5)*13,rnd(i,3)*8,-2.4-rnd(i,4)*1.5);g.add(o)}const t=tex(512,512,x=>{x.fillStyle='#8e8d80';x.fillRect(0,0,512,512);for(let i=0;i<500;i++){x.fillStyle=i%2?'#7c7b6f99':'#a09f9199';x.fillRect(rnd(i)*512,rnd(i,2)*512,20,7)}x.fillStyle='#b3261e';x.textAlign='center';x.textBaseline='middle';x.font=`900 400px "Noto Serif TC","Songti TC",${FT}`;x.fillText('佛',256,276)});bx(g,8,8,1,'#8e8d80',0,4.6,.9);pn(g,7.8,7.8,t,0,4.6,1.42)},
fall(g){for(let i=0;i<14;i++){const o=new THREE.Mesh(new THREE.DodecahedronGeometry(5+rnd(i)*3),lam(i%2?'#4f5a49':'#5f6755'));o.position.set((i%7-3)*5,(i<7?4:14)+rnd(i,2)*3,-5);g.add(o)}const t=tex(64,256,x=>{x.fillStyle='#eef6f6';x.fillRect(0,0,64,256);for(let i=0;i<30;i++){x.fillStyle='#a9cdd4';x.fillRect(rnd(i)*64,rnd(i,2)*200,2,90)}});pn(g,4.5,21,t,0,9,2.6);cy(g,7,7,.4,'#6fb3bd',0,-.6,7,20)},
cold(g){bx(g,24,5,11,'#a58a63',0,2.5);roof(g,28,15,6.2,'#4c5a50',2.8);for(let i=-3;i<4;i++)bx(g,2,2.3,.2,'#51686c',i*3.1,2.5,5.6);pn(g,10,1.5,word('冷水坑遊客服務站','#5b3d22','#fff',760,114,84),0,5.1,6.6)}};
for(const l of LM)if(l.m&&l.m!='arch')for(const t of[.25,.5,.75])for(const k of[60,110,150])if(l.s>k){const a=L2(l.s-k,0);CZ.push([lerp(l.x,a[0],t),lerp(l.y,a[1],t),13])}
for(const l of LM){const g=new THREE.Group();g.t=l.n=='金山老街'?'廣安宮':l.n;const a=hdg(l.s);g.position.set(l.x,l.m=='arch'?at(PZ,l.s):hgt(l.x,l.y)[0],-l.y);
if(l.m=='fo'){const q=x=>dem(...L2(l.s,x)),k=q(30)>q(-30)?1:-1,[x,y]=L2(l.s,k*8.5);g.position.set(x,at(PZ,l.s)-.3,-y);l.x=x;l.y=y;CZ.push([x,y,16]);g.rotation.y=-a-k*.75}
else if(l.m=='arch')g.rotation.y=-a;else if(l.m=='stad')g.rotation.y=0;else g.rotation.y=-a-Math.sign(l.o)*(l.m=='park'?0:l.m=='pd'?1.25:.95);
sc.add(g);if(l.m=='stad')g.scale.setScalar(.55);g.updateMatrixWorld();MK[l.m]?.(g);if(l.m=='arch')g.rotation.y=-a;l.h=g.position.y+({stad:22,pagoda:52,arch:23,fum:75,fall:25,temple:16,school:14,pd:13,shrine:8,police:10,stall:7,shop2:9,sakura:10,clock:18,fo:13}[l.m]||11);
// brown roadside name board, 40 m before
if(l.m!='arch'||1){const s=Math.max(20,l.s-40),b=new THREE.Group(),w=Math.max(2.6,l.n.length*.72);pn(b,w,1,word(l.n,'#7a4a24','#fff',Math.round(w*110),110,76),0,2.7,.06);bx(b,w+.14,1.14,.08,'#f3f6ee',0,2.7,0);cy(b,.06,.06,3,'#8b8f8c',0,1.3,-.06,6);place(b,s,5.2+w/2);sc.add(b)}
// floating marker
const w=l.n.length*84+60,t=tex(w,150,x=>{x.fillStyle='#0f261fe6';x.beginPath();x.roundRect(2,2,w-4,112,20);x.fill();x.beginPath();x.moveTo(w/2-16,112);x.lineTo(w/2+16,112);x.lineTo(w/2,146);x.fill();x.fillStyle='#f2d94e';x.textAlign='center';x.textBaseline='middle';x.font=`900 76px ${FT}`;x.fillText(l.n,w/2,62)});l.k=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,transparent:true,fog:false}));l.k.center.set(.5,0);l.k.renderOrder=9;l.r=w/150;l.k.visible=false;sc.add(l.k)}
// U 型彎：外側紅白導引板和預告牌
{const mk=d=>tex(128,128,x=>{x.fillStyle='#fff';x.fillRect(0,0,128,128);x.strokeStyle='#d3291d';x.lineWidth=26;x.beginPath();const q=d>0?1:-1;x.moveTo(64-q*26,10);x.lineTo(64+q*26,64);x.lineTo(64-q*26,118);x.stroke()}),I={};
for(const d of[-1,1])I[d]=inst(new THREE.BoxGeometry(1.5,1.5,.1),new THREE.MeshBasicMaterial({map:mk(d)}),HP.length*7);const po=inst(new THREE.CylinderGeometry(.06,.06,2),post,HP.length*7),k={[-1]:0,1:0};let pk=0;
for(const h of HP){for(let j=-3;j<4;j++){const s=clamp(h.s+j*7,5,LEN-5),a=head(s),o=-h.d*5.6,x=cr(PX,s)+Math.cos(a)*o,y=cr(PY,s)-Math.sin(a)*o,z=cr(PZ,s);if(near(x,y)[0]<4.3)continue;const ry=-a+h.d*.9;M4.compose(V.set(x,z+1.7,-y),QT.setFromAxisAngle(UP,ry),V2.set(1,1,1));I[h.d].setMatrixAt(k[h.d]++,M4);M4.compose(V.set(x,z+.7,-y),QT,V2.set(1,1,1));po.setMatrixAt(pk++,M4)}
const s=h.s-55;if(s>20){const g=new THREE.Group(),t=tex(300,300,x=>{x.fillStyle='#f2c430';x.fillRect(0,0,300,300);x.strokeStyle=x.fillStyle='#1b2410';x.lineWidth=10;x.strokeRect(10,10,280,280);x.save();if(h.d<0){x.translate(300,0);x.scale(-1,1)}x.lineWidth=24;x.beginPath();x.moveTo(105,190);x.lineTo(105,100);x.arc(145,100,40,Math.PI,0);x.lineTo(185,150);x.stroke();x.beginPath();x.moveTo(150,145);x.lineTo(220,145);x.lineTo(185,192);x.fill();x.restore();x.font=`900 62px ${FT}`;x.textAlign='center';x.fillText(h.n>1?h.i+' / '+h.n:'U 型彎',150,262)});pn(g,2.2,2.2,t,0,3.1,.06);cy(g,.06,.06,4,'#8b8f8c',0,1.6,-.04,6);place(g,s,5.3);sc.add(g)}
const a=head(h.s),[x,y]=L2(h.s,h.d*14);CZ.push([x,y,20]);const[u,v]=L2(h.s,-h.d*10);CZ.push([u,v,13]);const[e,f]=L2(h.s-30,0);CZ.push([e,f,15])}
for(const d of[-1,1])I[d].count=k[d];po.count=pk}
// 台2甲 陽金公路 direction signs
for(const[s,to]of[[12480,'小油坑'],[15400,'金山'],[17400,'金山'],[21500,'金山'],[24600,'金山'],[30200,'金山']]){const g=new THREE.Group(),t=tex(640,300,x=>{x.fillStyle='#14694a';x.fillRect(0,0,640,300);x.strokeStyle='#fff';x.lineWidth=8;x.strokeRect(10,10,620,280);x.fillStyle='#1f57a5';x.strokeStyle='#fff';x.lineWidth=7;x.beginPath();x.moveTo(40,62);x.lineTo(210,62);x.quadraticCurveTo(206,190,125,244);x.quadraticCurveTo(44,190,40,62);x.fill();x.stroke();x.fillStyle='#fff';x.textAlign='center';x.font='700 76px "Barlow Condensed","Noto Sans TC",sans-serif';x.fillText('2甲',125,148);x.textAlign='left';x.font=`900 88px ${FT}`;x.fillText('陽金公路',236,130);x.font=`700 70px ${FT}`;x.fillText('↑ '+to,240,236)});pn(g,5.2,2.44,t,0,4.6,.08);bx(g,5.3,2.54,.1,'#8b8f8c',0,4.6,0);for(const k of[-1.6,1.6])cy(g,.08,.08,5.6,'#8b8f8c',k,2.6,-.1,6);place(g,s,7.4);sc.add(g)}
// 金山老街 lanterns, 牛奶湖
for(let s=33150;s<33650;s+=40){const g=new THREE.Group();bx(g,11,.05,.05,'#333',0,6.2);for(let i=-3;i<4;i++){const o=new THREE.Mesh(new THREE.SphereGeometry(.42,10,8),new THREE.MeshLambertMaterial({color:'#d92f23',emissive:'#7a120c'}));o.scale.y=.85;o.position.set(i*1.5,5.7,0);g.add(o)}for(const k of[-5.5,5.5])cy(g,.07,.07,6.3,'#8b8f8c',k,3.1,0,6);place(g,s,0);sc.add(g)}
{const[x,y]=L2(73240,120),o=new THREE.Mesh(new THREE.CircleGeometry(26,28),new THREE.MeshLambertMaterial({color:'#dbe8dc'}));o.rotation.x=-Math.PI/2;let h=-1e9;for(let i=0;i<12;i++)h=Math.max(h,hgt(x+Math.cos(i*.52)*20,y+Math.sin(i*.52)*20)[0]);o.scale.set(1.2,.8,1);o.position.set(x,h+.3,-y);sc.add(o)}
const urban=s=>s<2300||(s>31600&&s<35000);
let bi=-1;
const build=()=>{const i0=Math.round(S/DS);bi=i0;
const ahead=clamp(S+250,0,LEN),cx=Math.round(at(PX,ahead)/G)*G,cy=Math.round(at(PY,ahead)/G)*G;
for(let j=0;j<Q;j++)for(let i=0;i<Q;i++){const x=cx-R+i*10,y=cy-R+j*10,k=j*Q+i;let[h,d]=hgt(x,y);if(i==0||j==0||i==Q-1||j==Q-1)h=Math.min(h,dem(x,y));pp.setXYZ(k,x,h,-y);const c=tint(x,y,h,d);pc.setXYZ(k,c.r,c.g,c.b)}pp.needsUpdate=pc.needsUpdate=true;
for(let k=0;k<nx*ny;k++){const x=(k%nx)*G,y=Math.floor(k/nx)*G;fp.array[k*3+1]=GR[k]-(Math.abs(x-cx)<R-1&&Math.abs(y-cy)<R-1?120:0)}fp.needsUpdate=true;
// road from -400 m
const s0=S-400,ra=road.geometry.attributes,aa=arr.geometry.attributes;
for(let k=0;k<RN;k++){const s=clamp(s0+k*4,0,LEN),x=cr(PX,s),y=cr(PY,s),z=cr(PZ,s),a=head(s),c=Math.cos(a),n=Math.sin(a);
for(let e=0;e<2;e++){const o=e?3.7:-3.7;ra.position.setXYZ(k*2+e,x+c*o,z+.12,-(y-n*o));ra.uv.setXY(k*2+e,e,s/8);wl.forEach((w,j)=>{const p=j?3.7:-3.7;w.geometry.attributes.position.setXYZ(k*2+e,x+c*p,z+(e?.1:-7),-(y-n*p))});const q=e?2.5:1.3;aa.position.setXYZ(k*2+e,x+c*q,z+.17,-(y-n*q));aa.uv.setXY(k*2+e,e,s/4);tc.set(col(grade(s)));aa.color.setXYZ(k*2+e,tc.r,tc.g,tc.b)}}
wl.forEach(w=>{w.geometry.attributes.position.needsUpdate=true});ra.position.needsUpdate=ra.uv.needsUpdate=aa.position.needsUpdate=aa.uv.needsUpdate=aa.color.needsUpdate=true;
let nt=0,ng=0,nr=0,nh=0;const cz=CZ.filter(c=>Math.hypot(c[0]-cx,c[1]-cy)<1000),clr=(x,y)=>cz.every(c=>(c[0]-x)**2+(c[1]-y)**2>c[2]*c[2]);
const put=(o,k,x,h,y,sx,sy,sz,c,rot=0)=>{M4.compose(V.set(x,h,-y),QT.setFromAxisAngle(UP,rot),V2.set(sx,sy,sz));o.setMatrixAt(k,M4);if(c)o.setColorAt(k,c)};
for(let i=Math.max(1,i0-30);i<Math.min(N-1,i0+130);i++){const s=i*DS,a=head(s),c=Math.cos(a),n=Math.sin(a),u=urban(s);
for(const sd of[-1,1]){const lx=QX[i]+c*13*sd,ly=QY[i]-n*13*sd;
if(!u&&dem(lx+c*14*sd,ly-n*14*sd)<PZ[i]-2.5)for(let q=0;q<2&&nr<1100;q++){const t=s+q*5,b=head(t);put(rail,nr,cr(PX,t)+Math.cos(b)*4.15*sd,cr(PZ,t)+.3,cr(PY,t)-Math.sin(b)*4.15*sd,1,1,1,(i*2+q)%2?RW:RR,-b);nr++}
for(let q=0;q<(u?1:7);q++){const r=rnd(i*2+(sd>0),q),o=u?17+r*4:7.5+r*r*52,l=(rnd(i,q+20)-.5)*10,x=QX[i]+(c*o)*sd+n*l,y=QY[i]-(n*o)*sd+c*l,[h,d]=hgt(x,y);if(d<(u?13:7)||!clr(x,y))continue;const z=rnd(q,i);
if(u){if(i%2==0&&nh<500){const ht=8+z*14;put(hou,nh++,x,h+ht/2-1,y,11+r*5,ht,15,HS[Math.floor(r*4)],-a)}}
else if(z<sst(480,740,h)*.9+.12||d<9){if(ng<2600){const g=.9+r*1.3;put(grass,ng++,x,h+g*.45,y,g*.9,g,g*.9,GS[Math.floor(z*2.99)],z*6)}}
else if(nt<2600){const g=1.5+z*2.1,th=1.2+z*2;put(trunk,nt,x,h+th/2,y,1.3,th+1,1.3);put(tree,nt++,x,h+th+g*.7,y,g,g*(.85+r*.4),g,TR[Math.floor(rnd(i,q+5)*4)],z*6)}}}}
for(let k=0;k<900&&nt<2600;k++){const x=cx+(rnd(k,cx)-.5)*1150,y=cy+(rnd(k,cy+9)-.5)*1150,[h,d]=hgt(x,y);if(d<45||h<4||!clr(x,y)||rnd(k,5)<sst(500,760,h)*.8)continue;const g=2.5+rnd(k,1)*3.5;put(trunk,nt,x,h+1,y,1,2,1);put(tree,nt++,x,h+g*.7,y,g,g*.9,g,TR[k%4],k)}
for(const[o,k]of[[tree,nt],[trunk,nt],[grass,ng],[rail,nr],[hou,nh]]){o.count=k;o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true}
const k0=Math.floor(S/1000);for(const[k,o]of sign)if(k<k0-1||k>k0+2){sc.remove(o);sign.delete(k)}for(let k=Math.max(1,k0);k<=k0+2;k++)if(k*1000<LEN-300&&!sign.has(k))sign.set(k,mkSign(k))};
// rider
const rider=new THREE.Group(),lean=new THREE.Group();rider.add(lean);sc.add(rider);
const mt={h:lam('#fff'),p:lam('#fff'),f:lam('#c8372d'),k:lam('#20262a'),s:lam('#e0ab84'),j:lam('#f2d94e'),w:lam('#f6f6f0')};
const limb=(r,m,r2=r)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r2,r,1,10),m);m.flatShading=false;lean.add(o);return o},A=new THREE.Vector3(),D=new THREE.Vector3();
const set=(o,a,b)=>{A.set(...a);D.set(...b).sub(A);const l=D.length();o.position.copy(A).addScaledVector(D,.5);o.scale.y=l;o.quaternion.setFromUnitVectors(UP,D.normalize())};
const wh=[-.5,.5].map(z=>{const g=new THREE.Group();const t=new THREE.Mesh(new THREE.TorusGeometry(.33,.022,8,30),mt.k);t.rotation.y=Math.PI/2;g.add(t);for(let i=0;i<5;i++){const s=new THREE.Mesh(new THREE.BoxGeometry(.008,.64,.012),mt.w);s.rotation.x=i*Math.PI/5;g.add(s)}g.position.set(0,.35,z);lean.add(g);return g});
const bb=[0,.29,-.06],seat=[0,.94,-.23],hd=[0,.84,.36],ra=[0,.35,-.5],fa=[0,.35,.5];
for(const[a,b,r]of[[bb,seat,.02],[seat,hd,.02],[bb,hd,.026],[bb,ra,.014],[seat,ra,.012],[hd,fa,.018]])set(limb(r,mt.f),a,b);
set(limb(.016,mt.k),[-.21,.9,.42],[.21,.9,.42]);set(limb(.05,mt.k),[0,.96,-.34],[0,.98,-.1]);
const ball=(r,p,m,s=[1,1,1])=>{const o=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),m);o.position.set(...p);o.scale.set(...s);lean.add(o);return o};
ball(.15,[0,1.03,-.22],mt.p,[1.05,.85,1]);{const o=limb(.145,mt.j,.19);set(o,[0,1.02,-.22],[0,1.4,.17]);o.scale.z=.75}ball(.17,[0,1.39,.16],mt.j,[1.2,.75,.8]);ball(.1,[0,1.56,.3],mt.s);ball(.125,[0,1.61,.27],mt.h,[.95,.8,1.25]);
for(const k of[-1,1]){set(limb(.05,mt.j,.06),[k*.25,1.2,.31],[k*.19,1.4,.17]);set(limb(.032,mt.s,.042),[k*.2,.95,.44],[k*.25,1.2,.31]);ball(.045,[k*.2,.94,.45],mt.k)}
const legs=[-1,1].map(k=>({k,t:limb(.055,mt.p,.085),c:limb(.036,mt.s,.055),f:limb(.035,mt.w),a:limb(.014,mt.k)}));
const sh=new THREE.Mesh(new THREE.CircleGeometry(.5,20),new THREE.MeshBasicMaterial({color:'#000',transparent:true,opacity:.35,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6}));sh.rotation.x=-Math.PI/2;sh.scale.set(.6,1.5,1);sh.position.y=.03;rider.add(sh);
let cad=0,clk=0,lz=0;dress=()=>{for(const k in st.c)mt[k].color.set(st.c[k])};dress();
const bots=Array.from({length:5},()=>{const g=new THREE.Group(),a=new THREE.Mesh(new THREE.CylinderGeometry(.17,.17,.5,14),new THREE.MeshLambertMaterial({color:'#35b5dd',emissive:'#0d4a60'})),b=new THREE.Mesh(new THREE.CylinderGeometry(.08,.16,.16,12),mt.w),c=new THREE.Mesh(new THREE.TorusGeometry(.55,.05,8,28),new THREE.MeshBasicMaterial({color:'#8fe6ff'}));a.position.y=.75;b.position.y=1.08;c.rotation.x=Math.PI/2;c.position.y=.1;g.add(a,b,c);g.visible=false;sc.add(g);return g});
size=()=>{const c=$('gl'),w=c.clientWidth,h=c.clientHeight;gl.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?66:56;cam.setViewOffset(w,h,0,ward?h*.2:w<h?h*.11:h*.06,w,h)};const ro=new ResizeObserver(size);ro.observe($('game'));size();
upd=(dt,mv)=>{
if(bi<0||Math.abs(S/DS-bi)>10)build();
const a=head(S),c=Math.cos(a),n=Math.sin(a),g=grade(S,30)/100,gg=grade(S),x=cr(PX,S)+c*lat,y=cr(PY,S)-n*lat,z=cr(PZ,S)+.14;
rider.position.set(x,z,-y);rider.rotation.set(0,Math.PI-a,0);rider.rotateX(-Math.atan(g));
if(mv){const v=vel;cad+=dt*(gg<-3?0:clamp(70+(gg<3?15:0)-Math.max(0,gg-8)*2.5,45,90)*(push&&!tired?1.35:tired?.7:1)/60*6.28);for(const w of wh)w.rotation.x+=dt*Math.min(v*2.9,16)}
const tr=(head(S+15)-head(S-15)+9.4248)%6.2832-3.1416;lean.rotation.z=clamp(tr*.35,-.35,.35)+Math.sin(cad)*(push&&mv&&gg>-3?.11:gg>8?.07:.015)+clamp((latT-lat)*.25,-.25,.25);{const nx2=BT.filter(b=>!b.t&&b.s>S-4&&b.s<S+420);bots.forEach((g,i)=>{const b=nx2[i];g.visible=!!b;if(b){const a=head(b.s);g.position.set(cr(PX,b.s)+Math.cos(a)*b.o,cr(PZ,b.s)+.15,-(cr(PY,b.s)-Math.sin(a)*b.o));g.rotation.y=clk*2;g.scale.setScalar(1.15)}})}
for(const l of legs){const t=cad+(l.k>0?0:Math.PI),h=[l.k*.09,.98,-.2],p=[l.k*.11,bb[1]+Math.cos(t)*.17,bb[2]+Math.sin(t)*.17],an=[p[0],p[1]+.07,p[2]-.06],dy=an[1]-h[1],dz=an[2]-h[2],d=Math.min(.868,Math.hypot(dy,dz)),q=Math.acos(clamp((.44*.44+d*d-.43*.43)/(.88*d),-1,1)),b=Math.atan2(dz,-dy)+q,kn=[l.k*.1,h[1]-Math.cos(b)*.44,h[2]+Math.sin(b)*.44];set(l.t,kn,h);set(l.c,an,kn);set(l.f,an,[p[0],p[1]+.02,p[2]+.1]);set(l.a,[l.k*.07,bb[1],bb[2]],[l.k*.07,p[1],p[2]])}
let gaze=0,gw=0;for(const l of LM){if(!l.m||l.m=='arch')continue;const e=l.s-S,big=l.m=='fum',w=big?sst(620,420,e)*sst(-160,-40,e):sst(190,120,e)*sst(-6,24,e);if(w>gw){gw=w;const b=Math.atan2(l.x-x,l.y-y)-Math.atan2(at(PX,S+14)-at(PX,S-12),at(PY,S+14)-at(PY,S-12)),q=(b%6.2832+9.4248)%6.2832-3.1416;gaze=clamp(q*.72,-.62,.62)*w}}if(view)gaze=0;
const ca=(ward?2.5+clk*.6:0)+Math.atan2(at(PX,S+14)-at(PX,S-12),at(PY,S+14)-at(PY,S-12))+(ward?0:gaze),[bd,up,lk,lh]=ward?[4.3,1.5,0,.85]:view?[34,24,10,0]:[5.6,2.15,9,1.3];
const[hw0,hh]=hpAt(S),hw=ward||view?0:hw0;if(hw){gaze*=1-hw;}const cb=Math.atan2(at(PX,S+34)-at(PX,S-10),at(PY,S+34)-at(PY,S-10)),B2=lerp(bd,10,hw),U2=lerp(up,8.6,hw),sx=(1.9-lat)*(ward?0:.45),ca2=ca+hw*(((cb-ca)%6.2832+9.4248)%6.2832-3.1416),qx=x+c*sx-Math.sin(ca2)*B2,qy=y-n*sx-Math.cos(ca2)*B2;let qz=z+U2;const gh=hgt(qx,qy)[0]+1.1;if(qz<gh)qz=gh;
cam.position.set(qx,qz,-qy);const lk2=lerp(lk,4,hw),tx=x+c*sx+Math.sin(ca2)*lk2,ty=y-n*sx+Math.cos(ca2)*lk2,fz=hh?clamp(S+24,0,LEN):S;cam.lookAt(lerp(tx,cr(PX,fz),hw*.28),lerp(z+lh+(view?0:clamp(g,-.2,.2)*lk*.55),cr(PZ,fz)+.4,hw*.28),-lerp(ty,cr(PY,fz),hw*.28));
clk+=mv||ward?dt:.016;for(const q of puffs){const u=q.userData,t=(u.p+clk*.07)%1;q.position.set(u.x+t*u.ht*.35,u.y+t*u.ht,u.z);const z=u.sz*(.3+t);q.scale.set(z,z,1);q.material.opacity=.75*Math.sin(Math.min(1,t*1.1)*3.14)}
let vis2=0;for(const l of LM){const ds=l.s-S,d=Math.hypot(l.x-qx,l.y-qy);l.k.visible=!ward&&ds>-15&&ds<650&&d>16&&vis2<2;if(l.k.visible){vis2++;const z=clamp(d,20,700)*(cam.aspect<1?.042:.05);l.k.scale.set(z*l.r,z,1);l.k.position.set(l.x,l.h,-l.y);l.k.material.opacity=sst(650,520,ds)}}
sky.position.set(qx,qz*.6,-qy);gl.render(sc,cam)};
{let px=null;const c=$('gl');c.addEventListener('pointerdown',e=>{px=e.clientX;c.setPointerCapture(e.pointerId)});c.addEventListener('pointermove',e=>{if(px!==null&&!ward){latT=clamp(latT+(e.clientX-px)*.016,.8,2.9);px=e.clientX;dirty=true}});for(const k of['pointerup','pointercancel'])c.addEventListener(k,()=>px=null)}
document.fonts?.ready.then(()=>{for(const o of sign.values())sc.remove(o);sign.clear();bi=-1;dirty=true});
}
/* ---- 2D hud ---- */
const ctx=(c)=>{const r=Math.min(devicePixelRatio,2),w=c.clientWidth,h=c.clientHeight;if(c.width!=Math.round(w*r)){c.width=Math.round(w*r);c.height=Math.round(h*r)}const x=c.getContext('2d');x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,w,h);return[x,w,h]};
let pbg=null;
const prof=()=>{const[x,w,h]=ctx($('prof'));x.fillStyle='#0f261fcc';x.fillRect(0,0,w,h);const Y=z=>h-2-z/800*(h-18);for(let p=0;p<w;p++){const s=p/w*LEN;x.fillStyle=col(avg(s,Math.min(LEN,s+LEN/w*1.5+60)));const y=Y(at(PZ,s));x.fillRect(p,y,1.1,h-y)}
x.fillStyle='#fff';x.font='700 13px "Noto Sans TC","PingFang TC",sans-serif';x.textAlign='center';P.forEach((p,i)=>x.fillText((i+1)+'P',Math.min(w-12,p.b/LEN*w),12));
pbg=$('prof').getContext('2d').getImageData(0,0,$('prof').width,$('prof').height);pbg.w=w};
const hud2=()=>{const c=$('prof'),x=c.getContext('2d');if(!pbg||pbg.w!=c.clientWidth)prof();x.putImageData(pbg,0,0);const w=c.clientWidth,h=c.clientHeight,p=S/LEN*w;x.fillStyle='#0f261f88';x.fillRect(0,0,p,h);x.fillStyle='#fff';x.fillRect(clamp(p-1.5,0,w-3),0,3,h);
{const[x,w,h]=ctx($('next')),bw=w/10,ba=h-30;x.textAlign='center';for(let i=0;i<10;i++){const a=S+i*100;if(a+100>LEN)break;const g=avg(a,a+100),hh=clamp(Math.abs(g)/15*ba,2,ba);x.fillStyle=col(g);x.fillRect(i*bw+1,h-14-hh,bw-2,hh);x.fillStyle='#fff';x.font='700 16px "Barlow Condensed",sans-serif';x.fillText(Math.round(g)||0,i*bw+bw/2,h-18-hh)}x.font='13px "Noto Sans TC","PingFang TC",sans-serif';x.textAlign='left';x.fillText('現在',1,h-1);x.textAlign='right';x.fillText('前方 1 公里（%）',w-1,h-1)}
{const[x,w,h]=ctx($('map')),a=Math.atan2(at(PX,S+12)-at(PX,S-12),at(PY,S+12)-at(PY,S-12)),k=w/2/lerp(330,150,hpAt(S)[0]),cx=at(PX,S),cy=at(PY,S),c=Math.cos(a),n=Math.sin(a);x.fillStyle='#3c5c48';x.fillRect(0,0,w,h);const i0=clamp(Math.round(S/DS)-70,0,N-2),i1=clamp(i0+170,0,N-1),pt=i=>{const dx=QX[i]-cx,dy=QY[i]-cy;return[w/2+(dx*c-dy*n)*k,h*.62-(dx*n+dy*c)*k]};x.lineCap='round';x.lineJoin='round';x.strokeStyle='#14211b';x.lineWidth=9;x.beginPath();for(let i=i0;i<=i1;i++)x.lineTo(...pt(i));x.stroke();x.lineWidth=5;for(let i=i0;i<i1;i+=2){x.strokeStyle=col(grade(i*DS));x.beginPath();x.moveTo(...pt(i));x.lineTo(...pt(Math.min(i1,i+2)));x.stroke()}
x.fillStyle='#fff';x.strokeStyle='#14211b';x.lineWidth=2;x.beginPath();x.moveTo(w/2,h*.62-9);x.lineTo(w/2+7,h*.62+7);x.lineTo(w/2,h*.62+3);x.lineTo(w/2-7,h*.62+7);x.closePath();x.stroke();x.fill();
x.font='700 15px "Barlow Condensed",sans-serif';x.textAlign='center';x.fillText('N',w/2-n*(w/2-11),h/2-c*(h/2-11)+5)}};
const txt=(i,v)=>{if(last[i]!==v){last[i]=v;$(i).textContent=v}};
let tt;const toast=(a,b)=>{$('toast').innerHTML=`${a}<span>${b}</span>`;$('toast').style.opacity=1;clearTimeout(tt);tt=setTimeout(()=>$('toast').style.opacity=0,3200)};
let pt;const pop=()=>{$('pop').style.opacity=1;clearTimeout(pt);pt=setTimeout(()=>$('pop').style.opacity=0,900)};
let rt2;
function ui(){const g=grade(S),b=bk(Math.round(g));txt('g',String(Math.round(g)||0));if(last.b!==b){last.b=b;$('gw').textContent=B[b][3];$('gw').style.color=B[b][2];$('stars').innerHTML=[1,2,3,4,5].map(i=>`<i class="${i<=Math.max(0,b)&&b>0?'on':''}">★</i>`).join('')}
txt('km',f1(S/1000)+' / '+f1(LEN/1000)+' km');txt('el','海拔 '+Math.round(at(PZ,S))+' m');txt('sp',Math.round((run?vel:spd(g,st.w))*3.6)+' km/h');txt('pl',tired?'沒力了':g<-3?'下坡回復':'按住衝刺');txt('pe',Math.round(en*100)+'%');$('push').style.setProperty('--e',en*360+'deg');$('push').classList.toggle('low',en<.25);$('push').classList.toggle('dn',push);
const r=roadAt(S);if(last.r!==r){last.r=r;$('road').textContent=r;$('road').style.opacity=1;clearTimeout(rt2);rt2=setTimeout(()=>$('road').style.opacity=.0,4000)}
let w='';const pi=P.findIndex(p=>S>=p.a&&S<p.b);for(let d=0;d<=700;d+=50)if(S+d+300<LEN&&avg(S+d,S+d+300)>=9){let e=S+d+300;while(e+100<LEN&&avg(e,e+100)>=8)e+=50;w=(d<60?'撐住：':`前方 ${d} 公尺：`)+`${Math.round((e-S-d)/50)*50} 公尺平均 ${Math.round(avg(S+d,e))}%`;break}
if(!w&&pi>=0){const q=P[pi].b-S;w=`離 ${P[pi].t}最高點 ${q<1000?Math.round(q/10)*10+' 公尺':f1(q/1000)+' 公里'}`};const hn=HP.find(h=>h.s>S-22&&h.s<S+110);if(hn)w=`U 型彎${hn.n>1?` ${hn.i} / ${hn.n}`:''}，向${hn.d>0?'右':'左'}迴轉`;txt('warn',w);$('warn').style.opacity=w?1:0;const nl=LM.find(l=>l.s>S-10);txt('lmk',nl?`地標 ${nl.n} ${nl.s-S<30?'到了':nl.s-S<1000?Math.round((nl.s-S)/10)*10+' 公尺':f1((nl.s-S)/1000)+' 公里'}`:'');for(const l of LM)if(run&&S>=l.s-120&&S<l.s&&last.l!==l.n){last.l=l.n;const nw=!st.got.includes(l.n);if(nw){st.got.push(l.n);stamps();save()}if(l.s>100)toast(l.n,l.d+(nw?`<br>集章 ${st.got.length} / ${LM.length}`:''))}
const v=S/1000;$('prof').setAttribute('aria-valuenow',f1(v));$('prof').setAttribute('aria-valuemax',f1(LEN/1000));$('prof').setAttribute('aria-valuetext',`${f1(v)} 公里，坡度 ${Math.round(g)}%`);
txt('play',run?'暫停':S>=LEN-1?'重來':'繼續');hud2()}
const begin=()=>{if(!started){started=true;$('start').style.display='none';$('game').classList.add('on')}};
$('go').onclick=()=>{begin();run=true;toast('出發','按住右邊衝刺，左右滑動畫面吃水壺')};
const PT=[['j','車衣'],['h','安全帽'],['p','車褲'],['f','車架']],CO=[['#f2d94e','黃'],['#e5392d','紅'],['#2c7bd1','藍'],['#f6f6f0','白'],['#ee86b7','粉紅'],['#20262a','黑']];
const sw=()=>{$('sw').innerHTML=PT.map(([k,n])=>`<div><span>${n}</span>${CO.map(([c,m])=>`<button data-k="${k}" data-c="${c}" style="background:${c}" aria-label="${n} ${m}" aria-pressed="${st.c[k]==c}"></button>`).join('')}</div>`).join('');dress();save();dirty=true};
let wasRun=false;function shop(on){if(on==ward)return;ward=on;if(on){wasRun=run;run=false}else run=wasRun;push=false;$('ward').hidden=!on;$('game').classList.toggle('w',on);size();sw();dirty=true}
$('dress').onclick=()=>{shop(true);$('wok').focus({preventScroll:true})};$('wok').onclick=()=>{shop(false);$('dress').focus({preventScroll:true})};
$('wrand').onclick=()=>{for(const[k]of PT)st.c[k]=CO[Math.floor(Math.random()*6)][0];sw()};
$('sw').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b){const{k,c}=b.dataset;st.c[k]=c;sw();$('sw').querySelector(`[data-k="${k}"][data-c="${c}"]`).focus({preventScroll:true})}});
{const b=$('push'),on=e=>{e.preventDefault();begin();if(S>=LEN-1){S=0;fresh()}push=run=true;dirty=true},off=()=>{push=false;dirty=true};b.addEventListener('pointerdown',e=>{b.setPointerCapture(e.pointerId);on(e)});for(const k of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(k,off);b.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('blur',off);document.addEventListener('visibilitychange',off);
addEventListener('keydown',e=>{if(!started||ward||!vis||/INPUT|SUMMARY|A/.test(e.target.tagName)&&e.target.tagName!='CANVAS')return;if(e.code=='Space'&&(e.target==b||e.target.tagName!='BUTTON'))e.repeat?e.preventDefault():on(e);else if(e.target.id!='prof'&&(e.key=='ArrowLeft'||e.key=='ArrowRight')){e.preventDefault();latT=e.key=='ArrowLeft'?.95:2.8;dirty=true}});
addEventListener('keyup',e=>{if(e.code=='Space'){if(e.target==b)e.preventDefault();off()}})}
$('play').onclick=()=>{if(S>=LEN-1){S=0;fresh()}run=!run;dirty=true};
const SP=[1,5,15,40];$('spd').onclick=()=>{mult=SP[(SP.indexOf(mult)+1)%4];$('spd').textContent=mult==1?'實際速度':mult+' 倍速'};
$('cam').onclick=()=>{view=1-view;dirty=true;$('cam').setAttribute('aria-pressed',!!view)};
{const c=$('prof');let on=false;const go=e=>{const r=c.getBoundingClientRect();S=clamp((e.clientX-r.left)/r.width,0,1)*LEN;fresh();dirty=true};c.addEventListener('pointerdown',e=>{on=true;begin();c.setPointerCapture(e.pointerId);go(e)});c.addEventListener('pointermove',e=>on&&go(e));for(const k of['pointerup','pointercancel'])c.addEventListener(k,()=>{on=false;save()});c.addEventListener('keydown',e=>{const d={ArrowRight:100,ArrowLeft:-100,PageUp:1000,PageDown:-1000}[e.key];if(d){e.preventDefault();S=clamp(S+d,0,LEN);fresh();dirty=true}})}
let vis=true;const io=new IntersectionObserver(e=>{vis=e[0].isIntersecting;dirty=true});io.observe($('game'));
const ro2=new ResizeObserver(()=>{pbg=null;dirty=true});ro2.observe($('prof'));
let t0=0,sv=0,ui0=0;
const tick=t=>{requestAnimationFrame(tick);const dt=Math.min(.05,(t-t0)/1000);t0=t;if(!vis||(!run&&!dirty))return;const was=S;
lat+=(latT-lat)*Math.min(1,dt*9);if(Math.abs(latT-lat)>.01||ward)dirty=true;
if(run){const g=grade(S),go=push&&!tired,pw=st.w*(tired?.7:go?1.5:1),[hq]=hpAt(S);vel=spd(g,pw);const ds=dt*lerp(mult,Math.min(mult,Math.max(1,15/vel)),hq);S=Math.min(LEN,S+vel*ds);
const dr=g<-3?-st.w*.6:go?st.w*.5+Math.max(0,g-9)*8:g>9?(g-9)*(tired?-2:8):-st.w*(tired?.35:.12);en=clamp(en-dr*ds/E0,0,1);if(en<=0&&!tired){tired=true;toast('沒力了','放開休息，陡坡前要留體力')}if(tired&&en>.15)tired=false;
for(const b of BT)if(!b.t&&was<=b.s&&S>b.s){b.t=true;if(Math.abs(lat-b.o)<.75){en=Math.min(1,en+.2);tired=false;pop()}}
if(ct!==null)ct+=ds;P.forEach((p,i)=>{if(was<p.a&&S>=p.a){cP=i;ct=0;toast(p.t,`${f1((p.b-p.a)/1000)} 公里，平均 ${f1(avg(p.a,p.b))}%`)}
if(was<p.b-5&&S>=p.b-5&&S-was<300){const e=T[Math.round(p.b/DS)]-T[Math.round(p.a/DS)];let m=`爬升 ${Math.round(gain(p.a,p.b))} 公尺`;if(ct!==null&&cP==i){const d=Math.round((e-ct)/60);m=`${hm(ct)}，${d>0?`比不衝刺快 ${d} 分`:d<0?`比不衝刺慢 ${-d} 分`:'和不衝刺差不多'}<br>體力剩 ${Math.round(en*100)}%`}ct=null;cP=-1;toast(p.t+' 完成',m)}});if(S>=LEN){run=false;toast('陽金3P 完成',`騎乘時間約 ${hm(T[N-1])}`)}if(t-sv>3000){sv=t;save()}}
upd(dt,run);if(dirty||t-ui0>60){ui0=t;ui()}dirty=false};
const h=window.claude?.hot;h?.snapshot?.(()=>({s:S,kg:st.kg,w:st.w,on:started,st}));
h?.ready?.(d=>{if(d&&d.s!=null){S=d.s;Object.assign(st,d.st||{});fill();re();stamps();dress();if(d.on)begin();dirty=true}});
ui();requestAnimationFrame(tick);
}
