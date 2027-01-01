// 二階方塊的計算：方塊模型、最短解法、從六面照片認出方塊。全部在瀏覽器裡算，沒有依賴其他頁面。
// 面的順序 U R F D L B = 0..5，每面 4 格，第 f 面第 i 格 = f*4+i。一個轉動 = 面*3 + (0 順時針, 1 半圈, 2 逆時針)。
function twoCore(){
  const N=[[0,1,0],[1,0,0],[0,0,1],[0,-1,0],[-1,0,0],[0,0,-1]];
  const at=[(x,y)=>[x,1,-y],(x,y)=>[1,y,-x],(x,y)=>[x,y,1],(x,y)=>[x,-1,y],(x,y)=>[-1,y,x],(x,y)=>[-x,y,-1]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],pos=[],key={},K=(p,n)=>p.join()+'|'+n.join();
  for(let f=0;f<6;f++)for(let i=0;i<4;i++){const p=at[f](i%2?1:-1,i<2?1:-1).map(v=>v+0);key[K(p,N[f])]=pos.length;pos.push(p)}
  const cw=(v,n)=>{const d=dot(v,n),x=[n[1]*v[2]-n[2]*v[1],n[2]*v[0]-n[0]*v[2],n[0]*v[1]-n[1]*v[0]];return n.map((e,i)=>e*d-x[i]+0)};
  const P=[];
  for(let f=0;f<6;f++){const q=pos.map((_,i)=>i);pos.forEach((p,i)=>{if(dot(p,N[f])>0)q[key[K(cw(p,N[f]),cw(N[i>>2],N[f]))]]=i});
    const h=q.map(i=>q[i]);P.push(q,h,h.map(i=>q[i]))}
  const turn=(s,m)=>P[m].map(i=>s[i]),solved=pos.map((_,i)=>i>>2);
  const done=s=>s.every((c,i)=>c===s[i&~3]);
  // 換個拿法：ix[看到的第幾格] = 原本的格子，face[看到的面] = 原本的面
  const near=v=>N.findIndex(n=>n.every((e,i)=>e===v[i]));
  const hold=(u,f)=>{const U=N[u],F=N[f],R=[U[1]*F[2]-U[2]*F[1],U[2]*F[0]-U[0]*F[2],U[0]*F[1]-U[1]*F[0]],vec=v=>[0,1,2].map(i=>R[i]*v[0]+U[i]*v[1]+F[i]*v[2]+0);
    return{u,f,face:N.map(n=>near(vec(n))),ix:pos.map((p,i)=>key[K(vec(p),vec(N[i>>2]))])}};
  const HOLDS=[];for(let u=0;u<6;u++)for(let f=0;f<6;f++)if(u%3!==f%3)HOLDS.push(hold(u,f));
  // 八個角：每個角三格，從上／下面那格開始，順時針排
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const CF=[0,1,2,3,12,13,14,15].map(a=>{const [b,c]=pos.map((_,j)=>j).filter(j=>j!==a&&pos[j].join()===pos[a].join());
    return dot(cross(N[a>>2],N[b>>2]),N[c>>2])>0?[a,c,b]:[a,b,c]});
  const CC=CF.map(l=>l.map(i=>i>>2));

  // ---- 最短解法 ----
  // 左後下的角不動，只轉上、右、前三層，最多 11 步。先備好離完成 6 步內的所有樣子，再從現在的樣子往前找 5 步。
  const A=65,str=s=>String.fromCharCode(...s.map(c=>A+c)),go=(s,m)=>{const q=P[m];let o='';for(let i=0;i<24;i++)o+=s[q[i]];return o};
  const fixed=pos.map((p,i)=>i).filter(i=>pos[i].every(v=>v<0));   // 左後下角的三格
  let T=null;
  function init(){if(T)return;T=new Map([[str(solved),0]]);let edge=[str(solved)];
    for(let d=1;d<7;d++){const next=[];for(const s of edge)for(let m=0;m<9;m++){const t=go(s,m);if(!T.has(t)){T.set(t,d);next.push(t)}}edge=next}}
  const HARD=[0,0,.8];
  // 24 種拿法都解一次，挑前面那層和轉兩下最少的。回傳 {u,f,moves}，moves 是從那個拿法看的轉動
  function solve(s){
    if(done(s))return{u:0,f:2,moves:[]};
    init();let best=null,len=99;
    for(const H of HOLDS){
      const v=H.ix.map(i=>s[i]),M=[];for(const i of fixed){M[v[i]]=i>>2;M[(v[i]+3)%6]=((i>>2)+3)%6}
      const s0=str(v.map(c=>M[c]));
      const near6=t=>T.get(t)??99,path=[];
      const take=()=>{const v=path.reduce((a,m)=>a+HARD[m/3|0]+(m%3===1?.5:0),0);if(path.length<len||!best||v<best.v)best={u:H.u,f:H.f,moves:path.slice(),v};len=path.length};
      const down=(t,d,l)=>{if(!d){take();return}for(let m=0;m<9;m++){if((m/3|0)===l)continue;const n=go(t,m);if(T.get(n)===d-1){path.push(m);down(n,d-1,m/3|0);path.pop()}}};
      const walk=(t,d,l)=>{const r=near6(t);   // 還要走 d 步才到備好的範圍
        if(!d){if(path.length+r<=len&&r<99)down(t,r,l);return}
        for(let m=0;m<9;m++){if((m/3|0)===l)continue;path.push(m);walk(go(t,m),d-1,m/3|0);path.pop()}};
      if(near6(s0)<99)walk(s0,0,-1);
      else for(let d=len<99?len-6:1;d<6;d++){walk(s0,d,-1);if(len<99)break}}
    return best}

  // ---- 從六面照片認出方塊 ----
  const BASE=[[215,215,210],[180,35,40],[20,145,75],[225,205,40],[235,105,35],[20,75,170]];
  // 先把亮度拉齊再轉 Lab，陰影和曝光的影響就小很多（和三階版相同）
  const lab=c=>{const mx=Math.max(...c,1),l=c.map(v=>{v=v/mx*.86;return v>.04045?((v+.055)/1.055)**2.4:v/12.92}),f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;
    const x=f((.4124*l[0]+.3576*l[1]+.1805*l[2])/.9505),y=f(.2126*l[0]+.7152*l[1]+.0722*l[2]),z=f((.0193*l[0]+.1192*l[1]+.9505*l[2])/1.089);
    return[(116*y-16)*.5,500*(x-y),200*(y-z),mx/255*12]};
  const far=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])),base=BASE.map(lab);
  const nearest=c=>{const l=lab(c),d=base.map(b=>far(l,b));return d.indexOf(Math.min(...d))};
  const spin=(a,k)=>{for(;k--;)a=[a[2],a[0],a[3],a[1]];return a};
  // 是不是同一面（可能歪著拿）。二階真的會有兩面長得一樣，所以只拿來提醒，不能擋
  const same=(a,b)=>{const A=a.map(lab),B=b.map(lab);return[0,1,2,3].some(k=>spin(A,k).reduce((s,l,i)=>s+far(l,B[i]),0)/4<13)};

  // 六張照片各是哪一面：正面，整顆往左轉三次，把上面翻過來，再翻兩下。back：往反方向轉；flip：翻的方向相反
  const view=(u,f)=>hold(u,f).ix.slice(8,12);
  const layout=(back,flip)=>{const ring=back?[2,4,5,1]:[2,1,5,4],s=ring[3],a=view((s+3)%6,0),b=view(s,3);return[...ring.map(f=>view(0,f)),...(flip?[b,a]:[a,b])]};
  const LAY=[[0,0],[1,0],[0,1],[1,1]].map(([b,f])=>({ix:layout(b,f),odd:b+f}));
  // 配色：標準、左右相反，以及其他少見的排法，共 30 種
  const SCHEMES=[];{const seen=new Set(),add=M=>{const k=CC.map(c=>{const v=c.map(x=>M[x]),i=v.indexOf(Math.min(...v));return[v[i],v[(i+1)%3],v[(i+2)%3]].join('')}).sort().join();if(!seen.has(k)){seen.add(k);SCHEMES.push(M)}};
    add([0,1,2,3,4,5]);add([0,4,2,3,1,5]);const perm=(a,r)=>r.length?r.forEach((v,i)=>perm([...a,v],r.filter((_,j)=>j!==i))):add(a);perm([0],[1,2,3,4,5])}
  // cost[格子][顏色] 是「這格是這個顏色」的代價。找出代價最小、而且真的拼得出來的方塊（角塊各用一次、扭轉總和為 0）
  function best1(cost,M){
    const w=CF.map(c=>CC.map(k=>[0,1,2].map(r=>cost[c[0]][M[k[(3-r)%3]]]+cost[c[1]][M[k[(4-r)%3]]]+cost[c[2]][M[k[(5-r)%3]]])));
    const D=new Float64Array(768).fill(Infinity),from=new Int16Array(768).fill(-1);D[0]=0;
    for(let m=0;m<255;m++){let i=0;for(let x=m;x;x&=x-1)i++;
      for(let t=0;t<3;t++){const d=D[m*3+t];if(d===Infinity)continue;
        for(let k=0;k<8;k++)if(!(m>>k&1))for(let r=0;r<3;r++){const j=(m|1<<k)*3+(t+r)%3,e=d+w[i][k][r];if(e<D[j]){D[j]=e;from[j]=m*3+t}}}}
    return{v:D[765],read(){const st=Array(24);let j=765;
      for(let i=7;i>=0;i--){const p=from[j],k=Math.log2((j/3|0)^(p/3|0)),r=((j%3-p%3)+3)%3;CF[i].forEach((c,x)=>st[c]=CC[k][(x+3-r)%3]);j=p}return st}}}
  // face[第幾張][第幾格][顏色]：代價。unit 是「差一格」大約的代價
  function fit(face,unit,spins){
    let top=null;
    const tryOne=(f,more,n)=>{for(const L of LAY){const cost=[];L.ix.forEach((c,k)=>c.forEach((i,j)=>cost[i]=f[k][j]));
      SCHEMES.slice(0,n).forEach((M,i)=>{const b=best1(cost,M),v=b.v+unit*(L.odd*.3+(i>1?1.5:i*.6)+more);if(!top||v<top.v)top={v,b,M,L}})}};
    tryOne(face,0,30);
    if(spins)for(let k=0;k<6;k++)for(let t=1;t<4;t++)if(top.v>unit*.9){const s=top,f=face.map((a,i)=>i===k?spin(a,t):a);tryOne(f,.9,2);if(top!==s)top.spin=[k,t]}
    const can=top.b.read(),st=can.map(c=>top.M[c]);let got=top.L.ix.map(c=>c.map(i=>st[i]));if(top.spin)got=got.map((a,i)=>i===top.spin[0]?spin(a,4-top.spin[1]):a);
    return{can,st,got}}   // can：標準配色的編號，用來解；st：看到的顏色，用來畫；got：照拍的順序，每張四格的顏色
  // 照片：shots[第幾張][第幾格] = rgb。用認出的結果當標準色，再認幾次，暖光下的紅和橘才分得開
  function join(shots){
    const L=shots.map(s=>s.map(lab));let R=base,g,cost;
    for(let t=0;t<4;t++){cost=L.map(s=>s.map(l=>R.map(r=>Math.min(70,far(l,r)))));g=fit(cost,40,t===3);
      R=base.map((b,c)=>{const q=L.flatMap((s,k)=>s.filter((_,j)=>g.got[k][j]===c));return b.map((v,i)=>(v*2+q.reduce((a,l)=>a+l[i],0))/(q.length+2))})}
    const q=[];g.got.forEach((a,k)=>a.forEach((c,j)=>{const d=cost[k][j],o=Math.min(...d.filter((_,x)=>x!==c));if(d[c]>o)q.push(k*4+j)}));
    return{...g,q,ok:q.length<3}}
  // 人點的顏色：cells[第幾張][第幾格]，每格都要對得上
  function check(cells){
    const g=fit(cells.map(a=>a.map(c=>[0,1,2,3,4,5].map(x=>x===c?0:10))),10,true),q=[];
    g.got.forEach((a,k)=>a.forEach((c,j)=>{if(c!==cells[k][j])q.push(k*4+j)}));return{...g,q,ok:!q.length}}

  // ---- 從鏡頭畫面找方塊 ----
  // 在縮小的照片裡找 2x2 方格。回傳 {x,y,size}（像素）；找不到回傳 null
  function locate(d,w,h){
    const W=w+1,I=[0,1,2].map(()=>new Float64Array(W*(h+1))),Q=[0,1,2].map(()=>new Float64Array(W*(h+1)));
    for(let c=0;c<3;c++)for(let y=0;y<h;y++){let s=0,t=0;for(let x=0;x<w;x++){const v=d[(y*w+x)*4+c];s+=v;t+=v*v;I[c][(y+1)*W+x+1]=I[c][y*W+x+1]+s;Q[c][(y+1)*W+x+1]=Q[c][y*W+x+1]+t}}
    const dev=(x,y,a,b)=>{const x0=Math.max(0,Math.round(x-a)),x1=Math.min(w,Math.round(x+a)+1),y0=Math.max(0,Math.round(y-b)),y1=Math.min(h,Math.round(y+b)+1),n=(x1-x0)*(y1-y0);if(n<=0)return 0;
      let v=0;const g=T=>T[y1*W+x1]-T[y0*W+x1]-T[y1*W+x0]+T[y0*W+x0];for(let c=0;c<3;c++){const m=g(I[c])/n;v+=g(Q[c])/n-m*m}return Math.sqrt(Math.max(0,v))};
    const score=(x,y,s)=>{const u=s/2;let e=0,q=0;
      for(let i=0;i<=2;i++)for(const k of[.25,.75,1.25,1.75]){const a=x-u+u*i,b=y-u+u*k;e+=Math.min(60,dev(a,b,u*.09,u*.13))+Math.min(60,dev(x-u+u*k,y-u+u*i,u*.13,u*.09))}
      for(let i=0;i<4;i++)q+=Math.min(60,dev(x+(i%2-.5)*u,y+((i>>1)-.5)*u,u*.3,u*.3));
      return e/24-q/4*1.6-Math.hypot(x-w/2,y-h/2)/w*6};
    const m=Math.min(w,h);let best={v:-1e9};
    const test=(x,y,s)=>{if(x-s/2<-2||y-s/2<-2||x+s/2>w+2||y+s/2>h+2)return;const v=score(x,y,s);if(v>best.v)best={v,x,y,size:s}};
    for(let s=m*.3;s<=m;s*=1.07){const p=Math.max(2,s*.04);for(let y=s/2;y<=h-s/2+1;y+=p)for(let x=s/2;x<=w-s/2+1;x+=p)test(x,y,s)}
    for(const p of[2,1,.5]){const b=best;for(let a=-2;a<=2;a++)for(let c=-2;c<=2;c++)for(let e=-2;e<=2;e++)test(b.x+a*p,b.y+c*p,b.size+e*p*2)}
    return best.v>9?best:null}
  // 切好的 300x300 畫面裡，中間十字的 12 小段看得到幾段。白牆和桌面只會有零星幾段。d 是 RGBA
  function seams(d){
    const at=(x,y,c)=>d[(y*300+x)*4+c];let n=0;
    for(const up of[0,1])for(const m of[35,75,115,185,225,265]){
      const line=[];for(let k=-40;k<=40;k++)line.push([0,1,2].map(c=>{let s=0;for(let t=-14;t<=14;t+=2)s+=up?at(150+k,m+t,c):at(m+t,150+k,c);return s/15}));
      const mean=(a,b)=>[0,1,2].map(c=>line.slice(a,b).reduce((s,v)=>s+v[c],0)/(b-a)),A=mean(0,10),B=mean(71,81);
      const step=Math.max(...A.map((v,c)=>Math.abs(v-B[c]))),dip=Math.max(...line.slice(18,63).map(v=>Math.max(...v.map((e,c)=>Math.min(A[c],B[c])-e))));
      if(dip>9||step>45)n++}
    return n}

  const LAYER=['上面那層','右邊那排','前面那層'],WAY=[['往左轉','往右轉'],['往上轉','往下轉'],['往右轉','往左轉']];
  const tell=m=>[LAYER[m/3|0],m%3===1?'轉兩下':WAY[m/3|0][m%3/2]];
  return{N,pos,dot,turn,solved,done,hold,HOLDS,init,solve,BASE,nearest,same,layout,SCHEMES,join,check,locate,seams,tell}}
