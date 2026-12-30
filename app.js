"use strict";
{
/* ---------- Grundlagen ---------- */
const $=s=>document.querySelector(s),app=$('#app'),dlg=$('#dlg');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>{const x=parseFloat(String(v).replace(',','.'));return Number.isFinite(x)?x:null};
const f=x=>x==null?'':String(Math.round(x*100)/100).replace('.',',');
const DAY=864e5,mid=t=>{const d=new Date(t);d.setHours(0,0,0,0);return+d};
const ago=t=>{const n=Math.round((mid(Date.now())-mid(t))/DAY);return n===0?'heute':n===1?'gestern':`vor ${n} Tagen`};
const dt=(t,o={day:'2-digit',month:'2-digit',year:'numeric'})=>new Date(t).toLocaleDateString('de-AT',o);
const mmss=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const PREVIEW=!!window.claude;
const COL=[['--red','#fff'],['--blue','#fff'],['--yel','#17181a'],['--grn','#fff']];
const cs=i=>`--c:var(${COL[i%4][0]});--ci:${COL[i%4][1]}`;
const MUS=['Brust','Rücken','Schultern','Bizeps','Trizeps','Beine','Gesäß','Waden','Bauch','Unterarme','Nacken'];
const TYP={bar:'Langhantel (20 kg)',ez:'SZ-Stange',db:'Kurzhantel',cable:'Kabelzug',machine:'Maschine',smith:'Multipresse',bw:'Körpergewicht',other:'Sonstiges'};
const STEP={bar:2.5,ez:2.5,db:2,cable:2.5,machine:5,smith:2.5,bw:5,other:2.5};
/* Deutsche Namen für Übungen aus dem Jefit-Verlauf: Name, Muskel, Gerät */
const DE={'Barbell Bench Press':['Bankdrücken','Brust','bar'],'Cable Rope Face Pull':['Face Pull am Seil','Schultern','cable'],'EZ Bar Curl':['SZ-Curls','Bizeps','ez'],'Dumbbell Incline Bench Press':['Schrägbankdrücken Kurzhantel','Brust','db'],'Barbell Bent-Over Row':['Langhantelrudern vorgebeugt','Rücken','bar'],'Dumbbell Incline Curl':['Schrägbank-Curls','Bizeps','db'],'Dumbbell Lateral Raise':['Seitheben Kurzhantel','Schultern','db'],'Cable Kneeling Crunch (Rope)':['Kabel-Crunch kniend','Bauch','cable'],'Pull-Up':['Klimmzüge','Rücken','bw'],'Cable Lat Pulldown (Wide Grip)':['Latzug breit','Rücken','cable'],'Cable Lateral Raise':['Seitheben am Kabel','Schultern','cable'],'Dumbbell Seated Shoulder Press':['Schulterdrücken sitzend Kurzhantel','Schultern','db'],'Hanging Leg Raise':['Beinheben hängend','Bauch','bw'],'Barbell Squat':['Kniebeuge','Beine','bar'],'Barbell Romanian Deadlift':['Rumänisches Kreuzheben','Beine','bar'],'Cable Pallof Press with Rotation':['Pallof Press mit Rotation','Bauch','cable'],'Calf Press On Leg Press':['Wadendrücken an der Beinpresse','Waden','machine'],'Dumbbell One-Arm Row':['Einarmiges Kurzhantelrudern','Rücken','db'],'Machine Seated Leg Curl':['Beinbeuger sitzend','Beine','machine'],'Dumbbell Incline Bench Row':['Kurzhantelrudern auf Schrägbank','Rücken','db'],'Barbell Ab Rollout (Kneeling)':['Ab-Rollout kniend','Bauch','bw'],'Cable Tricep Pushdown (Rope)':['Trizepsdrücken am Seil','Trizeps','cable'],'Barbell Incline Bench Press':['Schrägbankdrücken Langhantel','Brust','bar'],'Machine Inner Chest Press':['Brustpresse innen','Brust','machine'],'Machine Lat Pulldown':['Latzug Maschine','Rücken','machine'],'Cable Seated Row':['Rudern am Kabel sitzend','Rücken','cable'],'Dumbbell Fly':['Fliegende Kurzhantel','Brust','db'],'EZ Bar Decline Close Grip Skull Crusher':['Skull Crusher negativ, SZ eng','Trizeps','ez'],'Cable Grip Lat Pulldown (Narrow Grip)':['Latzug eng','Rücken','cable'],'Dumbbell Alternating Hammer Curl':['Hammercurls im Wechsel','Bizeps','db'],'Barbell Deadlift':['Kreuzheben','Rücken','bar'],'Barbell Hip Thrust':['Hip Thrust','Gesäß','bar'],'Machine Leg Press':['Beinpresse','Beine','machine'],'Machine Reverse Fly':['Reverse Fly Maschine','Schultern','machine'],'Cable Rope Overhead Tricep Extension':['Trizepsstrecken über Kopf am Seil','Trizeps','cable'],'Smith Machine Incline Bench Press':['Schrägbankdrücken Multipresse','Brust','smith'],'Machine Seated Row':['Rudern Maschine sitzend','Rücken','machine'],'Cable Reverse Fly':['Reverse Fly am Kabel','Schultern','cable'],'Leverage Decline Chest Press':['Negativ-Brustpresse','Brust','machine'],'Weight Plate Rotation':['Rumpfdrehen mit Scheibe','Bauch','other'],'Barbell Shoulder Press':['Schulterdrücken Langhantel','Schultern','bar'],'Barbell Standing Calf Raise':['Wadenheben stehend Langhantel','Waden','bar'],'Dumbbell Bulgarian Split Squat':['Bulgarian Split Squat','Beine','db'],'Machine Hip Abduction':['Abduktoren Maschine','Gesäß','machine'],'Machine Kneeling Leg Curl':['Beinbeuger kniend','Beine','machine'],'Machine Leg Press (Narrow Stance)':['Beinpresse eng','Beine','machine'],'Machine Seated Calf Raise':['Wadenheben sitzend','Waden','machine']};

/* ---------- Speicher ---------- */
let db=null,state,sessions=[],active=null,lib=null,tab='heute',sub=null;
const fresh=()=>({v:1,days:[],ex:{},set:{lang:'de',sound:true,backup:0}});
const openDB=()=>new Promise((ok,no)=>{const q=indexedDB.open('satzbuch',1);q.onupgradeneeded=()=>{q.result.createObjectStore('kv');q.result.createObjectStore('sessions',{keyPath:'id'})};q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);q.onblocked=()=>no(Error('blockiert'))});
const tx=(stores,fn)=>db?new Promise((ok,no)=>{const t=db.transaction(stores,'readwrite');fn(t);t.oncomplete=()=>ok();t.onerror=t.onabort=()=>no(t.error)}).catch(e=>say('Speichern fehlgeschlagen: '+(e?.message||e)+'. Bitte Backup erstellen.')):Promise.resolve();
const all=(s,keys)=>new Promise((ok,no)=>{const q=db.transaction(s).objectStore(s)[keys?'getAllKeys':'getAll']();q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
const saveState=()=>tx(['kv'],t=>t.objectStore('kv').put(state,'state'));
const saveActive=()=>tx(['kv'],t=>active?t.objectStore('kv').put(active,'active'):t.objectStore('kv').delete('active'));
const saveSession=s=>tx(['sessions'],t=>t.objectStore('sessions').put(s));
const saveAll=()=>tx(['kv','sessions'],t=>{t.objectStore('kv').put(state,'state');const s=t.objectStore('sessions');s.clear();sessions.forEach(x=>s.put(x))});
const sortS=()=>sessions.sort((a,b)=>b.start-a.start);

/* ---------- Dialoge ---------- */
let msgT;const say=t=>{const m=$('#msg');m.textContent=t;m.hidden=false;clearTimeout(msgT);msgT=setTimeout(()=>m.hidden=true,4500)};
const sheet=html=>{dlg.innerHTML=html;if(!dlg.open)dlg.showModal();dlg.scrollTop=0};
const ask=(title,text,yes,fn,danger)=>{sheet(`<h3>${esc(title)}</h3><p style="margin-top:8px">${esc(text)}</p><div class="row" style="margin-top:16px"><button class="b l grow" data-a="close">Abbrechen</button><button class="b grow" id="yes" ${danger?'style="background:var(--red);color:#fff"':''}>${esc(yes)}</button></div>`);$('#yes').onclick=()=>{dlg.close();fn()}};

/* ---------- Trainingslogik ---------- */
const X=id=>state.ex[id]||{n:'Übung',de:'Übung',m:'',t:'other',step:2.5};
const nm=id=>{const x=X(id);return state.set.lang==='de'?(x.de||x.n):x.n};
const work=s=>s.filter(x=>!x.wu);
const e1=s=>(s.w||0)*(1+s.r/30);
const lastOf=(eid,before=Infinity)=>{for(const s of sessions)if(s.start<before){const e=s.ex.find(e=>e.eid===eid&&work(e.sets).length);if(e)return{s,sets:work(e.sets)}}return null};
/* Vorschlag: Alle Arbeitssätze am Ziel und gleich schwer -> steigern, sonst Werte vom letzten Mal. */
const suggest=(eid,n)=>{
  const l=lastOf(eid);if(!l)return null;
  const x=X(eid),g=x.goal,top=Math.max(...l.sets.map(s=>s.w||0));
  const same=l.sets.every(s=>(s.w||0)===top);
  const hit=g&&g.length&&same&&l.sets.length>=Math.min(g.length>1?g.length:n,n)&&l.sets.every((s,i)=>s.r>=g[Math.min(i,g.length-1)]);
  const at=i=>hit?{w:top+x.step,r:g[Math.min(i,g.length-1)]}:{w:l.sets[Math.min(i,l.sets.length-1)].w,r:l.sets[Math.min(i,l.sets.length-1)].r};
  return{hit,at,l,top};
};
const wt=(w,eid)=>X(eid).t==='bw'?(w?`+${f(w)} kg`:'ohne Zusatzgewicht'):`${f(w||0)} kg`;
const setTxt=(s,eid)=>X(eid).t==='bw'&&!s.w?`${s.r} Wdh.`:`${X(eid).t==='bw'?'+':''}${f(s.w||0)} × ${s.r}`;
const dayOf=s=>{ // Jefit speichert den Plantag nicht verlässlich, daher über die Übungen zuordnen
  if(s.day&&state.days.some(d=>d.id===s.day))return state.days.find(d=>d.id===s.day);
  let best=null,b=0;for(const d of state.days){const k=s.ex.filter(e=>d.ex.some(p=>p.eid===e.eid)).length/Math.max(s.ex.length,d.ex.length);if(k>b){b=k;best=d}}
  return b>=.5?best:null};
const sName=s=>{const d=dayOf(s);if(d)return d.name;if(s.name)return s.name;const c={};s.ex.forEach(e=>{const m=X(e.eid).m;if(m)c[m]=(c[m]||0)+1});return Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]).join(' + ')||'Training'};
const lastDay=d=>sessions.find(s=>dayOf(s)===d);
const nextDay=()=>state.days.filter(d=>d.ex.length).map(d=>[d,lastDay(d)?.start||0]).sort((a,b)=>a[1]-b[1])[0]?.[0];
const bestOf=(eid,before)=>{let b=0;for(const s of sessions)if(s.start<before)for(const e of s.ex)if(e.eid===eid)for(const t of work(e.sets))b=Math.max(b,X(eid).t==='bw'?t.r+(t.w||0)/100:e1(t));return b};

