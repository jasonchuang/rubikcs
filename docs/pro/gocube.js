// 連接 GoCube。iPhone App 用原生藍牙（ios/RubikApp/GoCubeLink.swift），電腦和 Android 的 Chrome 用網頁藍牙。
// iPhone 的 Safari 兩者都沒有，can 會是 false。
// 訊息格式：2A 長度 種類 內容 檢查碼 0D 0A。參考 https://github.com/oddpetersson/gocube-protocol
function goCore(){
  const COLOR=[5,2,0,3,1,4];                      // GoCube 的 藍綠白黃紅橘 -> 本程式的面編號
  const SIDE=[0,1,2,5,8,7,6,3],RING=[SIDE,SIDE,[6,3,0,1,2,5,8,7],[2,5,8,7,6,3,0,1],SIDE,SIDE];
  const ASK={battery:0x32,state:0x33,solved:0x35,quiet:0x37,tilt:0x38};
  function read(type,b){
    if(type===1){const moves=[];for(let i=0;i+1<b.length;i+=2)if(b[i]<12)moves.push(COLOR[b[i]>>1]*3+(b[i]&1?2:0));return{moves}}
    if(type===2&&b.length>=54){const state=Array(54).fill(-1);
      for(let g=0;g<6;g++){const f=COLOR[g]*9;state[f+4]=COLOR[b[g*9]];RING[g].forEach((k,i)=>state[f+k]=COLOR[b[g*9+1+i]])}
      return state.every(v=>v>=0)?{state}:null}
    // 整顆的拿法：四個整數，用 # 隔開（x#y#z#w）
    if(type===3){const pose=String.fromCharCode(...b).split('#').map(v=>parseInt(v,10));return pose.length===4&&pose.every(Number.isFinite)&&pose.some(v=>v)?{pose}:null}
    if(type===5&&b.length)return{battery:b[0]};
    return null}
  function reader(){
    let buf=[];
    return bytes=>{
      // 這一包本身就是完整的一則：前面沒收完的殘段不會再來了，丟掉重新開始
      const n=bytes.length;if(bytes[0]===0x2A&&bytes[1]===n-2&&bytes[n-2]===13&&bytes[n-1]===10)buf=[];
      buf.push(...bytes);const out=[];
      while(buf.length){
        if(buf[0]!==0x2A){buf.shift();continue}
        if(buf.length<2)break;
        const n=buf[1];if(n<4){buf.shift();continue}
        if(buf.length<n+2)break;
        if(buf[n]!==13||buf[n+1]!==10){buf.shift();continue}
        const e=read(buf[2],buf.slice(3,n-1));if(e)out.push(e);buf=buf.slice(n+2)}
      return out}}
  return{ASK,reader}}
