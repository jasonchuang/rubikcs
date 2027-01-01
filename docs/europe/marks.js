/* 景點文字與 3D 模型。模型是示意，位置和占地照地圖資料。 */
const V3=THREE.Vector3;
class Kit{ /* 把很多簡單形狀併成一個網格 */
  constructor(){this.a={p:[],n:[],c:[]};this.g={p:[],n:[],c:[]};this.glow=false}
  add(geo,x,y,z,col,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){
    const m=new THREE.Matrix4().compose(new V3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),new V3(sx,sy,sz));
    const g=geo.index?geo.toNonIndexed():geo.clone();g.applyMatrix4(m);
    const t=this.glow?this.g:this.a,p=g.attributes.position.array,n=g.attributes.normal.array,c=new THREE.Color(col);
    for(let i=0;i<p.length;i++){t.p.push(p[i]);t.n.push(n[i])}for(let i=0;i<p.length/3;i++)t.c.push(c.r,c.g,c.b);return this}
  box(w,h,d,x,y,z,col,ry=0,rx=0,rz=0){return this.add(new THREE.BoxGeometry(w,h,d),x,y+h/2,z,col,rx,ry,rz)}
  cyl(rt,rb,h,x,y,z,col,seg=12,rx=0,rz=0,ry=0){return this.add(new THREE.CylinderGeometry(rt,rb,h,seg),x,y+h/2,z,col,rx,ry,rz)}
  sph(r,x,y,z,col,sx=1,sy=1,sz=1,seg=12){return this.add(new THREE.SphereGeometry(r,seg,Math.max(6,seg>>1)),x,y,z,col,0,0,0,sx,sy,sz)}
  dome(r,x,y,z,col,sy=1,seg=16){return this.add(new THREE.SphereGeometry(r,seg,8,0,Math.PI*2,0,Math.PI/2),x,y,z,col,0,0,0,1,sy,1)}
  onion(r,x,y,z,col){this.add(new THREE.LatheGeometry([[.55,0],[.95,.35],[1,.7],[.8,1.15],[.4,1.6],[.1,2.1],[0,2.5]].map(a=>new THREE.Vector2(a[0]*r,a[1]*r)),12),x,y,z,col);this.box(.16*r,1.5*r,.16*r,x,y+2.3*r,z,col);return this.box(.8*r,.16*r,.16*r,x,y+3.1*r,z,col)}
  /* 人字屋頂：屋脊沿 X */
  gable(w,h,d,x,y,z,col,ry=0,end){const a=w/2,b=d/2,v=(...q)=>q,T=[],t=(i,j,k)=>T.push(...i,...j,...k),L=v(-a,h,0),R=v(a,h,0),A=v(-a,0,b),B=v(a,0,b),C=v(a,0,-b),D=v(-a,0,-b);t(A,B,R);t(A,R,L);t(C,D,L);t(C,L,R);const mk=q=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(q,3));g.computeVertexNormals();return g};this.add(mk(T),x,y,z,col,0,ry);return this.add(mk([...B,...C,...R,...D,...A,...L]),x,y,z,end||col,0,ry)}
  grid(f,nu,nv,col){const P=[];for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=f(i/nu,j/nv),b=f((i+1)/nu,j/nv),c=f((i+1)/nu,(j+1)/nv),d=f(i/nu,(j+1)/nv);P.push(...a,...b,...c,...a,...c,...d)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.computeVertexNormals();return this.add(g,0,0,0,col)}
  cols(n,x0,x1,z,y,h,r,col,alongZ){for(let i=0;i<n;i++){const q=x0+(x1-x0)*i/(n-1);alongZ?this.cyl(r*.85,r,h,z,y,q,col,8):this.cyl(r*.85,r,h,q,y,z,col,8)}return this}
  static geo(t){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(t.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(t.n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(t.c,3));return g}
  mesh(M){const o=new THREE.Group(),add=m=>{m.renderOrder=20;o.add(m)};if(this.a.p.length){const m=new THREE.Mesh(Kit.geo(this.a),M.solid);m.castShadow=m.receiveShadow=true;add(m)}if(this.g.p.length)add(new THREE.Mesh(Kit.geo(this.g),M.glow));return o}
}
const signTex=(lines,bg,fg,w=512,h=128)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle=bg;x.fillRect(0,0,w,h);x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';const s=Math.min(h/lines.length*.72,w/Math.max(...lines.map(l=>l.length))*1.55);x.font=`800 ${s}px "Familjen Grotesk","Noto Sans TC",sans-serif`;lines.forEach((l,i)=>x.fillText(l,w/2,h*(i+.53)/lines.length,w*.94));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t};
const sign=(o,lines,bg,fg,w,h,x,y,z,ry=0)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:signTex(lines,bg,fg,512,Math.round(512*h/w)),side:2}));m.position.set(x,y,z);m.rotation.y=ry;m.renderOrder=20;o.add(m)};
const W='#f4f2ea',GR='#5d9a86',GD='#e2b23c',GT='#a79a90';

