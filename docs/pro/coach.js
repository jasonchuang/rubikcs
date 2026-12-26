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
  // 分段合理才拿來分析。十字佔一半以上、F2L 幾乎沒花時間、OLL 和 PLL 都是零，多半是漏了訊號
  const sane=x=>{const n=x.t.reduce((a,b)=>a+b,0);return x.t[0]<n*.5&&x.t[1]>n*.15&&!(x.t[2]<300&&x.t[3]<300)};
  function report(cases,S){
    const sv=S.solves.filter(sane).slice(-12),k=S.mode==='two'?2:1,{my,list}=rank(cases,S),of=s=>list.filter(x=>x.c.set===s);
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

  // ---- 解完一顆（或幾顆）之後的下一步 ----
  // 回傳 {i 哪一段, t, want, over, stop 停著的時間（連 GoCube 才有）, id 遇到的公式, todo 要做的練習}
  function advise(cases,S,solves){
    const sv=solves.filter(sane);if(!sv.length)return null;const t=[0,1,2,3].map(i=>mean(sv.map(x=>x.t[i]))),want=SHARE.map(x=>x*S.goal*1000),i=[0,1,2,3].reduce((a,b)=>t[b]-want[b]>t[a]-want[a]?b:a),o={i,t:t[i],want:want[i],over:t[i]-want[i]};
    if(o.over<=0)return{...o,todo:null};
    const ps=sv.filter(x=>x.p);o.stop=ps.length?mean(ps.map(x=>x.p[i])):null;const set=[,'f2l','oll','pll'][i],still=o.stop!==null&&o.stop>o.t/2;
    if(i===0)return{...o,todo:{k:'cross'}};if(i===1&&(still||o.stop===null))return{...o,todo:{k:'look'}};
    const hit=i>1?sv.filter(x=>x.c?.[i-2]).sort((a,b)=>b.t[i]-a.t[i])[0]:null;if(hit)o.id=hit.c[i-2];
    if(o.id&&!still)return{...o,todo:{k:'fix',id:o.id}};
    const {list}=rank(cases,S),pool=[...list.filter(x=>x.c.set===set).map(x=>x.c.id),...cases.filter(c=>c.set===set&&!S.skip[c.id]&&!S.drills[c.id]).map(c=>[Math.random(),c.id]).sort((a,b)=>a[0]-b[0]).map(x=>x[1])];
    return{...o,todo:{k:'see',ids:[...new Set([...(o.id?[o.id]:[]),...pool])].slice(0,4)}}}
  // 頂層的樣子對到哪一條公式。v 是底色朝下看到的 54 格
  const perms=new Map(),permOf=alg=>{if(!perms.has(alg))perms.set(alg,F.runAll(C.pos.map((_,i)=>i),alg.split(' ')));return perms.get(alg)};
  function find(cases,v,set){
    for(const u of AUF){const s=F.runAll(v,u);for(const c of cases)if(c.set===set){const z=permOf(c.alg).map(i=>s[i]);if(ok(z,LOW)&&top(z)&&(set==='oll'||AUF.some(a=>F.done(F.runAll(z,a)))))return c.id}}return null}

  // ---- 十字：只看其中幾塊 ----
  const TOE=[28,32,34,30],RIM=[25,16,52,43],PAIR=[[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]].flatMap(([a,b])=>[[a,b],[b,a]]),EASY=[...'URFLDB'].flatMap(f=>[f,f+"'",f+'2']),COST={U:0,R:0,F:.4,L:.3,D:.6,B:2};
  const side=(v,k)=>v[(RIM[k]/9|0)*9+4],home=(v,k)=>v[TOE[k]]===v[31]&&v[RIM[k]]===side(v,k);
  let go=null;                                     // 每種轉法把每一格帶到哪裡
  const moves=()=>go||=EASY.map(t=>{const m=[];C.token(t).q.forEach((from,to)=>m[from]=to);return m});
  // 把第 ks 塊（0 前、1 右、2 後、3 左）放好的最短轉法
  function crossPath(v,ks){
    const M=moves(),p0=ks.map(k=>PAIR.find(([a,b])=>v[a]===v[31]&&v[b]===side(v,k))[0]),key=p=>p.reduce((n,x)=>n*54+x,0),end=key(ks.map(k=>TOE[k])),from=new Map([[key(p0),null]]);let l=[p0];
    if(key(p0)===end)return[];
    for(;;){const next=[];for(const p of l){const kp=key(p);for(let i=0;i<18;i++){const q=p.map(x=>M[i][x]),kq=key(q);if(from.has(kq))continue;from.set(kq,[kp,i]);if(kq===end){const o=[];for(let k=kq;from.get(k);k=from.get(k)[0])o.unshift(EASY[from.get(k)[1]]);return o}next.push(q)}}l=next}}
  // 出一題：選最好下手的 n 塊和拿法。回傳 {v, front, ks, path}；已經都好了就是 null
  function crossTask(s,base,n){
    if(n===4){const r=F.solve(s,base,'full');return r.groups[0]?.st===0?{v:r.start,front:r.front,ks:[0,1,2,3],path:r.groups[0].t}:null}
    let best=null;for(let f=0;f<6;f++)if(f%3!==base%3){const v=C.hold((base+3)%6,f).ix.map(i=>s[i]);
      for(let b=1;b<16;b++){const ks=[0,1,2,3].filter(k=>b>>k&1);if(ks.length!==n)continue;const path=crossPath(v,ks);if(!path.length)continue;const c=(path.length<2?9:path.length)+path.reduce((a,t)=>a+COST[t[0]],0)*.3;if(!best||c<best.c)best={v,front:f,ks,path,c}}}
    return best}
  // 只留下中心和要看的那幾塊的顏色，其他變成 -1
  const crossOnly=(v,ks)=>{const keep=new Set([4,13,22,31,40,49]);for(const k of ks){const [a,b]=PAIR.find(([a,b])=>v[a]===v[31]&&v[b]===side(v,k));keep.add(a);keep.add(b)}return v.map((c,i)=>keep.has(i)?c:-1)};
  const crossDone=(v,ks)=>ks.every(k=>home(v,k));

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
    let s=state,last=t0;const at=[null,null,null,null],p=[0,0,0,0],view=[null,null];let now=0,n=0;
    const check=()=>{const k=stageOf(s,base);for(let i=now;i<k;i++)at[i]=last;if(k>now&&(k===2||k===3))view[k-2]=C.hold((base+3)%6,(base+1)%6).ix.map(i=>s[i]);now=Math.max(now,k);
      return{stage:now,done:k===4,t:at.map((v,i)=>v===null?null:v-(i?at[i-1]:t0)),p:p.slice(),v:view.slice(),n}};
    // sync：方塊回報的實際樣子。漏掉幾下轉動時靠它補回來，時間算到最後一次轉動
    return{turn(m,t){const g=t-last;if(g>PAUSE)p[now]+=g-PAUSE/2;last=t;n++;s=C.turn(s,m);return check()},sync(real){s=real;return check()}}}
  // 不一定用設定的底色解，所以六種底色一起看，取最早完成前兩層的那一種
  function solveWatch(state,base,t0){
    const l=[base,...[0,1,2,3,4,5].filter(b=>b!==base)].map(b=>solveLog(state,b,t0));
    const best=rs=>rs.reduce((a,b)=>b.stage>a.stage||b.done&&b.t[0]+b.t[1]<a.t[0]+a.t[1]?b:a);
    return{turn:(m,t)=>best(l.map(x=>x.turn(m,t))),sync:real=>best(l.map(x=>x.sync(real)))}}
  return{mean,median,count,clean,own,one,rank,stall,report,plan,round,expect,tracker,gaps,stageOf,solveLog,solveWatch,SHARE,sane,advise,find,crossTask,crossPath,crossOnly,crossDone,home}}
