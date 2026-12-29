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
export function forecastItem({itemIndex,time,observed,available,dayType,trafficFactor,days,fallbackTotal}){
 const base=baseline(itemIndex,dayType,days,fallbackTotal),model=train(itemIndex,days);
 let total=base.value,source=`historical daily baseline · ${base.count} day(s)`;
 if(model){const x=features(time,observed,dayType).map((v,j)=>v/model.scale[j]);
  const predicted=x.reduce((a,v,j)=>a+v*model.coef[j],0);
  const elapsed=Math.max(.05,Math.min(1,(hourOf(time)-11)/11));
  // Preserve the learned intraday pattern while calibrating the daily total
  // to the selected day type's history or configured fallback.
  const typeAdjustment=base.value-overallBaseline(itemIndex,days,fallbackTotal);
  const calibrated=predicted+typeAdjustment;
  total=.8*Math.max(observed,calibrated)+.2*Math.max(observed,observed/elapsed);
  source=`Ridge Regression · ${model.samples} checkpoints across ${model.days} days · day-type adjusted`;
 }
 total=Math.max(observed,total*trafficFactor);
 const remaining=Math.max(0,total-observed),cook=Math.max(0,Math.ceil((remaining-available)*2-1e-8)/2);
 return {predictedTotal:total,remainingDemand:remaining,cook,source,trained:!!model};
}