/* ---------- Hantelbild: Scheiben pro Seite bei 20-kg-Stange ---------- */
const PL=[[25,'#c8102e',52],[20,'#0a4fa3',52],[15,'#f5b800',46],[10,'#15803d',40],[5,'#f4f4f2',30],[2.5,'#17181a',24],[1.25,'#9a9da2',19]];
const plates=w=>{let r=(w-20)/2,o=[];if(r<0)return null;for(const p of PL)while(r>=p[0]-1e-6){o.push(p);r-=p[0]}return{o,rest:Math.round(r*200)/100}};
const barbell=(w,cap)=>{const p=plates(w);if(!p)return'';const W=340;let L='',x=112;
  for(const[k,c,h]of p.o){const d=k>=10?13:8;for(const q of[x-d,W-x])L+=`<rect x="${q}" y="${58-h}" width="${d-1.5}" height="${h*2}" rx="2.5" fill="${c}" stroke="#fff" stroke-opacity=".55"/>`;x-=d}
  const txt=p.o.length?'Pro Seite: '+p.o.map(q=>f(q[0])).join(' + ')+' kg':'Nur die Stange';
  return`<svg class="bar" viewBox="0 0 ${W} 116" role="img" aria-label="${f(w)} kg. ${txt}"><rect x="20" y="55" width="300" height="6" rx="3" fill="#8d9096"/><rect x="112" y="51" width="6" height="14" fill="#6b6e73"/><rect x="222" y="51" width="6" height="14" fill="#6b6e73"/>${L}</svg>${cap?`<div class="s">${txt}${p.rest?` (${f(p.rest)} kg nicht steckbar)`:''}</div>`:''}`};

