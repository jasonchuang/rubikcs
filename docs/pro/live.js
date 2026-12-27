// 跟著 GoCube 轉的立體方塊：每一下轉動、整顆的拿法都照實際的樣子畫。
// 四元數是 [x,y,z,w]。方塊自己的座標：白面朝 +y、紅面朝 +x、綠面朝 +z，和 core.js 相同。
function tiltCore(C){
  const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
  const inv=q=>[-q[0],-q[1],-q[2],q[3]],dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),rot=(q,v)=>mul(mul(q,[...v,0]),inv(q)).slice(0,3);
  const unit=q=>{const n=Math.hypot(...q);return q.map(v=>v/n)},near=(a,b)=>Math.abs(dot(a,b));
  const mix=(a,b,t)=>{const s=dot(a,b)<0?-1:1;return unit(a.map((v,i)=>v+(b[i]*s-v)*t))};
  // 方塊的 24 種擺法
  const h=Math.SQRT1_2,ALL=[[0,0,0,1]];for(const q of ALL)for(const g of[[h,0,0,h],[0,h,0,h]]){const n=mul(g,q);if(!ALL.some(o=>near(o,n)>.99))ALL.push(n)}
  // u 色朝上、f 色對著自己的擺法
  const hold=(u,f)=>ALL.find(q=>rot(q,C.N[u])[1]>.9&&rot(q,C.N[f])[2]>.9);
  // 感應器的方向和方塊的方向怎麼對應：inv 是回報值要不要反過來看，b 是兩組座標軸差幾度。
  // 預設值照 cubing.js 的 GoCube 程式換算；方向不對時由 fit 重新找
  const USUAL={inv:1,b:ALL.findIndex(q=>near(q,[0,1,0,0])>.99)};
  // 對齊那一刻的擺法是 H、回報值是 q0，現在是 q：算出方塊現在的擺法
  const pose=(m,H,q0,q)=>mul(H,mul(mul(ALL[m.b],m.inv?mul(q0,inv(q)):mul(inv(q0),q)),inv(ALL[m.b])));
  // 四種指定拿法各讀一次，找出最合的對應。三個方向都要有，不然會有兩個答案
  // 第一種是 u 色朝上、f 色對著自己，其餘是從那裡整顆左轉、往自己翻、往右倒各 90 度。寫成 [朝上的顏色, 對著自己的顏色]
  const TIP=[[0,0,0,1],[0,-h,0,h],[h,0,0,h],[0,0,-h,h]];
  const asks=(u,f)=>TIP.map(e=>{const q=mul(e,hold(u,f)),at=k=>C.N.findIndex(n=>rot(q,n)[k]>.9);return[at(1),at(2)]});
  function fit(ask,qs){const H=hold(...ask[0]);let best=null;for(const i of[1,0])for(let b=0;b<24;b++){const m={inv:i,b},s=Math.min(...ask.slice(1).map((a,k)=>near(pose(m,H,qs[0],qs[k+1]),hold(...a))));if(!best||s>best.s+1e-6)best={m,s}}
    return best.s>.94?best.m:null}   // 每個拿法最多差 40 度
  return{mul,inv,rot,unit,near,mix,hold,pose,fit,asks,USUAL,ALL}}

function liveCube(cv,C,HEX){
  const T=tiltCore(C),V=cubeView(cv,C,HEX),still=matchMedia('(prefers-reduced-motion:reduce)').matches,KEY='cube-pro-tilt';V.look={y:.3,p:.42};
  let model=T.USUAL,known=false,zero=null,raw=null,H=T.hold(0,2),want=H,cur=H,state=C.solved,spin=null,raf=0;
  try{const d=JSON.parse(localStorage.getItem(KEY));if(d&&T.ALL[d.b]){model={inv:d.inv?1:0,b:d.b};known=true}}catch{}
  const me={set,turn,pose,align,hold,fit,off,asks:T.asks,raw:()=>raw,known:()=>known,on:()=>!!zero};
  const wake=()=>{raf||=requestAnimationFrame(tick)};
  function tick(now){raf=0;let go=false;
    if(spin){const u=still?1:Math.min(1,Math.max(0,(now-spin.at)/110));if(u<1){V.turn={f:spin.f,ls:[1],a:spin.a*u};go=true}else{spin=null;V.turn=null;V.cells=state}}
    if(T.near(cur,want)<.999995){cur=still?want:T.mix(cur,want,.35);go=true}else cur=want;
    V.tilt=[[1,0,0],[0,1,0],[0,0,1]].map(e=>T.rot(T.inv(cur),e));V.draw();if(go)wake()}
  // 沒有動畫，直接換成這個樣子（剛連上，或補回漏掉的轉動）
  function set(s){state=s;spin=null;V.turn=null;V.cells=s;wake()}
  function turn(m,s){V.cells=state;state=s;spin={f:m/3|0,a:[-1,-2,1][m%3]*Math.PI/2,at:performance.now()};wake()}
  function pose(q){raw=T.unit(q);if(zero){want=T.pose(model,H,zero,raw);wake()}}
  // 還沒對齊之前不跟著動，免得從錯的方向開始
  function align(u,f){if(!raw)return false;H=T.hold(u,f);zero=raw;want=H;wake();return true}
  function off(gone){zero=null;if(gone)raw=null}
  // 沒有拿法訊號時固定用這個角度
  function hold(u,f){want=T.hold(u,f);wake()}
  function fit(ask,qs){const m=T.fit(ask,qs);if(!m)return false;model=m;known=true;H=T.hold(...ask[0]);zero=qs[0];try{localStorage.setItem(KEY,JSON.stringify(m))}catch{}if(raw)pose(raw);return true}
  set(state);return me}
