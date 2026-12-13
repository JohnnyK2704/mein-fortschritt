const DB_NAME = "mein-fortschritt-db";
const STORE = "state";
const KEY = "app";
let state = {weights:[], water:[], activities:[], steps:[], goalWeight:null, milestones:[], waterGoal:2500, reminders:[]};
let db;

const $ = id => document.getElementById(id);
const today = () => new Date().toISOString().slice(0,10);
const fmt = n => new Intl.NumberFormat("de-DE").format(Math.round(n));
const dateFmt = d => new Date(d+"T12:00:00").toLocaleDateString("de-DE",{day:"2-digit",month:"2-digit",year:"numeric"});
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
function dbGet(){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readonly");const req=tx.objectStore(STORE).get(KEY);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});}
function dbPut(){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).put(state,KEY);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
async function save(){await dbPut();render();}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2200);}
function waterToday(){return state.water.filter(x=>x.date===today());}
function activitiesToday(){return state.activities.filter(x=>x.date===today());}
function stepsToday(){return state.steps.find(x=>x.date===today())?.count||0;}
function latestWeight(){return [...state.weights].sort((a,b)=>b.date.localeCompare(a.date))[0];}
function pct(a,b){return b>0?Math.min(100,Math.max(0,a/b*100)):0;}
function setRing(id,p){$(id).style.background=`conic-gradient(var(--blue) ${p*3.6}deg,#edf2f2 0deg)`;}
function render(){
  const wt=latestWeight(), amount=waterToday().reduce((s,x)=>s+x.ml,0), wp=pct(amount,state.waterGoal), acts=activitiesToday(), steps=stepsToday();
  $("todayLabel").textContent=new Date().toLocaleDateString("de-DE",{weekday:"long"}).toUpperCase();
  $("datePill").textContent=new Date().toLocaleDateString("de-DE",{day:"2-digit",month:"short"});
  $("currentWeight").textContent=wt?wt.kg.toFixed(1).replace(".",","):"–";
  const start=[...state.weights].sort((a,b)=>a.date.localeCompare(b.date))[0];
  const loss=start&&wt?start.kg-wt.kg:null;
  $("weightProgressText").textContent=wt?(state.goalWeight?`${Math.abs(wt.kg-state.goalWeight).toFixed(1).replace(".",",")} kg bis zum Ziel`:"Gewicht zuletzt am "+dateFmt(wt.date)):"Noch kein Gewicht eingetragen";
  $("weightProgress").style.width=state.goalWeight&&start&&wt?`${pct(Math.abs(start.kg-wt.kg),Math.abs(start.kg-state.goalWeight))}%`:"0%";
  $("waterAmount").textContent=fmt(amount);$("waterPercent").textContent=Math.round(wp)+"%";$("waterGoalLabel").textContent=fmt(state.waterGoal);setRing("waterRing",wp);
  $("activityCount").textContent=acts.length;$("activitySummary").textContent=acts.length?acts.map(x=>x.type).join(", "):"Deine heutige Sporteinheit ist noch offen.";
  $("stepsToday").textContent=steps?fmt(steps):"–";$("stepsProgress").style.width=pct(steps,10000)+"%";
  $("heroHeadline").textContent=loss!==null&&loss>0?`Schon ${loss.toFixed(1).replace(".",",")} kg geschafft!`:"Du bist auf deinem Weg.";
  $("heroSubline").textContent=acts.length?`Du hast heute bereits ${acts.length} Sporteinheit${acts.length===1?"":"en"} erfasst.`:"Jeder Eintrag bringt dich deinem Ziel näher.";
  $("waterAmountLarge").textContent=fmt(amount);$("waterPercentLarge").textContent=Math.round(wp)+"%";$("waterGoalLarge").textContent=fmt(state.waterGoal);setRing("waterRingLarge",wp);
  $("startWeightStat").textContent=start?start.kg.toFixed(1).replace(".",",")+" kg":"–";
  $("goalWeightStat").textContent=state.goalWeight?Number(state.goalWeight).toFixed(1).replace(".",",")+" kg":"–";
  $("weightChangeStat").textContent=loss===null?"–":(loss>=0?"−":"+")+Math.abs(loss).toFixed(1).replace(".",",")+" kg";
  $("goalInput").value=state.goalWeight||"";$("milestonesInput").value=state.milestones.join(", ");$("waterGoalInput").value=state.waterGoal;
  renderWeight();renderWater();renderActivities();renderReports();renderReminders();
}
function renderWeight(){
  const list=[...state.weights].sort((a,b)=>b.date.localeCompare(a.date));
  $("weightHistory").innerHTML=list.length?list.map(x=>`<div class="history-item"><span>${dateFmt(x.date)}</span><strong>${x.kg.toFixed(1).replace(".",",")} kg</strong><button data-delete-weight="${x.id}">Löschen</button></div>`).join(""):"<p class='subtle small'>Noch keine Gewichtseinträge.</p>";
  const chart=$("weightChart");
  if(list.length<2){chart.className="chart-empty";chart.textContent=list.length?"Trage mindestens zwei Messungen ein, um den Verlauf zu sehen.":"Trage dein Gewicht ein, um deinen Verlauf zu sehen.";return;}
  const vals=[...list].reverse(), min=Math.min(...vals.map(x=>x.kg)),max=Math.max(...vals.map(x=>x.kg)),span=max-min||1;
  const pts=vals.map((x,i)=>`${20+i*260/(vals.length-1)},${95-(x.kg-min)/span*70}`).join(" ");
  chart.className="";chart.innerHTML=`<svg viewBox="0 0 300 115" role="img" aria-label="Gewichtsverlauf"><line x1="15" y1="96" x2="285" y2="96" stroke="#e5ebe5"/><polyline points="${pts}" fill="none" stroke="#367a5b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${vals.map((x,i)=>`<circle cx="${20+i*260/(vals.length-1)}" cy="${95-(x.kg-min)/span*70}" r="4" fill="#367a5b"/>`).join("")}</svg><p class="form-note">Von ${vals[0].kg.toFixed(1)} kg auf ${vals.at(-1).kg.toFixed(1)} kg</p>`;
}
function renderWater(){
  const list=waterToday().slice().reverse();
  $("waterHistory").innerHTML=list.length?list.map(x=>`<div class="history-item"><span>${new Date(x.time).toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"})}</span><strong>${x.ml} ml</strong><button data-delete-water="${x.id}">Löschen</button></div>`).join(""):"<p class='subtle small'>Heute noch nichts eingetragen.</p>";
}
function renderActivities(){
  const list=activitiesToday().slice().reverse();
  $("activityHistory").innerHTML=list.length?list.map(x=>`<div class="history-item"><span>${x.type}${x.distance?` · ${x.distance} km`:""}${x.duration?` · ${x.duration} min`:""}</span><button data-delete-activity="${x.id}">Löschen</button></div>`).join(""):"<p class='subtle small'>Noch keine Sporteinheit eingetragen.</p>";
}
function weekStart(){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.toISOString().slice(0,10);}
function renderReports(){
  const start=weekStart(), w=state.weights.filter(x=>x.date>=start).sort((a,b)=>a.date.localeCompare(b.date));
  $("weekWeight").textContent=w.length>=2?((w.at(-1).kg-w[0].kg)>0?"+":"")+(w.at(-1).kg-w[0].kg).toFixed(1)+" kg":w.length===1?"1 Messung":"–";
  const water=state.water.filter(x=>x.date>=start), days=new Set(water.map(x=>x.date));
  $("weekWater").textContent=days.size?(water.reduce((s,x)=>s+x.ml,0)/days.size/1000).toFixed(1).replace(".",",")+" l":"–";
  $("weekActivities").textContent=state.activities.filter(x=>x.date>=start).length;
  $("weekSteps").textContent=state.steps.filter(x=>x.date>=start).reduce((s,x)=>s+x.count,0)?fmt(state.steps.filter(x=>x.date>=start).reduce((s,x)=>s+x.count,0)):"–";
}
function renderReminders(){
  $("reminderList").innerHTML=state.reminders.length?state.reminders.map(x=>`<div class="history-item"><span><strong>${x.title}</strong><br>${x.time}</span><button data-delete-reminder="${x.id}">Entfernen</button></div>`).join(""):"<p class='subtle small'>Noch keine Erinnerungen angelegt.</p>";
}
function showView(name){
  document.querySelectorAll(".view").forEach(v=>v.classList.add("hidden"));
  document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active",t.dataset.tab===name));
  if(name==="dashboard")document.querySelector(".grid").scrollIntoView({block:"start",behavior:"smooth"});
  else {$(name+"View").classList.remove("hidden");$(name+"View").scrollIntoView({block:"start",behavior:"smooth"});}
  document.querySelector(".grid").classList.toggle("hidden",name!=="dashboard");
  document.querySelector(".quote-card").classList.toggle("hidden",name!=="dashboard");
  document.querySelector(".section-heading").classList.toggle("hidden",name!=="dashboard");
}
document.addEventListener("click",async e=>{
  const tab=e.target.closest("[data-tab]");if(tab){showView(tab.dataset.tab);return;}
  const water=e.target.closest("[data-water]");if(water){state.water.push({id:crypto.randomUUID(),date:today(),time:new Date().toISOString(),ml:Number(water.dataset.water)});await save();toast("Trinkmenge gespeichert.");return;}
  const dw=e.target.closest("[data-delete-water]");if(dw){state.water=state.water.filter(x=>x.id!==dw.dataset.deleteWater);await save();return;}
  const dwt=e.target.closest("[data-delete-weight]");if(dwt){state.weights=state.weights.filter(x=>x.id!==dwt.dataset.deleteWeight);await save();return;}
  const da=e.target.closest("[data-delete-activity]");if(da){state.activities=state.activities.filter(x=>x.id!==da.dataset.deleteActivity);await save();return;}
  const dr=e.target.closest("[data-delete-reminder]");if(dr){state.reminders=state.reminders.filter(x=>x.id!==dr.dataset.deleteReminder);await save();return;}
});
$("settingsShortcut").addEventListener("click",()=>showView("settings"));
$("weightForm").addEventListener("submit",async e=>{e.preventDefault();const kg=Number($("weightInput").value.replace(",","."));if(!Number.isFinite(kg)||kg<20||kg>350){toast("Bitte ein gültiges Gewicht eingeben.");return;}state.weights.push({id:crypto.randomUUID(),date:today(),kg});$("weightInput").value="";await save();toast("Gewicht gespeichert.");});
$("goalsForm").addEventListener("submit",async e=>{e.preventDefault();const g=Number($("goalInput").value);if(!g||g<20||g>350){toast("Bitte ein gültiges Zielgewicht eingeben.");return;}state.goalWeight=g;state.milestones=$("milestonesInput").value.split(",").map(x=>Number(x.trim().replace(",","."))).filter(x=>x>=20&&x<=350);await save();toast("Ziele gespeichert.");});
$("waterGoalForm").addEventListener("submit",async e=>{e.preventDefault();const n=Number($("waterGoalInput").value);if(n<250||n>10000){toast("Bitte ein Ziel zwischen 250 und 10.000 ml wählen.");return;}state.waterGoal=n;await save();toast("Trinkziel gespeichert.");});
$("activityType").addEventListener("change",()=>{const run=$("activityType").value==="Laufen";$("runFields").classList.toggle("hidden",!run);$("generalFields").classList.toggle("hidden",run);});
$("activityForm").addEventListener("submit",async e=>{e.preventDefault();const type=$("activityType").value;const x={id:crypto.randomUUID(),date:today(),type,notes:$("activityNotes").value};if(type==="Laufen"){x.distance=Number($("runDistance").value)||null;x.duration=Number($("runDuration").value)||null;x.pulse=Number($("runPulse").value)||null;if(!x.distance||!x.duration){toast("Bitte Laufdistanz und Laufzeit eintragen.");return;}}else{x.duration=Number($("activityDuration").value)||null;}state.activities.push(x);e.target.reset();$("runFields").classList.add("hidden");$("generalFields").classList.remove("hidden");await save();toast("Sporteinheit gespeichert.");});
$("stepsForm").addEventListener("submit",async e=>{e.preventDefault();const count=Number($("stepsInput").value);if(!Number.isInteger(count)||count<0||count>100000){toast("Bitte eine gültige Schrittzahl eingeben.");return;}state.steps=state.steps.filter(x=>x.date!==today());state.steps.push({date:today(),count});await save();toast("Schritte gespeichert.");});
$("reminderForm").addEventListener("submit",async e=>{e.preventDefault();const title=$("reminderTitle").value.trim(),time=$("reminderTime").value;if(!title||!time){toast("Bitte Text und Uhrzeit eintragen.");return;}state.reminders.push({id:crypto.randomUUID(),title,time});e.target.reset();await save();toast("Erinnerung gespeichert. Hinweis: keine Push-Mitteilung.");});
$("exportButton").addEventListener("click",()=>{const blob=new Blob([JSON.stringify({version:1,exportedAt:new Date().toISOString(),state},null,2)],{type:"application/json"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="mein-fortschritt-backup-"+today()+".json";a.click();URL.revokeObjectURL(url);toast("Backup wurde erstellt.");});
$("importInput").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;try{const data=JSON.parse(await f.text());if(!data.state||!Array.isArray(data.state.weights)||!Array.isArray(data.state.water))throw new Error();state={...state,...data.state};await save();toast("Backup importiert.");}catch{toast("Die Datei ist kein gültiges Backup.");}e.target.value="";});
$("clearDataButton").addEventListener("click",async()=>{if(!confirm("Wirklich alle lokal gespeicherten App-Daten löschen? Dieser Schritt kann nicht rückgängig gemacht werden."))return;state={weights:[],water:[],activities:[],steps:[],goalWeight:null,milestones:[],waterGoal:2500,reminders:[]};await save();toast("Alle App-Daten wurden gelöscht.");});
async function init(){
  db=await openDB();const saved=await dbGet();if(saved)state={...state,...saved};
  const d=new Date();$("dailyQuote").textContent=["Du musst nicht perfekt sein. Bleib einfach dran.","Kleine Schritte ergeben große Veränderungen.","Heute zählt nicht Perfektion, sondern dass du weitermachst.","Dein Fortschritt entsteht durch die Dinge, die du regelmäßig tust."][d.getDate()%4];
  if("serviceWorker" in navigator && location.protocol!=="file:"){try{await navigator.serviceWorker.register("./sw.js");}catch(err){console.warn("Service Worker konnte nicht registriert werden",err);}}
  render();showView("dashboard");
}
init().catch(err=>{console.error(err);toast("Speicher konnte nicht geöffnet werden. Bitte Safari neu laden.");});
