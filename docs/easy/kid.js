// 簡單版的判斷：把依序拍到的六面拼成一顆方塊、選最好轉的拿法、用孩子聽得懂的話說每一步。
// 面的順序 U R F D L B = 0..5，一個轉動 = 面*3 + (0 順時針, 1 半圈, 2 逆時針)。
function kidCore(C,Eye){
  // 亮度拉齊後轉 Lab，和 eyeCore 的做法相同
  const lab=c=>{
    const mx=Math.max(...c,1),l=c.map(v=>{v=v/mx*.86;return v>.04045?((v+.055)/1.055)**2.4:v/12.92}),f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;
    const x=f((.4124*l[0]+.3576*l[1]+.1805*l[2])/.9505),y=f(.2126*l[0]+.7152*l[1]+.0722*l[2]),z=f((.0193*l[0]+.1192*l[1]+.9505*l[2])/1.089);
    return[(116*y-16)*.5,500*(x-y),200*(y-z),mx/255*12]};
  const far=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])),base=Eye.BASE.map(lab);
  const rot=a=>a.map((_,i)=>a[(2-i%3)*3+(i/3|0)]);
  // 是不是同一面（可能歪著拿）
  const same=(a,b)=>{const B=b.map(lab);let q=a.map(lab);
    for(let t=0;t<4;t++){if(q.reduce((s,l,i)=>s+far(l,B[i]),0)/9<13)return true;q=rot(q)}return false};

  // 切好的 300x300 畫面裡，九格之間的 12 段格線看得到幾段。白牆、桌面和文字只會有零星幾段，
  // 真的方塊即使整面同色，格子之間也有縫。d 是 RGBA
  function seams(d){
    const at=(x,y,c)=>d[(y*300+x)*4+c];let n=0;
    for(const up of[0,1])for(const q of[100,200])for(const m of[50,150,250]){
      // 沿著這段格線取平均，得到橫越它的顏色變化
      const line=[];for(let k=-34;k<=34;k++)line.push([0,1,2].map(c=>{let s=0;for(let t=-24;t<=24;t+=2)s+=up?at(q+k,m+t,c):at(m+t,q+k,c);return s/25}));
      const mean=(a,b)=>[0,1,2].map(c=>line.slice(a,b).reduce((s,v)=>s+v[c],0)/(b-a)),A=mean(0,10),B=mean(59,69);
      const step=Math.max(...A.map((v,c)=>Math.abs(v-B[c])));
      const dip=Math.max(...line.slice(16,53).map((v,k)=>Math.max(...v.map((e,c)=>Math.min(A[c],B[c])-e))));   // 比兩邊都暗，才是縫
      if(dip>9||step>45)n++}
    return n}

  // 六張照片各是哪一面。正常順序：正面，往左轉三次，把上面翻過來，再翻兩下。
  // back：孩子往反方向轉；flip：翻的方向相反
  function layout(u,f,back,flip){
    const H=C.hold(u,f),o=x=>(x+3)%6,view=(up,x)=>C.hold(up,x).ix.slice(18,27);
    const ring=back?[f,H.face[4],o(f),H.face[1]]:[f,H.face[1],o(f),H.face[4]],s=ring[3];
    const a=view(o(s),u),b=view(s,o(u));
    return[...ring.map(x=>view(u,x)),...(flip?[b,a]:[a,b])]}
  const ways=[];
  for(let u=0;u<6;u++)for(let f=0;f<6;f++)if(f%3!==u%3)for(const back of[0,1])for(const flip of[0,1])ways.push({cells:layout(u,f,back,flip),odd:back+flip});
  // 不靠單一面的中心顏色下結論（暖光下紅和橘很像），而是六個中心一起比，再看哪一種拼得成真的方塊
  function join(shots){
    const mid=shots.map(s=>base.map(b=>Math.min(48,far(lab(s[4]),b))));
    const list=ways.map(w=>({...w,cost:w.odd*12+w.cells.reduce((s,c,k)=>s+mid[k][c[4]/9|0],0)})).sort((a,b)=>a.cost-b.cost).slice(0,8);
    const blank=C.solved.map((c,i)=>i%9===4?c:-1);let best=null,first=null;
    for(const w of list){
      const raw=Array(54).fill(null);w.cells.forEach((c,k)=>c.forEach((i,j)=>raw[i]=shots[k][j]));
      const g=Eye.guess(raw,blank),r=C.parse(g.st);first=first||{st:g.st,q:g.q,ok:false};
      if(!r.err){const v=w.cost+g.turned*6;if(!best||v<best.v)best={st:g.st,q:g.q,ok:true,v};if(!g.turned&&w===list[0])break}}
    return best||first}

  // 選一個拿法，讓後面和底下那幾層少轉一點。回傳那個拿法和從那個拿法看的轉動
  const HARD=[0,0,.5,2,1,4];
  function comfy(moves){
    let best=null;
    for(let u=0;u<6;u++)for(let f=0;f<6;f++)if(f%3!==u%3){
      const H=C.hold(u,f),r=moves.map(m=>H.face.indexOf(m/3|0)*3+m%3),v=r.reduce((s,x)=>s+HARD[x/3|0],0);
      if(!best||v<best.v)best={u,f,moves:r,v}}
    return best}
  const seen=(s,u,f)=>C.hold(u,f).ix.map(i=>s[i]);   // 從這個拿法看到的 54 格

  const LAYER=['最上面那層','右邊那排','前面這面','最下面那層','左邊那排','最後面那層'];
  const WAY=[['往左轉','往右轉'],['往上轉','往下轉'],['往右轉','往左轉'],['往右轉','往左轉'],['往下轉','往上轉'],['往左轉','往右轉']];
  const tell=r=>[LAYER[r/3|0],r%3===1?'轉兩下':WAY[r/3|0][r%3/2]];
  return{same,seams,layout,join,comfy,seen,tell}}