/* ---------- Ansichten ---------- */
const NAV=[['heute','Heute'],['verlauf','Verlauf'],['werte','Fortschritt'],['plan','Pläne'],['mehr','Mehr']];
const go=(t,s=null)=>{tab=t;sub=s;render();scrollTo(0,0)};
const render=()=>{
  $('#nav').innerHTML=NAV.map(([k,l])=>`<button data-a="tab" data-v="${k}" ${k===tab?'aria-current="page"':''}>${k==='heute'&&active?'Training':l}</button>`).join('');
  app.innerHTML=({heute:active?vTrain:vHeute,verlauf:sub?vDetail:vVerlauf,werte:sub?vEx:vWerte,plan:sub?vTag:vPlan,mehr:vMehr})[tab]();
  if(tab==='werte'&&sub)draw();
};
const vHeute=()=>{
  if(!state.days.length&&!sessions.length)return`<div class="hero" style="${cs(0)}"><h1>Satzbuch</h1>${barbell(100)}<p style="margin:14px 0 18px">Übernimm zuerst deine Trainings aus Jefit oder lege einen eigenen Plan an.</p><button class="b w" data-a="import">Jefit-Export oder Backup laden</button></div><button class="b l w" style="margin-top:14px" data-a="tab" data-v="plan">Eigenen Plan anlegen</button>`;
  const d=nextDay(),i=state.days.indexOf(d);let h='';
  if(d){const l=lastDay(d),b=d.ex.find(e=>X(e.eid).t==='bar'),sg=b&&suggest(b.eid,b.sets);
    h=`<div class="hero" style="${cs(i)}"><div>Als Nächstes dran</div><h1>${esc(d.name)}</h1><div>${l?'Zuletzt '+ago(l.start):'Noch nie trainiert'}</div>${sg?barbell(sg.at(0).w||20):''}
    <ul>${d.ex.map(e=>{const g=suggest(e.eid,e.sets);return`<li><span>${esc(nm(e.eid))}</span><span class="n">${g?(g.hit?'↑ ':'')+(X(e.eid).t==='bw'&&!g.at(0).w?g.at(0).r+' Wdh.':wt(g.at(0).w,e.eid)):e.sets+' Sätze'}</span></li>`}).join('')}</ul>
    <button class="b w" data-a="start" data-v="${d.id}">${esc(d.name)} starten</button></div>`}
  const rest=state.days.filter(x=>x!==d);
  h+=`<h2>Anderes Training</h2>`+rest.map(x=>{const l=lastDay(x);return`<button class="li" data-a="start" data-v="${x.id}"><span class="dot" style="${cs(state.days.indexOf(x))}"></span><span class="grow"><b>${esc(x.name)}</b><br><span class="m s">${x.ex.length} Übungen${l?', zuletzt '+ago(l.start):''}</span></span><span>Starten</span></button>`}).join('')+`<button class="li" data-a="start" data-v=""><span class="dot" style="--c:var(--line)"></span><span class="grow"><b>Freies Training</b><br><span class="m s">Übungen unterwegs auswählen</span></span><span>Starten</span></button>`;
  const w0=mid(Date.now())-((new Date().getDay()+6)%7)*DAY,wk=[...Array(8)].map((_,k)=>{const a=new Date(w0);a.setDate(a.getDate()-7*(7-k));const z=new Date(a);z.setDate(z.getDate()+7);return[a,sessions.filter(s=>s.start>=+a&&s.start<+z).length]}),mx=Math.max(4,...wk.map(x=>x[1]));
  h+=`<h2>Trainings pro Woche</h2><div class="weeks">${wk.map(([a,n])=>`<div>${n||''}<i style="height:${n/mx*48}px"></i>${a.getDate()}.${a.getMonth()+1}.</div>`).join('')}</div>`;
  if(!PREVIEW&&sessions.length&&Date.now()-state.set.backup>14*DAY)h+=`<h2>Backup fällig</h2><p>${state.set.backup?'Letztes Backup '+ago(state.set.backup)+'.':'Du hast noch kein Backup.'} Ohne Backup sind die Daten weg, wenn du die App löschst.</p><button class="b l w" data-a="export">Backup sichern</button>`;
  return h};

const vTrain=()=>{let h=`<div class="top row"><div class="grow"><h1>${esc(active.name)}</h1><span class="m">Begonnen um ${new Date(active.start).toLocaleTimeString('de-AT',{hour:'2-digit',minute:'2-digit'})}</span></div><button class="b" data-a="finish">Fertig</button></div>`;
  h+=active.ex.map((e,i)=>{const x=X(e.eid),g=suggest(e.eid,e.n||3),nx=e.sets.find(s=>!s.done)||e.sets.at(-1);
    return`<section class="ex" id="ex${i}"><div class="row"><h3 class="grow">${esc(nm(e.eid))}</h3><button class="m" data-a="exmenu" data-i="${i}" style="padding:0 6px">Ändern</button></div>
    <div class="s">${g?.hit?`<span class="up">Ziel erreicht, heute ${wt(g.top+x.step,e.eid)}</span>`:x.goal?`<span class="m">Ziel ${x.goal.join(' / ')}, dann +${f(x.step)} kg</span>`:'<span class="m">Kein Steigerungsziel gesetzt</span>'}${x.note?`<br><span class="m">${esc(x.note)}</span>`:''}</div>
    ${x.t==='bar'&&nx?`<div id="bb${i}">${barbell(nx.w??nx.pw??20,true)}</div>`:''}
    ${e.sets.map((s,j)=>row(e,i,s,j,g)).join('')}
    <div class="row" style="margin-top:6px"><button class="b l s grow" data-a="addset" data-i="${i}">+ Satz</button><button class="b l s grow" data-a="addwu" data-i="${i}">+ Aufwärmsatz</button></div></section>`}).join('');
  return h+`<button class="b l w" style="margin-top:18px" data-a="pick" data-v="train">+ Übung hinzufügen</button><button class="b d w" data-a="discard">Training verwerfen</button>`};
const row=(e,i,s,j,g)=>{const k=work(e.sets.slice(0,j)).length,l=!s.wu&&g?.l.sets[k];
  return`<div class="st ${s.done?'done':''}"><button class="no" data-a="setmenu" data-i="${i}" data-j="${j}" aria-label="Satz ${k+1} Optionen">${s.wu?'W':k+1}</button><span class="m s n">${s.wu?'Aufwärmen':l?setTxt(l,e.eid):'neu'}</span>
  <input id="w${i}-${j}" inputmode="decimal" autocomplete="off" aria-label="Gewicht in kg" data-f="w" data-i="${i}" data-j="${j}" value="${f(s.w)}" placeholder="${X(e.eid).t==='bw'&&!s.pw?'+0':f(s.pw)||'kg'}">
  <input id="r${i}-${j}" inputmode="numeric" autocomplete="off" aria-label="Wiederholungen" data-f="r" data-i="${i}" data-j="${j}" value="${f(s.r)}" placeholder="${s.pr??'Wdh.'}">
  <button class="ck" data-a="check" data-i="${i}" data-j="${j}" aria-pressed="${!!s.done}" aria-label="Satz erledigt">✓</button></div>`};

