// 四階方塊的計算：方塊模型、三段式解法、從六面照片認出方塊。全部在瀏覽器裡算。
// C3 是 ../easy/core.js 的 cubeCore()，只用來解最後「當三階轉」的那一段。
// 面的順序 U R F D L B = 0..5，每面 16 格，第 f 面第 i 格 = f*16+i。
// 轉動 = 面*3 + (0 順時針, 1 半圈, 2 逆時針)；再加 18 是「外面兩層一起轉」。
function fourCore(C3){
  const N=[[0,1,0],[1,0,0],[0,0,1],[0,-1,0],[-1,0,0],[0,0,-1]];
  const at=[(x,y)=>[x,3,-y],(x,y)=>[3,y,-x],(x,y)=>[x,y,3],(x,y)=>[x,-3,y],(x,y)=>[-3,y,x],(x,y)=>[-x,y,-3]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],pos=[],key={},K=(p,n)=>p.join()+'|'+n.join();
  for(let f=0;f<6;f++)for(let i=0;i<16;i++){const p=at[f](i%4*2-3,3-(i>>2)*2).map(v=>v+0);key[K(p,N[f])]=pos.length;pos.push(p)}
  const cw=(v,n)=>{const d=dot(v,n),x=[n[1]*v[2]-n[2]*v[1],n[2]*v[0]-n[0]*v[2],n[0]*v[1]-n[1]*v[0]];return n.map((e,i)=>e*d-x[i]+0)};
  // 新[i] = 舊[P[m][i]]
  const P=[];
  for(const lim of[2,0])for(let f=0;f<6;f++){const q=pos.map((_,i)=>i);pos.forEach((p,i)=>{if(dot(p,N[f])>lim)q[key[K(cw(p,N[f]),cw(N[i>>4],N[f]))]]=i});
    const h=q.map(i=>q[i]);P.push(q,h,h.map(i=>q[i]))}
  const turn=(s,m)=>P[m].map(i=>s[i]),solved=pos.map((_,i)=>i>>4);
  const done=s=>s.every((c,i)=>c===s[i&~15]);
  // 換個拿法：ix[看到的第幾格] = 原本的格子，face[看到的面] = 原本的面
  const near=v=>N.findIndex(n=>n.every((e,i)=>e===v[i]));
  const hold=(u,f)=>{const U=N[u],F=N[f],R=[U[1]*F[2]-U[2]*F[1],U[2]*F[0]-U[0]*F[2],U[0]*F[1]-U[1]*F[0]],vec=v=>[0,1,2].map(i=>R[i]*v[0]+U[i]*v[1]+F[i]*v[2]+0);
    return{u,f,face:N.map(n=>near(vec(n))),ix:pos.map((p,i)=>key[K(vec(p),vec(N[i>>4]))])}};
  const HOLDS=[];for(let u=0;u<6;u++)for(let f=0;f<6;f++)if(u%3!==f%3)HOLDS.push(hold(u,f));

  // ---- 三種零件 ----
  // 中心 24 格；邊塊 24 個（每條邊兩個），每個邊塊用 W 的那一格當代表，O 是它另一面的格子；角塊 8 個
  const cen=[],edg=[];pos.forEach((_,i)=>{const r=(i&15)>>2,c=i&3,e=(r%3===0)+(c%3===0);if(!e)cen.push(i);if(e===1)edg.push(i)});
  const orb=new Set([1]);for(let n=0;n<orb.size;){n=orb.size;for(const i of[...orb])for(const q of P)orb.add(q[i])}
  const W=[...orb].sort((a,b)=>a-b),O=W.map(i=>edg.find(j=>j!==i&&pos[j].join()===pos[i].join()));
  const mate=W.map((w,i)=>W.findIndex((v,j)=>j!==i&&w>>4===O[j]>>4&&O[i]>>4===v>>4));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const CF=[0,3,12,15,48,51,60,63].map(a=>{const [b,c]=pos.map((_,j)=>j).filter(j=>j!==a&&pos[j].join()===pos[a].join());
    return dot(cross(N[a>>4],N[b>>4]),N[c>>4])>0?[a,c,b]:[a,b,c]}),CC=CF.map(l=>l.map(i=>i>>4));
  const Cp=P.map(q=>Uint8Array.from(cen.map(i=>cen.indexOf(q[i])))),Wp=P.map(q=>Uint8Array.from(W.map(i=>W.indexOf(q[i]))));
  const comp=(a,b)=>{const o=new Uint8Array(24);for(let i=0;i<24;i++)o[i]=a[b[i]];return o};
  const wings=s=>W.map((w,i)=>W.findIndex((v,j)=>v>>4===s[w]&&O[j]>>4===s[O[i]]));
  const odd=p=>{let n=0;for(let i=0;i<p.length;i++)for(let j=0;j<i;j++)if(p[j]>p[i])n^=1;return n};

  // ---- 備好的表 ----
  // 第一段先湊一組對面的中心，再湊中間一圈四面；第二段把 12 條邊各自的兩塊湊在一起。
  // 都是「每一步只留最有希望的幾百個樣子」往前找，靠近完成時查表，所以很快，步數也接近最少。
  const BIN=[[1,0,0,0,0]];for(let n=1;n<25;n++)BIN.push([1,1,2,3,4].map((_,k)=>k?BIN[n-1][k-1]+BIN[n-1][k]:1));
  const ALL=[...Array(36).keys()],BM=[3,4,5,6,7,8,12,13,14,15,16,17,18,19,20],COL=[-1,0,1,-1,2,3];
  const belt=[1,2,4,5].flatMap(f=>[0,1,2,3].map(i=>f*4+i)),NEARA=4,NEARB=5;
  const kA=c=>{let a=0,b=0;for(let i=0;i<24;i++){if(c[i]===0)a|=1<<i;else if(c[i]===3)b|=1<<i}return a*16777216+b};
  const kB=c=>{let a=0;for(let i=0;i<16;i++)a=a*4+COL[c[belt[i]]];return a};
  const opp=f=>f%3,skip=(l,m)=>{const a=m/3|0;return a===l||l>=0&&opp(a)===opp(l)&&a<l};   // 同一軸的轉動只留一種順序
  const SWAP=[19,22,4,19,22,1,22];   // 全部都是轉兩下
  let T=null;
  function* init(){
    if(T)return;
    const inv=Cp.map(q=>{const o=[];q.forEach((j,i)=>o[j]=i);return o}),rk=a=>BIN[a[0]][1]+BIN[a[1]][2]+BIN[a[2]][3]+BIN[a[3]][4];
    const one=[0,3].map(f=>{const t=new Int8Array(10626).fill(-1);let e=[[0,1,2,3].map(i=>f*4+i)];t[rk(e[0])]=0;
      for(let d=1;e.length;d++){const n=[];for(const a of e)for(const q of inv){const b=a.map(x=>q[x]).sort((x,y)=>x-y),r=rk(b);if(t[r]<0){t[r]=d;n.push(b)}}e=n}return t});yield;
    const bi=Array(24).fill(-1);belt.forEach((c,i)=>bi[c]=i);const bv=BM.map(m=>belt.map(c=>bi[inv[m][c]]));
    const tab=s=>{const t=new Int8Array(65536).fill(-1);let e=[s];t[s]=0;for(let d=1;e.length;d++){const n=[];for(const a of e)for(const q of bv){let b=0;for(let i=0;i<16;i++)if(a>>i&1)b|=1<<q[i];if(t[b]<0){t[b]=d;n.push(b)}}e=n}return t};
    const side=[0,1,2,3].map(k=>tab(15<<k*4)),pair=tab(15|15<<8);yield;
    const goal=Uint8Array.from({length:24},(_,i)=>i>>2),close=function*(moves,k,depth){const t=new Map([[k(goal),0]]);let e=[goal];
      for(let d=1;d<=depth;d++){const n=[];let z=0;for(const c of e){if(!(++z&1023))yield;for(const m of moves){const x=comp(c,Cp[m]),q=k(x);if(!t.has(q)){t.set(q,d);if(d<depth)n.push(x)}}}e=n}return t};
    const nearA=yield* close(ALL,kA,NEARA),nearB=yield* close(BM,kB,NEARB);
    // 配對邊塊的小招：兩層轉出去、轉幾下外層、兩層轉回來。只收做完中心沒有壞掉的
    const raw=new Map(),seq=[];
    for(const t of[0,1]){const a=18+t,b=20-t;
      const rec=(c,w,n)=>{const l=n?seq[n-1]/3|0:-9;
        if(n&&l%3){const e=Cp[b];let ok=true;for(let i=0;i<24&&ok;i++)ok=c[e[i]]>>2===i>>2;
          if(ok){const p=comp(w,Wp[b]),k=p.join();if(!raw.has(k)&&p.some((v,i)=>v!==i))raw.set(k,[a,...seq.slice(0,n),b])}}
        if(n<4)for(let m=n?0:3;m<18;m++)if(!skip(l,m)){seq[n]=m;rec(comp(c,Cp[m]),comp(w,Wp[m]),n+1)}};
      rec(Cp[a],Wp[a],0);yield}
    const macs=new Map(),ax=[hold(0,2),hold(1,HOLDS.find(h=>h.u===1).f),hold(2,HOLDS.find(h=>h.u===2).f)];
    for(const w of[...raw.values()].sort((a,b)=>a.length-b.length))for(const H of ax)for(const r of[0,1]){
      const q=(r?w.slice().reverse().map(m=>m-m%3+2-m%3):w).map(m=>{const f=m/3|0;return(f>5?6+H.face[f-6]:H.face[f])*3+m%3}),p=q.slice(1).reduce((a,m)=>comp(a,Wp[m]),Wp[q[0]]),k=p.join();
      if(!macs.has(k))macs.set(k,{q,p})}
    T={one,side,pair,nearA,nearB,mac:[...macs.values()],out:ALL.slice(0,18).map(m=>({q:[m],p:Wp[m]}))}}
  const hA=c=>{const e=T.nearA.get(kA(c));if(e!==undefined)return e;let a=0,b=0,n=0,k=0;for(let i=0;i<24;i++){if(c[i]===0)a+=BIN[i][++n];else if(c[i]===3)b+=BIN[i][++k]}return NEARA+1+(T.one[0][a]+T.one[1][b])/4};
  const hB=c=>{const e=T.nearB.get(kB(c));if(e!==undefined)return e;const M=[0,0,0,0];for(let i=0;i<16;i++)M[COL[c[belt[i]]]]|=1<<i;let s=T.pair[M[0]|M[2]];for(let k=0;k<4;k++)s+=T.side[k][M[k]];return NEARB+1+s/4};

  // 第一段：六面中心。p 是邊塊排列的奇偶，完成時一定要是偶的，最後才不會冒出三階沒有的情況
  const back=b=>{const ms=[];for(;b.path;b=b.path)ms.unshift(b.m);return ms};
  function* centers(s,want){
    const p0=odd(wings(s)),grow=(b,ms,h,seen,put)=>{for(const m of ms){if(skip(b.l,m))continue;const c=comp(b.c,Cp[m]),p=b.p^(m>17&&m%3!==1?1:0),k=String.fromCharCode(...c,p);if(seen.has(k))continue;seen.add(k);put({c,p,l:m/3|0,m,path:b,H:b.H,v:h(c)})}};
    for(let wide=150;;wide*=3){
      let beam=HOLDS.map(H=>{const c=Uint8Array.from(cen.map(i=>H.face.indexOf(s[H.ix[i]])));return{c,p:p0,l:-9,H,v:hA(c)}});
      const ready=[],sA=new Set(),sB=new Set(),sols=[];let first=99,end=99,bb=[[],[]];
      for(let d=0;d<=first+2&&d<22;d++){ready[d]=beam.filter(b=>!b.v);if(ready[d].length&&first>d)first=d;
        const nx=[];for(const b of beam)if(b.v)grow(b,ALL,hA,sA,x=>nx.push(x));beam=nx.sort((a,b)=>a.v-b.v).slice(0,wide);yield}
      for(let d=first;d<45&&d<=end;d++){
        for(const b of ready[d]||[])bb[b.p].push({...b,v:hB(b.c),l:-9});
        for(const p of[0,1])bb[p]=bb[p].sort((a,b)=>a.v-b.v).slice(0,wide*2);
        for(const b of bb[0])if(!b.v){sols.push({H:b.H,ms:back(b),d});if(sols.length>=want)end=d}
        if(sols.length&&end>d+2)end=d+2;
        const nx=[[],[]];for(const b of bb.flat())if(b.v||b.p)grow(b,BM,hB,sB,x=>nx[x.p].push(x));bb=nx;yield}
      if(sols.length||wide>4000)return sols.slice(0,want)}}
  // 第二段：每條邊的兩塊配成一對。seeds 是幾種拼好中心的樣子，extra 是比最短的多用了幾步
  function* edges(seeds,wide,slack){
    const L=Array.from({length:80},()=>[]),seen=new Map(),sols=[];let end=99;
    const count=(a,p)=>{let n=0;for(let i=0;i<24;i++)if(mate[a[p[i]]]===a[p[mate[i]]])n++;return n>>1},same=Uint8Array.from({length:24},(_,i)=>i);
    for(const x of seeds)L[x.extra].push({c:x.w,v:count(x.w,same),x});
    for(let d=0;d<80&&d<=end;d++){let b=L[d];if(!b.length)continue;b.sort((x,y)=>y.v-x.v);
      // 都配好了，但剩兩條邊要對調的樣子（三階不會有）：加上固定的 7 步公式
      for(const x of b)if(x.v===12){let ms=[],y=x,e=d;for(;y.k;y=y.path)ms=[...y.k.q,...ms];let t=small(ms.reduce(turn,y.x.s1));
        if(C3.parse(t).err){ms=[...ms,...SWAP];e+=SWAP.length;t=small(ms.reduce(turn,y.x.s1))}
        sols.push({x:y.x,ms,d:e,t});end=Math.min(end,e+slack)}
      b=b.filter(x=>x.v<12).slice(0,wide);let z=0;
      for(const x of b){if(!(++z&7))yield;for(const set of x.k&&x.k.q.length===1?[T.mac]:[T.out,T.mac])for(const k of set){
        const e=d+k.q.length;if(e>end||e>79)continue;const n=count(x.c,k.p);if(set===T.mac&&n<=x.v)continue;const y=L[e];if(y.min>n)continue;
        const c=comp(x.c,k.p),q=String.fromCharCode(...c);if(seen.get(q)<=e)continue;seen.set(q,e);y.push({c,v:n,path:x,k});
        if(y.length>wide*6){y.sort((i,j)=>j.v-i.v);y.length=wide;y.min=y[wide-1].v}}}L[d]=[]}
    return sols}
  // 拿掉中間兩排，剩下的就是一顆三階
  const small=s=>C3.pos.map((_,i)=>{const r=i%9/3|0,c=i%3;return s[(i/9|0)*16+[0,1,3][r]*4+[0,1,3][c]]});
  // 整顆方塊的三段解法。s 是標準配色的編號。回傳 {u,f,moves,cut}：拿法、所有步驟、前兩段結束在第幾步
  // 是 generator，每算一小段就 yield，畫面才不會卡住
  function* solve(s){
    if(done(s))return{u:0,f:2,moves:[],cut:[0,0]};
    yield* init();C3.init();yield;
    const cs=yield* centers(s,6),d0=cs[0].d;
    const seeds=cs.map(c=>{const H=c.H,s0=H.ix.map(i=>H.face.indexOf(s[i])),s1=c.ms.reduce(turn,s0);return{...c,s0,s1,w:Uint8Array.from(wings(s1)),extra:c.d-d0}});
    let best=null;
    for(let wide=60,slack=1;!best&&wide<2000;wide*=3,slack+=2){
      const es=yield* edges(seeds,wide,slack);let tried=0;
      for(const e of es){if(tried>2||best&&e.d+12>best.v)break;
        const r=C3.solve(e.t,180);tried++;yield;const v=e.d+r.moves.length;if(!best||v<best.v)best={v,x:e.x,a:e.x.ms,b:e.ms,c:r.moves}}}
    if(!best)throw Error('four');
    const r=comfy([...best.a,...best.b,...best.c],best.x.H);
    return{...r,cut:[best.a.length,best.a.length+best.b.length]}}
  // 挑好轉的拿法：少轉後面和下面。左邊兩層往下轉，和右邊兩層往下轉再把整顆換個方向看是一樣的，所以兩層一起的都能改成上、右、前
  const COST=[0,0,.25,.35,.3,1.2],COSTW=[.1,.1,.5,9,9,9],WHOLE=[];   // WHOLE[拿法][面*3+t]：整顆順著那一面轉之後的拿法
  const holdAt={};HOLDS.forEach((h,i)=>holdAt[h.u*6+h.f]=i);
  HOLDS.forEach((h,i)=>{WHOLE[i]=ALL.slice(0,18).map(m=>{const q=v=>{let n=N[v];for(let t=0;t<m%3+1;t++)n=cw(n,cw(cw(N[m/3|0],N[m/3|0]),N[m/3|0]));return near(n)};
    // 整顆轉動 g 之後，看到的上面是 g 的反轉帶來的那一面
    const inv=v=>N.findIndex((_,x)=>q(x)===v);return holdAt[h.face[inv(0)]*6+h.face[inv(2)]]})});
  function comfy(ms,H0){
    // D[k][拿法]：從第 k 步開始，之後最少的代價。face[看到的面]=模型的面
    const n=ms.length,D=[Array(24).fill(0)],pick=[];
    for(let k=n-1;k>=0;k--){const m=ms[k],f=(m/3|0)%6,t=m%3,wide=m>17,row=[],pk=[];
      for(let h=0;h<24;h++){const see=HOLDS[h].face.indexOf(f);
        if(!wide){row[h]=COST[see]+D[0][h];pk[h]=[see*3+t,h];continue}
        const g=(see+3)%6,h2=WHOLE[h][see*3+2-t],a=COSTW[see]+D[0][h],b=COSTW[g]+D[0][h2];   // 換成對面兩層
        if(a<=b){row[h]=a;pk[h]=[18+see*3+t,h]}else{row[h]=b;pk[h]=[18+g*3+t,h2]}}
      D.unshift(row);pick.unshift(pk)}
    let h=D[0].indexOf(Math.min(...D[0]));const first=HOLDS[h],moves=[];for(let k=0;k<n;k++){const [m,g]=pick[k][h];moves.push(m);h=g}
    // 模型的拿法 first 換回原本方塊的拿法
    return{u:H0.face[first.u],f:H0.face[first.f],moves}}

  // ---- 從六面照片認出方塊 ----
  const BASE=[[215,215,210],[180,35,40],[20,145,75],[225,205,40],[235,105,35],[20,75,170]];
  // 先把亮度拉齊再轉 Lab，陰影和曝光的影響就小很多（和其他版相同）
  const lab=c=>{const mx=Math.max(...c,1),l=c.map(v=>{v=v/mx*.86;return v>.04045?((v+.055)/1.055)**2.4:v/12.92}),f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;
    const x=f((.4124*l[0]+.3576*l[1]+.1805*l[2])/.9505),y=f(.2126*l[0]+.7152*l[1]+.0722*l[2]),z=f((.0193*l[0]+.1192*l[1]+.9505*l[2])/1.089);
    return[(116*y-16)*.5,500*(x-y),200*(y-z),mx/255*12]};
  const far=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])),base=BASE.map(lab);
  const nearest=c=>{const l=lab(c),d=base.map(b=>far(l,b));return d.indexOf(Math.min(...d))};
  const spin=(a,k)=>{for(;k--;)a=a.map((_,i)=>a[(3-(i&3))*4+(i>>2)]);return a};
  const same=(a,b)=>{const A=a.map(lab),B=b.map(lab);return[0,1,2,3].some(k=>spin(A,k).reduce((s,l,i)=>s+far(l,B[i]),0)/16<13)};
  // 六張照片各是哪一面：正面，整顆往左轉三次，把上面翻過來，再翻兩下。back：往反方向轉；flip：翻的方向相反
  const view=(u,f)=>hold(u,f).ix.slice(32,48);
  const layout=(back,flip)=>{const ring=back?[2,4,5,1]:[2,1,5,4],s=ring[3],a=view((s+3)%6,0),b=view(s,3);return[...ring.map(f=>view(0,f)),...(flip?[b,a]:[a,b])]};
  const LAY=[[0,0],[1,0],[0,1],[1,1]].map(([b,f])=>({ix:layout(b,f),odd:b+f}));
  // 配色：標準、左右相反，以及其他少見的排法，共 30 種
  const SCHEMES=[];{const seen=new Set(),add=M=>{const k=CC.map(c=>{const v=c.map(x=>M[x]),i=v.indexOf(Math.min(...v));return[v[i],v[(i+1)%3],v[(i+2)%3]].join('')}).sort().join();if(!seen.has(k)){seen.add(k);SCHEMES.push(M)}};
    add([0,1,2,3,4,5]);add([0,4,2,3,1,5]);const perm=(a,r)=>r.length?r.forEach((v,i)=>perm([...a,v],r.filter((_,j)=>j!==i))):add(a);perm([0],[1,2,3,4,5])}
  // 角塊：八個各用一次、扭轉總和為 0，找代價最小的放法
  function corners(cost,M){
    const w=CF.map(c=>CC.map(k=>[0,1,2].map(r=>cost[c[0]][M[k[(3-r)%3]]]+cost[c[1]][M[k[(4-r)%3]]]+cost[c[2]][M[k[(5-r)%3]]])));
    const D=new Float64Array(768).fill(Infinity),from=new Int16Array(768).fill(-1);D[0]=0;
    for(let m=0;m<255;m++){let i=0;for(let x=m;x;x&=x-1)i++;
      for(let t=0;t<3;t++){const d=D[m*3+t];if(d===Infinity)continue;
        for(let k=0;k<8;k++)if(!(m>>k&1))for(let r=0;r<3;r++){const j=(m|1<<k)*3+(t+r)%3,e=d+w[i][k][r];if(e<D[j]){D[j]=e;from[j]=m*3+t}}}}
    return{v:D[765],read(st){let j=765;for(let i=7;i>=0;i--){const p=from[j],k=Math.log2((j/3|0)^(p/3|0)),r=((j%3-p%3)+3)%3;CF[i].forEach((c,x)=>st[c]=CC[k][(x+3-r)%3]);j=p}}}}
  // 指派問題（匈牙利法）：每列配一欄，總和最小。回傳 {v, a:[每列配到的欄]}
  function assign(a){
    const n=a.length,u=Array(n+1).fill(0),v=Array(n+1).fill(0),p=Array(n+1).fill(0),way=Array(n+1).fill(0);
    for(let i=1;i<=n;i++){p[0]=i;let j0=0;const mn=Array(n+1).fill(Infinity),used=Array(n+1).fill(false);
      do{used[j0]=true;const i0=p[j0];let d=Infinity,j1=0;
        for(let j=1;j<=n;j++)if(!used[j]){const c=a[i0-1][j-1]-u[i0]-v[j];if(c<mn[j]){mn[j]=c;way[j]=j0}if(mn[j]<d){d=mn[j];j1=j}}
        for(let j=0;j<=n;j++)if(used[j]){u[p[j]]+=d;v[j]-=d}else mn[j]-=d;
        j0=j1}while(p[j0]);
      do{const j1=way[j0];p[j0]=p[j1];j0=j1}while(j0)}
    const r=[];let s=0;for(let j=1;j<=n;j++){r[p[j]-1]=j-1;s+=a[p[j]-1][j-1]}return{v:s,a:r}}
  // 邊塊：24 個各用一次；放在哪一格就決定了方向，不會有翻面的問題
  const sides=(cost,M)=>assign(W.map((w,i)=>W.map((v,j)=>cost[w][M[v>>4]]+cost[O[i]][M[O[j]>>4]])));
  // face[第幾張][第幾格][顏色]：代價。unit 是「差一格」大約的代價。角塊和邊塊一起決定是哪種配色、怎麼翻的
  function fit(face,unit,spins){
    let top=null;
    const tryOne=(f,more,n,keep)=>{const l=[];
      for(const L of LAY){const cost=[];L.ix.forEach((c,k)=>c.forEach((i,j)=>cost[i]=f[k][j]));SCHEMES.slice(0,n).forEach((M,i)=>{const b=corners(cost,M);l.push({b,M,L,cost,v:b.v+unit*(L.odd*.3+(i>1?1.5:i*.6)+more)})})}
      l.sort((a,b)=>a.v-b.v);for(const x of l.slice(0,keep)){if(top&&x.v>=top.v)break;x.e=sides(x.cost,x.M);x.v+=x.e.v;if(!top||x.v<top.v)top=x}};
    tryOne(face,0,30,10);
    if(spins&&top.v>unit*3)for(let k=0;k<6;k++)for(let t=1;t<4;t++){const s=top;tryOne(face.map((a,i)=>i===k?spin(a,t):a),.9,2,2);if(top!==s)top.spin=[k,t]}
    const can=Array(96);top.b.read(can);top.e.a.forEach((j,i)=>{can[W[i]]=W[j]>>4;can[O[i]]=O[j]>>4});
    const back=top.M.map((_,c)=>top.M.indexOf(c));assign(cen.map(i=>Array.from({length:24},(_,j)=>top.cost[i][j>>2]))).a.forEach((j,i)=>can[cen[i]]=back[j>>2]);
    const st=can.map(c=>top.M[c]);let got=top.L.ix.map(c=>c.map(i=>st[i]));if(top.spin)got=got.map((a,i)=>i===top.spin[0]?spin(a,4-top.spin[1]):a);
    return{can,st,got}}   // can：標準配色的編號，用來解；st：看到的顏色，用來畫；got：照拍的順序，每張 16 格的顏色
  // 照片：shots[第幾張][第幾格] = rgb。用認出的結果當標準色，再認幾次，暖光下的紅和橘才分得開
  function join(shots){
    const L=shots.map(s=>s.map(lab));let R=base,g,cost;
    for(let t=0;t<4;t++){cost=L.map(s=>s.map(l=>R.map(r=>Math.min(70,far(l,r)))));g=fit(cost,40,t===3);
      R=base.map((b,c)=>{const q=L.flatMap((s,k)=>s.filter((_,j)=>g.got[k][j]===c));return b.map((v,i)=>(v*2+q.reduce((a,l)=>a+l[i],0))/(q.length+2))})}
    const q=[];g.got.forEach((a,k)=>a.forEach((c,j)=>{const d=cost[k][j],o=Math.min(...d.filter((_,x)=>x!==c));if(d[c]>o)q.push(k*16+j)}));
    return{...g,q,ok:q.length<5}}
  // 人點的顏色：cells[第幾張][第幾格]，每格都要對得上
  function check(cells){
    const g=fit(cells.map(a=>a.map(c=>[0,1,2,3,4,5].map(x=>x===c?0:10))),10,true),q=[];
    g.got.forEach((a,k)=>a.forEach((c,j)=>{if(c!==cells[k][j])q.push(k*16+j)}));return{...g,q,ok:!q.length}}

  // ---- 從鏡頭畫面找方塊 ----
  // 在縮小的照片裡找 4x4 方格。回傳 {x,y,size}（像素）；找不到回傳 null
  function locate(d,w,h){
    const X=w+1,I=[0,1,2].map(()=>new Float64Array(X*(h+1))),Q=[0,1,2].map(()=>new Float64Array(X*(h+1)));
    for(let c=0;c<3;c++)for(let y=0;y<h;y++){let s=0,t=0;for(let x=0;x<w;x++){const v=d[(y*w+x)*4+c];s+=v;t+=v*v;I[c][(y+1)*X+x+1]=I[c][y*X+x+1]+s;Q[c][(y+1)*X+x+1]=Q[c][y*X+x+1]+t}}
    const dev=(x,y,a,b)=>{const x0=Math.max(0,Math.round(x-a)),x1=Math.min(w,Math.round(x+a)+1),y0=Math.max(0,Math.round(y-b)),y1=Math.min(h,Math.round(y+b)+1),n=(x1-x0)*(y1-y0);if(n<=0)return 0;
      const a1=y1*X+x1,b1=y0*X+x1,c1=y1*X+x0,d1=y0*X+x0;let v=0;for(let c=0;c<3;c++){const i=I[c],q=Q[c],m=(i[a1]-i[b1]-i[c1]+i[d1])/n;v+=(q[a1]-q[b1]-q[c1]+q[d1])/n-m*m}return Math.sqrt(Math.max(0,v))};
    const score=(x,y,s)=>{const u=s/4,l=x-s/2,t=y-s/2;let e=0,q=0;
      for(let i=0;i<=4;i++)for(let k=0;k<4;k++)e+=Math.min(60,dev(l+u*i,t+u*(k+.5),u*.14,u*.22))+Math.min(60,dev(l+u*(k+.5),t+u*i,u*.22,u*.14));
      for(let i=0;i<16;i++)q+=Math.min(60,dev(l+(i%4+.5)*u,t+((i>>2)+.5)*u,u*.25,u*.25));
      return e/40-q/16*1.6-Math.hypot(x-w/2,y-h/2)/w*6};
    const m=Math.min(w,h);let best={v:-1e9};
    const test=(x,y,s)=>{if(x-s/2<-2||y-s/2<-2||x+s/2>w+2||y+s/2>h+2)return;const v=score(x,y,s);if(v>best.v)best={v,x,y,size:s}};
    for(let s=m*.4;s<=m;s*=1.05){const p=Math.max(2,s*.03);for(let y=s/2;y<=h-s/2+1;y+=p)for(let x=s/2;x<=w-s/2+1;x+=p)test(x,y,s)}
    for(const p of[2,1,.5]){const b=best;for(let a=-2;a<=2;a++)for(let c=-2;c<=2;c++)for(let e=-2;e<=2;e++)test(b.x+a*p,b.y+c*p,b.size+e*p*2)}
    return best.v>9?best:null}
  // 切好的 400x400 畫面裡，格子之間的 24 小段線看得到幾段。白牆和桌面只會有零星幾段。d 是 RGBA
  function seams(d){
    const at=(x,y,c)=>d[(y*400+x)*4+c];let n=0;
    for(const up of[0,1])for(const z of[100,200,300])for(const m of[50,150,250,350]){
      const line=[];for(let k=-32;k<=32;k++)line.push([0,1,2].map(c=>{let s=0;for(let t=-20;t<=20;t+=4)s+=up?at(z+k,m+t,c):at(m+t,z+k,c);return s/11}));
      const mean=(a,b)=>[0,1,2].map(c=>line.slice(a,b).reduce((s,v)=>s+v[c],0)/(b-a)),A=mean(0,9),B=mean(56,65);
      const step=Math.max(...A.map((v,c)=>Math.abs(v-B[c]))),dip=Math.max(...line.slice(14,51).map(v=>Math.max(...v.map((e,c)=>Math.min(A[c],B[c])-e))));
      if(dip>9||step>45)n++}
    return n}

  const ONE=['最上面一層','最右邊一排','最前面一層','最下面一層','最左邊一排','最後面一層'],TWO=['上面兩層一起','右邊兩排一起','前面兩層一起'];
  const WAY=[['往左轉','往右轉'],['往上轉','往下轉'],['往右轉','往左轉'],['往右轉','往左轉'],['往下轉','往上轉'],['往左轉','往右轉']];
  const tell=m=>{const f=(m/3|0)%6;return[m>17?TWO[f]:ONE[f],m%3===1?'轉兩下':WAY[f][m%3/2]]};
  const run=g=>{let r;do r=g.next();while(!r.done);return r.value};   // 一次算完（測試用）
  return{N,pos,dot,turn,solved,done,hold,HOLDS,init,solve,run,BASE,nearest,same,layout,SCHEMES,join,check,locate,seams,tell,cen,W,O,mate}}
