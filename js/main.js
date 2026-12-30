import {ITEMS,unitFor,defaultBaseline,localDateString,dayTypeForDate} from "./data.js";
import {forecastItem,shopBusyness,clockLabel} from "./model.js";
import {initializeFirebase} from "./firebase.js";
const $=id=>document.getElementById(id);
let days={},baselines={},remote=null,daySubscription=null,baselineSubscription=null,currentUser=null;
const message=(id,value)=>$(id).textContent=value;

function render(){
 $("list").innerHTML=ITEMS.map(([name],i)=>`<article class="item-card"><div class="item-top"><strong>${name}</strong><span class="item-index">ITEM ${String(i+1).padStart(2,"0")}</span></div><div class="item-inputs">
 <label>Batch / barrel no.<input type="number" min="1" step="1" id="n${i}" placeholder="e.g. 5"></label>
 <label>Left out front<select id="f${i}"><option value="1">Full</option><option value=".5" selected>Half</option><option value="0">Empty</option></select></label>
 <label>Made / cooking<input type="number" min="0" step=".5" id="b${i}" placeholder="0"></label></div>
 <div class="forecast"><span class="forecast-label">RECOMMENDATION</span><span class="forecast-value" id="o${i}" aria-live="polite">Enter current count</span></div><p class="forecast-detail" id="h${i}">Your forecast will appear here.</p></article>`).join("");
 $("log").innerHTML=ITEMS.map(([name],i)=>`<div class="closing-row"><span class="row-title">${name}</span><label>Total made<input type="number" min="0" step=".5" id="m${i}"></label><label>Thrown out<input type="number" min="0" step=".5" id="w${i}" placeholder="0"></label></div>`).join("");
 $("pars").innerHTML=ITEMS.map(([name],i)=>`<div class="closing-row"><span class="row-title">${name}</span><label>Weekday<input type="number" min="0" step=".5" data-baseline="0-${i}" value="${defaultBaseline(i,0,baselines)}"></label><label>Weekend<input type="number" min="0" step=".5" data-baseline="1-${i}" value="${defaultBaseline(i,1,baselines)}"></label></div>`).join("");
}
function update(){
 const time=$("time").value,type=+$("day").value;
 const entries=[];ITEMS.forEach((_,i)=>{const raw=$(`n${i}`).value,n=+raw;if(raw!==""&&Number.isInteger(n)&&n>=1)entries.push({itemIndex:i,used:n-+$(`f${i}`).value,fallbackTotal:defaultBaseline(i,type,baselines)})});
 const busy=time?shopBusyness({entries,time,dayType:type,days}):{factor:1,label:"Enter the time"};
 $("busyLabel").textContent=busy.label;
 ITEMS.forEach((_,i)=>{const out=$(`o${i}`),detail=$(`h${i}`),raw=$(`n${i}`).value;out.classList.remove("no-cook");
  if(!time||raw===""){out.textContent="Enter current count";detail.textContent="Add the current batch or barrel number.";return}
  const count=+raw;if(!Number.isInteger(count)||count<1){out.textContent="Check count";detail.textContent="Enter a whole number of 1 or higher.";return}
  const [h,m]=time.split(":").map(Number);if(h+m/60<11||h+m/60>=22){out.textContent="Outside shop hours";detail.textContent="Forecast is configured for 11 AM–10 PM.";return}
  const front=+$(`f${i}`).value,back=Math.max(0,+$(`b${i}`).value||0),used=Math.max(0,count-front),available=front+back;
  const result=forecastItem({itemIndex:i,time,observed:used,available,dayType:type,busyFactor:busy.factor,days,fallbackTotal:defaultBaseline(i,type,baselines)});
  out.textContent=result.cook?`Cook ${result.cook} ${unitFor(i,result.cook)}`:"Don't cook";
  if(!result.cook)out.classList.add("no-cook");
  const lasts=result.runsOut===null?"Current stock should last until close":`Current stock lasts until about ${clockLabel(result.runsOut)}`;
  detail.textContent=`${lasts}. Still needed today: ${result.remainingDemand.toFixed(1)} · used: ${used.toFixed(1)} · left: ${available.toFixed(1)}. ${result.source}.`;
 });
}
function renderHistory(){
 const date=$("historyDate").value,record=days[date];
 if(!date){$("historyContent").textContent="Choose a date to view saved records.";return}
 if(!record){$("historyContent").innerHTML=`<p class="muted">No saved records for <strong>${date}</strong>.</p>`;return}
 const rows=ITEMS.map(([name],i)=>{const made=record.made?.[i],waste=record.waste?.[i],net=record.used?.[i];const detail=made!==undefined?`Made ${Number(made).toFixed(1)} · Waste ${Number(waste||0).toFixed(1)}`:net!==undefined?`Net ${Number(net).toFixed(1)}`:"No total";return `<div class="history-row"><span>${name}</span><strong>${detail}</strong></div>`}).join("");
 const checkpoints=(record.snapshots||[]).length?record.snapshots.map(s=>`<span class="history-time">${s.time}</span>`).join(""):`<span class="muted">No checkpoints saved.</span>`;
 $("historyContent").innerHTML=`<div class="history-summary"><strong>${date}</strong><span>${record.type===1?"Weekend":record.type===2?"Holiday":"Weekday"}</span></div><div class="history-rows">${rows}</div><div class="history-checkpoints"><span class="eyebrow">CHECKPOINTS</span><div>${checkpoints}</div></div>`;
}
function refresh(){
 const all=Object.values(days),count=all.reduce((a,d)=>a+(d.snapshots||[]).length,0);
 message("learned",`${all.length} closing day(s) saved · ${count} checkpoint(s). Ridge Regression activates per item after at least 4 checkpoints across 2 completed days. Until then, historical daily estimates are used.`);
 renderHistory();update();
}
function syncBaselineInputs(){
 document.querySelectorAll("[data-baseline]").forEach(input=>{
  const [type,index]=input.dataset.baseline.split("-").map(Number);
  input.value=String(defaultBaseline(index,type,baselines));
 });
}
async function saveBaselineSettings(){
 if(!remote||!currentUser)return;
 try{await remote.saveBaselines(currentUser.uid,baselines)}
 catch{message("msg","Could not sync fallback estimates. Check your connection.")}
}
async function checkpoint(){
 const time=$("time").value;if(!time)return message("checkpointMsg","Enter the current time first.");
 const values={};ITEMS.forEach((_,i)=>{const raw=$(`n${i}`).value;if(raw!==""&&Number.isInteger(+raw)&&+raw>=1)values[i]=Math.max(0,+raw-+$(`f${i}`).value)});
 if(!Object.keys(values).length)return message("checkpointMsg","Enter at least one current batch or barrel number.");
 const date=$("ld").value||localDateString(),old=days[date]||{date,type:+$("day").value,used:{},snapshots:[]};
 const snapshots=(old.snapshots||[]).filter(s=>s.time!==time);snapshots.push({time,values});snapshots.sort((a,b)=>a.time.localeCompare(b.time));
 const row={...old,date,type:+$("day").value,snapshots};
 try{await remote.saveDay(currentUser.uid,row);days[date]=row;message("checkpointMsg",`Saved ${time} for ${Object.keys(values).length} item(s). Add closing totals later to train against the day.`);refresh()}
 catch{message("checkpointMsg","Could not save checkpoint. Check your connection.")}
}
async function saveClosing(){
 const date=$("ld").value;if(!date)return message("msg","Choose a date.");
 const old=days[date]||{date,snapshots:[],used:{}},used={...(old.used||{})},made={...(old.made||{})},waste={...(old.waste||{})};let any=false;
 ITEMS.forEach((_,i)=>{const raw=$(`m${i}`).value;if(raw==="")return;made[i]=Math.max(0,+raw||0);waste[i]=Math.max(0,+$(`w${i}`).value||0);used[i]=Math.max(0,made[i]-waste[i]);any=true});
 if(!any)return message("msg","Enter at least one closing total.");
 const row={...old,date,type:+$("lt").value,made,waste,used};$("save").disabled=true;
 try{await remote.saveDay(currentUser.uid,row);days[date]=row;message("msg",`Saved closing totals for ${date}.`);refresh()}
 catch{message("msg","Could not save. Check your connection.")}
 finally{$("save").disabled=false}
}
function events(){
 document.addEventListener("input",e=>{if(e.target.matches("[data-baseline]")){
  const k=e.target.dataset.baseline;
  if(e.target.value==="")delete baselines[k];else baselines[k]=Math.max(0,+e.target.value||0);
  saveBaselineSettings();
 }update()});
 document.addEventListener("change",update);
 // Explicitly refresh recommendations when the selected day type changes.
 $("day").addEventListener("change",update);
 $("checkpoint").addEventListener("click",checkpoint);$("save").addEventListener("click",saveClosing);
 $("ld").addEventListener("change",()=>{$("lt").value=String(dayTypeForDate($("ld").value))});
 $("historyDate").addEventListener("change",renderHistory);
 $("prevDate").addEventListener("click",()=>moveHistoryDate(-1));$("nextDate").addEventListener("click",()=>moveHistoryDate(1));
}
function moveHistoryDate(delta){const d=new Date(`${$("historyDate").value||localDateString()}T12:00:00`);d.setDate(d.getDate()+delta);$("historyDate").value=localDateString(d);renderHistory()}
async function auth(){
 $("login").hidden=false;$("app").hidden=true;$("out").hidden=true;
 $("connectionStatus").textContent="Connecting…";
 $("form").addEventListener("submit",async e=>{
  e.preventDefault();message("err","");
  try{await window.wushilandAuth.signIn($("email").value.trim(),$("pass").value)}
  catch(error){message("err",authError(error))}
 });
 $("register").addEventListener("click",async()=>{
  message("err","");const email=$("email").value.trim(),password=$("pass").value;
  if(!email||password.length<6){message("err","Enter an email and a password with at least 6 characters.");return}
  try{await window.wushilandAuth.signUp(email,password)}
  catch(error){message("err",authError(error))}
 });
 $("out").addEventListener("click",()=>remote?.signOut());
 const ok=await initializeFirebase({
  onAuth:(user,session)=>{
   if(daySubscription)daySubscription();if(baselineSubscription)baselineSubscription();
   currentUser=user;remote=session;
   if(!user){days={};baselines={};$("login").hidden=false;$("app").hidden=true;$("out").hidden=true;$("connectionStatus").textContent="Sign in required";message("err","");return}
   $("login").hidden=true;$("app").hidden=false;$("out").hidden=false;
   $("connectionStatus").textContent="Cloud synced";$("connectionStatus").classList.add("connected");
   $("save").disabled=true;message("msg","Loading your saved records…");
   daySubscription=session.subscribeDays(user.uid,data=>{days=data;refresh();$("save").disabled=false;message("msg","Your records are synced to your account.")},()=>message("msg","Could not load your records. Check your connection."));
   baselineSubscription=session.subscribeBaselines(user.uid,values=>{baselines=values;syncBaselineInputs();update()},()=>message("msg","Could not load your saved forecast settings."));
  },
  onError:error=>message("err",error.message||"Firebase connection failed.")
 });
 if(!ok){$("login").hidden=false;$("app").hidden=true;$("connectionStatus").textContent="Setup required";$("form").querySelectorAll("input,button").forEach(control=>control.disabled=true);$("register").disabled=true;}
}
function authError(error){
 const code=error?.code||"";
 if(code.includes("invalid-credential")||code.includes("wrong-password"))return "Email or password is incorrect.";
 if(code.includes("email-already-in-use"))return "An account already exists for this email. Sign in instead.";
 if(code.includes("weak-password"))return "Choose a password with at least 6 characters.";
 if(code.includes("invalid-email"))return "Enter a valid email address.";
 if(code.includes("network-request-failed"))return "Network error. Check your internet connection.";
 return "Authentication failed. Check your details and Firebase settings.";
}

render();const now=new Date(),today=localDateString();$("ld").value=today;$("lt").value=String(dayTypeForDate(today));$("day").value=String(dayTypeForDate(today));
$("time").value=now.toTimeString().slice(0,5);$("todayLabel").textContent=now.toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});
$("historyDate").value=today;events();refresh();auth();