const vVerlauf=()=>{let m='';return`<div class="top"><h1>Verlauf</h1><p class="m">${sessions.length} Trainings${sessions.length?' seit '+dt(sessions.at(-1).start):''}</p></div>`+sessions.map(s=>{const k=dt(s.start,{month:'long',year:'numeric'}),d=dayOf(s),v=s.ex.reduce((a,e)=>a+work(e.sets).reduce((b,t)=>b+(t.w||0)*t.r,0),0);let h='';if(k!==m){m=k;h=`<h2>${k}</h2>`}
  return h+`<button class="li" data-a="open" data-v="${esc(s.id)}"><span class="dot" style="${d?cs(state.days.indexOf(d)):'--c:var(--line)'}"></span><span class="grow"><b>${esc(sName(s))}</b><br><span class="m s">${dt(s.start,{weekday:'short',day:'numeric',month:'numeric'})}, ${Math.max(1,Math.round((s.end-s.start)/6e4))} min, ${s.ex.length} ${s.ex.length===1?'Übung':'Übungen'}</span></span><span class="n s">${Math.round(v).toLocaleString('de-AT')} kg</span></button>`}).join('')};
const vDetail=()=>{const s=sessions.find(x=>x.id===sub.id);if(!s){sub=null;return vVerlauf()}
  return`<div class="top"><button data-a="tab" data-v="verlauf">‹ Verlauf</button><h1>${esc(sName(s))}</h1><p class="m">${dt(s.start,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}, ${Math.max(1,Math.round((s.end-s.start)/6e4))} min</p></div>`+
  s.ex.map((e,i)=>`<h2>${esc(nm(e.eid))}</h2>`+(sub.edit?e.sets.map((t,j)=>`<div class="row" style="padding:4px 0"><span class="m" style="width:30px">${t.wu?'W':j+1}</span><input inputmode="decimal" aria-label="Gewicht in kg" data-e="w" data-i="${i}" data-j="${j}" value="${f(t.w)}" placeholder="kg"><input inputmode="numeric" aria-label="Wiederholungen" data-e="r" data-i="${i}" data-j="${j}" value="${t.r}"><button aria-label="Satz löschen" style="width:44px;flex:none" data-a="delset" data-i="${i}" data-j="${j}">✕</button></div>`).join(''):`<div class="n">${e.sets.map(t=>(t.wu?'<span class="m">W </span>':'')+setTxt(t,e.eid)).join(' &nbsp; ')}</div>`)).join('')+
  `<button class="b l w" style="margin-top:26px" data-a="edit">${sub.edit?'Fertig':'Bearbeiten'}</button><button class="b d w" data-a="delsession">Training löschen</button>`};

const vWerte=()=>{const c={};sessions.forEach(s=>s.ex.forEach(e=>{(c[e.eid]??={n:0,t:s.start}).n++}));
  const wk=sessions.filter(s=>s.start>Date.now()-7*DAY),mu={};wk.forEach(s=>s.ex.forEach(e=>{const m=X(e.eid).m||'Sonstige';mu[m]=(mu[m]||0)+work(e.sets).length}));const ml=Object.entries(mu).sort((a,b)=>b[1]-a[1]),mx=Math.max(1,...ml.map(x=>x[1]));
  return`<div class="top"><h1>Fortschritt</h1></div><h2>Arbeitssätze in den letzten 7 Tagen</h2>${ml.map(([m,n])=>`<div class="mb"><span>${esc(m)}</span><i style="width:${n/mx*100}%"></i><b class="n">${n}</b></div>`).join('')||'<p class="m">Noch keine Trainings in diesem Zeitraum.</p>'}
  <h2>Übungen</h2>`+Object.entries(c).sort((a,b)=>b[1].t-a[1].t||b[1].n-a[1].n).map(([id,x])=>`<button class="li" data-a="exopen" data-v="${esc(id)}"><span class="grow"><b>${esc(nm(id))}</b><br><span class="m s">${x.n}-mal, zuletzt ${ago(x.t)}</span></span><span aria-hidden="true">›</span></button>`).join('')};
const series=id=>sessions.map(s=>{const e=s.ex.find(e=>e.eid===id),k=e&&work(e.sets);if(!k?.length)return null;const bw=X(id).t==='bw'&&k.every(t=>!t.w);return{t:s.start,v:bw?Math.max(...k.map(t=>t.r)):Math.max(...k.map(e1)),k,bw}}).filter(Boolean).reverse();
const vEx=()=>{const a=series(sub),x=X(sub),bw=x.t==='bw',h=Math.max(...a.map(p=>Math.max(...p.k.map(t=>t.w||0)))),b=a.reduce((m,p)=>p.v>m.v?p:m,a[0]);
  return`<div class="top"><button data-a="tab" data-v="werte">‹ Fortschritt</button><h1>${esc(nm(sub))}</h1></div><div class="row" style="margin:12px 0;gap:26px"><div><div style="font-size:30px;font-weight:800" class="n">${bw?b.v+' Wdh.':f(Math.round(b.v*10)/10)+' kg'}</div><span class="m s">${bw?'Bester Satz':'Bestes geschätztes 1RM'}, ${dt(b.t)}</span></div>${bw?'':`<div><div style="font-size:30px;font-weight:800" class="n">${f(h)} kg</div><span class="m s">Schwerstes Gewicht</span></div>`}</div>
  <svg id="ch" width="100%" height="200" role="img" aria-label="Verlauf über ${a.length} Trainings"></svg><p class="m s">${bw?'Meiste Wiederholungen in einem Satz.':'Geschätztes 1RM (Gewicht × (1 + Wiederholungen ÷ 30)), bester Satz je Training.'}</p>
  <button class="b l w" data-a="exset" data-v="${esc(sub)}">Ziel, Schritt und Notiz ändern</button><h2>Alle Trainings</h2>${[...a].reverse().map(p=>`<div class="li"><span class="m s" style="width:84px">${dt(p.t)}</span><span class="grow n">${p.k.map(t=>setTxt(t,sub)).join(' &nbsp; ')}</span></div>`).join('')}`};
