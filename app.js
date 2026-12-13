const DB_NAME = "mein-fortschritt-db";
const STORE = "state";
const KEY = "app";
let state = {weights:[], water:[], activities:[], steps:[], goalWeight:null, milestones:[], waterGoal:2500, reminders:[], difficulty:"medium", restDays:[], shopSpent:0, shopItems:[], claimedRewards:[], rewardChoices:{}, unlockedRewards:[], reportPeriod:"week"};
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
function weightGoalProgress(){
  const sorted=[...state.weights].sort((a,b)=>a.date.localeCompare(b.date));
  if(!sorted.length||!state.goalWeight)return null;
  const start=sorted[0].kg, current=sorted.at(-1).kg, goal=Number(state.goalWeight);
  const direction=goal<start?-1:1;
  const valid=state.milestones.map(Number).filter(x=>Number.isFinite(x)&&((x-start)*direction>0)&&((goal-x)*direction>=0)).sort((a,b)=>direction*(a-b));
  const targets=[...valid,goal];
  const next=targets.find(x=>(x-current)*direction>0) ?? goal;
  const previous=[start,...targets.filter(x=>(x-current)*direction<=0)].at(-1);
  const segment=pct(Math.abs(previous-current),Math.abs(previous-next));
  const total=pct(Math.abs(start-current),Math.abs(start-goal));
  return {next,previous,segment,total,reached:Math.abs(current-goal)<0.001};
}

