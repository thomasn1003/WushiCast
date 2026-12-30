// In-browser Ridge Regression over timestamped cumulative-use checkpoints.
const hourOf=t=>{const [h,m]=t.split(":").map(Number);return h+m/60};
function features(time,used,type){
 const h=hourOf(time),elapsed=Math.max(.05,Math.min(1,(h-11)/11)),phase=(h-11)/11*Math.PI;
 return [1,elapsed,used,used/elapsed,+(type===1),+(type===2),Math.sin(phase),Math.cos(phase)];
}
function solve(A,b){
 const n=b.length,M=A.map((r,i)=>[...r,b[i]]);
 for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;
  if(Math.abs(M[p][c])<1e-10)continue;[M[c],M[p]]=[M[p],M[c]];
  const d=M[c][c];for(let j=c;j<=n;j++)M[c][j]/=d;
  for(let r=0;r<n;r++)if(r!==c){const k=M[r][c];for(let j=c;j<=n;j++)M[r][j]-=k*M[c][j]}
 }return M.map(r=>r[n]);
}
function weightedAverage(entries){
 if(!entries.length)return null;
 let sum=0,weights=0;
 entries.forEach((x,j)=>{const w=Math.pow(.97,entries.length-1-j);sum+=x.v*w;weights+=w});
 return Math.max(0,sum/weights);
}
function baseline(i,type,days,fallback){
 const entries=Object.values(days)
  .filter(d=>d.used?.[i]!=null && +d.type===type)
  .map(d=>({v:+d.used[i]}));
 // Do not silently substitute weekday history for weekend (or vice versa).
 // Use that day type's configured fallback until matching history exists.
 return {value:weightedAverage(entries) ?? Math.max(0,+fallback||0),count:entries.length};
}
function overallBaseline(i,days,fallback){
 const entries=Object.values(days)
  .filter(d=>d.used?.[i]!=null)
  .map(d=>({v:+d.used[i]}));
 return weightedAverage(entries) ?? Math.max(0,+fallback||0);
}
function train(i,days){
 const rows=[];for(const d of Object.values(days)){if(d.used?.[i]==null)continue;
  for(const s of d.snapshots||[])if(s.time&&s.values?.[i]!=null)rows.push({x:features(s.time,+s.values[i],+d.type),y:+d.used[i],date:d.date});
 }
 const dates=new Set(rows.map(r=>r.date));if(rows.length<4||dates.size<2)return null;
 const n=8,scale=Array.from({length:n},(_,j)=>j===0?1:Math.sqrt(rows.reduce((a,r)=>a+r.x[j]**2,0)/rows.length)||1);
 const A=Array.from({length:n},()=>Array(n).fill(0)),b=Array(n).fill(0);
 for(const row of rows){const x=row.x.map((v,j)=>v/scale[j]);for(let r=0;r<n;r++){b[r]+=x[r]*row.y;for(let c=0;c<n;c++)A[r][c]+=x[r]*x[c]}}
 for(let j=1;j<n;j++)A[j][j]+=1.5;
 return {coef:solve(A,b),scale,samples:rows.length,days:dates.size};
}
const OPEN=11,CLOSE=22;
export const clockLabel=h=>{let m=Math.round(h*60),H=Math.floor(m/60);m%=60;return `${H%12||12}:${String(m).padStart(2,"0")} ${H>=12?"PM":"AM"}`};
// Shop-wide busyness: what has been used so far compared with a usual day by this time.
export function shopBusyness({entries,time,dayType,days}){
 const elapsed=Math.max(0,Math.min(CLOSE,hourOf(time))-OPEN);
 let used=0,expected=0;
 for(const e of entries){used+=e.used;expected+=baseline(e.itemIndex,dayType,days,e.fallbackTotal).value*elapsed/(CLOSE-OPEN)}
 if(elapsed<1||!expected)return {factor:1,label:elapsed<1?"Too early to tell":"Enter counts below"};
 const ratio=Math.max(.25,Math.min(2,used/expected));
 const factor=1+Math.min(.8,elapsed/5)*(ratio-1);
 const word=ratio<.8?"Slow":ratio>1.2?"Busy":"Normal";
 return {factor,label:`${word} (${Math.round(ratio*100)}% of usual)`};
}
export function forecastItem({itemIndex,time,observed,available,dayType,busyFactor,days,fallbackTotal}){
 const base=baseline(itemIndex,dayType,days,fallbackTotal),model=train(itemIndex,days);
 const now=hourOf(time),elapsed=Math.max(0,now-OPEN),left=Math.max(0,CLOSE-now);
 // 1) What a usual day would still need from this time until close.
 let usual=base.value*left/(CLOSE-OPEN),source=`Usual day: ${base.count} saved day(s)`;
 if(model){const x=features(time,observed,dayType).map((v,j)=>v/model.scale[j]);
  const predicted=x.reduce((a,v,j)=>a+v*model.coef[j],0);
  const typeAdjustment=base.value-overallBaseline(itemIndex,days,fallbackTotal);
  usual=Math.max(0,predicted+typeAdjustment-observed);
  source=`Learned from ${model.samples} checkpoints across ${model.days} days`;
 }
 usual*=busyFactor;
 // 2) What today's own speed says is still needed.
 const rate=elapsed>0?observed/elapsed:0,pace=rate*left;
 // Trust today's speed more as the day goes on (up to 80% after 4 hours).
 const weight=Math.min(.8,elapsed/5);
 const remaining=(1-weight)*usual+weight*pace;
 const shortfall=remaining-available;
 // Being short by under a quarter unit is not worth a new one that may be wasted.
 const cook=shortfall<.25?0:Math.ceil(shortfall*2-1e-8)/2;
 // When the current stock should run out at the expected speed.
 const speed=left>0?remaining/left:0;
 const runsOut=speed>0&&available<remaining?now+available/speed:null;
 return {predictedTotal:observed+remaining,remainingDemand:remaining,cook,runsOut,source,trained:!!model};
}