const draw=()=>{const s=$('#ch');if(!s)return;const a=series(sub),W=s.clientWidth||340,H=200,L=38,lo=Math.min(...a.map(p=>p.v)),hi=Math.max(...a.map(p=>p.v)),pad=(hi-lo||hi*.2||1)*.15,y0=Math.max(0,lo-pad),y1=hi+pad,t0=a[0].t,t1=a.at(-1).t;
  const px=t=>t1===t0?W/2:L+6+(t-t0)/(t1-t0)*(W-L-16),py=v=>H-26-(v-y0)/(y1-y0)*(H-40);
  s.innerHTML=[lo,hi].filter((v,i,q)=>q.indexOf(v)===i).map(v=>`<line x1="${L}" x2="${W}" y1="${py(v)}" y2="${py(v)}" stroke="var(--line)"/><text x="0" y="${py(v)+4}">${Math.round(v)}</text>`).join('')+`<polyline fill="none" stroke="var(--red)" stroke-width="2.5" stroke-linejoin="round" points="${a.map(p=>px(p.t)+','+py(p.v)).join(' ')}"/>`+a.map(p=>`<circle cx="${px(p.t)}" cy="${py(p.v)}" r="3.5" fill="var(--red)"/>`).join('')+`<text x="${L}" y="${H-4}">${dt(t0,{month:'short',year:'2-digit'})}</text>${t1>t0?`<text x="${W-4}" y="${H-4}" text-anchor="end">${dt(t1,{month:'short',year:'2-digit'})}</text>`:''}`};
addEventListener('resize',()=>{if(tab==='werte'&&sub)draw()});

const vPlan=()=>`<div class="top"><h1>Pläne</h1></div>`+state.days.map((d,i)=>`<button class="li" data-a="day" data-v="${d.id}"><span class="dot" style="${cs(i)}"></span><span class="grow"><b>${esc(d.name)}</b><br><span class="m s">${d.ex.map(e=>esc(nm(e.eid))).join(', ')||'Noch leer'}</span></span><span aria-hidden="true">›</span></button>`).join('')+`<button class="b w" style="margin-top:18px" data-a="newday">Neuen Trainingstag anlegen</button>`;
const vTag=()=>{const d=state.days.find(x=>x.id===sub);if(!d){sub=null;return vPlan()}
  return`<div class="top"><button data-a="tab" data-v="plan">‹ Pläne</button><label><span>Name</span><input id="dn" data-p="name" value="${esc(d.name)}"></label></div>`+d.ex.map((e,i)=>`<div class="pe"><div class="row"><b class="grow">${esc(nm(e.eid))}</b><button data-a="mv" data-i="${i}" data-v="-1" aria-label="Nach oben">↑</button><button data-a="mv" data-i="${i}" data-v="1" aria-label="Nach unten">↓</button><button data-a="rmx" data-i="${i}" aria-label="Entfernen">✕</button></div><div class="row"><label class="grow"><span>Sätze</span><input inputmode="numeric" data-p="sets" data-i="${i}" value="${e.sets}"></label><label class="grow"><span>Pause (s)</span><input inputmode="numeric" data-p="rest" data-i="${i}" value="${e.rest}"></label><button data-a="exset" data-v="${esc(e.eid)}" style="width:auto;padding:0 14px;align-self:flex-end;margin-bottom:12px">Ziel</button></div></div>`).join('')+`<button class="b w" style="margin-top:18px" data-a="pick" data-v="plan">+ Übung hinzufügen</button><button class="b d w" data-a="delday">Trainingstag löschen</button>`};

const vMehr=()=>`<div class="top"><h1>Mehr</h1></div><h2>Daten</h2><p class="m">${sessions.length} Trainings, ${sessions.reduce((a,s)=>a+s.ex.reduce((b,e)=>b+e.sets.length,0),0)} Sätze, ${Object.keys(state.ex).length} Übungen. Alles liegt nur auf diesem Gerät.</p>
  ${PREVIEW?'<p>Dies ist die Vorschau. Backups und der Betrieb ohne Internet funktionieren erst in der installierten App.</p>':`<button class="b w" data-a="export">Backup sichern</button><p class="m s" style="margin-top:8px">${state.set.backup?'Letztes Backup '+ago(state.set.backup):'Noch kein Backup'}. Am besten in iCloud Drive ablegen.</p>`}
  <button class="b l w" data-a="import">Jefit-Export oder Backup laden</button>
  <h2>Einstellungen</h2><label><span>Übungsnamen</span><select id="lang" data-s="lang"><option value="de" ${state.set.lang==='de'?'selected':''}>Deutsch</option><option value="en" ${state.set.lang==='en'?'selected':''}>Original (Jefit)</option></select></label>
  <label><span>Ton am Ende der Pause</span><select id="snd" data-s="sound"><option value="1" ${state.set.sound?'selected':''}>An</option><option value="" ${state.set.sound?'':'selected'}>Aus</option></select></label>
  <p class="m s">Der Pausentimer meldet sich nur, solange die App offen ist. Während des Trainings bleibt das Display deshalb an.</p>
  <h2>Zurücksetzen</h2><button class="b d w" data-a="wipe">Alle Daten löschen</button><p class="m s">Übungsliste: free-exercise-db (gemeinfrei).${db?'':' Achtung: Dieser Browser erlaubt kein dauerhaftes Speichern.'}</p>`;

/* ---------- Übungen auswählen und einstellen ---------- */
const picker=async(target)=>{
  sheet(`<h3>Übung auswählen</h3><label><span>Suche</span><input id="q" autocomplete="off" placeholder="z. B. Rudern oder Bench"></label><div id="hits"></div><button class="b l w" style="margin-top:14px" data-a="close">Schließen</button>`);
  if(!lib)try{lib=await(await fetch('exercises.json')).json()}catch{lib=[]}
  const show=()=>{const q=$('#q');if(!q)return;const w=q.value.toLowerCase().split(/\s+/).filter(Boolean),ok=t=>w.every(k=>t.toLowerCase().includes(k));
    const own=Object.entries(state.ex).filter(([,x])=>ok(x.n+' '+(x.de||'')+' '+x.m)),names=new Set(Object.values(state.ex).map(x=>x.n));
    const more=w.length?lib.filter(l=>!names.has(l[0])&&ok(l[0]+' '+l[1])).slice(0,40):[];
    $('#hits').innerHTML=own.slice(0,60).map(([id])=>`<button class="li" data-x="${esc(id)}"><span class="grow">${esc(nm(id))}<br><span class="m s">${esc(X(id).m)}</span></span></button>`).join('')+(more.length?'<h2>Aus der Übungsliste (englisch)</h2>':'')+more.map(l=>`<button class="li" data-l="${lib.indexOf(l)}"><span class="grow">${esc(l[0])}<br><span class="m s">${esc(l[1])}</span></span></button>`).join('')+(q.value.trim()?`<button class="li" data-new="1"><b>„${esc(q.value.trim())}“ neu anlegen</b></button>`:'')};
  if(!$('#q'))return;$('#q').oninput=show;show();
  $('#hits').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;let id=b.dataset.x;
    if(!id){id='x'+uid();const l=b.dataset.l!=null?lib[b.dataset.l]:[$('#q').value.trim(),'','other'];state.ex[id]={n:l[0],de:l[0],m:l[1],t:l[2],step:STEP[l[2]],goal:null,note:''};saveState()}
    if(target==='plan'){state.days.find(d=>d.id===sub).ex.push({eid:id,sets:3,rest:90});saveState()}else{active.ex.push(mkEx({eid:id,sets:3,rest:90}));saveActive()}
    dlg.close();render();if(b.dataset.new)exset(id)}};
