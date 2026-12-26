// 用鏡頭（或相簿、相機）拍六面。判斷顏色和拼成方塊用 ../easy/core.js、../easy/kid.js。
// el：{vid, marks, dots, shot, redo, file, album, pick, alt（鏡頭不能用時顯示）, why, retry}；say(標題, 說明)；done(拼好的結果)
function scanner(el,{Eye,K,HEX,say,done}){
  const SEE=300,LOW=90,MW=480,GUIDE={x:.5,y:.5,size:.66},make=n=>{const c=document.createElement('canvas');c.width=c.height=n;return c.getContext('2d',{willReadFrequently:true})};
  const sx=make(SEE),lx=make(LOW),mx=el.marks.getContext('2d'),REF=Eye.refs(Array(54).fill(null));
  const NEXT=['從任何一面開始','整顆往左轉，拍下一面','再往左轉，拍下一面','再往左轉，拍下一面','把上面翻到前面來','同方向翻兩次，拍最後一面'];
  let shots=[],live=null,byPic=false,open=false,id=0;
  const ask=()=>say(`${shots.length+1}／6　${NEXT[shots.length]}`,byPic?'一次拍一面，拍正、拍近一點。':'方塊放進框裡拿穩，會自動拍。');
  function dots(){el.dots.innerHTML=[0,1,2,3,4,5].map(i=>`<li class="${i===shots.length?'cur':''}">${(shots[i]||Array(9).fill(null)).map(c=>`<i${c?` style="background:${HEX[Eye.nearest(c,REF).c]}"`:''}></i>`).join('')}</li>`).join('');el.redo.disabled=!shots.length}
  function peek(src,w,h){
    const m=Math.min(w,h),ox=(w-m)/2,oy=(h-m)/2;lx.drawImage(src,ox,oy,m,m,0,0,LOW,LOW);
    const b=Eye.locate(lx.getImageData(0,0,LOW,LOW).data,LOW,LOW),found=!!b&&b.size>LOW*.34,box=found?{x:b.x/LOW,y:b.y/LOW,size:b.size/LOW}:GUIDE;
    sx.fillStyle='#000';sx.fillRect(0,0,SEE,SEE);sx.drawImage(src,ox+(box.x-box.size/2)*m,oy+(box.y-box.size/2)*m,box.size*m,box.size*m,0,0,SEE,SEE);
    const d=sx.getImageData(0,0,SEE,SEE).data,rgb=[];let rough=0;
    for(let i=0;i<9;i++){const ch=[[],[],[]];for(let y=-24;y<=24;y+=3)for(let x=-24;x<=24;x+=3){const p=(((i/3|0)*100+50+y)*SEE+i%3*100+50+x)*4;ch.forEach((a,c)=>a.push(d[p+c]))}
      ch.forEach(a=>{a.sort((p,q)=>p-q);if(i!==4)rough=Math.max(rough,a[a.length*.85|0]-a[a.length*.15|0])});rgb.push(ch.map(a=>a[a.length>>1]))}
    return{found,grid:found&&K.seams(d)>8,box,rgb,rough,dark:rgb.every(c=>Math.max(...c)<=45),cls:rgb.map(c=>Eye.nearest(c,REF).c)}}
  function mark(r){
    mx.clearRect(0,0,MW,MW);const {x,y,size}=r.box,u=size*MW/3,X=(x-size/2)*MW,Y=(y-size/2)*MW;
    mx.lineWidth=6;mx.strokeStyle=r.found?'#ffd500':'#fff';mx.setLineDash(r.found?[]:[18,14]);mx.strokeRect(X,Y,size*MW,size*MW);mx.setLineDash([]);
    if(r.found)r.cls.forEach((c,i)=>{mx.fillStyle=HEX[c];mx.strokeStyle='#14120b';mx.lineWidth=5;mx.beginPath();mx.arc(X+u*(i%3+.5),Y+u*((i/3|0)+.5),u*.18,0,7);mx.fill();mx.stroke()})}
  const seen=rgb=>shots.some(s=>K.same(s,rgb));
  function take(rgb){
    shots.push(rgb);navigator.vibrate?.(40);el.marks.animate?.([{background:'#fff'},{background:'transparent'}],350);dots();if(live)Object.assign(live,{same:0,key:'',rest:Date.now()+1500});
    if(shots.length<6){ask();return}
    const got=shots;close();say('六面都拍好了','正在拼起來。');setTimeout(()=>done(K.join(got)),50)}
  function tick(){
    const v=el.vid;if(!live||document.hidden||!v.videoWidth||Date.now()<live.rest)return;
    const r=peek(v,v.videoWidth,v.videoHeight);mark(r);const good=r.grid&&r.rough<44&&r.rgb.every(c=>Math.max(...c)>45),old=good&&seen(r.rgb),key=r.cls.join();
    live.same=good&&!old&&key===live.key?live.same+1:0;live.key=key;if(old&&++live.old===10)say(`${shots.length+1}／6　這一面拍過了`,NEXT[shots.length]+'。');if(!old&&live.old){live.old=0;ask()}
    if(live.same>=3)take(r.rgb)}
  function stop(){if(live){clearInterval(live.timer);live.stream.getTracks().forEach(t=>t.stop());live=null}el.vid.srcObject=null}
  // 鏡頭不能用：說明原因，改成一張一張拍、選照片或自己填
  const WHY={NotAllowedError:'鏡頭沒有開放。請到瀏覽器的網站設定允許相機；如果是在別的 App 裡打開，改用 Safari 或 Chrome。',NotFoundError:'這台裝置找不到鏡頭。',NotReadableError:'鏡頭正被別的 App 使用，關掉它再試一次。',Slow:'鏡頭一直沒有回應。',None:'這裡不能開鏡頭，改用 Safari 或 Chrome 打開就可以。'};
  function noCam(name){id++;stop();byPic=true;el.shot.textContent='打開相機';el.why.textContent=(WHY[name]||'鏡頭打不開。')+'也可以用下面的方法。';el.alt.hidden=false;mark({found:false,box:GUIDE});ask()}
  async function camera(){
    const me=++id;el.alt.hidden=true;setTimeout(()=>{if(me===id&&open&&!live)noCam('Slow')},12000);try{
      if(!navigator.mediaDevices?.getUserMedia)throw{name:'None'};
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1280},height:{ideal:960}},audio:false});
      if(me!==id||!open){stream.getTracks().forEach(t=>t.stop());return}
      stop();el.vid.srcObject=stream;live={stream,same:0,key:'',old:0,rest:0,timer:0};await el.vid.play();if(!live)return;live.timer=setInterval(tick,150);byPic=false;el.shot.textContent='拍這面'
    }catch(e){if(me===id&&open)noCam(e?.name);return}
    ask()}
  function start(){shots=[];open=true;byPic=false;dots();mx.clearRect(0,0,MW,MW);say('正在打開鏡頭','請按「允許」。');camera()}
  function close(){open=false;id++;stop()}
  el.shot.onclick=()=>{
    if(byPic){el.file.value='';el.file.click();return}
    const v=el.vid;if(!live||!v.videoWidth)return;const r=peek(v,v.videoWidth,v.videoHeight);if(r.dark)say(`${shots.length+1}／6　畫面太暗了`,'把方塊放進框裡，到亮一點的地方再拍。');else if(seen(r.rgb))say(`${shots.length+1}／6　這一面拍過了`,NEXT[shots.length]+'。');else take(r.rgb)};
  el.redo.onclick=()=>{if(!shots.length||!open)return;shots.pop();dots();ask();if(live)live.rest=Date.now()+1200};
  el.retry.onclick=()=>{if(!open)return;byPic=false;say('正在打開鏡頭','請按「允許」。');camera()};
  el.pick.onclick=()=>{el.album.value='';el.album.click()};
  el.file.onchange=el.album.onchange=async e=>{
    const f=e.target.files[0];if(!f||!open)return;const url=URL.createObjectURL(f);
    try{const m=new Image();m.src=url;await m.decode();const w=m.naturalWidth,h=m.naturalHeight,q=Math.min(w,h),r=peek(m,w,h);
      mark(r);mx.globalCompositeOperation='destination-over';mx.drawImage(m,(w-q)/2,(h-q)/2,q,q,0,0,MW,MW);mx.globalCompositeOperation='source-over';
      if(!r.found||r.dark)say(`${shots.length+1}／6　找不到九宮格`,'拍正、拍近一點，再試一次。');else if(seen(r.rgb))say(`${shots.length+1}／6　這一面拍過了`,'換下一面再拍。');else take(r.rgb)
    }catch{say(`${shots.length+1}／6　這張打不開`,'再拍一次。')}
    URL.revokeObjectURL(url)};
  document.addEventListener('visibilitychange',()=>{if(!open)return;if(document.hidden){id++;stop()}else if(!byPic)camera()});
  return{start,close}}
