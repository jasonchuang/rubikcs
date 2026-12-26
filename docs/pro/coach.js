// 突破 40 秒：把每次練習的時間拆成認圖、手轉、停頓，找出這個人自己的弱點，再排練習。
// 只有計算，沒有畫面。時間一律是毫秒。
function coachCore(C,F,FL){
  const mean=l=>l.length?l.reduce((a,b)=>a+b,0)/l.length:null,median=l=>{if(!l.length)return null;const s=l.slice().sort((a,b)=>a-b),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
  const spin=t=>'xyz'.includes(t[0]),count=alg=>alg.split(' ').filter(t=>!spin(t)).length;
  const LOW=C.pos.map((_,i)=>i).filter(i=>C.pos[i][1]<1),AUF=[[],['U'],['U2'],["U'"]];
  const ok=(s,l)=>l.every(i=>s[i]===s[(i/9|0)*9+4]),top=s=>s.slice(0,9).every(c=>c===s[4]);

  // ---- 自己用的公式 ----
  // 接受 R2'、Rw、括號、彎引號這些常見寫法。看不懂就回傳 null
  function clean(text){
    const t=text.replace(/[’‘′´`]/g,"'").replace(/[()[\],.]/g,' ').replace(/([URFDLB])w/g,(_,f)=>f.toLowerCase()).replace(/([XYZ])/g,f=>f.toLowerCase()).replace(/\s+(?=['2])/g,'').trim();
    const l=t.match(/[URFDLBMESurfdlbxyz](2'|'2|2|')?/g);if(!l||l.join('')!==t.replace(/\s/g,''))return null;
    return l.map(x=>x[0]+(x.includes('2')?'2':x.slice(1)))}
  // 換一條公式：真的解得開同一個圖案才收。從別的角度開始也可以，圖會跟著轉
  function own(c,text){
    const t=clean(text);if(!t)return{err:'有看不懂的代號。請用 R、U\'、F2、r、M、x 這種寫法。'};
    const from=C.before(c.alg).map(i=>i/9|0);
    for(const u of AUF){let s;s=F.runAll(from,[...u,...t]);
      const good=ok(s,LOW)&&(c.set==='f2l'||top(s)&&(c.set==='oll'||AUF.some(a=>F.done(F.runAll(s,a)))));
      if(good)return{alg:t.join(' ')}}
    return{err:'這條公式解不開這個圖案。檢查有沒有漏字，或是不是別的圖案。'}}

  // ---- 每一條公式的成績 ----
  // 一筆：{r 認圖, e 手轉, g 每一步離上一步多久（連 GoCube 才有）}；cal：{r, e} 手離開螢幕、再回來按的時間
  function one(list,alg,cal){
    const l=(list||[]).slice(-5);if(!l.length)return null;const n=count(alg),fix=x=>x.g?{r:x.r,e:x.e}:{r:Math.max(0,x.r-(cal?.r||0)),e:Math.max(n*60,x.e-(cal?.e||0))},f=l.map(fix);
    const e=mean(f.map(x=>x.e)),r=mean(f.map(x=>x.r)),g=l.filter(x=>x.g?.length===alg.split(' ').length);
    const gaps=g.length?g[0].g.map((_,i)=>mean(g.map(x=>x.g[i]))):null;
    return{e,r,n,tps:n/e*1000,times:l.length,gaps}}
  // 所有量過的公式，和「照你自己的平均手速，本來該多快」相比。late 是多花的時間
  function rank(cases,S){
    const l=cases.map(c=>({c,m:one(S.drills[c.id],c.alg,S.cal)})).filter(x=>x.m),my=median(l.map(x=>x.m.tps));
    return{my,list:l.map(x=>({...x,late:x.m.e-x.m.n/my*1000,ratio:x.m.e/(x.m.n/my*1000)})).sort((a,b)=>b.late-a.late)}}
  // 卡在第幾步：自己點的優先，再來是 GoCube 量到停最久的，都沒有就猜第一個要換握的地方
  function stall(c,S,m){
    const t=c.alg.split(' ');if(S.stall[c.id]!=null&&S.stall[c.id]<t.length)return{i:S.stall[c.id],by:'mark'};
    if(m?.gaps){let b=1;m.gaps.forEach((g,i)=>{if(i&&!spin(t[i])&&g>m.gaps[b])b=i});return{i:b,by:'cube'}}
    const i=FL.hands(t).findIndex((s,k)=>k&&s.swap);return i>0?{i,by:'guess'}:null}

  // ---- 整顆的時間花在哪 ----
  // solves：{t:[十字,F2L,OLL,PLL], p:[每段停頓]（連 GoCube 才有）}
  const SHARE=[.13,.52,.15,.2],MIN={solve:3,drill:3};
  function report(cases,S){
    const sv=S.solves.slice(-12),k=S.mode==='two'?2:1,{my,list}=rank(cases,S),of=s=>list.filter(x=>x.c.set===s);
    const need={solve:Math.max(0,MIN.solve-sv.length),drill:['f2l','oll','pll'].reduce((n,s)=>n+Math.max(0,MIN.drill-of(s).length),0)};
    const stages=[0,1,2,3].map(i=>mean(sv.map(x=>x.t[i]))),total=sv.length?stages.reduce((a,b)=>a+b):null,goal=S.goal*1000;
    const o={need,stages,total,my,list,goal,want:SHARE.map(x=>x*goal),parts:null};
    if(need.solve||need.drill)return o;
    const av=(s,key)=>mean(of(s).map(x=>x.m[key])),look0=k*(av('oll','r')+av('pll','r')),real=sv.filter(x=>x.p);
    let hand,look,gap;
    if(real.length>=MIN.solve){const p=mean(real.map(x=>x.p.reduce((a,b)=>a+b,0)/x.t.reduce((a,b)=>a+b,0)))*total;look=Math.min(look0,p);gap=p-look;hand=total-p}
    else{hand=Math.min(total,8/my*1000+4*av('f2l','e')+k*(av('oll','e')+av('pll','e')));look=Math.min(total-hand,look0);gap=total-hand-look}
    // 練習目標：目標時間裡 55% 在轉、10% 認圖、35% 停頓。這是我抓的比例，不是官方標準
    const part=(id,ms,s)=>({id,ms,want:s*goal,over:ms-s*goal});
    o.parts=[part('hand',hand,.55),part('look',look,.1),part('gap',gap,.35)];o.measured=real.length>=MIN.solve;
    o.worst=o.parts.reduce((a,b)=>b.over>a.over?b:a);if(o.worst.over<=0)o.worst=null;
    o.stage=stages.map((v,i)=>({i,over:v-o.want[i]})).reduce((a,b)=>b.over>a.over?b:a).i;return o}

  // ---- 今天練什麼 ----
  function plan(cases,S){
    const r=report(cases,S),o=[];
    if(r.need.drill)o.push({k:'check'});
    if(r.need.solve)o.push({k:'solve',n:r.need.solve});
    if(o.length)return o;
    const slow=r.list.filter(x=>x.ratio>1.1||S.stall[x.c.id]!=null).slice(0,r.worst?.id==='hand'?3:2),fix=slow.map(x=>({k:'fix',id:x.c.id})),pick=s=>(r.list.find(x=>x.c.set===s)||{}).c?.id;
    const seam={k:'link',ids:[pick('oll'),pick('pll')]},enter={k:'link',ids:[pick('f2l'),pick('oll')]},look={k:'look'},cross={k:'cross'};
    const eye=r.list.slice().sort((a,b)=>b.m.r-a.m.r).filter(x=>x.c.set!=='f2l').slice(0,5).map(x=>x.c.id),see={k:'see',ids:eye};
    const body=r.worst?.id==='gap'?[look,seam,enter,...fix]:r.worst?.id==='look'?[see,seam,...fix,look]:[...fix,seam,look];
    if(r.stage===0)body.splice(1,0,cross);
    return[...body.slice(0,5),{k:'solve',n:3}]}
  // 健檢要考哪幾條：每類三條，沒考過的先，其次是最慢的
  function round(cases,S,rnd=Math.random){
    const {list}=rank(cases,S),late=new Map(list.map(x=>[x.c.id,x.late])),o=[];
    for(const s of['f2l','oll','pll']){const l=cases.filter(c=>c.set===s&&!S.skip[c.id]).map(c=>({c,w:late.has(c.id)?late.get(c.id)/1e6:1+rnd()})).sort((a,b)=>b.w-a.w).slice(0,3);o.push(...l.map(x=>x.c.id))}
    return o.map(id=>[rnd(),id]).sort((a,b)=>a[0]-b[0]).map(x=>x[1])}

  // ---- GoCube：每一下對到公式的第幾步 ----
  // 方塊回報的是「哪個顏色的面轉了」，所以 r、M、x 這些要先換算成外層的轉動。拿法不知道，24 種都試
  function expect(tokens,up,front){
    let face=C.hold(up,front).face;
    return tokens.map(t=>{const {f,ls,n,q}=C.token(t),mid=ls.includes(0),move=mid?[1,0,-1].filter(l=>!ls.includes(l)):ls,k=mid?-n:n,need=[];
      for(const l of move){const v=((l===1?k:-k)%4+4)%4;need.push({f:face[l===1?f:(f+3)%6],left:v===2?2:1,dir:v===2?0:v===1?1:-1})}
      const ax=face[f]%3;if(mid)face=face.map((_,i)=>face[q[i*9+4]/9|0]);return{ax,need}})}
  function tracker(tokens){
    let live=[];for(let u=0;u<6;u++)for(let f=0;f<6;f++)if(u%3!==f%3)live.push({s:expect(tokens,u,f),i:0,t:Array(tokens.length).fill(null)});
    // m：面*3 + (0 順時針、2 逆時針)
    function feed(m,now){
      const f=m/3|0,d=m%3===2?-1:1;
      live=live.filter(c=>{
        for(let j=c.i;j<c.s.length;j++){const s=c.s[j],x=s.need.find(n=>n.left&&n.f===f&&(!n.dir||n.dir===d));
          if(x){x.dir=d;x.left--;if(s.need.every(n=>!n.left))c.t[j]=now;while(c.i<c.s.length&&c.s[c.i].need.every(n=>!n.left)){if(c.t[c.i]===null)c.t[c.i]=c.i?c.t[c.i-1]:now;c.i++}return true}
          if(s.ax!==f%3&&s.need.some(n=>n.left))return false}
        return false});
      const b=live.reduce((a,c)=>!a||c.i>a.i?c:a,null);
      return b?{at:b.i,done:b.i===tokens.length,t:b.t}:{lost:true}}
    return{feed}}
  const gaps=t=>t.map((v,i)=>i?Math.max(0,v-t[i-1]):0);

  // ---- GoCube：整顆的分段和停頓 ----
  const PAUSE=500,CROSS=[28,25,30,43,34,52,32,16];
  function stageOf(s,base){const v=C.hold((base+3)%6,(base+1)%6).ix.map(i=>s[i]);return!ok(v,CROSS)?0:!ok(v,LOW)?1:!top(v)?2:F.done(v)?4:3}
  function solveLog(state,base,t0){
    let s=state,last=t0;const at=[null,null,null,null],p=[0,0,0,0];let now=0,n=0;
    const check=()=>{const k=stageOf(s,base);for(let i=now;i<k;i++)at[i]=last;now=Math.max(now,k);
      return{stage:now,done:k===4,t:at.map((v,i)=>v===null?null:v-(i?at[i-1]:t0)),p:p.slice(),n}};
    // sync：方塊回報的實際樣子。漏掉幾下轉動時靠它補回來，時間算到最後一次轉動
    return{turn(m,t){const g=t-last;if(g>PAUSE)p[now]+=g-PAUSE/2;last=t;n++;s=C.turn(s,m);return check()},sync(real){s=real;return check()}}}
  // 不一定用設定的底色解，所以六種底色一起看，取最早完成前兩層的那一種
  function solveWatch(state,base,t0){
    const l=[base,...[0,1,2,3,4,5].filter(b=>b!==base)].map(b=>solveLog(state,b,t0));
    const best=rs=>rs.reduce((a,b)=>b.stage>a.stage||b.done&&b.t[0]+b.t[1]<a.t[0]+a.t[1]?b:a);
    return{turn:(m,t)=>best(l.map(x=>x.turn(m,t))),sync:real=>best(l.map(x=>x.sync(real)))}}
  return{mean,median,count,clean,own,one,rank,stall,report,plan,round,expect,tracker,gaps,stageOf,solveLog,solveWatch,SHARE}}