const exset=id=>{const x=X(id);sheet(`<h3>${esc(nm(id))}</h3><label><span>Name</span><input id="xn" value="${esc(state.set.lang==='de'?x.de||x.n:x.n)}"></label><label><span>Ziel-Wiederholungen, danach wird gesteigert (leer = kein Ziel)</span><input id="xg" value="${(x.goal||[]).join(' / ')}" placeholder="10 / 10 / 10"></label><label><span>Steigerung in kg</span><input id="xs" inputmode="decimal" value="${f(x.step)}"></label><label><span>Gerät</span><select id="xt">${Object.entries(TYP).map(([k,v])=>`<option value="${k}" ${k===x.t?'selected':''}>${v}</option>`).join('')}</select></label><label><span>Muskelgruppe</span><select id="xm"><option value="">Keine</option>${MUS.map(m=>`<option ${m===x.m?'selected':''}>${m}</option>`).join('')}</select></label><label><span>Notiz</span><textarea id="xo" rows="3">${esc(x.note)}</textarea></label><div class="row"><button class="b l grow" data-a="close">Abbrechen</button><button class="b grow" id="xok">Speichern</button></div>`);
  $('#xok').onclick=()=>{const n=$('#xn').value.trim();if(n)x[state.set.lang==='de'?'de':'n']=n;const g=($('#xg').value.match(/\d+/g)||[]).map(Number).filter(v=>v>0);x.goal=g.length?g:null;x.step=num($('#xs').value)||STEP[$('#xt').value];x.t=$('#xt').value;x.m=$('#xm').value;x.note=$('#xo').value.trim();saveState();if(active){active.ex.filter(e=>e.eid===id).forEach(plan);saveActive()}dlg.close();render()}};

/* ---------- Training ---------- */
const plan=e=>{const g=suggest(e.eid,e.n);let k=0;for(const s of e.sets){if(s.wu)continue;const a=g?.at(k++);s.pw=a?.w??null;s.pr=a?.r??X(e.eid).goal?.[0]??null}return e};
const mkEx=p=>plan({eid:p.eid,rest:p.rest,n:p.sets,sets:[...Array(p.sets)].map(()=>({w:null,r:null,done:false}))});
const start=id=>{const d=state.days.find(x=>x.id===id),t=Date.now();active={id:'s'+t,start:t,day:d?.id||null,name:d?.name||'Freies Training',ex:(d?.ex||[]).map(mkEx)};saveActive();awake();go('heute')};
const finish=()=>{const n=active.ex.reduce((a,e)=>a+e.sets.filter(s=>s.done).length,0),o=active.ex.reduce((a,e)=>a+e.sets.filter(s=>!s.done).length,0);
  if(!n)return say('Noch kein Satz abgehakt.');
  ask('Training beenden?',`${n} Sätze werden gespeichert.${o?` ${o} nicht abgehakte Sätze entfallen.`:''}`,'Speichern',async()=>{
    const s={id:active.id,start:active.start,end:Date.now(),day:active.day,name:active.name,ex:active.ex.map(e=>({eid:e.eid,sets:e.sets.filter(t=>t.done).map(t=>({w:t.w||null,r:t.r,...(t.wu?{wu:1}:{})}))})).filter(e=>e.sets.length)};
    const pr=s.ex.filter(e=>{const old=bestOf(e.eid,s.start);return old&&Math.max(0,...work(e.sets).map(t=>X(e.eid).t==='bw'?t.r+(t.w||0)/100:e1(t)))>old+.01}).map(e=>nm(e.eid));
    sessions.push(s);sortS();await saveSession(s);active=null;await saveActive();stopRest();sleepy();go('verlauf',{id:s.id});say(pr.length?'Gespeichert. Neue Bestwerte: '+pr.join(', '):'Training gespeichert.')})};
const check=(i,j)=>{const e=active.ex[i],s=e.sets[j];if(s.done){s.done=false}else{
    if(s.w==null)s.w=s.pw??null;if(s.r==null)s.r=s.pr??null;
    if(!s.r){say('Bitte Wiederholungen eintragen.');$(`#r${i}-${j}`)?.focus();return}
    if(s.w==null&&X(e.eid).t!=='bw'){say('Bitte Gewicht eintragen.');$(`#w${i}-${j}`)?.focus();return}
    s.done=true;beep(true);startRest(s.wu?45:e.rest);awake()}
  saveActive();render()};

/* ---------- Pausentimer, Ton, Display ---------- */
let restEnd=0,restI,ac,lock;
const beep=silent=>{if(!state.set.sound)return;try{ac??=new(window.AudioContext||window.webkitAudioContext)();ac.resume?.();const t=ac.currentTime;for(const k of silent?[0]:[0,.25,.5]){const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=880;g.gain.value=silent?0:.25;o.connect(g).connect(ac.destination);o.start(t+k);o.stop(t+k+.15)}}catch{}};
const tick=()=>{const l=Math.ceil((restEnd-Date.now())/1000);if(l>0){$('#rt').textContent='Pause '+mmss(l);$('#rest').classList.remove('z')}else{$('#rt').textContent='Weiter geht’s';if(!$('#rest').classList.contains('z')){$('#rest').classList.add('z');if(l>-3)beep()}if(l<-20)stopRest()}};
const startRest=s=>{if(!s)return;restEnd=Date.now()+s*1000;$('#rest').hidden=false;$('#rest').classList.remove('z');clearInterval(restI);restI=setInterval(tick,250);tick()};
const stopRest=()=>{clearInterval(restI);$('#rest').hidden=true};
$('#rm').onclick=()=>{restEnd=Math.max(restEnd,Date.now())+3e4;$('#rest').classList.remove('z');tick()};$('#rx').onclick=stopRest;
const awake=async()=>{try{if(active&&!lock&&document.visibilityState==='visible'){lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>lock=null)}}catch{lock=null}};
const sleepy=()=>{lock?.release?.();lock=null};
document.addEventListener('visibilitychange',awake);

