// 用高手的 CFOP 方法解方塊：底層十字 → F2L 四組 → OLL → PLL，公式全部取自 ../algs.js。
// 狀態是「從目前拿法看到的 54 格」，步驟是標準代號（R、U'、r、M2、y…），整顆轉（y）也是一步。
function cfopCore(C,SETS){
  const run=(s,t)=>C.token(t).q.map(i=>s[i]),runAll=(s,l)=>l.reduce(run,s);
  const set=id=>SETS.find(x=>x.id===id).groups.flatMap(g=>g.cases.map(c=>({...c,group:g.name,t:c.alg.split(' ')})));
  const F2L=set('f2l'),OLL=set('oll'),PLL=set('pll');
  const permOf=l=>runAll(C.pos.map((_,i)=>i),l);
  const ok=(s,l)=>l.every(i=>s[i]===s[(i/9|0)*9+4]);
  const CROSS=[28,25,30,43,34,52,32,16],SLOT={FR:[29,26,15,23,12],FL:[27,24,44,21,41],BR:[35,17,51,48,14],BL:[33,53,42,50,39]},NAMES=Object.keys(SLOT);
  const open=s=>NAMES.filter(n=>!ok(s,SLOT[n]));
  const AUF=[[],['U'],['U2'],["U'"]],YS=[[],['y'],['y2'],["y'"]];
  const TURNS=[...'URFDLB'].flatMap(f=>[f,f+'2',f+"'"]);

  // ---- 十字：四個底色邊塊的位置和方向共 190,080 種，先算好每一種離完成幾步 ----
  let dist=null,step=null,slot=null;
  const TOE=[28,32,34,30],RIM=[25,16,52,43];   // 底面四格、對應的側面格（前、右、後、左）
  function table(){
    if(dist)return;
    slot=Array(54).fill(-1);let n=0;const edge=[];for(let i=0;i<54;i++)if(i%9%2){slot[i]=n++;edge.push(i)}
    step=TURNS.map(t=>{const q=C.token(t).q,m=[];q.forEach((from,to)=>{if(slot[from]>=0)m[slot[from]]=slot[to]});return m});
    dist=new Int8Array(24**4).fill(-1);const key=a=>((a[0]*24+a[1])*24+a[2])*24+a[3],s0=key(TOE.map(i=>slot[i])),q=new Int32Array(190080);let h=0,t=1;q[0]=s0;dist[s0]=0;
    while(h<t){const k=q[h++],a=k/13824|0,b=(k/576|0)%24,c=(k/24|0)%24,d=k%24;
      for(const m of step){const y=((m[a]*24+m[b])*24+m[c])*24+m[d];if(dist[y]<0){dist[y]=dist[k]+1;q[t++]=y}}}}
  // 列出所有最短的十字解法，挑最順手的（少轉後面和底面）
  const COST={U:0,R:0,F:.6,L:.3,D:.8,B:2.5};
  function cross(s){
    table();const base=s[31],at=RIM.map(r=>{const c=s[(r/9|0)*9+4];
      for(const [a,b] of EDGES)if(s[a]===base&&s[b]===c)return slot[a];throw Error('cross')});
    let best=null;const go=(p,path,cost)=>{if(best&&cost>=best.cost)return;const d=dist[((p[0]*24+p[1])*24+p[2])*24+p[3]];if(!d){best={path,cost};return}
      TURNS.forEach((t,i)=>{const q=p.map(x=>step[i][x]);if(dist[((q[0]*24+q[1])*24+q[2])*24+q[3]]===d-1)go(q,[...path,t],cost+1+COST[t[0]])})};
    go(at,[],0);return best}
  // 每個邊塊的兩格（兩種順序都列）
  const EDGES=[[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]].flatMap(([a,b])=>[[a,b],[b,a]]);

  // 相鄰兩步轉同一層就合併
  function join(l){
    const o=[];for(const t of l){const p=o.at(-1);if(p&&p[0]===t[0]){const v=x=>x[1]==='2'?2:x[1]==="'"?3:1,n=(v(p)+v(t))%4;o.pop();if(n)o.push(t[0]+['','','2',"'"][n])}else o.push(t)}return o}

  // ---- F2L ----
  const ready=[];   // 先把「換方向、轉頂層、公式」的組合都算好
  YS.forEach((y,yi)=>AUF.forEach(u=>F2L.forEach(c=>{const t=join([...u,...c.t]);ready.push({yi,y,c,t,q:permOf([...y,...t]),cost:t.length+(yi?1.5:0)})})));
  const AT={FR:'前面和右邊',FL:'前面和左邊',BR:'後面和右邊',BL:'後面和左邊'};
  const FROM=[['FR','FL','BR','BL'],['BR','FR','BL','FL'],['BL','BR','FL','FR'],['FL','BL','FR','BR']];   // 換方向後，右前方原本是哪一組
  const OUT=[["R","U","R'"],["R","U'","R'"],["F'","U'","F"],["F'","U","F"]];
  function f2lNext(s){   // 每一組還沒好的，找最短的公式
    const todo=open(s),hit={};
    for(const r of ready){const w=FROM[r.yi][0];if(!todo.includes(w)||hit[w]&&hit[w].cost<=r.cost)continue;
      const q=r.q;if(SLOT.FR.every(i=>s[q[i]]===s[q[(i/9|0)*9+4]]))hit[w]=r}
    return hit}
  function f2l(s){
    let best=null,loose=false;
    const go=(s,out,cost,free)=>{
      if(best&&(loose||cost>=best.cost))return;if(!open(s).length){best={out,cost};return}
      const hit=Object.values(f2lNext(s));
      for(const r of hit)go(runAll(s,[...r.y,...r.t]),[...out,{y:r.y,t:r.t,c:r.c}],cost+r.cost,free);
      // 有塊卡在別的位置：先請出來
      if(!hit.length&&free)for(let yi=0;yi<4;yi++){if(!open(s).includes(FROM[yi][0]))continue;
        for(const u of AUF)for(const o of OUT){const t=[...u,...o],z=runAll(s,[...YS[yi],...t]);if(loose&&free>1||Object.keys(f2lNext(z)).length)go(z,[...out,{y:YS[yi],t}],cost+t.length+(yi?1.5:0),free-1)}}};
    go(s,[],0,3);
    // 幾千次會有一次，請一塊出來還是沒有公式可用，要連請兩塊。這種找法很慢，找到一個就好
    if(!best){loose=true;go(s,[],0,3)}return best}

  // ---- 頂層 ----
  const top=s=>s.slice(0,9).every(c=>c===s[4]),plus=s=>[1,3,5,7].every(i=>s[i]===s[4]),done=s=>s.every((c,i)=>c===s[(i/9|0)*9+4]);
  const LOW=C.pos.map((_,i)=>i).filter(i=>C.pos[i][1]<1);
  const corners=s=>AUF.some(a=>{const z=runAll(s,a);return[18,20,9,11,36,38,45,47].every(i=>z[i]===z[(i/9|0)*9+4])}),finish=s=>AUF.find(a=>done(runAll(s,a)));
  function pick(s,list,good){let b=null;for(const c of list)for(const u of AUF){const t=join([...u,...c.t]);if(b&&t.length>=b.t.length)continue;const z=runAll(s,t);if(ok(z,LOW)&&good(z))b={c,t}}return b}
  const first=l=>l.filter(c=>c.first),O1=['O44','O45','O2'],P1=['PT','PY'];

  // mode：'two' 分兩次看（只用「先學」的 16 條），'full' 一次到位
  // 回傳 {up, front, start, groups:[{st, title, why, t, c, pair}], count}
  function solve(s54,base,mode='two'){
    let best=null;const up=(base+3)%6;
    for(let f=0;f<6;f++)if(f%3!==base%3){const s=C.hold(up,f).ix.map(i=>s54[i]),x=cross(s);if(!best||x.cost<best.x.cost)best={s,f,x}}
    let s=best.s;const groups=[],add=(st,title,why,t,c,pair)=>{groups.push({st,title,why,t,c:c?.id||'',pair});s=runAll(s,t)};
    if(best.x.path.length)add(0,'十字','四個底色邊塊直接轉到底面，側面也要對上中心。高手會在開始前先想好這幾步。',best.x.path,null,[0,1,2,3].map(k=>[base,s[RIM[k]-(RIM[k]%9)+4]]));
    let n=0;const all=f2l(s).out;
    for(const r of all){
      const z=runAll(s,r.y),pair=[z[22],z[13]],turn=r.y.length?'先把整顆換個方向，讓空位到右前方。':'空位就在右前方。';
      if(!r.c){add(1,'先請出來',`有一塊卡在別的位置，先把它帶到頂層，下一步才好配對。`,[...r.y,...r.t],null,null);continue}
      add(1,`F2L 第 ${++n} 組`,`${turn}這一組是「${r.c.group}」，把角塊和邊塊一起放進去。`,[...r.y,...r.t],r.c,[[base,...pair],pair])}
    if(!top(s)){
      if(mode==='full'){const r=pick(s,OLL,top);add(2,'OLL',`頂面的圖案是「${r.c.group}」類，一條公式讓整個頂面同色。`,r.t,r.c)}
      else{
        if(!plus(s)){const r=pick(s,OLL.filter(c=>O1.includes(c.id)),plus);add(2,'OLL 第一次：做出十字',`只看頂面的四個邊塊：${{O2:'只有中心同色',O45:'排成一直線',O44:'排成 L 形'}[r.c.id]}。`,r.t,r.c)}
        if(!top(s)){const r=pick(s,first(OLL).filter(c=>!O1.includes(c.id)),top);add(2,'OLL 第二次：翻角塊','十字有了，看四個角的顏色朝哪邊，選對應的公式。',r.t,r.c)}}}
    if(!finish(s)){
      if(mode==='full'){const r=pick(s,PLL,finish);add(3,'PLL',`側面的顏色排列是「${r.c.name}」，一條公式把頂層全部歸位。`,r.t,r.c)}
      else{
        if(!corners(s)){const r=pick(s,PLL.filter(c=>P1.includes(c.id)),corners);add(3,'PLL 第一次：換角塊',r.c.id==='PT'?'有一側的兩個角同色，用 T 型交換另外兩個。':'四側都沒有同色的兩個角，用 Y 型換對角。',r.t,r.c)}
        if(!finish(s)){const r=pick(s,first(PLL).filter(c=>!P1.includes(c.id)),finish);add(3,'PLL 第二次：換邊塊','角塊都好了，看剩下的邊塊要怎麼換。',r.t,r.c)}}}
    const last=finish(s);if(last.length)add(3,'對齊','最後轉一下頂層，和下面兩層對齊。',last);
    return{up,front:best.f,start:best.s,groups,count:groups.flatMap(g=>g.t).filter(t=>!'xyz'.includes(t[0])).length}}

  // 計時用的打亂：20 步，不會連續轉同一層
  function scramble(){const o=[];let a=-1,b=-1;while(o.length<20){const f=Math.random()*6|0;if(f===a||f%3===a%3&&f===b||f%3===a%3&&a%3===b%3)continue;b=a;a=f;o.push('URFDLB'[f]+['',"'",'2'][Math.random()*3|0])}return o}
  return{run,runAll,solve,scramble,done,join,table}}
