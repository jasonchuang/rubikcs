// 連接 GoCube。iPhone App 用原生藍牙（ios/RubikApp/GoCubeLink.swift），電腦和 Android 的 Chrome 用網頁藍牙。
// iPhone 的 Safari 兩者都沒有，can 會是 false。
// 訊息格式：2A 長度 種類 內容 檢查碼 0D 0A。參考 https://github.com/oddpetersson/gocube-protocol
function goCore(){
  const COLOR=[5,2,0,3,1,4];                      // GoCube 的 藍綠白黃紅橘 -> 本程式的面編號
  const SIDE=[0,1,2,5,8,7,6,3],RING=[SIDE,SIDE,[6,3,0,1,2,5,8,7],[2,5,8,7,6,3,0,1],SIDE,SIDE];
  const ASK={battery:0x32,state:0x33,solved:0x35,quiet:0x37};
  function read(type,b){
    if(type===1){const moves=[];for(let i=0;i+1<b.length;i+=2)if(b[i]<12)moves.push(COLOR[b[i]>>1]*3+(b[i]&1?2:0));return{moves}}
    if(type===2&&b.length>=54){const state=Array(54).fill(-1);
      for(let g=0;g<6;g++){const f=COLOR[g]*9;state[f+4]=COLOR[b[g*9]];RING[g].forEach((k,i)=>state[f+k]=COLOR[b[g*9+1+i]])}
      return state.every(v=>v>=0)?{state}:null}
    if(type===5&&b.length)return{battery:b[0]};
    return null}
  function reader(){
    let buf=[];
    return bytes=>{
      buf.push(...bytes);const out=[];
      while(buf.length){
        if(buf[0]!==0x2A){buf.shift();continue}
        if(buf.length<2)break;
        const n=buf[1];if(n<4){buf.shift();continue}
        if(buf.length<n+2)break;
        const sum=buf.slice(0,n-1).reduce((a,v)=>a+v,0)&255;
        if(sum!==buf[n-1]||buf[n]!==13||buf[n+1]!==10){buf.shift();continue}
        const e=read(buf[2],buf.slice(3,n-1));if(e)out.push(e);buf=buf.slice(n+2)}
      return out}}
  return{ASK,reader}}
// say(文字)：連線狀況；turn(m)：轉了一下；ready(on)：讀到狀態或斷線
function goLink(C,{say,turn,ready}){
  const G=goCore(),native=window.webkit?.messageHandlers?.gocube,me={can:!!(native||navigator.bluetooth),on:false,busy:false,s:null,connect,off:()=>link?.close(),solved};
  let link=null,feed=null,timer=0,seq=0,asked=-1;
  const ask=()=>{asked=seq;link?.send([G.ASK.state])};
  const ev={
    connected(){feed=G.reader();say('連上了，正在讀取方塊…');link.send([G.ASK.quiet]);let n=0;const go=()=>{if(me.on||!link)return;if(n++>3){say('連上了，但讀不到方塊的狀態。請中斷後再試。');return}ask();timer=setTimeout(go,2000)};go()},
    data(b){for(const e of feed?.(b)||[]){
      if(e.moves&&me.on)for(const m of e.moves){me.s=C.turn(me.s,m);seq++;clearTimeout(timer);timer=setTimeout(ask,1500);turn(m)}
      else if(e.state){if(me.on&&asked!==seq)continue;if(C.parse(e.state).err){say('GoCube 回報的顏色對不起來。把方塊轉回完成的樣子，再按「方塊已還原」校正。');continue}clearTimeout(timer);me.s=e.state;if(!me.on){me.on=true;say('GoCube 已連線');ready(true)}}}},
    closed(why){clearTimeout(timer);me.on=me.busy=false;link=null;say({user:'',off:'請先打開藍牙，再連接一次。',denied:'還沒有允許使用藍牙。請到「設定」打開這個 App 的藍牙權限。',none:'找不到 GoCube。轉一下方塊讓它醒來，並關掉 GoCube 官方 App。',lost:'GoCube 斷線了。轉一下方塊讓它醒來，再連接一次。'}[why]??'連不上 GoCube，請再試一次。');ready(false)}};
  function solved(){seq++;me.on=false;link?.send([G.ASK.solved]);clearTimeout(timer);timer=setTimeout(ask,300)}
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