/* ---------- Import und Backup ---------- */
const csv=t=>{const R=[];let r=[],c='',q=false;for(let i=0;i<t.length;i++){const h=t[i];if(q){if(h==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=h}else if(h==='"')q=true;else if(h===','){r.push(c);c=''}else if(h==='\n'){r.push(c);R.push(r);r=[];c=''}else if(h!=='\r')c+=h}if(c||r.length){r.push(c);R.push(r)}return R};
const kg=l=>{if(l==='')return null;const k=+l*.45359237,q=Math.round(k*4)/4;return Math.abs(k-q)<.03?q:Math.round(k*10)/10};
const fromJefit=t=>{
  const T={};let sec='',h=null;
  for(const r of csv(t)){if(r.length===1&&!r[0])continue;if(r[0].startsWith('###')){const n=r[0].replace(/#/g,'').trim();if(n)sec=n;continue}
    if(!/^\d+$/.test(r[0])){h=r;continue}if(h){const k=sec+(h.includes('exercisename')?':ex':h.includes('dayIndex')?':day':'');(T[k]??=[]).push(Object.fromEntries(h.map((n,i)=>[n,r[i]])))}}
  const L=T['EXERCISE LOGS']||[],S=T['EXERCISE SET LOGS']||[],W=T['WORKOUT SESSIONS']||[];
  if(!W.length||!L.length||!S.length)throw Error('In der Datei fehlen die Jefit-Trainings.');
  const lbs=(T.SETTING?.[0]?.mass||'kg').trim()!=='kg',ex={},cnt={};
  for(const e of[...L.map(l=>[l.belongSys+'-'+l.eid,l.ename]),...(T['ROUTINES:ex']||[]).map(l=>[l.belongSys+'-'+l.exercise_id,l.exercisename])])if(!ex['j'+e[0]]){const d=DE[e[1]],ty=d?.[2]||(/dumbbell/i.test(e[1])?'db':/cable/i.test(e[1])?'cable':/smith/i.test(e[1])?'smith':/barbell/i.test(e[1])?'bar':/machine|lever/i.test(e[1])?'machine':'other');ex['j'+e[0]]={n:e[1],de:d?.[0]||e[1],m:d?.[1]||'',t:ty,step:STEP[ty],goal:null,note:''}}
  const set={};for(const s of S)(set[s.exercise_log_id]??=[]).push(s);
  const ses={};for(const w of W)ses[w._id]={id:'j'+w._id,start:+w.starttime*1000,end:+w.endtime*1000,day:null,name:'',ex:[]};
  let dropped=0,total=0;
  for(const l of L){const s=ses[l.belongsession];if(!s)continue;const a=(set[l._id]||[]).sort((a,b)=>a.set_index-b.set_index).map(x=>({w:kg(x.weight_lbs),r:+x.reps||0,...(x.set_type==='warm-up'?{wu:1}:{})})).filter(x=>x.r>0||(dropped++,false));total+=a.length;if(a.length)s.ex.push({eid:'j'+l.belongSys+'-'+l.eid,sets:a})}
  for(const n of(T.NOTES||[]).sort((a,b)=>a.logTime-b.logTime)){const x=ex['j'+n.belongSys+'-'+n.eid],t=n.mynote.trim();if(!x)continue;const g=t.match(/\d+(?:\s*[-/]\s*\d+){2,}/),one=t.match(/(\d+)\s*stück/i);
    if(g)x.goal=g[0].match(/\d+/g).map(Number);else if(one)x.goal=[+one[1]];
    const st=t.match(/\+\s*(\d+(?:[.,]\d+)?)\s*kg/i);if(st)x.step=num(st[1]);
    if(!g&&!one)x.note=[x.note,t].filter(Boolean).join('\n');else if(/\d\s*kg/i.test(t)&&!st)x.note=t.replace(/\s*\n\s*/g,', ')}
  const days=(T['ROUTINES:day']||[]).filter(d=>d.rest_day!=='1').sort((a,b)=>a.sort_order-b.sort_order).map(d=>({id:'j'+d._id,name:d.name,ex:(T['ROUTINES:ex']||[]).filter(e=>e.belongplan===d._id).sort((a,b)=>a.mysort-b.mysort).map(e=>({eid:'j'+e.belongSys+'-'+e.exercise_id,sets:+e.setcount||3,rest:+e.timer||90}))}));
  return{state:{...fresh(),days,ex},sessions:Object.values(ses).filter(s=>s.ex.length),total,dropped,lbs}};
const merge=async(d)=>{ // bereits vorhandene Trainings, Ziele und Pläne bleiben unverändert
  const have=new Set(sessions.map(s=>s.id)),neu=d.sessions.filter(s=>!have.has(s.id));sessions.push(...neu);sortS();
  for(const[k,v]of Object.entries(d.state.ex))state.ex[k]??=v;if(!state.days.length)state.days=d.state.days;await saveAll();return neu.length};
const load=async file=>{try{const t=await file.text();
    if(t.trimStart().startsWith('{')){const j=JSON.parse(t);if(j.app!=='satzbuch'||!Array.isArray(j.sessions)||!j.state?.ex)throw Error('Das ist kein Satzbuch-Backup.');
      const put=async()=>{state={...fresh(),...j.state,set:{...fresh().set,...j.state.set}};sessions=j.sessions;sortS();await saveAll();go('heute');say(`Backup geladen: ${sessions.length} Trainings.`)};
      return sessions.length?ask('Backup wiederherstellen?',`Deine jetzigen Daten werden durch das Backup vom ${dt(j.date)} mit ${j.sessions.length} Trainings ersetzt.`,'Ersetzen',put,true):put()}
    const d=fromJefit(t),n=await merge(d);go('heute');say(`${n} neue Trainings aus Jefit übernommen.`)
  }catch(e){say('Laden nicht möglich: '+e.message)}};
const pickFile=()=>{const i=document.createElement('input');i.type='file';i.accept='.csv,.json,text/csv,application/json,text/plain';i.style.display='none';document.body.append(i);i.onchange=()=>{if(i.files[0])load(i.files[0]);i.remove()};i.click()};
const backup=()=>JSON.stringify({app:'satzbuch',v:1,date:Date.now(),state,sessions});
const exportB=async()=>{const d=new Date(),name=`Satzbuch-${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}.json`,file=new File([backup()],name,{type:'application/json'});
  try{if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file]});else{const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e4)}
    state.set.backup=Date.now();await saveState();render();say('Backup erstellt.')}catch(e){if(e.name!=='AbortError')say('Backup nicht möglich: '+e.message)}};