function activeDateSet(){
  const s=new Set();
  [...state.weights,...state.water,...state.activities,...state.steps].forEach(x=>s.add(x.date));
  (state.restDays||[]).forEach(d=>s.add(d));
  return s;
}
function streakCount(){
  const ds=activeDateSet();let d=new Date();d.setHours(0,0,0,0);if(!ds.has(today()))d.setDate(d.getDate()-1);
  let n=0;while(ds.has(d.toISOString().slice(0,10))){n++;d.setDate(d.getDate()-1);}return n;
}
function getGameStats(){
  const wd=new Set(state.weights.map(x=>x.date)), water=new Map(), ad=new Set(state.activities.map(x=>x.date)), sd=new Set(state.steps.filter(x=>x.count>=10000).map(x=>x.date));
  state.water.forEach(x=>water.set(x.date,(water.get(x.date)||0)+x.ml));
  let earned=wd.size*5+[...water.values()].filter(x=>x>=state.waterGoal).length*10+ad.size*15+sd.size*10;
  const dates=activeDateSet(), sorted=[...dates].sort();
  const rules={easy:{grace:3,loss:10},medium:{grace:1,loss:25},hard:{grace:0,loss:40}},rule=rules[state.difficulty||"medium"];
  let penalty=0;
  if(sorted.length){
    const from=new Date(sorted[0]+"T12:00:00"),until=new Date();until.setHours(0,0,0,0);until.setDate(until.getDate()-1);
    let inactive=0;
    for(let d=new Date(from);d<=until;d.setDate(d.getDate()+1)){
      if(dates.has(d.toISOString().slice(0,10)))inactive=0;
      else {inactive++;if(inactive>rule.grace)penalty+=rule.loss;}
    }
  }
  const levelXP=Math.max(0,earned-penalty);
  const levels=[0,100,250,500,800,1200,1700,2400,3300,4500,6000,8000,10500,13500,17000];
  let level=1;for(let i=1;i<levels.length;i++){if(levelXP>=levels[i])level=i+1;else break;}
  const floor=levels[level-1],next=levels[level]||levels.at(-1)+4000;
  const balance=Math.max(0,earned-(state.shopSpent||0));
  const streak=streakCount(), sportDays=[...ad].filter(d=>d>=weekStart()).length;
  const waterDays=[...water.entries()].filter(([d,v])=>d>=weekStart()&&v>=state.waterGoal).length;
  const badges=[
    {icon:"🌱",name:"Erster Check-in",earned:sorted.length>0},
    {icon:"💧",name:"Hydration",earned:[...water.values()].some(v=>v>=state.waterGoal)},
    {icon:"🏃",name:"In Bewegung",earned:ad.size>0},
    {icon:"🔥",name:"3 Tage aktiv",earned:streak>=3},
    {icon:"⭐",name:"7 Tage aktiv",earned:streak>=7},
    {icon:"🏅",name:"5 Sporttage",earned:ad.size>=5},
    {icon:"🎯",name:"Zwischenziel",earned:(state.unlockedMilestones||[]).length>0}
  ];
  return {earned,penalty,levelXP,level,inLevel:levelXP-floor,span:next-floor,streak,balance,sportDays,waterDays,badges};
}
function renderGame(){
  const g=getGameStats(),names=["Starter","Dranbleiber","Routiniert","Ausdauer-Profi","Zieljäger","Champion","Elite","Meister","Legende","Ikone","Unaufhaltsam","Mythos"];
  $("levelName").textContent=`Level ${g.level} · ${names[Math.min(g.level-1,names.length-1)]||"Mythos"}`;
  $("xpSummary").textContent=`${fmt(g.levelXP)} Level-XP · ${fmt(g.penalty)} Inaktivitätsabzug`;
  $("xpProgress").style.width=Math.min(100,g.inLevel/g.span*100)+"%";
  $("xpNext").textContent=`Noch ${fmt(g.span-g.inLevel)} XP bis Level ${g.level+1}. Shop-Käufe verändern dein Level nicht.`;
  $("streakValue").textContent=g.streak;$("weeklyQuestValue").textContent=`${Math.min(g.sportDays,3)}/3`;$("waterQuestValue").textContent=`${Math.min(g.waterDays,5)}/5`;
  $("badgeList").innerHTML=g.badges.map(b=>`<span class="badge ${b.earned?"earned":""}"><span class="badge-icon">${b.icon}</span>${b.name}${b.earned?" ✓":""}</span>`).join("");
}
function milestoneTargets(){
  const start=[...state.weights].sort((a,b)=>a.date.localeCompare(b.date))[0];if(!start||!state.goalWeight)return [];
  const dir=Number(state.goalWeight)<start.kg?-1:1;
  return [...(state.milestones||[]).map(Number).filter(x=>(x-start.kg)*dir>0&&(Number(state.goalWeight)-x)*dir>=0),Number(state.goalWeight)].sort((a,b)=>dir*(a-b)).filter((x,i,a)=>a.indexOf(x)===i);
}
function milestoneReached(target){
  const w=latestWeight();if(!w)return false;
  const start=[...state.weights].sort((a,b)=>a.date.localeCompare(b.date))[0];
  return start.kg>=target?w.kg<=target:w.kg>=target;
}