// say(文字)：連線狀況；turn(m)：轉了一下；heard(m)：收到轉動，還沒讀到狀態時也會呼叫；sync(s,lost)：連線中讀到方塊實際的樣子，lost 是和累加的不同（漏了轉動）；ready(on)：讀到狀態或斷線；pose([x,y,z,w])：整顆的拿法，用 tilt(true) 打開才會送
function goLink(C,{say,turn,ready,heard,sync,pose}){
  const G=goCore(),native=window.webkit?.messageHandlers?.gocube,me={can:!!(native||navigator.bluetooth),on:false,watch:false,busy:false,s:null,connect,ask:()=>ask(),off:()=>link?.close(),solved,tilt};
  let link=null,feed=null,timer=0,seq=0,asked=-1,moved=false,seen=[],askT=0,tilted=false;
  // 拿法的訊號很密，只在需要時打開
  function tilt(on){on=!!(on&&link&&me.on);if(on===tilted)return;tilted=on;link?.send([on?G.ASK.tilt:G.ASK.quiet])}
  const ask=()=>{asked=seq;askT=Date.now();seen=me.s?[me.s.join()]:[];link?.send([G.ASK.state]);clearTimeout(timer);if(me.watch)timer=setTimeout(ask,1000)};   // 計時中每秒都問，最後一下剛好漏掉也抓得到
  // 還不知道方塊的樣子時，每兩秒問一次，最多四次。之後只要再轉一下就重新問
  function learn(wait=0){let n=0;const go=()=>{if(me.on||!link)return;if(n++>3){say(moved?'收到你在轉，但讀不到方塊的樣子。把方塊轉回完成的樣子，再按「方塊已還原，校正」就能用。':'連上了，但還沒收到方塊的訊號。轉一下方塊試試。');return}ask();timer=setTimeout(go,2000)};clearTimeout(timer);timer=setTimeout(go,wait)}
  const ev={
    connected(){feed=G.reader();tilted=false;moved=false;asked=seq;say('連上了，正在讀取方塊…');link.send([G.ASK.quiet]);learn()},
    data(b){for(const e of feed?.(b)||[]){
      if(e.moves)for(const m of e.moves){seq++;moved=true;heard?.(m);
        if(me.on){me.s=C.turn(me.s,m);seen.push(me.s.join());clearTimeout(timer);
          // 停手就問一次；一直在轉的話，大約每秒問一次，漏掉的轉動才能在途中補回來
          if(Date.now()-askT>900)ask();timer=setTimeout(ask,600);turn(m)}else{say('收到轉動了，正在讀取方塊的樣子…');learn(400)}}
      else if(e.pose){if(tilted)pose?.(e.pose)}
      else if(e.state){if(!me.on&&asked!==seq)continue;if(C.parse(e.state).err){if(!me.on)say('GoCube 回報的顏色對不起來。把方塊轉回完成的樣子，再按「方塊已還原」校正。');continue}
        // 問了之後又轉過：回報的樣子若是途中經過的，就沒有漏；不是的話，以方塊回報的為準，馬上再對一次
        if(me.on&&asked!==seq){if(seen.includes(e.state.join()))continue;clearTimeout(timer);timer=setTimeout(ask,250)}else if(!me.watch)clearTimeout(timer);
        const lost=me.on&&me.s.join()!==e.state.join();me.s=e.state;if(!me.on){me.on=true;say('GoCube 已連線');ready(true)}else sync?.(me.s,lost)}}},
    closed(why){clearTimeout(timer);me.on=me.busy=me.watch=tilted=false;link=null;say({user:'',off:'請先打開藍牙，再連接一次。',denied:'還沒有允許使用藍牙。請到「設定」打開這個 App 的藍牙權限。',none:'找不到 GoCube。轉一下方塊讓它醒來，並關掉 GoCube 官方 App。',lost:'GoCube 斷線了。轉一下方塊讓它醒來，再連接一次。'}[why]??'連不上 GoCube，請再試一次。');ready(false)}};
  // 使用者說方塊是還原的：直接照這樣開始，讀不到狀態也能用
  function solved(){if(!link)return;link.send([G.ASK.solved]);seq++;me.s=C.solved.slice();me.on=true;say('GoCube 已連線');clearTimeout(timer);timer=setTimeout(ask,1500);ready(true)}
  async function web(){
    const id=n=>`6e40000${n}-b5a3-f393-e0a9-e50e24dcca9e`;let d,why='lost';
    try{d=await navigator.bluetooth.requestDevice({filters:[{namePrefix:'GoCube'},{namePrefix:'Rubik'}],optionalServices:[id(1)]})}catch(e){ev.closed(e.name==='NotFoundError'?'user':'');return}
    d.addEventListener('gattserverdisconnected',()=>ev.closed(why),{once:true});
    try{const v=await(await d.gatt.connect()).getPrimaryService(id(1)),rx=await v.getCharacteristic(id(2)),tx=await v.getCharacteristic(id(3));let q=Promise.resolve();
      link={send:b=>{q=q.then(()=>rx.writeValue(new Uint8Array(b))).catch(()=>{})},close:()=>{why='user';d.gatt.disconnect()}};
      tx.addEventListener('characteristicvaluechanged',e=>ev.data([...new Uint8Array(e.target.value.buffer,e.target.value.byteOffset,e.target.value.byteLength)]));await tx.startNotifications();ev.connected()
    }catch{if(d.gatt.connected){why='';d.gatt.disconnect()}else ev.closed('')}}
  if(native)window.goCube=(type,value)=>ev[type]?.(value);
  function connect(){if(link||me.busy)return;me.busy=true;say('正在找 GoCube。轉一下方塊讓它醒來，放在旁邊。');
    if(native){link={send:b=>native.postMessage({send:b}),close:()=>native.postMessage({cmd:'disconnect'})};native.postMessage({cmd:'connect'})}else web()}
  return me}
