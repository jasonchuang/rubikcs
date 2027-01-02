// 畫四階立體方塊（改自 ../two/cube2.js）。顏色依「目前拿法」排列，每面 16 格：0..95 = 上 右 前 下 左 後，-1 是還不知道的格子。
function cube4(cv,C,HEX){
  const g=cv.getContext('2d'),INK='#1b2350';
  const AX=C.N.map((n,f)=>{const a=C.pos[f*16],r=C.pos[f*16+1],d=C.pos[f*16+4];return[r.map((v,i)=>(v-a[i])/2),d.map((v,i)=>(v-a[i])/2)]});
  // look：角度；turn：{f 哪一面, w 是不是兩層一起, a 角度} 或 {n 轉軸, a}（整顆一起轉）；arrow：要指出的轉動；lit：哪些格子要亮（其他變暗），null 是全部
  const me={cells:Array(96).fill(-1),look:{y:.5,p:.55},turn:null,arrow:-1,lit:null,pulse:0,draw};
  let W=0,H=0;
  new ResizeObserver(()=>{const r=cv.getBoundingClientRect(),d=Math.min(3,devicePixelRatio||1);W=r.width;H=r.height;cv.width=W*d;cv.height=H*d;g.setTransform(d,0,0,d,0,0);draw()}).observe(cv);
  function draw(){
    if(!W)return;
    const {y,p}=me.look,sy=Math.sin(y),cy=Math.cos(y),sp=Math.sin(p),cp=Math.cos(p),D=13,eye=[sy*cp*D,sp*D,cy*cp*D],k=Math.min(W,H)*2.5;
    const pr=v=>{const x=v[0]*cy-v[2]*sy,q=v[0]*sy+v[2]*cy,Y=v[1]*cp-q*sp,z=v[1]*sp+q*cp,s=k/(D-z);return[W/2+x*s,H/2-Y*s]};
    g.clearRect(0,0,W,H);g.lineJoin='round';
    const t=me.turn,n=t?t.n||C.N[t.f]:[0,1,0],a=t?t.a:0,ca=Math.cos(a),sa=Math.sin(a);
    const rot=v=>{const d=C.dot(v,n);return v.map((e,i)=>{const j=(i+1)%3,l=(i+2)%3;return e*ca+(n[j]*v[l]-n[l]*v[j])*sa+n[i]*d*(1-ca)})},id=v=>v;
    const add=(o,u,x,v,z)=>o.map((e,i)=>e+u[i]*x+v[i]*z),quad=(o,u,v,h,T)=>[[-h,-h],[h,-h],[h,h],[-h,h]].map(([x,z])=>T(add(o,u,x,v,z)));
    const poly=(pts,r)=>{const q=pts.map(pr);g.beginPath();q.forEach((b,i)=>{const o=q[(i+3)%4],e=q[(i+1)%4],m=u=>[b[0]+(u[0]-b[0])*r,b[1]+(u[1]-b[1])*r];g[i?'lineTo':'moveTo'](...m(o));g.quadraticCurveTo(...b,...m(e))});g.closePath()};
    const sees=(T,o,m)=>C.dot(T(m),eye.map((e,i)=>e-T(o)[i]))>0;
    const ar=me.arrow,AF=ar<0?0:(ar/3|0)%6,lit=me.lit||(ar>=0&&!t?i=>C.dot(C.pos[i],C.N[AF])>(ar>17?0:2):null);   // 箭頭出現時，只有要轉的那幾層是亮的
    const part=(test,T,caps)=>{
      for(const [at,cap] of caps){const o=n.map(e=>e*at),m=n.map(e=>e*cap);if(sees(T,o,m)){g.fillStyle='#2a3363';poly(quad(o,...AX[t.f],1.5,T),.05);g.fill()}}
      C.pos.forEach((c,i)=>{if(!test(c))return;const f=i>>4,m=C.N[f],o=c.map((e,j)=>(e+m[j])*.375);if(!sees(T,o,m))return;
        const [u,v]=AX[f],col=me.cells[i],w=T(m);
        g.fillStyle=INK;poly(quad(o,u,v,.382,T),.04);g.fill();
        g.fillStyle=col<0?'#55609c':HEX[col];poly(quad(o,u,v,.325,T),.26);g.fill();
        const dim=Math.max(0,.14-.24*(w[1]*.6+w[0]*.05+w[2]*.35));if(dim){g.fillStyle=`rgba(10,15,70,${dim.toFixed(3)})`;g.fill()}
        if(lit&&!lit(i)){g.fillStyle='rgba(27,35,80,.62)';g.fill()}})};
    const shape=(pts)=>{g.beginPath();pts.forEach((q,i)=>g[i?'lineTo':'moveTo'](...q));g.closePath();g.lineWidth=9;g.strokeStyle=INK;g.stroke();g.fillStyle='#fff';g.fill()};
    const arrow=x=>{
      const wide=x>17,m=(x/3|0)%6,s=x%3===2?1:-1,w=C.N[m],push=.07*Math.sin(me.pulse);let at;
      if(m===2&&!wide){ // 正面：畫弧形箭頭
        const P=(q,r)=>pr([Math.cos(q)*r,Math.sin(q)*r,1.54]),A=[],B=[],a0=Math.PI/2-s*1.1+s*push,a1=Math.PI/2+s*.75+s*push;
        for(let i=0;i<=14;i++){const q=a0+(a1-a0)*i/14;A.push(P(q,1.22));B.unshift(P(q,.86))}
        shape([...A,P(a1,1.42),P(a1+s*.5,1.04),P(a1,.66),...B]);at=P(Math.PI/2-s*.3,1.04);
      }else{
        const e=m===5||m===2?0:2,N=C.N[e],d=[1,2,0].map((j,i)=>{const l=(i+2)%3;return s*(w[j]*N[l]-w[l]*N[j])}),o=w.map((v,i)=>v*(wide?.75:1.125)+N[i]*1.54),z=wide?1.55:.95;
        const P=(a,b)=>pr(o.map((v,i)=>v+d[i]*(a+push)+w[i]*b*z));
        shape([[-1.25,-.15],[.4,-.15],[.4,-.42],[1.3,0],[.4,.42],[.4,.15],[-1.25,.15]].map(q=>P(...q)));at=P(-.35,0)}
      if(x%3===1){g.beginPath();g.arc(...at,19,0,7);g.fillStyle=INK;g.fill();g.fillStyle='#ffd61f';g.font='900 19px Huninn,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('2下',at[0],at[1]+1)}};
    if(!t||t.n)part(()=>true,t?rot:id,[]);
    else{ // 沿轉動軸切成轉和不轉的兩層，由遠到近畫
      const cut=t.w?0:.75,lim=t.w?0:2,near=C.dot(eye,n)>cut,on=()=>part(c=>C.dot(c,n)>lim,rot,[[cut,-1]]),off=()=>part(c=>C.dot(c,n)<lim,id,[[cut,1]]);
      near?(off(),on()):(on(),off())}
    if(!t&&me.arrow>=0)arrow(me.arrow)}
  return me}
