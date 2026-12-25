// 這兩個函式和 ../index.html 裡的完全相同（test/easy.test.js 會檢查）。要改就兩邊一起改。
function cubeCore(){
  const N=[[0,1,0],[1,0,0],[0,0,1],[0,-1,0],[-1,0,0],[0,0,-1]];
  const at=[(r,c)=>[c-1,1,r-1],(r,c)=>[1,1-r,1-c],(r,c)=>[c-1,1-r,1],(r,c)=>[c-1,-1,1-r],(r,c)=>[-1,1-r,c-1],(r,c)=>[1-c,1-r,-1]];
  const pos=[],key={},K=(p,n)=>p.join()+'|'+n.join();
  for(let f=0;f<6;f++)for(let i=0;i<9;i++){const p=at[f](i/3|0,i%3);key[K(p,N[f])]=pos.length;pos.push(p)}
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cw=(v,n)=>{const d=dot(v,n),x=[n[1]*v[2]-n[2]*v[1],n[2]*v[0]-n[0]*v[2],n[0]*v[1]-n[1]*v[0]];return n.map((e,i)=>e*d-x[i]+0)};
  // 轉動 m = 面*3 + (0 順時針, 1 半圈, 2 逆時針)；新[i] = 舊[P[m][i]]
  const P=[];
  for(let f=0;f<6;f++){
    const q=pos.map((_,i)=>i);
    pos.forEach((p,i)=>{if(dot(p,N[f])===1)q[key[K(cw(p,N[f]),cw(N[i/9|0],N[f]))]]=i});
    const q2=q.map(i=>q[i]);P.push(q,q2,q2.map(i=>q[i]));
  }
  const turn=(s,m)=>P[m].map(i=>s[i]);
  const CF=[[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]];
  const EF=[[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]];
  const col=l=>l.map(i=>i/9|0),CC=CF.map(col),EC=EF.map(col);
  const solved=pos.map((_,i)=>i/9|0);
  const odd=p=>{let n=0;for(let i=0;i<p.length;i++)for(let j=0;j<i;j++)if(p[j]>p[i])n++;return n&1};
  // 貼紙 -> 方塊狀態；填錯時回傳 {err, bad:[有問題的貼紙]}
  function parse(s){
    const c={cp:[],co:[],ep:[],eo:[]};
    const read=(F,C,p,o,name)=>{
      const seen={};
      for(let i=0;i<F.length;i++){
        const v=F[i].map(x=>s[x]);let hit=0;
        for(let k=0;k<C.length&&!hit;k++)for(let r=0;r<v.length&&!hit;r++)if(C[k].every((e,j)=>e===v[(j+r)%v.length])){p[i]=k;o[i]=r;hit=1}
        if(!hit)return{err:'none',name,bad:F[i]};
        if(seen[p[i]])return{err:'dup',name,bad:[...seen[p[i]],...F[i]]};
        seen[p[i]]=F[i];
      }
    };
    const e=read(CF,CC,c.cp,c.co,'角塊')||read(EF,EC,c.ep,c.eo,'邊塊');
    if(e)return e;
    if(c.co.reduce((a,b)=>a+b)%3)return{err:'twist',bad:[]};
    if(c.eo.reduce((a,b)=>a+b)%2)return{err:'flip',bad:[]};
    if(odd(c.cp)!==odd(c.ep))return{err:'parity',bad:[]};
    return c;
  }
  const MC=P.map(q=>parse(q.map(i=>solved[i])));
  const mul=(a,b)=>({cp:b.cp.map(i=>a.cp[i]),co:b.cp.map((i,k)=>(a.co[i]+b.co[k])%3),ep:b.ep.map(i=>a.ep[i]),eo:b.ep.map((i,k)=>(a.eo[i]+b.eo[k])%2)});

  let T=null;
  const M2=[0,1,2,9,10,11,4,7,13,16];
  const rank=p=>{let r=0;const n=p.length;for(let i=0;i<n;i++){let k=0;for(let j=i+1;j<n;j++)if(p[j]<p[i])k++;r=r*(n-i)+k}return r};
  const unrank=(r,n)=>{const d=[];for(let i=1;i<=n;i++){d.unshift(r%i);r=r/i|0}const a=[...Array(n).keys()];return d.map(k=>a.splice(k,1)[0])};
  const digits=(v,b,n)=>{const a=[];let s=0;for(let i=0;i<n-1;i++){a.push(v%b);s+=v%b;v=v/b|0}a.push((b-s%b)%b);return a};
  const num=(a,b)=>{let v=0;for(let i=a.length-2;i>=0;i--)v=v*b+a[i];return v};
  const sl=[],slIx={};
  for(let m=0;m<4096;m++){let n=0;for(let x=m;x;x&=x-1)n++;if(n===4){slIx[m]=sl.length;sl.push(m)}}
  const slice=ep=>{let m=0;ep.forEach((e,i)=>{if(e>7)m|=1<<i});return slIx[m]};
  function init(){
    if(T)return;
    const table=(n,ms,f)=>{const w=ms.length,t=new Uint16Array(n*w);for(let i=0;i<n;i++){const g=f(i);for(let k=0;k<w;k++)t[i*w+k]=g(MC[ms[k]])}return t};
    const all=[...Array(18).keys()];
    const tw=table(2187,all,i=>{const o=digits(i,3,8);return m=>num(m.cp.map((c,k)=>(o[c]+m.co[k])%3),3)});
    const fl=table(2048,all,i=>{const o=digits(i,2,12);return m=>num(m.ep.map((c,k)=>(o[c]+m.eo[k])%2),2)});
    const sc=table(495,all,i=>m=>{let b=0;m.ep.forEach((c,k)=>{if(sl[i]>>c&1)b|=1<<k});return slIx[b]});
    const cp=table(40320,M2,i=>{const p=unrank(i,8);return m=>rank(m.cp.map(c=>p[c]))});
    const ep=table(40320,M2,i=>{const p=unrank(i,8);return m=>rank(m.ep.slice(0,8).map(c=>p[c]))});
    const sp=table(24,M2,i=>{const p=unrank(i,4);return m=>rank(m.ep.slice(8).map(c=>p[c-8]))});
    const prune=(A,nb,B,w,s)=>{
      const n=A.length/w,d=new Int8Array(n*nb).fill(-1),q=new Int32Array(n*nb);let h=0,t=1;q[0]=s;d[s]=0;
      while(h<t){const x=q[h++],a=x/nb|0,b=x%nb;for(let k=0;k<w;k++){const y=A[a*w+k]*nb+B[b*w+k];if(d[y]<0){d[y]=d[x]+1;q[t++]=y}}}
      return d};
    const s0=slice([...Array(12).keys()]);
    T={tw,fl,sc,cp,ep,sp,s0,pt:prune(tw,495,sc,18,s0),pf:prune(fl,495,sc,18,s0),pc:prune(cp,24,sp,10,0),pe:prune(ep,24,sp,10,0)};
  }
  // 先求出一個解，再於時間內找更短的；20 步以內就停
  function solve(s,ms=700){
    const start=parse(s);if(start.err)return start;
    init();
    if(s.every((v,i)=>v===solved[i]))return{moves:[]};
    const {tw,fl,sc,cp,ep,sp,pt,pf,pc,pe}=T,end=Date.now()+ms,path=[];
    let best=null,max=30,n=0,stop=false;
    const skip=(f,l)=>f===l||f+3===l;
    const two=(c,e,p,left,l)=>{
      if(Math.max(pc[c*24+p],pe[e*24+p])>left)return false;
      if(!left)return true;
      for(let k=0;k<10;k++){const f=M2[k]/3|0;if(skip(f,l))continue;
        path.push(M2[k]);if(two(cp[c*10+k],ep[e*10+k],sp[p*10+k],left-1,f))return true;path.pop()}
      return false};
    const one=(t,f,s,left,l)=>{
      if(stop)return;
      if((++n&1023)===0&&best&&Date.now()>end){stop=true;return}
      if(Math.max(pt[t*495+s],pf[f*495+s])>left)return;
      if(!left){
        let q=start;for(const m of path)q=mul(q,MC[m]);
        const c=rank(q.cp),e=rank(q.ep.slice(0,8)),p=rank(q.ep.slice(8).map(x=>x-8)),d=path.length,lim=Math.min(10,max-1-d);
        for(let k=Math.max(pc[c*24+p],pe[e*24+p]);k<=lim;k++)if(two(c,e,p,k,l)){best=path.slice();max=best.length;path.length=d;break}
        return}
      for(let m=0;m<18;m++){const g=m/3|0;if(skip(g,l))continue;
        path.push(m);one(tw[t*18+m],fl[f*18+m],sc[s*18+m],left-1,g);path.pop();if(stop)return}};
    for(let d=0;d<max&&!stop&&max>20;d++)one(num(start.co,3),num(start.eo,2),slice(start.ep),d,-9);
    return{moves:best}}

  // ---- 初學者分層解法 ----
  // hold(up, front)：拿法。face[相對面] = 實際面；vec 把相對座標轉成實際座標；ix[相對貼紙] = 實際貼紙
  const near=v=>N.findIndex(n=>n.every((e,i)=>e===v[i]));
  const hold=(u,f)=>{
    const U=N[u],F=N[f],R=[U[1]*F[2]-U[2]*F[1],U[2]*F[0]-U[0]*F[2],U[0]*F[1]-U[1]*F[0]];
    const vec=v=>[0,1,2].map(i=>R[i]*v[0]+U[i]*v[1]+F[i]*v[2]+0),face=N.map(n=>near(vec(n)));
    return{u,f,vec,face,ix:pos.map((p,i)=>key[K(vec(p),vec(N[i/9|0]))])}};
  const HOLD={2:hold(3,2),1:hold(3,1),5:hold(3,5),4:hold(3,4)};
  const REL='URFDLB',CNAME='白紅綠黃橘藍';
  const read=t=>t.split(' ').filter(Boolean).map(x=>REL.indexOf(x[0])*3+(x[1]==='2'?1:x[1]==="'"?2:0));
  const STAGES=[
    ['小白花','把四個白色邊塊轉到黃色中心的四周，排成一朵花。這步先不管側面顏色。'],
    ['白色十字','讓每片白花瓣的側面顏色對上同色中心，再轉半圈送到底下。'],
    ['第一層角塊','把四個帶白色的角塊放進底層，第一層就完成了。'],
    ['第二層邊塊','把沒有黃色的邊塊放進中間層。完成後下面兩層都不用再管。'],
    ['黃色十字','用同一組公式，讓頂面出現黃色十字。側面顏色先不用管。'],
    ['頂面全黃','用同一組公式，把頂面四個角也轉成黃色。'],
    ['頂層角塊歸位','頂面維持黃色，把四個角塊換到正確位置。'],
    ['頂層邊塊歸位','最後換好頂層的邊塊，整顆就完成了。']];
  // 回傳 [{m, r, h, st, note, piece, c}]；m=-1 代表換個方向拿
  function learnWhite(s){
    const out=[];let cur=2,st=0,c=0;
    const cel=(f,i)=>s[HOLD[f].ix[i]];           // 以 f 朝自己時，相對貼紙 i 的顏色
    const doIt=(f,ms,note,piece)=>{
      c++;
      if(f!==cur){out.push({m:-1,r:-1,h:f,st,note,piece,c});cur=f}
      for(const r of ms){const m=HOLD[f].face[r/3|0]*3+r%3;s=turn(s,m);out.push({m,r,h:f,st,note,piece,c})}};
    const top=k=>k?[k-1]:[];                       // 頂層順時針轉 k 個 90 度
    const SIDE=[2,1,5,4],who=p=>p.map(x=>CNAME[x]).join('');
    const same=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
    const E=l=>l.every(i=>s[i]===solved[i]);
    let guard=0;const tick=()=>{if(++guard>60)throw Error('learn')};
    const cross=()=>EF.slice(0,4).every(E);

    if(!cross()){
      // 已到位的十字邊塊也算數，不必再拆出來。up 是頂面有白色的邊塊，home 是已在底下歸位的
      const up=x=>EF.filter(e=>[28,30,32,34].includes(e[0])&&x[e[0]]===0).map(e=>x[e[1]]),home=x=>EF.slice(0,4).filter(e=>e.every(i=>x[i]===solved[i])).map(e=>x[e[1]]);
      const petals=x=>up(x).length+home(x).length;
      while(petals(s)<4){tick();
        const n=petals(s);let path=null;
        const dfs=(x,left,l,p)=>{if(!left){if(petals(x)>n){path=p;return true}return false}
          for(let m=0;m<18;m++){const f=m/3|0;if(f===l||f+3===l)continue;if(dfs(turn(x,m),left-1,f,[...p,m]))return true}return false};
        for(let d=1;!path;d++)dfs(s,d,-9,[]);
        // 選一個不必轉到後面的拿法，優先不換手
        const back=f=>path.filter(m=>(m/3|0)===HOLD[f].face[5]).length*2+(f!==cur);
        const f=SIDE.slice().sort((a,b)=>back(a)-back(b))[0];
        let x=s;path.forEach(m=>x=turn(x,m));
        const was=[...up(s),...home(s)],add=[...up(x),...home(x)].find(v=>!was.includes(v)),low=home(x).includes(add);
        doIt(f,path.map(m=>HOLD[f].face.indexOf(m/3|0)*3+m%3),low?`白${CNAME[add]}邊塊（有標記的那塊）剛好可以直接放進底層，和${CNAME[add]}色中心對齊。`:`把白${CNAME[add]}邊塊（有標記的那塊）轉到黃色中心旁邊，白色朝上。`,[0,add]);
      }
      st=1;
      while(!cross()){tick();
        let b=null;
        for(const f of SIDE)for(let k=0;k<4;k++){let x=s;if(k)x=turn(x,9+k-1);const H=HOLD[f].ix;if(x[H[7]]===0&&x[H[19]]===f){const cost=Math.min(k,4-k)*2+(f!==cur);if(!b||cost<b.cost)b={f,k,cost}}}
        doIt(b.f,[...top(b.k),7],`${b.k?'先轉頂層，':''}讓白${CNAME[b.f]}邊塊的側面對上${CNAME[b.f]}色中心，再把前面轉半圈，白色就到底下了。`,[0,b.f]);
      }
    }
    st=2;
    while(!CF.slice(0,4).every(E)){tick();
      let b=null;
      for(const f of SIDE){const H=HOLD[f],r=H.face[1];
        for(let k=0;k<4;k++){let x=s;if(k)x=turn(x,9+k-1);
          const v=[8,9,20].map(i=>x[H.ix[i]]);if(!same([0,f,r],v))continue;
          const w=v.indexOf(0),cost=Math.min(k,4-k)*2+(f!==cur)+(w?0:6);if(!b||cost<b.cost)b={f,r,k,w,cost}}}
      if(b){const p=[0,b.f,b.r];
        const [t,a]=[['白色朝上：先用前四步把白色轉到側面，再放進去。',"R U2 R' U' R U R'"],['白色朝右：右排往上、頂層帶走、右排回來。',"R U R'"],['白色朝自己：前面讓開、頂層帶走、前面回來。',"F' U' F"]][b.w];
        doIt(b.f,[...top(b.k),...read(a)],`${b.k?'先轉頂層，':''}讓${who(p)}角塊停在右前上方，它的位置就在正下方。${t}`,p);
      }else{const f=SIDE.find(f=>![29,26,15].every(i=>s[HOLD[f].ix[i]]===solved[HOLD[f].ix[i]])&&[29,26,15].some(i=>s[HOLD[f].ix[i]]===0));
        doIt(f,read("R U R'"),'這個白色角塊卡在底層但位置或方向不對，先把它請到頂層。',[29,26,15].map(i=>s[HOLD[f].ix[i]]));}
    }
    st=3;
    const RI="U R U' R' U' F' U F",LE="U' L' U L U F U' F'";
    while(!EF.slice(8).every(E)){tick();
      let b=null;
      for(const f of SIDE)for(let k=0;k<4;k++){let x=s;if(k)x=turn(x,9+k-1);const H=HOLD[f],o=x[H.ix[7]];
        if(x[H.ix[19]]!==f||o===3)continue;const cost=Math.min(k,4-k)*2+(f!==cur);if(!b||cost<b.cost)b={f,k,o,right:o===H.face[1],cost}}
      if(b)doIt(b.f,[...top(b.k),...read(b.right?RI:LE)],`${b.k?'先轉頂層，':''}讓${CNAME[b.f]}${CNAME[b.o]}邊塊對上${CNAME[b.f]}色中心。它要去${b.right?'右':'左'}邊，用「往${b.right?'右':'左'}放」的公式。`,[b.f,b.o]);
      else{const f=SIDE.find(f=>{const v=[23,12].map(i=>s[HOLD[f].ix[i]]);return!v.includes(3)&&v[0]!==f||!v.includes(3)&&v[1]!==HOLD[f].face[1]});
        doIt(f,read(RI),'這個邊塊卡在中間層但沒放對，先用同一組公式把它換到頂層。',[23,12].map(i=>s[HOLD[f].ix[i]]));}
    }
    st=4;
    const Y=(f,...l)=>l.every(i=>cel(f,i)===3),pick=t=>[cur,...SIDE].find(t);
    while(!Y(2,1,3,5,7)){tick();
      const line=pick(f=>Y(f,3,5)),ell=pick(f=>Y(f,1,3));
      doIt(line||ell||cur,read("F R U R' U' F'"),line?'頂面黃色排成一直線：讓它橫著擺，做一次公式。':ell?'頂面黃色是 L 形：讓兩段指向後面和左邊，做一次公式。':'頂面只有中心是黃色：直接做一次公式，讓黃色多出來。');
    }
    st=5;
    while(!Y(2,0,2,6,8)){tick();
      const n=[0,2,6,8].filter(i=>cel(2,i)===3).length;
      const f=pick(f=>n===1?Y(f,6):n===0?Y(f,38):Y(f,18));
      doIt(f,read("R U R' U R U2 R'"),n===1?'頂面有一個黃色角：讓它在左前方，做一次公式。':n===0?'四個角都不是黃色：讓左前角的黃色朝左，做一次公式。':'頂面有兩個黃色角：讓左前角的黃色朝自己，做一次公式。');
    }
    st=6;
    const pair=f=>cel(f,45)===cel(f,47);
    while(!SIDE.every(pair)){tick();
      const f=pick(pair);
      doIt(f||cur,read("R' F R' B2 R F' R' B2 R2"),f?'找到同一側兩個角顏色相同的那一面，讓它在後面，做一次公式。':'四側都沒有相同顏色的兩個角：直接做一次公式，就會出現一組。');
    }
    let k=0;for(let x=s;x[HOLD[2].ix[18]]!==2;x=turn(x,9))k++;
    if(k)doIt(cur,top(k),'轉頂層，讓角塊的顏色對上側面的中心。');
    st=7;
    while(!s.every((v,i)=>v===solved[i])){tick();
      const f=pick(f=>cel(f,46)===HOLD[f].face[5]);
      const go=t=>read(`F2 ${t} L R' F2 L' R ${t} F2`);
      if(!f)doIt(cur,go('U'),'四個邊塊都還沒到位：先做一次公式，就會有一面完成。');
      else{const left=cel(f,19)===HOLD[f].face[4];doIt(f,go(left?'U':"U'"),`已完成的那一面放後面。前面的邊塊要去${left?'左':'右'}邊，所以公式裡的頂層都往${left?'左':'右'}轉。`)}
    }
    return out;
  }
  // 任選一色當底：把整顆轉成「白底」來解，再把面、顏色和說明換回來。front 是一開始朝自己的顏色
  const swapNames=(t,M)=>t.replace(/[白紅綠黃橘藍]/g,c=>CNAME[M[CNAME.indexOf(c)]]);
  function learn(s,base=0,front=2){
    const H=hold(base,front),M=H.face;
    return learnWhite(H.ix.map(i=>M.indexOf(s[i]))).map(x=>({...x,m:x.m<0?-1:M[x.m/3|0]*3+x.m%3,h:M[x.h],note:swapNames(x.note,M),piece:x.piece&&x.piece.map(c=>M[c])}))}
  const stages=(base,front)=>{const M=hold(base,front).face;return STAGES.map(a=>a.map(t=>swapNames(t,M)))};
  // 中間層繞 N[w] 逆時針轉 90 度 = 兩側外層一起反轉，再把整顆換個方向看
  const slice2=w=>[w*3,(w+3)%6*3+2];
  const sliceHold=(H,w)=>hold(near(cw(N[H.u],N[w])),near(cw(N[H.f],N[w])));
  // 標準代號的一個動作（含兩層 r、中間層 M、整顆 x）-> {f 轉動軸的面, ls 哪幾片, n 順時針幾個 90 度, q 貼紙對應}
  const AXES={U:[0,[1]],R:[1,[1]],F:[2,[1]],D:[3,[1]],L:[4,[1]],B:[5,[1]],u:[0,[1,0]],r:[1,[1,0]],f:[2,[1,0]],d:[3,[1,0]],l:[4,[1,0]],b:[5,[1,0]],M:[4,[0]],E:[3,[0]],S:[2,[0]],x:[1,[1,0,-1]],y:[0,[1,0,-1]],z:[2,[1,0,-1]]};
  function token(t){
    const [f,ls]=AXES[t[0]],n=t[1]==='2'?2:t[1]==="'"?3:1,one=pos.map((_,i)=>i);let q=one.slice();
    pos.forEach((p,i)=>{if(ls.includes(dot(p,N[f])))one[key[K(cw(p,N[f]),cw(N[i/9|0],N[f]))]]=i});
    for(let i=0;i<n;i++)q=one.map(j=>q[j]);
    return{f,ls,n,q}}
  const tokens=a=>a.split(' ').map(token);
  // 公式能解開的狀態：從完成的樣子倒著做回去
  const before=a=>tokens(a).reverse().reduce((s,{q})=>{const o=[];q.forEach((j,i)=>o[j]=s[i]);return o},pos.map((_,i)=>i));
  // 某個顏色組合的方塊目前在哪些貼紙上
  const find=(s,p)=>p?[...CF,...EF].find(l=>l.length===p.length&&l.every(i=>p.includes(s[i])))||[]:[];

  // ---- 檢查點 ----
  // 從第 a 步到第 k 步之間，新手常犯的一個錯會變成什麼樣子：漏轉、轉反、轉成半圈、轉到對面那層、忘了換方向拿
  function slips(s0,plan,a,k,up,front){
    const seq=(s,ms)=>ms.reduce(turn,s),out=[],real=plan.slice(a,k),mv=real.filter(x=>x.m>=0).map(x=>x.m);
    let s=s0;mv.forEach((m,i)=>{const f=m/3|0,t=m%3,rest=mv.slice(i+1);
      const w=[null,...[0,1,2].filter(q=>q!==t).map(q=>f*3+q),(f+3)%6*3+t];
      for(const q of w)out.push(seq(q===null?s:turn(s,q),rest));
      s=turn(s,m)});
    let was=a?plan[a-1].h:front;
    real.forEach((x,i)=>{if(x.m<0){const old=hold(up,was),ms=[];let on=true;real.forEach((y,j)=>{if(j>i&&y.m<0)on=false;if(y.m>=0)ms.push(j>i&&on?old.face[y.r/3|0]*3+y.r%3:y.m)});out.push(seq(s0,ms));was=x.h}});
    const end=seq(s0,mv).join();return out.filter(x=>x.join()!==end)}
  // 選出要拍的面：把上面的錯全部抓出來所需的最少面數（至少兩面），優先選正面、右面、頂面
  function checkFaces(end,errs,H){
    const F=[2,0,1,4,5].map(e=>H.face[e]),miss=fs=>errs.filter(s=>fs.every(f=>{for(let i=f*9;i<f*9+9;i++)if(s[i]!==end[i])return false;return true})).length;
    let sets=[];for(let b=1;b<32;b++)sets.push(F.filter((_,i)=>b>>i&1));
    sets=sets.filter(x=>x.length>1).sort((a,b)=>a.length-b.length||a.reduce((s,f)=>s+F.indexOf(f),0)-b.reduce((s,f)=>s+F.indexOf(f),0));
    return sets.find(x=>!miss(x))||F}
  return{N,pos,P,turn,solved,parse,init,solve,dot,hold,HOLD,learn,find,stages,slice2,sliceHold,token,tokens,before,slips,checkFaces};
}
function eyeCore(C){
  const BASE=[[215,215,210],[180,35,40],[20,145,75],[225,205,40],[235,105,35],[20,75,170]];
  // 先把亮度拉齊再轉 Lab，陰影和曝光的影響就小很多
  const lab=c=>{
    const mx=Math.max(...c,1),lin=c.map(v=>{v=v/mx*.86;return v>.04045?((v+.055)/1.055)**2.4:v/12.92});
    const f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;
    const x=f((.4124*lin[0]+.3576*lin[1]+.1805*lin[2])/.9505),y=f(.2126*lin[0]+.7152*lin[1]+.0722*lin[2]),z=f((.0193*lin[0]+.1192*lin[1]+.9505*lin[2])/1.089);
    return[(116*y-16)*.5,500*(x-y),200*(y-z),mx/255*12]};
  const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  const base=BASE.map(lab);
  // 以拍到的中心格當標準色；和預期差太遠時（反光、商標）改用預設值
  const refs=raw=>base.map((b,f)=>{const c=raw[f*9+4];if(!c)return b;const l=lab(c);return dist(l,b)<48?l.map((v,i)=>v*.75+b[i]*.25):b});
  const nearest=(c,R)=>{const l=lab(c),d=R.map(r=>dist(l,r)),o=[0,1,2,3,4,5].sort((a,b)=>d[a]-d[b]);return{c:o[0],sure:d[o[0]]<d[o[1]]*.72}};
  // 指派問題（匈牙利法）：每列配一欄，總距離最小
  function assign(a){
    const n=a.length,u=Array(n+1).fill(0),v=Array(n+1).fill(0),p=Array(n+1).fill(0),way=Array(n+1).fill(0);
    for(let i=1;i<=n;i++){p[0]=i;let j0=0;const mn=Array(n+1).fill(Infinity),used=Array(n+1).fill(false);
      do{used[j0]=true;const i0=p[j0];let d=Infinity,j1=0;
        for(let j=1;j<=n;j++)if(!used[j]){const c=a[i0-1][j-1]-u[i0]-v[j];if(c<mn[j]){mn[j]=c;way[j]=j0}if(mn[j]<d){d=mn[j];j1=j}}
        for(let j=0;j<=n;j++)if(used[j]){u[p[j]]+=d;v[j]-=d}else mn[j]-=d;
        j0=j1}while(p[j0]);
      do{const j1=way[j0];p[j0]=p[j1];j0=j1}while(j0)}
    const r=[];for(let j=1;j<=n;j++)r[p[j]-1]=j-1;return r}
  const spin=(a,f,k)=>{const o=a.slice();for(let i=0;i<9;i++){let r=i/3|0,c=i%3;for(let t=0;t<k;t++)[r,c]=[2-c,r];o[f*9+i]=a[f*9+r*3+c]}return o};
  // 回傳 {st, raw, q:沒把握的格子, turned:自動轉正幾面}
  function guess(raw,st){
    st=st.slice();let R=refs(raw),q=[];
    const cells=raw.map((c,i)=>i).filter(i=>raw[i]&&i%9!==4);
    for(const i of cells){const g=nearest(raw[i],R);st[i]=g.c;if(!g.sure)q.push(i)}
    if(st.includes(-1))return{st,raw,q,turned:0};
    // 六面都有了：每種顏色剛好 9 格，用這個條件重新分配
    const slots=[];for(let c=0;c<6;c++){let n=9-st.filter((v,i)=>v===c&&(!raw[i]||i%9===4)).length;while(n-->0)slots.push(c)}
    let L=cells.map(i=>lab(raw[i])),cost=null;
    if(slots.length===cells.length)for(let t=0;t<4;t++){
      cost=L.map(l=>R.map(r=>dist(l,r)));
      const a=assign(cost.map(d=>slots.map(c=>d[c]**2)));cells.forEach((i,k)=>st[i]=slots[a[k]]);
      R=R.map((r,c)=>{const g=L.filter((_,k)=>st[cells[k]]===c);return g.length<3?r:r.map((v,i)=>(v*2+g.reduce((s,l)=>s+l[i],0))/(g.length+2))})}
    q=[];cells.forEach((i,k)=>{const d=R.map(r=>dist(L[k],r)),m=Math.min(...d.filter((_,c)=>c!==st[i]));if(d[st[i]]>m*.72)q.push(i)});
    if(!C.parse(st).err)return{st,raw,q,turned:0};
    // 有些面可能拍歪了 90 或 180 度：找出唯一說得通的轉法
    const faces=[0,1,2,3,4,5].filter(f=>[0,1,2,3,5,6,7,8].every(k=>raw[f*9+k])),hit=new Map();
    const tryTurn=(k,s,ks,n)=>{if(k===faces.length){if(n&&!C.parse(s).err){const key=s.join(),h=hit.get(key);if(!h||n<h.n)hit.set(key,{s,ks,n})}return}
      for(let t=0;t<4;t++)tryTurn(k+1,t?spin(s,faces[k],t):s,[...ks,t],n+(t>0))};
    const one=s=>{const h=[...hit.values()].sort((a,b)=>a.n-b.n);return h.length&&(h.length===1||h[0].n<h[1].n)?h[0]:null};
    tryTurn(0,st,[],0);
    let h=one();
    if(h){let r=raw,z=st.map((_,i)=>q.includes(i));h.ks.forEach((t,k)=>{if(t){r=spin(r,faces[k],t);z=spin(z,faces[k],t)}});return{st:h.s,raw:r,q:z.flatMap((v,i)=>v?[i]:[]),turned:h.n}}
    // 或者有兩格顏色認反了：從最可疑的開始換，換到說得通為止
    if(cost){
      const D=L.map(l=>R.map(r=>dist(l,r))),sw=[];
      cells.forEach((i,a)=>cells.forEach((j,b)=>{if(b>a&&st[i]!==st[j]){const e=D[a][st[j]]+D[b][st[i]]-D[a][st[i]]-D[b][st[j]];if(e<26)sw.push([e,i,j])}}));
      for(const [,i,j] of sw.sort((a,b)=>a[0]-b[0])){const s=st.slice();s[i]=st[j];s[j]=st[i];if(!C.parse(s).err)return{st:s,raw,q:[...new Set([...q,i,j])],turned:0}}}
    return{st,raw,q,turned:0}}
  // 在縮小的照片裡找 3x3 方格。回傳 {x,y,size}（像素）；找不到回傳 null
  function locate(d,w,h){
    const W=w+1,I=[0,1,2].map(()=>new Float64Array(W*(h+1))),Q=[0,1,2].map(()=>new Float64Array(W*(h+1)));
    for(let c=0;c<3;c++)for(let y=0;y<h;y++){let s=0,t=0;for(let x=0;x<w;x++){const v=d[(y*w+x)*4+c];s+=v;t+=v*v;I[c][(y+1)*W+x+1]=I[c][y*W+x+1]+s;Q[c][(y+1)*W+x+1]=Q[c][y*W+x+1]+t}}
    const dev=(x,y,a,b)=>{const x0=Math.max(0,Math.round(x-a)),x1=Math.min(w,Math.round(x+a)+1),y0=Math.max(0,Math.round(y-b)),y1=Math.min(h,Math.round(y+b)+1),n=(x1-x0)*(y1-y0);if(n<=0)return 0;
      let v=0;const g=T=>T[y1*W+x1]-T[y0*W+x1]-T[y1*W+x0]+T[y0*W+x0];for(let c=0;c<3;c++){const m=g(I[c])/n;v+=g(Q[c])/n-m*m}return Math.sqrt(Math.max(0,v))};
    const score=(x,y,s)=>{const u=s/3;let e=0,q=0;
      for(let i=0;i<=3;i++)for(let k=0;k<3;k++){const a=x-s/2+u*i,b=y-s/2+u*(k+.5);e+=Math.min(60,dev(a,b,u*.13,u*.22))+Math.min(60,dev(x-s/2+u*(k+.5),y-s/2+u*i,u*.22,u*.13))}
      for(let i=0;i<9;i++)q+=Math.min(60,dev(x+(i%3-1)*u,y+((i/3|0)-1)*u,u*.27,u*.27));
      return e/24-q/9*1.6-Math.hypot(x-w/2,y-h/2)/w*6};
    const m=Math.min(w,h);let best={v:-1e9};
    const test=(x,y,s)=>{if(x-s/2<-2||y-s/2<-2||x+s/2>w+2||y+s/2>h+2)return;const v=score(x,y,s);if(v>best.v)best={v,x,y,size:s}};
    for(let s=m*.3;s<=m;s*=1.07){const p=Math.max(2,s*.04);for(let y=s/2;y<=h-s/2+1;y+=p)for(let x=s/2;x<=w-s/2+1;x+=p)test(x,y,s)}
    for(const p of[2,1,.5]){const b=best;for(let a=-2;a<=2;a++)for(let c=-2;c<=2;c++)for(let e=-2;e<=2;e++)test(b.x+a*p,b.y+c*p,b.size+e*p*2)}
    return best.v>9?best:null}
  // 檢查點用：以先前認過的格子當標準色，face 是這張照片的中心
  function learned(raw,st,face,mid){
    const R=base.map((b,c)=>{const g=raw.flatMap((v,i)=>v&&st[i]===c?[lab(v)]:[]);return g.length<4?b:b.map((_,i)=>g.reduce((s,l)=>s+l[i],0)/g.length)});
    if(mid){const l=lab(mid);if(dist(l,R[face])<48)R[face]=R[face].map((v,i)=>(v+l[i])/2)}
    return R}
  // 每格和預期比對：0 相同、1 看不清楚、2 不同
  const compare=(got,want,R)=>got.map((c,i)=>{if(i===4)return 0;const l=lab(c),d=R.map(r=>dist(l,r)),m=Math.min(...d.filter((_,k)=>k!==want[i]));const near=d.indexOf(Math.min(...d)),warm=[1,4].includes(want[i])&&[1,4].includes(near);return d[want[i]]<m*.8?0:warm||d[want[i]]<m*1.3+2?1:2});   // 紅和橘在暖光下很像，只提醒核對，不直接判錯
  return{BASE,guess,locate,nearest,refs,spin,learned,compare}}