/* ---------- Bedienung ---------- */
const A={
  tab:b=>go(b.dataset.v),close:()=>dlg.close(),import:pickFile,export:exportB,
  start:b=>active?say('Es läuft schon ein Training.'):start(b.dataset.v),finish,check:b=>check(+b.dataset.i,+b.dataset.j),
  discard:()=>ask('Training verwerfen?','Die Sätze dieses Trainings gehen verloren.','Verwerfen',async()=>{active=null;await saveActive();stopRest();sleepy();go('heute')},true),
  addset:b=>{const e=active.ex[b.dataset.i],l=e.sets.at(-1);e.sets.push({w:null,r:null,done:false});e.n++;plan(e);const s=e.sets.at(-1);if(l&&!l.wu&&l.w!=null)s.pw=l.w;saveActive();render()},
  addwu:b=>{const e=active.ex[b.dataset.i],k=e.sets.filter(s=>s.wu).length,p=e.sets.find(s=>!s.wu)?.pw;e.sets.splice(k,0,{w:null,r:null,done:false,wu:1,pw:p?(X(e.eid).t==='bar'?Math.max(20,Math.round(p*(k?.7:.5)/5)*5):Math.round(p*(k?.7:.5))):null,pr:k?5:10});saveActive();render()},
  setmenu:b=>{const{i,j}=b.dataset;sheet(`<h3>Satz</h3><button class="li" data-a="towu" data-i="${i}" data-j="${j}">Aufwärmsatz ein oder aus</button><button class="li" style="color:var(--bad)" data-a="rmset" data-i="${i}" data-j="${j}">Satz entfernen</button><button class="b l w" style="margin-top:14px" data-a="close">Schließen</button>`)},
  towu:b=>{const e=active.ex[b.dataset.i],s=e.sets[b.dataset.j];s.wu?delete s.wu:s.wu=1;plan(e);saveActive();dlg.close();render()},
  rmset:b=>{const e=active.ex[b.dataset.i];const[s]=e.sets.splice(b.dataset.j,1);if(!s.wu)e.n=Math.max(1,e.n-1);plan(e);saveActive();dlg.close();render()},
  exmenu:b=>{const i=+b.dataset.i,e=active.ex[i];sheet(`<h3>${esc(nm(e.eid))}</h3><button class="li" data-a="exset" data-v="${esc(e.eid)}">Ziel, Schritt und Notiz</button><button class="li" data-a="mvx" data-i="${i}" data-v="-1">Nach oben</button><button class="li" data-a="mvx" data-i="${i}" data-v="1">Nach unten</button><button class="li" style="color:var(--bad)" data-a="rmex" data-i="${i}">Heute weglassen</button><button class="b l w" style="margin-top:14px" data-a="close">Schließen</button>`)},
  mvx:b=>{const i=+b.dataset.i,k=i+ +b.dataset.v,a=active.ex;if(a[k])[a[i],a[k]]=[a[k],a[i]];saveActive();dlg.close();render()},
  rmex:b=>{active.ex.splice(b.dataset.i,1);saveActive();dlg.close();render()},
  pick:b=>picker(b.dataset.v),exset:b=>exset(b.dataset.v),
  open:b=>go('verlauf',{id:b.dataset.v}),edit:()=>{sub.edit=!sub.edit;render()},
  delset:b=>{const s=sessions.find(x=>x.id===sub.id);s.ex[b.dataset.i].sets.splice(b.dataset.j,1);s.ex=s.ex.filter(e=>e.sets.length);saveSession(s);render()},
  delsession:()=>ask('Training löschen?','Das lässt sich nicht rückgängig machen.','Löschen',async()=>{const id=sub.id;sessions=sessions.filter(s=>s.id!==id);await tx(['sessions'],t=>t.objectStore('sessions').delete(id));go('verlauf')},true),
  exopen:b=>go('werte',b.dataset.v),day:b=>go('plan',b.dataset.v),
  newday:()=>{const d={id:uid(),name:'Neuer Tag',ex:[]};state.days.push(d);saveState();go('plan',d.id)},
  mv:b=>{const a=state.days.find(d=>d.id===sub).ex,i=+b.dataset.i,k=i+ +b.dataset.v;if(a[k]){[a[i],a[k]]=[a[k],a[i]];saveState();render()}},
  rmx:b=>{state.days.find(d=>d.id===sub).ex.splice(b.dataset.i,1);saveState();render()},
  delday:()=>ask('Trainingstag löschen?','Bereits gespeicherte Trainings bleiben erhalten.','Löschen',()=>{state.days=state.days.filter(d=>d.id!==sub);saveState();go('plan')},true),
  wipe:()=>ask('Alle Daten löschen?','Trainings, Pläne und Ziele werden von diesem Gerät entfernt. Ohne Backup sind sie verloren.','Alles löschen',async()=>{state=fresh();sessions=[];active=null;await saveAll();await saveActive();stopRest();go('heute')},true)
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)A[b.dataset.a](b)});
document.addEventListener('input',e=>{const{f:k,i,j}=e.target.dataset;if(k&&active){const s=active.ex[i].sets[j];s[k]=k==='r'?(Math.round(num(e.target.value))||null):num(e.target.value);saveActive()}});
document.addEventListener('change',e=>{const d=e.target.dataset,v=e.target.value;
  if(d.e){const s=sessions.find(x=>x.id===sub.id),t=s.ex[d.i].sets[d.j],n=num(v);if(d.e==='r'){if(n>0)t.r=Math.round(n)}else t.w=n||null;saveSession(s)}
  if(d.p){const y=state.days.find(x=>x.id===sub);if(d.p==='name')y.name=v.trim()||y.name;else{const n=Math.round(num(v)??-1),lo=d.p==='sets'?1:0,hi=d.p==='sets'?15:900;if(n>=lo&&n<=hi)y.ex[d.i][d.p]=n;else render()}saveState()}
  if(d.s){state.set[d.s]=d.s==='sound'?!!v:v;saveState();render()}
  if(d.f==='w'&&active){const g=$('#bb'+d.i);if(g)g.innerHTML=barbell(active.ex[d.i].sets[d.j].w??20,true)}});
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});

/* ---------- Start ---------- */
(async()=>{
  state=fresh();
  try{db=await openDB();const k=await all('kv',true),v=await all('kv');k.forEach((n,i)=>{if(n==='state')state=v[i];if(n==='active')active=v[i]});sessions=await all('sessions');sortS()}catch{db=null}
  if(PREVIEW&&!sessions.length&&!state.days.length)try{const r=await fetch('vorschau.json');if(r.ok){const j=await r.json();state=j.state;sessions=j.sessions;sortS();await saveAll()}}catch{}
  render();if(active)awake();
  try{navigator.storage?.persist?.()}catch{}
  if(!PREVIEW&&'serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
}