function achievementCatalog(){
  const g=getGameStats(), dates=activeDateSet(), waterDays=new Map();
  state.water.forEach(x=>waterDays.set(x.date,(waterDays.get(x.date)||0)+x.ml));
  const allSport=new Set(state.activities.map(x=>x.date));
  const totalSteps=state.steps.reduce((s,x)=>s+x.count,0);
  const totalWater=state.water.reduce((s,x)=>s+x.ml,0);
  const targets=milestoneTargets();
  return [
    {id:"first_entry",icon:"🌱",name:"Erster Schritt",desc:"Deinen ersten Eintrag speichern.",ok:dates.size>=1},
    {id:"water_day",icon:"💧",name:"Wasserfreund",desc:"An einem Tag dein Trinkziel erreichen.",ok:[...waterDays.values()].some(v=>v>=state.waterGoal)},
    {id:"sport_first",icon:"🏃",name:"In Bewegung",desc:"Deine erste Sporteinheit eintragen.",ok:state.activities.length>=1},
    {id:"streak3",icon:"🔥",name:"Drei-Tage-Serie",desc:"Drei Tage in Folge aktiv sein.",ok:g.streak>=3},
    {id:"streak7",icon:"⭐",name:"Eine ganze Woche",desc:"Sieben Tage in Folge aktiv sein.",ok:g.streak>=7},
    {id:"streak14",icon:"🌟",name:"Zwei Wochen",desc:"14 Tage in Folge aktiv sein.",ok:g.streak>=14},
    {id:"streak30",icon:"🏆",name:"Monats-Champion",desc:"30 Tage in Folge aktiv sein.",ok:g.streak>=30},
    {id:"sport5",icon:"🥇",name:"Trainingsroutine",desc:"An fünf verschiedenen Tagen Sport eintragen.",ok:allSport.size>=5},
    {id:"sport20",icon:"💪",name:"Trainingsfleiß",desc:"20 Sporteinheiten eintragen.",ok:state.activities.length>=20},
    {id:"steps10k",icon:"👟",name:"10.000er",desc:"Einmal 10.000 Schritte erreichen.",ok:state.steps.some(x=>x.count>=10000)},
    {id:"steps100k",icon:"🚶",name:"Schritt für Schritt",desc:"Insgesamt 100.000 Schritte sammeln.",ok:totalSteps>=100000},
    {id:"water10l",icon:"🚰",name:"Gut hydriert",desc:"Insgesamt 10 Liter Wasser eintragen.",ok:totalWater>=10000},
    {id:"weight5",icon:"⚖️",name:"Dranbleiber",desc:"Fünf Gewichtseinträge erfassen.",ok:state.weights.length>=5},
    {id:"weight20",icon:"📈",name:"Konsequent dokumentiert",desc:"20 Gewichtseinträge erfassen.",ok:state.weights.length>=20},
    {id:"milestone",icon:"🎯",name:"Etappenziel",desc:"Ein Zwischenziel erreichen.",ok:targets.some(m=>milestoneReached(m))},
    {id:"all_milestones",icon:"👑",name:"Ziel erreicht",desc:"Dein Endzielgewicht erreichen.",ok:!!state.goalWeight&&milestoneReached(Number(state.goalWeight))}
  ];
}
function renderAchievements(){
  const catalog=achievementCatalog();state.unlockedBadges=state.unlockedBadges||[];
  let changed=false;
  catalog.forEach(a=>{if(a.ok&&!state.unlockedBadges.includes(a.id)){state.unlockedBadges.push(a.id);changed=true;}});
  if(changed)dbPut();
  $("achievementGrid").innerHTML=catalog.map(a=>{
    const unlocked=state.unlockedBadges.includes(a.id);
    return `<div class="achievement-tile ${unlocked?"unlocked":"locked"}"><div class="achievement-icon">${unlocked?a.icon:"?"}</div><strong>${unlocked?a.name:"Noch gesperrt"}</strong><p>${unlocked?a.desc:"Diese Auszeichnung wartet noch auf dich."}</p></div>`;
  }).join("");
}
function renderRewards(){
  const g=getGameStats(),streak=Math.min(30,g.streak),percent=Math.round(streak/30*100);
  $("rewardBalance").textContent=fmt(g.balance);
  $("thirtyRing").style.background=`conic-gradient(var(--blue) ${percent*3.6}deg,#edf2f2 0deg)`;
  $("thirtyPercent").textContent=percent+"%";$("thirtyCount").textContent=`${streak} von 30 aktiven Tagen`;
  $("thirtyText").textContent=streak===30?"Challenge geschafft! Wähle deine Belohnung.":`Noch ${30-streak} aktive Tage bis zur Freischaltung.`;
  const thirtyClaimed=(state.claimedRewards||[]).includes("streak30");
  $("thirtyReward").innerHTML=streak>=30?(thirtyClaimed?`<p class="success-note">🎉 Belohnung eingelöst: ${state.rewardChoices?.streak30||""}</p>`:`<div class="reward-options">${["Kinobesuch","Filmmarathon","Theaterbesuch"].map(x=>`<button class="secondary-button" data-claim="${x}" data-reward-id="streak30">${x}</button>`).join("")}</div>`):'<p class="form-note">Ein ausgelassener Tag setzt die Serie auf 0. Nach 30 aufeinanderfolgenden aktiven Tagen kannst du eine Belohnung auswählen.</p>';
  const targets=milestoneTargets();
  $("milestoneRewards").innerHTML=targets.length?targets.map((m,i)=>{
    const start=[...state.weights].sort((a,b)=>a.date.localeCompare(b.date))[0],last=latestWeight(),prev=i?targets[i-1]:start.kg;
    const reached=milestoneReached(m),progress=reached?100:pct(Math.abs(last.kg-prev),Math.abs(m-prev)),id="milestone"+String(m);
    const claimed=(state.claimedRewards||[]).includes(id);
    return `<div class="milestone-row"><div class="reward-ring mini-ring" style="background:conic-gradient(var(--blue) ${progress*3.6}deg,#edf2f2 0deg)"><strong>${Math.round(progress)}%</strong></div><div class="milestone-detail"><strong>${m.toFixed(1).replace(".",",")} kg ${reached?"· erreicht":""}</strong><p class="subtle small">${Math.round(progress)}% bis zu diesem Zwischenziel</p>${claimed?`<p class="success-note">🎁 ${state.rewardChoices?.[id]||"Belohnung ausgewählt"}</p>`:reached?`<div class="reward-options">${["Wellnesstag","Kinobesuch","Essen bestellen"].map(x=>`<button class="secondary-button" data-claim="${x}" data-reward-id="${id}">${x}</button>`).join("")}</div>`:""}</div></div>`;
  }).join(""):"<p class='subtle small'>Lege im Bereich Gewicht ein Startgewicht, ein Ziel und Zwischenziele fest.</p>";
  const shop=(state.shopItems||[]);
  $("shopItems").innerHTML=shop.length?shop.map(x=>`<div class="history-item"><span><strong>${x.name}</strong><br><span class="subtle small">${fmt(x.cost)} Punkte</span></span><button data-buy="${x.id}" ${g.balance<x.cost?"disabled":""}>Einlösen</button></div>`).join(""):"<p class='subtle small'>Noch keine Shop-Belohnungen. Erstelle deine eigenen oben.</p>";
  const unlocked=(state.unlockedRewards||[]);
  $("unlockedRewards").innerHTML=unlocked.length?unlocked.map(x=>`<div class="history-item"><span>🎁 ${x.name}</span><span class="subtle small">${dateFmt(x.date)}</span></div>`).join(""):"<p class='subtle small'>Hier erscheinen deine freigeschalteten Belohnungen.</p>";
  renderAchievements();
}
function reportStart(){
  const now=new Date(),p=state.reportPeriod||"week",d=new Date(now);
  if(p==="week")d.setDate(now.getDate()-((now.getDay()+6)%7));
  else if(p==="month")d.setDate(1);else return "0000-01-01";
  d.setHours(0,0,0,0);return d.toISOString().slice(0,10);
}
function renderReports(){
  const start=reportStart(),w=state.weights.filter(x=>x.date>=start).sort((a,b)=>a.date.localeCompare(b.date));
  $("weekWeight").textContent=w.length>=2?((w.at(-1).kg-w[0].kg)>0?"+":"")+(w.at(-1).kg-w[0].kg).toFixed(1)+" kg":w.length===1?"1 Messung":"–";
  const water=state.water.filter(x=>x.date>=start),days=new Set(water.map(x=>x.date));
  $("weekWater").textContent=days.size?(water.reduce((s,x)=>s+x.ml,0)/days.size/1000).toFixed(1).replace(".",",")+" l":"–";
  $("weekActivities").textContent=state.activities.filter(x=>x.date>=start).length;
  const steps=state.steps.filter(x=>x.date>=start).reduce((s,x)=>s+x.count,0);$("weekSteps").textContent=steps?fmt(steps):"–";
  $("reportCaption").textContent=({week:"Wochenbericht · ab Montag",month:"Monatsbericht · aktueller Monat",all:"Gesamtbericht · seit Aufzeichnungsbeginn"})[state.reportPeriod||"week"];
  document.querySelectorAll("[data-period]").forEach(b=>b.classList.toggle("active",b.dataset.period===(state.reportPeriod||"week")));
}
function render(){
  const wt=latestWeight(), amount=waterToday().reduce((s,x)=>s+x.ml,0), wp=pct(amount,state.waterGoal), acts=activitiesToday(), steps=stepsToday();
  $("todayLabel").textContent=new Date().toLocaleDateString("de-DE",{weekday:"long"}).toUpperCase();
  $("datePill").textContent=new Date().toLocaleDateString("de-DE",{day:"2-digit",month:"short"});
  $("currentWeight").textContent=wt?wt.kg.toFixed(1).replace(".",","):"–";
  const start=[...state.weights].sort((a,b)=>a.date.localeCompare(b.date))[0];
  const loss=start&&wt?start.kg-wt.kg:null;
  const goalProgress=weightGoalProgress();
  $("weightProgressText").textContent=wt?(state.goalWeight?`${Math.abs(wt.kg-state.goalWeight).toFixed(1).replace(".",",")} kg bis zum Endziel`:"Gewicht zuletzt am "+dateFmt(wt.date)):"Noch kein Gewicht eingetragen";
  $("weightProgress").style.width=goalProgress?`${goalProgress.segment}%`:"0%";
  $("weightProgressPercent").textContent=goalProgress?(goalProgress.reached?"100%":`${Math.round(goalProgress.segment)}%`):"0%";
  $("weightProgressLabel").textContent=goalProgress?(goalProgress.reached?"Endziel erreicht!":`bis ${goalProgress.next.toFixed(1).replace(".",",")} kg`):"bis zum nächsten Ziel";
  $("totalGoalProgress").textContent=goalProgress?`Gesamtfortschritt zum Endziel: ${Math.round(goalProgress.total)}%`:(state.goalWeight?"Trage dein Startgewicht ein, um den Fortschritt zu berechnen.":"Lege ein Zielgewicht fest, um deinen Fortschritt zu sehen.");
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
  renderWeight();renderWater();renderActivities();renderReports();renderReminders();renderGame();renderRewards();
  if($("difficultySelect"))$("difficultySelect").value=state.difficulty||"medium";
  if($("difficultyDescription"))$("difficultyDescription").textContent=({easy:"Ab dem 4. aufeinanderfolgenden Tag ohne Eintrag: −10 Level-XP pro Tag.",medium:"Ab dem 2. aufeinanderfolgenden Tag ohne Eintrag: −25 Level-XP pro Tag.",hard:"Ab dem 1. inaktiven Tag: −40 Level-XP pro Tag."})[state.difficulty||"medium"];
  if($("restDayStatus"))$("restDayStatus").textContent=(state.restDays||[]).includes(today())?"Heute ist als Ruhetag markiert.":"Noch kein Ruhetag für heute eingetragen.";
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
function escapeHtml(value){return String(value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
function renderActivities(){
  const list=[...state.activities].sort((a,b)=>(b.date||"").localeCompare(a.date||"")).slice(0,20);
  $("activityHistory").innerHTML=list.length?list.map(x=>{
    const details=[];
    if(x.type==="Laufen"||x.type==="Radfahren"){if(x.distance)details.push(`${Number(x.distance).toLocaleString("de-DE")} km`);}
    if(x.type==="Schwimmen"&&x.swimDistance)details.push(`${x.swimDistance} m gesamt (${x.poolLength} m × ${x.laps})`);
    if(x.duration)details.push(`${x.duration} min`);
    if(x.pulse)details.push(`Ø ${x.pulse} bpm`);
    if(x.avgSpeed)details.push(`${Number(x.avgSpeed).toFixed(1).replace(".",",")} km/h`);
    const meta=details.length?details.join(" · "):"Keine Messwerte hinterlegt";
    return `<div class="diary-entry"><div class="diary-entry-top"><div><strong>${x.type}</strong><span>${dateFmt(x.date)}</span></div><button data-delete-activity="${x.id}">Löschen</button></div><p>${meta}</p>${x.notes?`<div class="diary-note">${escapeHtml(x.notes)}</div>`:""}</div>`;
  }).join(""):"<p class='subtle small'>Noch keine Sporteinheit eingetragen. Deine gespeicherten Trainings erscheinen hier.</p>";
}
function weekStart(){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.toISOString().slice(0,10);}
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
  const claim=e.target.closest("[data-claim]");if(claim){
    const id=claim.dataset.rewardId;state.claimedRewards=state.claimedRewards||[];
    if(!state.claimedRewards.includes(id)){state.claimedRewards.push(id);state.rewardChoices=state.rewardChoices||{};state.rewardChoices[id]=claim.dataset.claim;state.unlockedRewards=state.unlockedRewards||[];state.unlockedRewards.push({name:claim.dataset.claim,date:today(),id});await save();toast("Belohnung freigeschaltet!");}return;
  }
  const buy=e.target.closest("[data-buy]");if(buy){
    const item=(state.shopItems||[]).find(x=>x.id===buy.dataset.buy),g=getGameStats();
    if(item&&g.balance>=item.cost){state.shopSpent=(state.shopSpent||0)+item.cost;state.unlockedRewards=state.unlockedRewards||[];state.unlockedRewards.push({name:item.name,date:today(),id:item.id});await save();toast("Belohnung eingelöst! Dein Level bleibt unverändert.");}return;
  }
  const period=e.target.closest("[data-period]");if(period){state.reportPeriod=period.dataset.period;await save();return;}
  const water=e.target.closest("[data-water]");if(water){state.water.push({id:crypto.randomUUID(),date:today(),time:new Date().toISOString(),ml:Number(water.dataset.water)});await save();toast("Trinkmenge gespeichert.");return;}
  const dw=e.target.closest("[data-delete-water]");if(dw){state.water=state.water.filter(x=>x.id!==dw.dataset.deleteWater);await save();return;}
  const dwt=e.target.closest("[data-delete-weight]");if(dwt){state.weights=state.weights.filter(x=>x.id!==dwt.dataset.deleteWeight);await save();return;}
  const da=e.target.closest("[data-delete-activity]");if(da){state.activities=state.activities.filter(x=>x.id!==da.dataset.deleteActivity);await save();return;}
  const dr=e.target.closest("[data-delete-reminder]");if(dr){state.reminders=state.reminders.filter(x=>x.id!==dr.dataset.deleteReminder);await save();return;}
});
$("settingsShortcut").addEventListener("click",()=>showView("settings"));
$("difficultySelect").addEventListener("change",async e=>{state.difficulty=e.target.value;await save();});
$("restDayButton").addEventListener("click",async()=>{state.restDays=state.restDays||[];if(!state.restDays.includes(today()))state.restDays.push(today());await save();toast("Ruhetag eingetragen.");});
$("shopForm").addEventListener("submit",async e=>{e.preventDefault();const name=$("shopName").value.trim(),cost=Number($("shopCost").value);if(!name||!Number.isInteger(cost)||cost<1){toast("Bitte Belohnung und gültigen Punktwert eingeben.");return;}state.shopItems=state.shopItems||[];state.shopItems.push({id:crypto.randomUUID(),name,cost});e.target.reset();$("shopCost").value=300;await save();toast("Belohnung zum Shop hinzugefügt.");});

$("weightForm").addEventListener("submit",async e=>{e.preventDefault();const kg=Number($("weightInput").value.replace(",","."));if(!Number.isFinite(kg)||kg<20||kg>350){toast("Bitte ein gültiges Gewicht eingeben.");return;}state.weights.push({id:crypto.randomUUID(),date:today(),kg});$("weightInput").value="";await save();toast("Gewicht gespeichert.");});
$("goalsForm").addEventListener("submit",async e=>{e.preventDefault();const g=Number($("goalInput").value);if(!g||g<20||g>350){toast("Bitte ein gültiges Zielgewicht eingeben.");return;}state.goalWeight=g;state.milestones=$("milestonesInput").value.split(",").map(x=>Number(x.trim().replace(",","."))).filter(x=>x>=20&&x<=350);await save();toast("Ziele gespeichert.");});
$("waterGoalForm").addEventListener("submit",async e=>{e.preventDefault();const n=Number($("waterGoalInput").value);if(n<250||n>10000){toast("Bitte ein Ziel zwischen 250 und 10.000 ml wählen.");return;}state.waterGoal=n;await save();toast("Trinkziel gespeichert.");});
function updateActivityFields(){
  const type=$("activityType").value;
  $("runFields").classList.toggle("hidden",type!=="Laufen");
  $("swimFields").classList.toggle("hidden",type!=="Schwimmen");
  $("cycleFields").classList.toggle("hidden",type!=="Radfahren");
  $("generalFields").classList.toggle("hidden",["Laufen","Schwimmen","Radfahren"].includes(type));
}
function swimPoolMeters(){return $("swimPoolLength").value==="custom"?(Number($("swimCustomPool").value)||0):Number($("swimPoolLength").value);}
function updateSwimPreview(){const length=swimPoolMeters(),laps=Number($("swimLaps").value)||0;$("swimDistancePreview").textContent=length&&laps?`Gesamtdistanz: ${(length*laps).toLocaleString("de-DE")} Meter`:"Gesamtdistanz wird aus Bahnlänge × Bahnen berechnet.";}
function updateCyclePreview(){const km=Number($("cycleDistance").value)||0,min=Number($("cycleDuration").value)||0;$("cycleSpeedPreview").textContent=km&&min?`Durchschnittliches Tempo: ${(km/(min/60)).toFixed(1).replace(".",",")} km/h`:"Durchschnittliches Tempo wird automatisch berechnet.";}
$("activityType").addEventListener("change",updateActivityFields);
$("swimPoolLength").addEventListener("change",()=>{$("customPoolWrap").classList.toggle("hidden",$("swimPoolLength").value!=="custom");updateSwimPreview();});
["swimCustomPool","swimLaps"].forEach(id=>$(id).addEventListener("input",updateSwimPreview));
["cycleDistance","cycleDuration"].forEach(id=>$(id).addEventListener("input",updateCyclePreview));
$("activityForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const type=$("activityType").value;
  const x={id:crypto.randomUUID(),date:today(),type,notes:$("activityNotes").value.trim()};
  if(type==="Laufen"){
    x.distance=Number($("runDistance").value)||null;x.duration=Number($("runDuration").value)||null;x.pulse=Number($("runPulse").value)||null;
    if(!x.distance||!x.duration){toast("Bitte Laufdistanz und Laufzeit eintragen.");return;}
  }else if(type==="Schwimmen"){
    x.poolLength=swimPoolMeters();x.laps=Number($("swimLaps").value)||null;x.swimDistance=x.poolLength*x.laps;x.duration=Number($("swimDuration").value)||null;
    if(!x.poolLength||!x.laps){toast("Bitte Bahnlänge und Anzahl der Bahnen eintragen.");return;}
  }else if(type==="Radfahren"){
    x.distance=Number($("cycleDistance").value)||null;x.duration=Number($("cycleDuration").value)||null;
    if(!x.distance||!x.duration){toast("Bitte Radstrecke und Fahrzeit eintragen.");return;}
    x.avgSpeed=x.distance/(x.duration/60);
  }else{x.duration=Number($("activityDuration").value)||null;}
  state.activities.push(x);e.target.reset();updateActivityFields();$("customPoolWrap").classList.add("hidden");updateSwimPreview();updateCyclePreview();await save();toast("Sporteinheit im Trainingstagebuch gespeichert.");
});
$("stepsForm").addEventListener("submit",async e=>{e.preventDefault();const count=Number($("stepsInput").value);if(!Number.isInteger(count)||count<0||count>100000){toast("Bitte eine gültige Schrittzahl eingeben.");return;}state.steps=state.steps.filter(x=>x.date!==today());state.steps.push({date:today(),count});await save();toast("Schritte gespeichert.");});
$("reminderForm").addEventListener("submit",async e=>{e.preventDefault();const title=$("reminderTitle").value.trim(),time=$("reminderTime").value;if(!title||!time){toast("Bitte Text und Uhrzeit eintragen.");return;}state.reminders.push({id:crypto.randomUUID(),title,time});e.target.reset();await save();toast("Erinnerung gespeichert. Hinweis: keine Push-Mitteilung.");});
$("exportButton").addEventListener("click",()=>{const blob=new Blob([JSON.stringify({version:1,exportedAt:new Date().toISOString(),state},null,2)],{type:"application/json"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="mein-fortschritt-backup-"+today()+".json";a.click();URL.revokeObjectURL(url);toast("Backup wurde erstellt.");});
$("importInput").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;try{const data=JSON.parse(await f.text());if(!data.state||!Array.isArray(data.state.weights)||!Array.isArray(data.state.water))throw new Error();state={...state,...data.state};await save();toast("Backup importiert.");}catch{toast("Die Datei ist kein gültiges Backup.");}e.target.value="";});
$("clearDataButton").addEventListener("click",async()=>{if(!confirm("Wirklich alle lokal gespeicherten App-Daten löschen? Dieser Schritt kann nicht rückgängig gemacht werden."))return;state={weights:[],water:[],activities:[],steps:[],goalWeight:null,milestones:[],waterGoal:2500,reminders:[],difficulty:"medium",restDays:[],shopSpent:0,shopItems:[],claimedRewards:[],rewardChoices:{},unlockedRewards:[],reportPeriod:"week"};await save();toast("Alle App-Daten wurden gelöscht.");});
async function init(){
  db=await openDB();const saved=await dbGet();if(saved)state={...state,...saved};
  state.restDays=state.restDays||[];state.shopItems=state.shopItems||[];state.claimedRewards=state.claimedRewards||[];state.rewardChoices=state.rewardChoices||{};state.unlockedRewards=state.unlockedRewards||[];state.shopSpent=state.shopSpent||0;state.difficulty=state.difficulty||"medium";
  if(!state.shopItems.length)state.shopItems=[
    {id:"starter_movie",name:"Kinobesuch",cost:350},
    {id:"starter_wellness",name:"Wellness- oder Saunatag",cost:650},
    {id:"starter_food",name:"Essen bestellen",cost:450},
    {id:"starter_sport",name:"Neues Sportaccessoire",cost:900},
    {id:"starter_day",name:"Besonderer Ausflug",cost:1200}
  ];
  const d=new Date();$("dailyQuote").textContent=["Du musst nicht perfekt sein. Bleib einfach dran.","Kleine Schritte ergeben große Veränderungen.","Heute zählt nicht Perfektion, sondern dass du weitermachst.","Dein Fortschritt entsteht durch die Dinge, die du regelmäßig tust."][d.getDate()%4];
  if("serviceWorker" in navigator && location.protocol!=="file:"){try{await navigator.serviceWorker.register("./sw.js");}catch(err){console.warn("Service Worker konnte nicht registriert werden",err);}}
  render();showView("dashboard");
}
init().catch(err=>{console.error(err);toast("Speicher konnte nicht geöffnet werden. Bitte Safari neu laden.");});
