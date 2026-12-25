// 計時成績的計算。一筆成績：{t 毫秒, p 0 正常、1 加兩秒、2 不算（DNF）, s 打亂, at 時間}
function timerCore(){
  const value=r=>r.p===2?Infinity:r.t+(r.p===1?2000:0);
  // 最近 n 次，去掉最快和最慢再平均。不到 n 次回傳 null，兩次以上 DNF 回傳 Infinity
  function average(l,n){if(l.length<n)return null;const v=l.slice(-n).map(value).sort((a,b)=>a-b).slice(1,-1);return v.at(-1)===Infinity?Infinity:v.reduce((a,b)=>a+b)/v.length}
  const best=l=>l.length?Math.min(...l.map(value)):null;
  const bestAvg=(l,n)=>{let b=null;for(let i=n;i<=l.length;i++){const a=average(l.slice(0,i),n);if(b===null||a<b)b=a}return b};
  function fmt(t){if(t===null)return'–';if(t===Infinity)return'DNF';const c=Math.floor(t/10+1e-6),m=c/6000|0,s=(c%6000/100).toFixed(2);return m?`${m}:${s.padStart(5,'0')}`:s}
  return{value,average,best,bestAvg,fmt}}
