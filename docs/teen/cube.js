// 立體方塊：可以轉外層、兩層（r）、中間層（M）和整顆（y）。cells 依目前拿法排列（上右前下左後），-1 是灰色。
function cubeView(cv,C,HEX){
  const g=cv.getContext('2d'),INK='#14120b',GREY='#a39f92';
  const AX=C.N.map((n,f)=>{const a=C.pos[f*9+4],r=C.pos[f*9+5],d=C.pos[f*9+7];return[r.map((v,i)=>v-a[i]),d.map((v,i)=>v-a[i])]});
  // turn：{f 轉軸, ls 哪幾層, a 角度}；marks：要標記的格子；tilt：整顆的擺法（旋轉矩陣的三列），null 是不轉
  const me={cells:Array(54).fill(-1),look:{y:.55,p:.5},turn:null,marks:[],tilt:null,draw};let W=0,H=0,ptr=null;
  new ResizeObserver(()=>{const r=cv.getBoundingClientRect(),d=Math.min(3,devicePixelRatio||1);W=r.width;H=r.height;cv.width=W*d;cv.height=H*d;g.setTransform(d,0,0,d,0,0);draw()}).observe(cv);
  function draw(){
    if(!W||!H)return;const {y,p}=me.look,sy=Math.sin(y),cy=Math.cos(y),sp=Math.sin(p),cp=Math.cos(p),D=13,R=me.tilt,far=[sy*cp*D,sp*D,cy*cp*D],eye=R?far.map((_,i)=>R[0][i]*far[0]+R[1][i]*far[1]+R[2][i]*far[2]):far,lean=v=>R?R.map(r=>C.dot(r,v)):v,k=Math.min(W,H)*2.45;
    const pr=u=>{const v=lean(u),x=v[0]*cy-v[2]*sy,q=v[0]*sy+v[2]*cy,Y=v[1]*cp-q*sp,z=v[1]*sp+q*cp,s=k/(D-z);return[W/2+x*s,H/2-Y*s]};
    g.clearRect(0,0,W,H);
    const t=me.turn,n=C.N[t?t.f:0],a=t?t.a:0,ca=Math.cos(a),sa=Math.sin(a),id=v=>v;
    const rot=v=>{const d=C.dot(v,n);return v.map((e,i)=>{const j=(i+1)%3,l=(i+2)%3;return e*ca+(n[j]*v[l]-n[l]*v[j])*sa+n[i]*d*(1-ca)})};
    const quad=(o,u,v,h,T)=>[[-h,-h],[h,-h],[h,h],[-h,h]].map(([x,z])=>pr(T(o.map((e,i)=>e+u[i]*x+v[i]*z))));
    const poly=(q,r)=>{g.beginPath();q.forEach((b,i)=>{const o=q[(i+3)%4],e=q[(i+1)%4],m=u=>[b[0]+(u[0]-b[0])*r,b[1]+(u[1]-b[1])*r];g[i?'lineTo':'moveTo'](...m(o));g.quadraticCurveTo(...b,...m(e))});g.closePath();g.fill()};
    const sees=(T,o,m)=>C.dot(T(m),eye.map((e,i)=>e-T(o)[i]))>0;
    const part=(test,T,caps)=>{
      for(const [at,c] of caps){const o=n.map(e=>e*at),m=n.map(e=>e*c);if(sees(T,o,m)){g.fillStyle='#2b2820';poly(quad(o,...AX[t.f],1.5,T),.05)}}
      C.pos.forEach((c,i)=>{if(!test(c))return;const f=i/9|0,m=C.N[f],o=c.map((e,j)=>e+m[j]*.5);if(!sees(T,o,m))return;const [u,v]=AX[f],w=lean(T(m)),x=me.cells[i];
        g.fillStyle=INK;poly(quad(o,u,v,.51,T),.02);g.fillStyle=x<0?GREY:HEX[x];poly(quad(o,u,v,.445,T),.13);
        const dim=Math.max(0,.17-.27*(w[1]*.65+w[2]*.3+w[0]*.02));if(dim){g.fillStyle=`rgba(20,15,0,${dim.toFixed(3)})`;poly(quad(o,u,v,.445,T),.13)}
        if(me.marks.includes(i)){g.fillStyle=INK;poly(quad(o,u,v,.21,T),.5);g.fillStyle='#fff';poly(quad(o,u,v,.125,T),.5)}})};
    if(!t||t.ls.length===3){part(()=>true,t?rot:id,[]);return}
    // 沿轉軸切成三片，由遠到近畫
    const e=C.dot(eye,n),on=l=>t.ls.includes(l);
    for(const l of[-1,0,1].sort((a,b)=>Math.abs(b-e)-Math.abs(a-e))){const caps=[];if(l>-1&&on(l)!==on(l-1))caps.push([l-.5,-1]);if(l<1&&on(l)!==on(l+1))caps.push([l+.5,1]);part(c=>C.dot(c,n)===l,on(l)?rot:id,caps)}}
  cv.style.touchAction='pan-y';
  cv.onpointerdown=e=>{ptr=[e.clientX,e.clientY];cv.setPointerCapture(e.pointerId)};
  cv.onpointermove=e=>{if(!ptr)return;me.look={y:me.look.y-(e.clientX-ptr[0])*.011,p:Math.max(-1.2,Math.min(1.2,me.look.p+(e.clientY-ptr[1])*.011))};ptr=[e.clientX,e.clientY];draw()};
  cv.onpointerup=cv.onpointercancel=()=>ptr=null;
  return me}