/* 每個地標：n 中文名、f 芬蘭文、d 一句介紹、h 拍照時對準的高度、r 可拍距離、k 是否列入集章 */
const INFO={
hel:{
cath:{n:'赫爾辛基大教堂',f:'Tuomiokirkko',d:'恩格爾（C. L. Engel）設計，1852 年啟用。白牆綠圓頂，前面就是大台階和議會廣場。',h:26,r:260,k:1},
usp:{n:'烏斯佩斯基大教堂',f:'Uspenskin katedraali',d:'1868 年完工的紅磚東正教堂，金色洋蔥頂，是西歐最大的東正教堂。',h:20,r:220,k:1},
mark:{n:'露天市集廣場',f:'Kauppatori',d:'港邊的橘色帳篷市集，賣莓果、鮭魚湯和紀念品。往芬蘭堡的渡輪也在這裡。',h:3,r:120,k:1},
haa:{n:'阿曼達女神像',f:'Havis Amanda',d:'市集旁的噴泉銅像。五一前夕，學生會替她戴上白色畢業帽。',h:4,r:70,k:1},
hall:{n:'老農貿市場',f:'Vanha kauppahalli',d:'港邊的紅磚室內市場，冷天來喝鮭魚湯的好地方。',h:6,r:110,k:1},
sky:{n:'SkyWheel 摩天輪',f:'SkyWheel Helsinki',d:'港邊的摩天輪，其中一個車廂是可以邊蒸邊看海的桑拿。',h:20,r:260,k:1},
stat:{n:'中央車站',f:'Rautatieasema',d:'薩里寧（Eliel Saarinen）設計，1919 年啟用。門口四個石巨人手捧圓燈。',h:14,r:200,k:1},
oodi:{n:'Oodi 中央圖書館',f:'Keskustakirjasto Oodi',d:'2018 年開幕，正對國會大廈。波浪屋頂和木頭外牆，任何人都能免費進去坐。',h:9,r:220,k:1},
parl:{n:'國會大廈',f:'Eduskuntatalo',d:'J. S. Sirén 設計，外牆是紅色 Kalvola 花崗岩，正面一整排大石柱。',h:13,r:200,k:1},
kamp:{n:'康比靜默禮拜堂',f:'Kampin kappeli',d:'2012 年完成的木造橢圓屋，在最熱鬧的廣場邊讓人安靜一下。',h:6,r:90,k:1},
temp:{n:'岩石教堂',f:'Temppeliaukion kirkko',d:'1969 年直接在花崗岩裡挖出來的教堂，頂上是銅圓頂和 180 扇天窗。',h:5,r:110,k:1},
sibe:{n:'西貝流士紀念碑',f:'Sibelius-monumentti',d:'1967 年揭幕，600 多根鋼管焊成一片波浪，紀念作曲家西貝流士。',h:5,r:80,k:1},
stad:{n:'奧林匹克體育場',f:'Olympiastadion',d:'1952 年夏季奧運主場館。白色高塔約 72 公尺，可以上去看全市。',h:36,r:420,k:1},
kall:{n:'卡利歐教堂',f:'Kallion kirkko',d:'Lars Sonck 設計，1912 年完工。花崗岩高塔站在山坡頂，鐘聲是西貝流士寫的曲子。',h:30,r:300,k:1},
suom:{n:'芬蘭堡',f:'Suomenlinna',d:'海上的要塞群島，世界遺產。從市集廣場搭渡輪來。島上教堂的塔頂同時是燈塔。',h:12,r:260,k:1},
finl:{n:'芬蘭廳',f:'Finlandia-talo',d:'阿爾瓦・阿爾托設計的白色音樂廳與會議中心。',h:12,r:220},
muse:{n:'國家博物館',f:'Kansallismuseo',d:'像城堡又像教堂的博物館，門口高塔很好認。',h:20,r:180},
allas:{n:'Allas 海水泳池',f:'Allas Pool',d:'浮在港邊的海水和溫水泳池，旁邊就有桑拿。',h:2,r:90},
sena:{n:'議會廣場',f:'Senaatintori',d:'大教堂前的廣場，中間是亞歷山大二世銅像。',h:5,r:90}},
rov:{
offi:{n:'聖誕老人辦公室',f:'Joulupukin Kammari',d:'聖誕老人村的主角。全年都能見到聖誕老人並合照。',h:8,r:120,k:1},
post:{n:'聖誕老人郵局',f:'Joulupukin Pääposti',d:'從這裡寄出的信會蓋上北極圈專用郵戳。',h:5,r:90,k:1},
line:{n:'北極圈線',f:'Napapiiri',d:'地上的白線標的是 1865 年的北極圈位置，真正的北極圈每年都會移動一點。',h:3,r:70,k:1},
snow:{n:'雪人世界',f:'Snowman World',d:'冬季限定的冰雪樂園，有冰滑梯、冰雕和冰餐廳。',h:4,r:110,k:1},
rein:{n:'馴鹿園',f:'Poropuisto',d:'可以餵馴鹿、坐雪橇。位置是村內的大概地點。',h:2,r:70,k:1},
husk:{n:'哈士奇園',f:'Husky Park',d:'跟哈士奇玩、坐狗拉雪橇。',h:2,r:80,k:1},
park:{n:'聖誕老人公園',f:'SantaPark',d:'挖在山洞裡的聖誕主題樂園。入口造型是示意。',h:5,r:120,k:1},
arkt:{n:'北極博物館',f:'Arktikum',d:'1992 年開館，172 公尺長的玻璃長廊指向北方，像「通往北方的大門」。',h:5,r:220,k:1},
cand:{n:'伐木工蠟燭橋',f:'Jätkänkynttilä',d:'1989 年通車的斜張橋，塔頂的燈整夜亮著，像伐木工人點的木頭蠟燭。',h:30,r:420,k:1},
lord:{n:'Lordi 廣場',f:'Lordin aukio',d:'2006 年為了紀念羅瓦涅米的怪獸搖滾團 Lordi 贏得歐洲歌唱大賽而改名，留有團員手印。',h:4,r:90,k:1},
koru:{n:'Korundi 文化之家',f:'Kulttuuritalo Korundi',d:'1933 年的郵政巴士車庫，少數撐過二戰的老房子，現在是美術館和音樂廳。',h:6,r:130,k:1},
libr:{n:'阿爾托圖書館',f:'Rovaniemen kirjasto',d:'阿爾瓦・阿爾托設計，1965 年完成。扇形閱覽室靠高窗引進北國的光。',h:6,r:130,k:1},
chur:{n:'羅瓦涅米教堂',f:'Rovaniemen kirkko',d:'1950 年在被戰火燒毀的舊教堂原址重建，祭壇後有 14 公尺高的大壁畫。',h:18,r:220,k:1},
lapp:{n:'拉皮亞廳',f:'Lappia-talo',d:'1975 年完成的劇院與會議廳，也是阿爾托的作品，屋頂像起伏的山丘。',h:9,r:140},
pilk:{n:'Pilke 森林科學館',f:'Tiedekeskus Pilke',d:'整棟木造，介紹芬蘭人怎麼和森林一起生活。',h:7,r:120}}};

