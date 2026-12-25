// 練手順：把公式連成一串，算出每一步用哪隻手哪根手指、哪裡要換握，以及兩條公式之間怎麼接。
// 指法是常見的一種轉法，不是唯一答案。
function flowCore(C,F){
  const v=t=>t[1]==='2'?2:t[1]==="'"?-1:1,GRIP={'-2':'拇指在後下方','-1':'拇指在下','0':'拇指在前','1':'拇指在上','2':'拇指在後上方'};
  const WHO={U:['R','食指'],"U'":['L','食指'],U2:['R','食指接中指'],D:['L','無名指'],"D'":['R','無名指'],D2:['L','無名指兩下'],F:['R','食指'],"F'":['L','食指'],F2:['R','食指兩下'],B:['R','食指'],"B'":['L','食指'],B2:['R','食指兩下'],M:['L','中指'],"M'":['L','無名指'],M2:['L','無名指接中指']};
  const who=t=>{const f=t[0],b=f.toUpperCase();return'xyz'.includes(f)?['X','兩手一起']:b==='R'||b==='L'?[b,'手腕']:WHO[b+t.slice(1)]||['L','中指']};

  // 一隻手的手腕最多從中間往兩邊各轉 90 度就要換握。找出換握最少、又盡量在另一隻手轉的時候換的安排
  function plan(tokens,hand){
    const sign=hand==='R'?1:-1;let now=new Map([[0,{c:0,g:[]}],[1,{c:.1,g:[]}],[-1,{c:.1,g:[]}]]);
    tokens.forEach((t,i)=>{
      const free=i>0&&(who(tokens[i-1])[0]!==hand||hand==='R'&&tokens[i-1]==='U2'),next=new Map(),put=(w,c,g)=>{if(!next.has(w)||next.get(w).c>c)next.set(w,{c,g})};
      for(const [w,s] of now){
        if('xyz'.includes(t[0])){for(const z of[0,1,-1])put(z,s.c+(z?.1:0),[...s.g,{w:z,swap:0}]);continue}
        const own=who(t)[0]===hand&&who(t)[1]==='手腕';if(!own){put(w,s.c,[...s.g,{w,swap:0}]);continue}
        const d=v(t)*sign,ways=Math.abs(d)===2?[2,-2]:[d];
        for(const z of[-1,0,1]){const swap=z===w?0:1;for(const e of ways){const to=z+e;if(Math.abs(to)<=2)put(to,s.c+(swap?free?.5:1:0)+(Math.abs(to)===2?.7:0),[...s.g,{w:z,swap}])}}
        if(Math.abs(w)===2)for(const e of ways){const to=w+e;if(Math.abs(to)<=2)put(to,s.c+(Math.abs(to)===2?.7:0),[...s.g,{w,swap:0}])}}
      now=next});
    return[...now.values()].reduce((a,b)=>b.c<a.c?b:a).g}
  // 每一步：{t, hand L/R/X, how 手指, w 轉之前右手的握法, swap 這一步之前哪隻手換握, during 能不能趁上一步換}
  function hands(tokens){
    const R=plan(tokens,'R'),L=plan(tokens,'L');
    const o=tokens.map((t,i)=>{const [hand,how]=who(t);return{t,hand,how,w:hand==='L'?L[i].w:R[i].w,swap:R[i].swap?'R':L[i].swap?'L':'',during:false}});
    o.forEach((s,i)=>{if(!s.swap||!i)return;const p=o[i-1];if(p.t==='U2'&&s.swap==='R'){p.hand='L';p.how='食指接中指'}s.during=p.hand!==s.swap});
    return o}

  // 把幾段公式接起來。同一層的動作碰在一起就合併，抵消掉的記在 cut
  function chain(parts){
    const o=[];let cut=0;parts.forEach((p,i)=>p.forEach(t=>{const l=o.at(-1);if(l&&l.t[0]===t[0]){const n=(v(l.t)+v(t)+8)%4;o.pop();if(l.p!==i)cut+=n?1:2;if(n)o.push({t:t[0]+['','','2',"'"][n],p:l.p})}else o.push({t,p:i})}));
    return{tokens:o.map(x=>x.t),part:o.map(x=>x.p),cut}}
  const back=l=>l.slice().reverse().map(t=>t[1]==='2'?t:t[1]?t[0]:t+"'");
  const AUF=[[],['U'],['U2'],["U'"]],any=l=>l[Math.random()*l.length|0];
  // cs：依序要接的公式；tune：每條之前怎麼調整（頂層或換方向）。做完會剛好還原
  function link(cs,tune){
    const parts=cs.map((c,i)=>[...(i?tune[i]:[]),...c.alg.split(' ')]),x=chain(parts),all=C.solved.slice();
    let s=F.runAll(C.solved,back(x.tokens));const last=F.runAll(s,x.tokens);if(!F.done(last))throw Error('flow');
    return{...x,start:s,setup:back(x.tokens),steps:hands(x.tokens),cs}}
  // 有些組合前後會互相抵消，整條公式都不見了，那就沒有銜接可練，重抽一次
  const whole=x=>x.cs.every((_,i)=>x.part.filter(p=>p===i).length>2);
  const roll=(lists,turnFirst)=>link(lists.map(any),lists.map((_,i)=>i?[...(turnFirst&&i===1?any([['y'],["y'"]]):[]),...any(AUF)]:[]));
  function pickLink(lists,turnFirst){for(;;){const x=roll(lists,turnFirst);if(whole(x))return x}}
  // 基本手順：從還原的方塊開始，重複幾次會回到還原
  function loop(alg){const t=alg.split(' ');let s=F.runAll(C.solved,t),n=1;while(!F.done(s)&&n<99){s=F.runAll(s,t);n++}
    const parts=Array(n).fill(t),tokens=parts.flat();return{tokens,part:parts.flatMap((p,i)=>p.map(()=>i)),cut:0,start:C.solved,setup:[],steps:hands(tokens),times:n}}
  // 第 i 段開頭的銜接說明
  function seam(x,i){
    const j=x.part.indexOf(i);if(j<1)return null;const near=x.steps.slice(j,j+4),k=near.findIndex(s=>s.swap),s=near[k];
    const NAME={R:'右手',L:'左手'};return{at:j,swap:s?{hand:NAME[s.swap],grip:GRIP[s.w],during:s.during,before:s.t,prev:x.steps[j+k-1].t}:null}}
  return{hands,chain,link,whole,pickLink,loop,seam,back,GRIP}}