// 播放一串代號。load 之後用 go、next、back、play 控制；onChange 在每次換步時呼叫
function player(view,C,onChange){
  const still=matchMedia('(prefers-reduced-motion:reduce)').matches,LOOK={L:[-.55,.5],B:[.6,.85],D:[.55,.2],l:[-.55,.5],b:[.6,.85],d:[.55,.2]};
  const me={t:[],s:[],k:0,on:false,load,go,next,back,again,play,stop,steady:false};let run=0,mark=()=>[],timer=0;
  const stopAll=()=>{run++;clearTimeout(timer)};
  function rest(){view.turn=null;view.cells=me.s[me.k];view.marks=mark(me.k,me.s[me.k]);view.draw()}
  function load(cells,tokens,k=0,marks){stopAll();me.on=false;mark=marks||(()=>[]);me.t=tokens;me.s=[cells];tokens.forEach(t=>me.s.push(C.token(t).q.map(i=>me.s.at(-1)[i])));me.k=Math.min(k,tokens.length);view.look={y:.55,p:.5};rest();onChange(me)}
  // 把第 i 步從 a 轉到 b（0 到 1），結束後停在第 to 步
  function move(i,a,b,to,then,dur){
    stopAll();const id=run,{f,ls,n}=C.token(me.t[i]),full=n===3?Math.PI/2:-n*Math.PI/2,ms=still?0:dur||(n===2?620:430),t0=performance.now(),L=!me.steady&&LOOK[me.t[i][0]]||[.55,.5],from={...view.look};
    me.k=to;onChange(me);view.cells=me.s[i];view.marks=mark(i,me.s[i]);
    const tick=now=>{if(id!==run)return;const u=ms?Math.min(1,Math.max(0,(now-t0)/ms)):1,e=u*u*(3-2*u);view.look={y:from.y+(L[0]-from.y)*e,p:from.p+(L[1]-from.p)*e};
      if(u===1){rest();then?.();return}view.turn={f,ls,a:full*(a+(b-a)*e)};view.draw();requestAnimationFrame(tick)};
    requestAnimationFrame(tick)}
  function go(k){stop();me.k=k;rest();onChange(me)}
  function next(then,ms){if(me.k<me.t.length)move(me.k,0,1,me.k+1,then,ms)}
  function back(){me.on=false;if(me.k)move(me.k-1,1,0,me.k-1)}
  function again(){me.on=false;if(me.k)move(me.k-1,0,1,me.k)}
  function play(gap=260){if(me.on){stop();onChange(me);return}if(me.k===me.t.length)me.k=0;me.on=true;const loop=()=>{if(!me.on)return;if(me.k===me.t.length){me.on=false;onChange(me);return}next(()=>timer=setTimeout(loop,gap))};loop()}
  function stop(){me.on=false;stopAll();if(me.s.length)rest()}
  return me}