/* 要改外牆的真實占地：高度、顏色、樣式（0 石 1 木 2 現代）；skip 代表整棟用自製模型 */
const OVR={cath:{skip:1},usp:{skip:1},temp:{skip:1},kamp:{skip:1},hall:{skip:1},suom:{skip:1},chur:{skip:1},kall:{skip:1},stad:{skip:1},oodi:{skip:1},
stat:{h:13,c:'#c9a48f',s:0,flat:1},parl:{h:22,c:'#c79a86',s:0,flat:1},muse:{h:13,c:'#9b938a',s:0},finl:{h:10,c:'#f1f1ee',s:2},
pilk:{h:13,c:'#c08a52',s:1,flat:1},libr:{h:7,c:'#f2f1ec',s:2},lapp:{h:8,c:'#f2f1ec',s:2},koru:{h:8,c:'#a4533b',s:2},offi:{h:6,c:'#8a5a34',s:1,flat:1},post:{h:5,c:'#9a4a30',s:1,flat:1},snow:{skip:1}};

const MODEL={
cath(k,l){const y=7; /* 石台 7 公尺，正面大台階 */
  k.box(64,y,64,0,0,0,'#b5aca2');for(let i=0;i<14;i++)k.box(62,y*(14-i)/14,1.35,0,0,32.6+i*1.3,i%2?'#cfc8bd':'#bdb5a9');
  k.box(26,17,26,0,y,0,W);k.box(46,15,20,0,y,0,W);k.box(20,15,46,0,y,0,W);
  for(const a of[0,1,2,3]){const s=Math.sin(a*Math.PI/2),c=Math.cos(a*Math.PI/2),R=Math.PI/2*a;
    for(let i=0;i<6;i++){const q=-9+i*3.6;k.cyl(.85,1,12.5,c*q+s*27,y,-s*q+c*27,'#fffdf6',10)}
    k.box(22,2.4,9,s*24,y+12.5,c*24,W,R);k.gable(8.6,4.2,23,s*24,y+14.9,c*24,'#9fb0aa',R+Math.PI/2,W);k.box(21,1,6,s*25,y-.2,c*25,'#d6d0c5',R)}
  k.cyl(7.6,8.2,5,0,y+17,0,W,20);k.cyl(6.2,6.2,10,0,y+22,0,'#e9e6da',20);for(let i=0;i<14;i++){const a=i/14*6.283;k.cyl(.45,.5,9,Math.cos(a)*7.1,y+22,Math.sin(a)*7.1,'#fffdf6',6)}
  k.cyl(7.9,7.9,1.2,0,y+31.6,0,W,20);k.dome(7.3,0,y+32.8,0,GR,1.15,20);k.cyl(1,1.3,3,0,y+41,0,W,8);k.sph(.9,0,y+44.8,0,GD);k.box(.35,4,.35,0,y+45,0,GD);k.box(2,.35,.35,0,y+47.3,0,GD);
  for(const[i,j]of[[1,1],[1,-1],[-1,1],[-1,-1]]){k.box(7,20,7,i*11.5,y,j*11.5,W);k.cyl(2.7,2.7,5,i*11.5,y+20,j*11.5,W,12);k.dome(3,i*11.5,y+25,j*11.5,GR,1.15,12);k.sph(.45,i*11.5,y+29.2,j*11.5,GD)}
  for(const i of[-1,1])k.box(9,6,13,i*36,0,26,'#efe8d4')},
usp(k,l){const r='#a5432f',r2='#8d3526',g='#4f8a78';k.cyl(26,31,3.4,0,0,0,'#8f8a84',9);const y=3;
  k.box(26,15,30,0,y,-1,r);k.gable(30,6,26,0,y+15,-1,g,Math.PI/2,r);k.box(36,11,15,0,y,-2,r);k.gable(36,5,15,0,y+11,-2,g,0,r);
  for(let i=0;i<5;i++)for(const s of[-1,1])k.box(.4,6,1.8,s*13.1,y+5,-11+i*5,'#3d2a28');
  k.cyl(5,5.4,9,0,y+17,-3,r2,8);k.cyl(.9,5.6,9,0,y+26,-3,g,8);k.onion(1.9,0,y+34.5,-3,GD);
  for(const[i,j]of[[-9,-11],[9,-11],[-9,6],[9,6]]){k.cyl(2,2.1,7,i,y+15,j,r2,8);k.cyl(.5,2.4,4.5,i,y+22,j,g,8);k.onion(1.05,i,y+26,j,GD)}
  k.box(9,22,8,0,y,17,r);k.cyl(3.6,4,6,0,y+22,17,r2,8);k.cyl(.6,4.2,9,0,y+28,17,g,8);k.onion(1.4,0,y+36.6,17,GD);k.box(3.4,6,.4,0,y,21.1,'#3a2420');k.cyl(1.7,1.7,.4,0,y+5.8,21.1,'#3a2420',14,Math.PI/2);
  for(let i=0;i<6;i++)k.box(9,y*(6-i)/6,1.1,0,0,21.8+i*1.1,'#b8b0a6')},
stat(k,l){const z=l.d,c='#c9a48f',d='#a98673';k.box(30,20,26,0,0,z-14,c);
  k.add(new THREE.CylinderGeometry(13.5,13.5,27,24,1,false,0,Math.PI),0,19,z-14,GR,0,Math.PI/2,Math.PI/2,1,1,1);
  k.glow=true;k.add(new THREE.CircleGeometry(10.5,24,0,Math.PI),0,10,z-.6,'#ffdf9e');k.box(21,8,.2,0,2,z-.75,'#ffe3ac');k.glow=false;
  for(let i=-3;i<=3;i++)k.box(.5,17,.5,i*3,2,z-.5,'#6d5348');k.box(22,.7,.6,0,10,z-.5,'#6d5348');
  for(const s of[-1,1])for(const q of[13.2,16.8]){const x=s*q;k.box(2.8,5,2.6,x,0,z+.8,d);k.box(2.4,6.5,2,x,5,z+.8,'#b58f7d');k.sph(1,x,12.5,z+1,'#b58f7d');k.glow=true;k.sph(1.05,x,8.6,z+2.6,'#fff2c8');k.glow=false}
  const tx=l.w-9,tz=z-16;k.box(11,34,11,tx,0,tz,c);for(const s of[-1,1]){k.box(1.3,35,1.3,tx+s*5.2,0,tz+5.4,d);k.box(1.3,35,1.3,tx+s*5.2,0,tz-5.4,d)}
  for(let a=0;a<4;a++){const s=Math.sin(a*Math.PI/2),q=Math.cos(a*Math.PI/2);k.add(new THREE.CylinderGeometry(3,3,.4,24),tx+s*5.7,29,tz+q*5.7,'#f5f1e2',Math.PI/2,a*Math.PI/2);k.add(new THREE.BoxGeometry(.35,2.4,.2),tx+s*6,30,tz+q*6,'#222',0,a*Math.PI/2);k.add(new THREE.BoxGeometry(1.7,.35,.2),tx+s*6+q*.7,29,tz+q*6-s*.7,'#222',0,a*Math.PI/2)}
  k.cyl(5.4,7.4,5,tx,34,tz,GR,8);k.cyl(4.4,5,4.5,tx,39,tz,c,8);k.dome(5,tx,43.5,tz,GR,.9,8);k.cyl(.1,.4,3,tx,47.5,tz,GR,6)},
oodi(k,l){const a=l.w,d=l.d;k.glow=true;k.box(a*2-6,4.4,d*2-6,0,0,0,'#cfe5e8');k.glow=false;
  const wv=x=>5+2.6*Math.cos(x/a*Math.PI*1.1);k.grid((u,v)=>{const x=-a+2*a*u;return[x,wv(x)*(1-v)*.9+v*10.5+.4,d+1.5+Math.sin(v*3.1)*1.2]},40,5,'#c6935a');k.grid((u,v)=>{const x=a-2*a*u;return[x,5*(1-v)+v*10.5,-d]},12,1,'#b9854e');
  for(const s of[-1,1])k.box(.6,10.5,d*2,s*(a-.3),0,0,'#b9854e');
  k.glow=true;k.box(a*2-1,4.6,d*2-1,0,10.4,0,'#dceff0');k.glow=false;for(let i=0;i<=36;i++){k.box(.22,4.8,.3,-a+i*a/18,10.4,d-.1,'#fff');}
  const rf=x=>15.8+1.8*Math.sin(x/a*4.4+.6)+1.1*Math.sin(x/a*9);k.grid((u,v)=>{const x=-a+2*a*u;return[x,rf(x),d+2-v*(2*d+4)]},48,3,'#fbfbf7');k.grid((u,v)=>{const x=-a+2*a*u;return[x,rf(x)-.9*v,d+2]},48,1,'#e4e4de');
  for(let i=0;i<8;i++)k.cyl(.9,1.5,1.4,-a+10+i*a/4,rf(-a+10+i*a/4)-.2,(i%2?-6:6),'#fff',10);k.box(a*1.1,.5,9,0,4.2,d+5,'#c6935a',0,.06)},
parl(k,l){const z=l.d,c='#c79a86';k.box(56,2,5,0,20,z+1.5,c);k.box(58,1,7,0,22,z+1,'#d3aa97');for(let i=0;i<14;i++)k.cyl(1.05,1.2,15.5,-25+i*50/13,4.6,z+2.2,'#d3aa97',12);k.box(56,4.6,5,0,0,z+1.5,'#b88a77');for(let i=0;i<12;i++)k.box(56,4.6*(12-i)/12,1,0,0,z+4.5+i,i%2?'#c2b3aa':'#b2a298');for(let i=0;i<13;i++)k.box(1.7,11,.2,-23+i*46/12,6,z+.1,'#40302c')},
muse(k,l){const z=l.d-9;k.box(9,30,9,0,0,z,'#a39a90');k.box(9.6,3,9.6,0,26,z,'#8b4a38');k.cyl(.3,6.3,15,0,30,z,'#4f6f66',4,0,0,Math.PI/4);k.sph(.5,0,45.4,z,GD);k.box(4,5,.4,0,0,z+4.6,'#3a2c26')},
finl(k,l){k.box(34,9,24,-l.w*.35,10,-4,'#f7f7f3');k.add(new THREE.BoxGeometry(34,9,26),-l.w*.35,20,-4,'#ffffff',-.28);k.box(l.w*1.9,.8,l.d*1.2,0,10,0,'#e7e7e2')},
kall(k,l){const c='#9d978f';k.box(24,16,42,0,0,-6,c);k.gable(42,9,25,0,16,-6,'#a5573f',Math.PI/2,c);k.box(34,13,13,0,0,-14,c);k.gable(34,7,13,0,13,-14,'#a5573f',0,c);const z=l.d-8;k.box(14,40,14,0,0,z,'#a8a29a');for(const s of[-1,0,1]){k.box(1.8,9,.4,s*3.8,28,z+7.1,'#2e2b2a');k.box(.4,9,1.8,7.1,28,z+s*3.8,'#2e2b2a');k.box(.4,9,1.8,-7.1,28,z+s*3.8,'#2e2b2a')}k.box(11.5,10,11.5,0,40,z,'#9d978f');k.cyl(5,7.6,5,0,50,z,GR,8);k.dome(5,0,55,z,GR,1.1,10);k.cyl(.15,.5,5,0,60,z,GR,6);k.box(5,7,.4,0,0,z+7.1,'#33241f')},
stad(k,l){const a=l.w,d=l.d,ring=(ro,ri,y0,y1,c)=>k.grid((u,v)=>{const t=-u*6.2832,q=ro+(ri-ro)*v;return[Math.cos(t)*a*q,y0+(y1-y0)*v,Math.sin(t)*d*q]},48,1,c),rg=(ro,ri,y0,y1,c)=>k.grid((u,v)=>{const t=u*6.2832,q=ro+(ri-ro)*v;return[Math.cos(t)*a*q,y0+(y1-y0)*v,Math.sin(t)*d*q]},48,1,c);
  rg(1,1,13,0,'#f4f4ef');rg(1,.9,13,13.6,'#e9e9e4');rg(.97,.62,12.5,1,'#b9875a');rg(.62,.45,.9,.9,'#dfe7ee');rg(.45,0,1,1,'#f2f6fa');
  const x=-a*.55,z=d+4;k.box(7,72,9,x,0,z,'#fbfbf8');k.box(3,70,11,x+2,0,z,'#eeeeea');for(let i=0;i<16;i++)k.box(.3,2,3,x-3.6,6+i*4,z,'#55606a');sign(k.o,['HELSINKI 1952'],'#f4f4ef','#1b4fa0',26,4,14,9,d+.6)},
sibe(k){k.sph(7,-9,-.4,2,'#8f8a84',1.1,.32,.8,8);k.sph(8,1,-.6,0,'#9a948d',1.4,.25,.9,8);for(let i=0;i<150;i++){const u=i/150*10.5-5.2,r=(Math.sin(i*91.7)*43758.5)%1,q=Math.abs(r),h=2.6+2.2*q+Math.sin(u*.9+1)*1.1,y=3.1+1.5*Math.sin(u*1.1)+q*1.4;k.cyl(.19+.13*q,.19+.13*q,h,u,y,Math.sin(u*.7)*1.5+(q-.5)*3.2,i%3?'#c3ccd2':'#9fabb3',7)}for(const u of[-4,0,4])k.cyl(.25,.3,4,u,0,0,'#9fabb3',6);k.sph(1.5,-9,3,3,'#b7c0c6',1,1.15,.9);},
suom(k,l){const c='#efe7d2';k.box(22,13,18,0,0,0,c);k.gable(23,5,19,0,13,0,'#6b7f78',0,c);k.box(10,24,10,0,0,0,c);k.cyl(4.2,4.6,5,0,24,0,c,8);k.dome(4.6,0,29,0,'#5b8577',1.1,10);k.cyl(1.1,1.1,2.2,0,33.6,0,'#eee',8);k.glow=true;k.sph(1,0,34.8,0,'#fff3c0');k.glow=false;k.cyl(.1,1.2,1.4,0,35.8,0,'#5b8577',8);k.box(3.5,6,.4,0,0,9.1,'#54372a');for(let i=0;i<9;i++){k.cyl(.5,.6,1.4,-16+i*4,0,13,'#3a3d40',8);}},
hall(k,l){const w=l.w*2-1,d=l.d*2-1;for(let i=0;i<7;i++)k.box(w,.95,d,0,i*.95,0,i%2?'#d9b56f':'#a84a33');k.gable(d,3.6,w+1.4,0,6.65,0,'#5d6a66',Math.PI/2,'#b0553c');k.box(w*.55,3,d*.97,0,8.2,0,'#e5d7ae');k.gable(d*.97,2,w*.6,0,11.2,0,'#5d6a66',Math.PI/2,'#b0553c');for(const s of[-1,1]){for(const q of[-1,1]){k.box(2.6,10,2.6,q*(w/2-1),0,s*(d/2-1),'#b0553c');k.cyl(.2,2.1,3,q*(w/2-1),10,s*(d/2-1),'#5d6a66',4,0,0,Math.PI/4)}k.box(5,9.5,1,0,0,s*(d/2+.1),'#b0553c');k.glow=true;k.box(3,4,.2,0,.2,s*(d/2+.7),'#ffd48a');k.glow=false}
  for(let i=0;i<14;i++)for(const s of[-1,1]){k.glow=true;k.box(.2,2.6,1.7,s*(w/2+.05),2.4,-d/2+5+i*(d-10)/13,'#ffe0a6');k.glow=false}sign(k.o,['VANHA KAUPPAHALLI'],'#a84a33','#f4e3b4',9,1.5,0,8,d/2+.8);sign(k.o,['VANHA KAUPPAHALLI'],'#a84a33','#f4e3b4',9,1.5,0,8,-d/2-.8)},
sky(k){for(const s of[-1,1])for(const q of[-1,1])k.add(new THREE.CylinderGeometry(.35,.5,22.5,8),q*5,10.6,s*3,'#f2f4f6',0,0,q*.44);k.box(16,1,10,0,0,0,'#d5dade');k.cyl(1.2,1.2,7,0,17.5,0,'#e8ecef',12,Math.PI/2);
  const w=new Kit();w.add(new THREE.TorusGeometry(18,.28,6,60),0,0,1.1,'#fff');w.add(new THREE.TorusGeometry(18,.28,6,60),0,0,-1.1,'#fff');for(let i=0;i<15;i++){const a=i/15*Math.PI;w.add(new THREE.CylinderGeometry(.09,.09,36,5),0,0,0,'#dfe5ea',0,0,a)}
  const o=w.mesh(k.M);o.position.y=21;k.o.add(o);const cb=new Kit();cb.box(2,2.1,2,0,-2.3,0,'#f7fafc');cb.glow=true;cb.box(2.1,1,1.6,0,-1.5,0,'#9fd6f2');const cg=Kit.geo(cb.a),gg=Kit.geo(cb.g),C=new THREE.InstancedMesh(cg,k.M.solid,30),G=new THREE.InstancedMesh(gg,k.M.glow,30);C.frustumCulled=G.frustumCulled=false;C.renderOrder=G.renderOrder=20;const br=new THREE.Color('#a8703c'),wh=new THREE.Color('#fff');for(let i=0;i<30;i++)C.setColorAt(i,i?wh:br);k.o.add(C,G);
  k.o.userData.tick=(t)=>{o.rotation.z=t*.06;const m=new THREE.Matrix4();for(let i=0;i<30;i++){const a=i/30*6.2832+t*.06;m.makeTranslation(Math.cos(a)*18,21+Math.sin(a)*18,0);C.setMatrixAt(i,m);G.setMatrixAt(i,m)}C.instanceMatrix.needsUpdate=G.instanceMatrix.needsUpdate=true}},
mark(k){for(let i=0;i<22;i++){const x=-32+(i%11)*6.1,z=(i<11?-5:5);k.cyl(.07,.07,2.3,x-1.6,0,z-1.6,'#ddd',5);k.cyl(.07,.07,2.3,x+1.6,0,z+1.6,'#ddd',5);k.cyl(.07,.07,2.3,x-1.6,0,z+1.6,'#ddd',5);k.cyl(.07,.07,2.3,x+1.6,0,z-1.6,'#ddd',5);k.cyl(.15,2.8,1.3,x,2.3,z,i%5==3?'#f4efe2':'#ee7a1c',4,0,0,Math.PI/4);k.box(3.2,1,1,x,0,z+(i<11?1.2:-1.2),'#8b6a48');for(let j=0;j<5;j++)k.box(.5,.25,.8,x-1.2+j*.6,1,z+(i<11?1.2:-1.2),['#c2203a','#2b4fa8','#e8b92e','#b8382c','#6a3fa0'][(i+j)%5])}},
haa(k){k.cyl(5,5.3,.9,0,0,0,'#a79a90',20);k.cyl(4.5,4.5,.12,0,.85,0,'#eef4f9',20);k.cyl(1.6,2.2,1.6,0,.8,0,'#b8a99c',10);k.cyl(.7,1,1.6,0,2.4,0,'#a79a90',10);for(let i=0;i<4;i++){const a=i*Math.PI/2+.8;k.sph(.55,Math.cos(a)*3,1.2,Math.sin(a)*3,'#5a5148',1.5,.8,.9)}
  const b='#4f5a4c';k.cyl(.28,.2,1,-.12,4,0,b,8);k.cyl(.2,.34,.9,0,4.9,0,b,8);k.sph(.24,0,6.15,0,b);k.cyl(.07,.07,.9,.35,5.2,0,b,6,0,-.7)},
sena(k){k.box(7,1,7,0,0,0,GT);k.box(4,4,4,0,1,0,'#a88377');for(let i=0;i<4;i++){const a=i*Math.PI/2;k.cyl(.3,.5,2,Math.sin(a)*2.8,1,Math.cos(a)*2.8,'#4f5a4c',8);k.sph(.32,Math.sin(a)*2.8,3.3,Math.cos(a)*2.8,'#4f5a4c')}k.cyl(.45,.55,2.2,0,5,0,'#4f5a4c',8);k.sph(.35,0,7.6,0,'#4f5a4c')},
allas(k){k.box(34,.1,46,0,0,0,'#b98d5e');for(const[x,z,w,d]of[[-8,-8,11,24],[8,-10,10,18],[6,10,14,9]]){k.box(w+1,.5,d+1,x,0,z,'#e9eef0');k.glow=true;k.box(w,.1,d,x,.45,z,'#4fb6dc');k.glow=false}for(let i=0;i<9;i++)k.box(.8,.5,2,-15+i*3.6,.5,20,'#f2f2ee')},
temp(k){for(let i=0;i<46;i++){const a=i/46*6.283,q=.8+.4*Math.abs(Math.sin(i*7.3));if(Math.abs(((a+6.283)%6.283)-1.571)<.3)continue;k.add(new THREE.DodecahedronGeometry(3.4*q),Math.cos(a)*18,1+q,Math.sin(a)*23,i%3?'#9a8f86':'#857b73',i,i*2,0)}k.cyl(15.5,16,4.4,0,0,0,'#a89d92',28);k.glow=true;k.cyl(13.6,15,1.2,0,4.4,0,'#ffe7b0',36);k.glow=false;k.dome(13.6,0,5.6,0,'#a8623a',.26,28);for(let i=0;i<36;i++){const a=i/36*6.283;k.add(new THREE.BoxGeometry(.25,1.3,.3),Math.cos(a)*14.5,5,Math.sin(a)*14.5,'#6c5242',0,-a)}k.box(9,3.6,10,0,0,20,'#8d8780');k.glow=true;k.box(5,2.8,.2,0,.2,25.1,'#ffdc9a');k.glow=false},
kamp(k,l){const a=l.w-.3,b=l.d-1.6;k.add(new THREE.LatheGeometry([[.84,0],[.93,3],[1,7],[1.02,11.5],[.9,11.5],[.88,10.6],[0,10.6]].map(p=>new THREE.Vector2(p[0],p[1])),36),0,0,-1,'#c9955c',0,0,0,a,1,b);for(let i=1;i<15;i++)k.add(new THREE.TorusGeometry(.93+.005*i,.006,4,36),0,i*.76,-1,'#a9763f',Math.PI/2,0,0,a,b,1);k.box(5,3.6,3,2,0,l.d-1.5,'#5a5f63')},
/* ---- 羅瓦涅米 ---- */
arkt(k){const L=172,r=5.2;k.box(r*2+3,1,L+2,0,0,0,'#cfd5da');k.glow=true;k.add(new THREE.CylinderGeometry(r-.15,r-.15,L,20,1,true,Math.PI/2,Math.PI),0,1,0,'#9cc9dc',Math.PI/2,0,0);k.glow=false;for(let i=0;i<=43;i++)k.add(new THREE.TorusGeometry(r,.13,5,18,Math.PI),0,1,-L/2+i*4,'#f6f9fb');for(const a of[.5,1.05,1.57,2.1,2.64])k.box(.14,.14,L,Math.cos(a)*r,1+Math.sin(a)*r,0,'#f6f9fb');for(const s of[-1,1]){k.box(r*2.1,3,1,0,0,s*L/2,'#dfe5e9');k.glow=true;k.add(new THREE.CircleGeometry(r-.3,20,0,Math.PI),0,1,s*(L/2+.1),'#ffe3a8',0,s<0?Math.PI:0);k.glow=false}},
pilk(k,l){k.box(l.w*2,1,l.d*2,0,13,0,'#eef3f6');sign(k.o,['PILKE'],'#a8703c','#fff',9,2.6,0,8,l.d+.8)},
libr(k,l){for(let i=0;i<5;i++){const x=l.w*.2+i*7-8;k.add(new THREE.BoxGeometry(6,5,15),x,9,2,'#fbfbf8',-.16,-.5+i*.25);k.glow=true;k.add(new THREE.BoxGeometry(5,2,.3),x+Math.sin(-.5+i*.25)*-7.6,9.6,2-Math.cos(-.5+i*.25)*7.6,'#ffe9bd',0,-.5+i*.25);k.glow=false}},
lapp(k,l){for(const[x,h,w]of[[-16,14,20],[2,19,24],[20,12,16]]){k.box(w,h-7,26,x,7,-4,'#f6f6f2');k.grid((u,v)=>[x-w/2-1+(w+2)*u,h+4.5*Math.sin(Math.pow(u,.7)*3.14),9.5-v*27],12,1,'#eef4f8');k.grid((u,v)=>[x-w/2+w*u,(h)*(1-v)+v*(h+4.5*Math.sin(Math.pow(u,.7)*3.14)),9],12,1,'#f6f6f2')}},
koru(k,l){k.glow=true;k.box(10,12,8,0,0,l.d-3,'#a8d4e4');k.glow=false;k.box(10.6,.6,8.6,0,12,l.d-3,'#f2f6f8');for(let i=-3;i<=3;i++)k.box(.2,12,.3,i*1.6,0,l.d+1.1,'#566');sign(k.o,['KORUNDI'],'#a4533b','#fff',12,2.4,-18,6.4,l.d+.4)},
chur(k,l){const c='#e9e2d2';k.box(l.w*2-8,11,17,-3,0,0,c);k.gable(l.w*2-7,10,19,-3,11,0,'#eef4f8',0,c);const x=l.w-6;k.box(9,27,9,x,0,0,c);k.cyl(.25,5.9,26,x,27,0,'#5f8f80',4,0,0,Math.PI/4);k.box(.3,3,.3,x,53,0,GD);k.box(1.6,.3,.3,x,54.6,0,GD);k.glow=true;for(let i=0;i<7;i++)for(const s of[-1,1])k.box(1.3,6,.2,-l.w+5+i*5.2,3,s*8.6,'#ffd98f');k.glow=false;k.box(3.4,5,.3,x,0,4.6,'#5a3b2a')},
cand(k){for(const s of[-1,1]){k.cyl(1.1,2.2,47,0,-1.2,s*15,'#c8ccd0',8);k.glow=true;k.cyl(1.25,1.25,5.5,0,42,s*15,'#ffb54a',10);k.sph(1.8,0,48.4,s*15,'#ffd68a');k.glow=false;for(let i=1;i<=8;i++)for(const q of[-1,1]){const L=Math.hypot(i*13,40-i*1.5);k.add(new THREE.CylinderGeometry(.11,.11,L,4),q*i*6.5,(40-i*1.5)/2+1,s*14.6,'#eef1f3',0,0,q*Math.atan2(i*13,40-i*1.5))}}k.box(2,2,30,0,24,0,'#c8ccd0')},
lord(k){k.cyl(.6,2.8,5,0,1,0,'#2d6b46',9);k.cyl(.4,2.2,4,0,4.6,0,'#2d6b46',9);k.cyl(.05,1.5,3.4,0,7.6,0,'#2d6b46',9);k.cyl(.3,.3,1.2,0,0,0,'#5b4030',8);k.glow=true;for(let i=0;i<60;i++){const a=i*2.4,y=1.2+i*.155,r=Math.max(.15,2.9-y*.27);k.sph(.13,Math.cos(a)*r,y,Math.sin(a)*r,['#ffd35e','#ff6a5a','#fff'][i%3],1,1,1,6)}k.sph(.4,0,11.2,0,'#ffe27a');k.glow=false;k.box(3.2,1,2.2,10,0,2,'#3b3f45');for(let i=0;i<5;i++){k.box(.34,.06,.4,8.9+i*.55,1,2,'#8b9098')}k.box(1,7,1,10,0,-3,'#3b3f45');sign(k.o,['LORDIN AUKIO'],'#15181c','#ffcf3a',5,1.5,10,6.2,-2.3)},
offi(k,l){const a='#7d4f2c',s='#f3f7fb';k.cyl(6.2,7,9,-l.w+9,0,l.d-7,a,10);k.cyl(.2,8.6,15,-l.w+9,9,l.d-7,s,10);k.glow=true;k.sph(.7,-l.w+9,24.6,l.d-7,'#ffe27a');for(let i=0;i<5;i++){const t=.5+i*.55;k.box(.9,1.5,.9,-l.w+9+Math.cos(t)*6.5,4.4,l.d-7+Math.sin(t)*6.5,'#ffcf78',-t)}k.glow=false;k.gable(l.w*1.2,8,20,6,6.4,0,s,0,a);k.glow=true;for(let i=0;i<5;i++)k.box(2,2,.2,-4+i*6,2,l.d-3,'#ffcf78');k.glow=false;sign(k.o,['JOULUPUKIN KAMMARI','SANTA CLAUS OFFICE'],'#8e1f22','#fff',14,3.4,6,7.4,l.d+.6)},
post(k,l){k.gable(l.w*2+2,6,l.d*2+2,0,5,0,'#f3f7fb',0,'#9a4a30');k.glow=true;for(const x of[-5,5])k.box(2.2,2,.2,x,1.6,l.d+.1,'#ffcf78');k.glow=false;k.box(1.2,1.7,1,6,0,l.d+4,'#c62828');k.box(1.3,.2,1.1,6,1.7,l.d+4,'#f3f7fb');k.box(.7,.1,.1,6,1.2,l.d+4.5,'#222');sign(k.o,['JOULUPUKIN PÄÄPOSTI','SANTA’S POST OFFICE'],'#c62828','#ffe27a',11,2.7,0,4.4,l.d+1.3)},
line(k){for(const[x,z]of[[-15,-3],[15,-3],[-15,3],[15,3]])0;for(let i=-3;i<=3;i++){if(!i)continue;const x=i*8;k.cyl(.22,.3,4.4,x,0,0,'#2c5aa8',8);k.glow=true;k.sph(.42,x,4.8,0,'#a9d8ff');k.glow=false}for(const s of[-1,1])k.cyl(.3,.4,6.4,s*5.4,0,0,'#2c5aa8',8);k.box(11.6,.3,.5,0,6.3,0,'#2c5aa8');sign(k.o,['NAPAPIIRI · ARCTIC CIRCLE','66°32′35″'],'#1f4fa3','#fff',10.4,2.4,0,5,.05)},
snow(k){k.dome(11,0,0,0,'#eef6fc',.72,18);k.add(new THREE.CylinderGeometry(3.4,3.4,7,14,1,false,Math.PI/2,Math.PI),0,0,11,'#e1eef8',Math.PI/2);k.glow=true;k.add(new THREE.CircleGeometry(2.5,14,0,Math.PI),0,0,14.6,'#8ed1ff');k.glow=false;for(const[x,z,s]of[[-7,17,1.3],[7,17,1],[11,13,1.6]]){k.sph(1.1*s,x,.9*s,z,'#fff');k.sph(.8*s,x,2.4*s,z,'#fff');k.sph(.55*s,x,3.6*s,z,'#fff');k.cyl(0,.12*s,.7*s,x,3.3*s,z+.8*s,'#f08a24',6,Math.PI/2);k.cyl(.45*s,.45*s,.7*s,x,4*s,z,'#23262b',10);k.sph(.07*s,x-.18*s,3.8*s,z+.5*s,'#111');k.sph(.07*s,x+.18*s,3.8*s,z+.5*s,'#111')}for(let i=0;i<7;i++)k.box(2.2,2.6-i*.35,2.4,-13,0,6-i*2.4,'#cfe6f6')},
park(k){for(let i=0;i<26;i++){const a=i/25*Math.PI,q=.8+.4*Math.abs(Math.sin(i*5.1));k.add(new THREE.DodecahedronGeometry(6*q),Math.cos(a)*16,2+Math.abs(Math.sin(a))*4,-Math.sin(a)*9-3,i%2?'#dfe8ef':'#8b8e92',i,i,0)}k.sph(15,0,-1,-17,'#e9f1f7',1.3,.85,1);k.box(14,8,6,0,0,-1,'#70747a');k.glow=true;k.add(new THREE.CircleGeometry(4.6,18,0,Math.PI),0,.2,2.2,'#ffc86a');k.glow=false;k.add(new THREE.TorusGeometry(4.9,.45,6,18,Math.PI),0,.2,2.3,'#8e1f22');sign(k.o,['SANTAPARK'],'#8e1f22','#fff',9,1.8,0,7,2.8);for(const s of[-1,1]){k.cyl(.1,2,5,s*9,0,5,'#2d6b46',8)}},
husk(k){for(let i=0;i<12;i++){const x=-12+(i%6)*4.6,z=i<6?-4:4;k.box(1.6,1,1.4,x,0,z,'#9a6a3e');k.gable(2,.7,1.8,x,1,z,'#f3f7fb',0,'#9a6a3e');husky(k,x+.4,z+1.9,i)}for(const z of[-8,9])for(let i=0;i<14;i++)k.box(.12,1.2,.12,-15+i*2.3,0,z,'#8a6a48');for(const z of[-8,9])k.box(31,.1,.1,0,1,z,'#8a6a48')},
rein(k){for(let i=0;i<9;i++)deer(k,-10+(i*7.3)%20,-7+(i*4.7)%14,i*1.7);for(const s of[-1,1]){k.box(28,.12,.12,0,1,s*10,'#8a6a48');k.box(28,.12,.12,0,.5,s*10,'#8a6a48');k.box(.12,.12,20,s*14,1,0,'#8a6a48');for(let i=0;i<8;i++){k.box(.16,1.3,.16,-14+i*4,0,s*10,'#8a6a48')}}k.cyl(.2,3.4,5.5,17,0,4,'#c9b48c',8)}
};
function deer(k,x,z,ry,sc=1){const c=Math.cos(ry),s=Math.sin(ry),p=(a,b)=>[x+a*c+b*s,z-a*s+b*c],q='#8c7461',w='#e6ded2',bx=(wd,h,d,a,y,b,col,rx=0)=>{const[i,j]=p(a*sc,b*sc);k.box(wd*sc,h*sc,d*sc,i,y*sc,j,col,ry,rx)};
  bx(.55,.6,1.4,0,.75,0,q);bx(.5,.5,.5,0,.95,.75,w);bx(.3,.34,.55,0,1.4,1.1,q);for(const a of[-.2,.2])for(const b of[-.5,.5])bx(.13,.78,.13,a,0,b,'#6d5a4b');for(const a of[-1,1]){bx(.06,.6,.06,a*.16,1.7,.95,'#5b4636');bx(.06,.06,.4,a*.16,2.1,1.1,'#5b4636');bx(.06,.5,.06,a*.2,2.25,.8,'#5b4636');bx(.06,.35,.06,a*.3,2.1,1.25,'#5b4636')}bx(.14,.16,.1,0,1.15,-.72,w)}
function husky(k,x,z,i){const g=i%3?'#5d646c':'#8a6b52';k.box(.34,.36,.85,x,.35,z,g);k.box(.3,.16,.8,x,.27,z,'#f1f3f5');k.box(.3,.3,.32,x,.68,z+.48,g);k.box(.16,.14,.22,x,.68,z+.7,'#f1f3f5');for(const a of[-.1,.1]){k.cyl(0,.07,.16,x+a,.97,z+.45,g,4);k.box(.09,.36,.09,x+a,0,z+.3,'#f1f3f5');k.box(.09,.36,.09,x+a,0,z-.3,'#f1f3f5')}k.box(.12,.3,.14,x,.62,z-.42,'#f1f3f5',0,-.5)}
