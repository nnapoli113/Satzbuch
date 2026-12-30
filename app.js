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
const MUS=['Brust','Rücken','Schultern','Bizeps','Trizeps','Quadrizeps','Beinbeuger','Gesäß','Waden','Bauch','Unterarme','Nacken'];
const TYP={bar:'Langhantel (20 kg)',ez:'SZ-Stange',db:'Kurzhantel',cable:'Kabelzug',machine:'Maschine',smith:'Multipresse',bw:'Körpergewicht',other:'Sonstiges'};
const STEP={bar:2.5,ez:2.5,db:2,cable:2.5,machine:5,smith:2.5,bw:5,other:2.5};
/* ---------- Speicher ---------- */
let db=null,state,sessions=[],active=null,lib=null,tab='heute',sub=null;
const fresh=()=>({v:2,days:[],ex:{},set:{sound:true,backup:0,bw:null}});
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
const X=id=>state.ex[id]||{n:'Übung',m:'',t:'other',step:2.5};
const nm=id=>X(id).n;
const cat=id=>CAT[X(id).c||X(id).n];
const BW=()=>state.set.bw||80;
const newEx=n=>{const c=CAT[n];return{n,c:n,m:c[1],t:c[2],step:STEP[c[2]],goal:null,note:''}};
const idOf=n=>Object.keys(state.ex).find(k=>(state.ex[k].c||state.ex[k].n)===n);
const upgrade=()=>{if(state.v>=2)return;for(const x of Object.values(state.ex)){delete x.de;const c=CAT[x.n];if(c){x.c=x.n;x.m=c[1]}else if(x.m==='Beine')x.m='Quadrizeps'}delete state.set.lang;state.v=2};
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
/* ---------- Gerät besetzt: Alternative vorschlagen ---------- */
const STUFE={bar:2.5,ez:2.5,db:1,cable:2.5,machine:5,smith:2.5,other:2.5,bw:2.5};
const stufe=(w,t,up)=>{const g=t==='db'&&w>10?2:STUFE[t]||2.5,v=(up?Math.round(w/g):Math.floor(w/g+1e-6))*g;return Math.max(t==='bar'?20:t==='bw'?0:g,v)};
const last=(s,bw)=>(s.w||0)+(bw?BW():0);               // bewegte Last, bei Körpergewicht inklusive Körper
const kraft=(sets,bw)=>Math.max(...sets.map(s=>last(s,bw)*(1+s.r/30)));
/* von: bisherige Übung, name: Katalogname der Alternative, n: Sätze.
   1. eigene Werte (bis 60 Tage alt)  2. ältere eigene Werte, an heutige Form angepasst  3. Richtwert mit 10 % Abschlag */
const vorschlag=(von,name,n)=>{
  const id=idOf(name),c=CAT[name],t=id?X(id).t:c[2],bw=t==='bw',a=id&&lastOf(id);
  if(a){const g=suggest(id,n),alt=(Date.now()-a.s.start)/DAY;
    if(alt<=60)return{art:'eigen',at:g.at,text:g.hit?'Ziel erreicht, heute mehr Gewicht':`Dein Wert vom ${dt(a.s.start)}`};
    const now=lastOf(von),then=sessions.filter(s=>Math.abs(s.start-a.s.start)<45*DAY).map(s=>s.ex.find(e=>e.eid===von&&work(e.sets).length)).find(Boolean),vb=X(von).t==='bw';
    const k=now&&then?Math.min(1.1,Math.max(.8,kraft(now.sets,vb)/kraft(work(then.sets),vb))):.9;
    return{art:'alt',at:i=>{const v=g.l.sets[Math.min(i,g.l.sets.length-1)];return{w:v.w?stufe(v.w*k,t,true):null,r:v.r}},text:`Dein Wert vom ${dt(a.s.start)}, an deine heutige Form angepasst`}}
  /* Basis: die getauschte Übung. Bei anderer Bewegung lieber eine kürzlich gemachte Übung derselben Bewegung. */
  let q=von;if(cat(von)?.[0]!==c[0]||(bw&&X(von).t!=='bw')){const jung=(gr,nurBw)=>{let b=null;for(const k of Object.keys(state.ex)){const h=cat(k);if(!h||!h[3]||!gr.includes(h[0])||(nurBw&&h[2]!=='bw'))continue;const l=lastOf(k);if(l&&Date.now()-l.s.start<60*DAY&&(!b||l.s.start>b[1]))b=[k,l.s.start]}return b?.[0]};q=(bw&&jung([c[0]],true))||(cat(von)?.[0]===c[0]?von:jung([c[0]]))||(cat(von)?.[3]?von:jung(NAH[c[0]]))||von}
  const o=suggest(q,n),rep=i=>o?o.at(i).r:X(von).goal?.[0]||10,kv=cat(q)?.[3],ka=c[3];
  if(!o||!kv||!ka)return{art:'ohne',at:i=>({w:null,r:bw?12:rep(i)}),text:bw?'Ohne Zusatzgewicht':'Kein Richtwert, leicht beginnen'};
  const e=kraft(o.hit?[o.at(0)]:o.l.sets,X(q).t==='bw')*ka/kv*.9;
  if(bw){const m=Math.floor(30*(e/BW()-1));return m>=1?{art:'schätz',at:()=>({w:null,r:Math.min(15,m)}),text:'Geschätzt, ohne Zusatzgewicht'}:{art:'schwer',at:()=>({w:null,r:null}),text:'Wohl noch zu schwer ohne Unterstützung'}}
  return{art:'schätz',at:i=>({w:stufe(e/(1+rep(0)/30),t),r:rep(i)}),text:'Geschätzt, passt sich nach dem ersten Satz an'}};
const alternativen=von=>{const c=cat(von),m=X(von).m,g=c?.[0],nah=g?NAH[g]:[],heute=new Set((active?.ex||[]).filter(e=>e.sets.some(s=>!s.done)).map(e=>X(e.eid).c||nm(e.eid)));
  return Object.entries(CAT).filter(([n,k])=>n!==(X(von).c||nm(von))&&(g?k[0]===g||nah.includes(k[0]):k[1]===m)).map(([n,k])=>{const id=idOf(n),a=id&&lastOf(id);return{n,t:k[2],nah:g&&k[0]!==g,heute:heute.has(n),wann:a?a.s.start:0}}).sort((a,b)=>a.heute-b.heute||a.nah-b.nah||b.wann-a.wann)};
const wt=(w,eid)=>X(eid).t==='bw'?(w?`+${f(w)} kg`:'ohne Zusatzgewicht'):`${f(w||0)} kg`;
const setTxt=(s,eid)=>X(eid).t==='bw'&&!s.w?`${s.r} Wdh.`:`${X(eid).t==='bw'?'+':''}${f(s.w||0)} × ${s.r}`;
const dayOf=s=>{ // Jefit speichert den Plantag nicht verlässlich, daher über die Übungen zuordnen
  if(s.day||s.name)return state.days.find(d=>d.id===s.day)||null;
  let best=null,b=0;for(const d of state.days){const k=s.ex.filter(e=>d.ex.some(p=>p.eid===e.eid)).length/Math.max(s.ex.length,d.ex.length);if(k>b){b=k;best=d}}
  return b>=.5?best:null};
const sName=s=>{const d=dayOf(s);if(d)return d.name;if(s.name)return s.name;const c={};s.ex.forEach(e=>{const m=X(e.eid).m;if(m)c[m]=(c[m]||0)+1});return Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]).join(' + ')||'Training'};
const freeze=()=>{const neu=[];if(state.days.length)for(const s of sessions)if(!s.day&&!s.name){const d=dayOf(s);if(d){s.day=d.id;s.name=d.name;s.col=state.days.indexOf(d);neu.push(s)}}return neu};
const farbe=s=>{const i=state.days.findIndex(d=>d.id===s.day);return i>=0?cs(i):s.col!=null?cs(s.col):null};
/* Bewegtes Gewicht: Kurzhanteln zählen doppelt, Klimmzüge und Dips mit Körpergewicht */
const tonnen=s=>Math.round(s.ex.reduce((a,e)=>{const t=X(e.eid).t,c=cat(e.eid),bw=t==='bw'&&c?.[3]?BW():0,k=t==='db'&&!/Goblet/.test(nm(e.eid))?2:1;return a+e.sets.reduce((b,x)=>b+((x.w||0)*k+bw)*x.r,0)},0));
const kgT=n=>n.toLocaleString('de-AT')+' kg';
const vglOf=s=>{const kg=tonnen(s),L=passend(kg);return kg&&L.length?VGL.find(v=>v[0]===s.vgl&&L.includes(v))||L[Math.floor(s.start/1000)%L.length]:null};
const wuerfel=s=>{const kg=tonnen(s),zuletzt=new Set(sessions.slice(0,8).map(x=>x.vgl)),L=passend(kg).filter(v=>v[0]!==s.vgl),N=L.filter(v=>!zuletzt.has(v[0])),P=N.length?N:L;if(P.length)s.vgl=P[Math.floor(Math.random()*P.length)][0]};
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
const go=(t,s=null)=>{$('#msg').hidden=true;tab=t;sub=s;render();scrollTo(0,0)};
const render=()=>{
  $('#nav').innerHTML=NAV.map(([k,l])=>`<button data-a="tab" data-v="${k}" ${k===tab?'aria-current="page"':''}>${k==='heute'&&active?'Training':l}</button>`).join('');
  app.innerHTML=({heute:active?vTrain:vHeute,verlauf:sub?vDetail:vVerlauf,werte:sub?vEx:vWerte,plan:sub?vTag:vPlan,mehr:vMehr})[tab]();
  if(tab==='werte'&&sub)draw();
};
const dayMus=d=>{const c={};d.ex.forEach(e=>{const m=X(e.eid).m;if(m)c[m]=(c[m]||0)+e.sets});const mx=Math.max(1,...Object.values(c));return Object.fromEntries(Object.entries(c).map(([k,v])=>[k,v/mx>.3?1:.4]))};
const hintenBesser=m=>Object.keys(m).filter(k=>HINTEN_MUSKELN.includes(k)&&m[k]===1).length>Object.keys(m).filter(k=>['Brust','Quadrizeps'].includes(k)&&m[k]===1).length;
const vHeute=()=>{
  if(!state.days.length&&!sessions.length)return`<div class="hero" style="${cs(0)}"><div class="hh"><div><h1>Satz<br>buch</h1></div>${figur({Brust:1,Schultern:1,Bauch:1},0)}</div><p style="margin:14px 0 18px">Übernimm zuerst deine Trainings aus Jefit oder lege einen eigenen Plan an.</p><button class="b w" data-a="import">Jefit-Export oder Backup laden</button></div><button class="b l w" style="margin-top:14px" data-a="tab" data-v="plan">Eigenen Plan anlegen</button>`;
  const d=nextDay(),i=state.days.indexOf(d);let h='';
  if(d){const l=lastDay(d),mu=dayMus(d),n=d.ex.reduce((a,e)=>a+e.sets,0),up=d.ex.filter(e=>suggest(e.eid,e.sets)?.hit).length,dur=l?Math.round((l.end-l.start)/6e4):0;
    h=`<div class="hero" style="${cs(i)}"><div class="hh"><div class="grow"><div>Als Nächstes dran</div><h1>${esc(d.name)}</h1><p>${l?'Zuletzt '+ago(l.start):'Noch nie trainiert'}</p>
      <dl><div><dt>Übungen</dt><dd>${d.ex.length}</dd></div><div><dt>Sätze</dt><dd>${n}</dd></div>${dur?`<div><dt>Minuten</dt><dd>${dur}</dd></div>`:''}</dl></div>${figur(mu,hintenBesser(mu),'Trainierte Muskeln: '+Object.keys(mu).join(', '))}</div>
    <button class="b w go" data-a="start" data-v="${d.id}">${esc(d.name)} starten</button>
    <ul>${d.ex.map(e=>{const g=suggest(e.eid,e.sets);return`<li><span>${esc(nm(e.eid))}</span><span class="n">${g?(g.hit?'↑ ':'')+(X(e.eid).t==='bw'&&!g.at(0).w?g.at(0).r+' Wdh.':wt(g.at(0).w,e.eid)):e.sets+' Sätze'}</span></li>`}).join('')}</ul>${up?`<p class="s" style="margin:10px 0 0">↑ Ziel erreicht, heute mehr Gewicht</p>`:''}</div>`}
  const rest=state.days.filter(x=>x!==d);
  if(!d)h+=`<div class="top"><h1>Dein neuer Plan</h1><p class="m" style="margin:8px 0 14px">Lege Trainingstage an, dann schlägt dir die App das nächste Training vor.</p></div><button class="b w" data-a="tab" data-v="plan">Trainingstage anlegen</button>`;
  h+=`<h2>Anderes Training</h2><div class="tiles">`+rest.map(x=>{const l=lastDay(x),mu=dayMus(x);return`<button class="tile" style="${cs(state.days.indexOf(x))}" data-a="start" data-v="${x.id}">${figur(mu,hintenBesser(mu))}<b>${esc(x.name)}</b><span class="s">${l?ago(l.start):'neu'}</span></button>`}).join('')+`</div><button class="b l w" style="margin-top:10px" data-a="start" data-v="">Freies Training starten</button>`;
  const w0=mid(Date.now())-((new Date().getDay()+6)%7)*DAY,wk=[...Array(8)].map((_,k)=>{const a=new Date(w0);a.setDate(a.getDate()-7*(7-k));const z=new Date(a);z.setDate(z.getDate()+7);return[a,sessions.filter(s=>s.start>=+a&&s.start<+z).length]}),mx=Math.max(4,...wk.map(x=>x[1]));
  h+=`<h2>Trainings pro Woche</h2><div class="weeks">${wk.map(([a,n],k)=>`<div${k===7?' class="now"':''}>${n||''}<i style="height:${n/mx*56}px"></i>${a.getDate()}.${a.getMonth()+1}.</div>`).join('')}</div>`;
  if(!PREVIEW&&sessions.length&&Date.now()-state.set.backup>14*DAY)h+=`<h2>Backup fällig</h2><p>${state.set.backup?'Letztes Backup '+ago(state.set.backup)+'.':'Du hast noch kein Backup.'} Ohne Backup sind die Daten weg, wenn du die App löschst.</p><button class="b l w" data-a="export">Backup sichern</button>`;
  return h};

/* Training: immer eine Übung groß, die anderen als Leiste oben */
const col=()=>cs(Math.max(0,state.days.findIndex(d=>d.id===active.day)));
const dauer=()=>mmss(Math.floor((Date.now()-active.start)/1000));
const vTrain=()=>{const c=active.cur=Math.min(active.cur||0,Math.max(0,active.ex.length-1)),e=active.ex[c],all=active.ex.flatMap(e=>e.sets),fin=all.length&&all.every(s=>s.done);
  let h=`<div class="hero tr" style="${col()}"><div class="row"><b class="tn grow">${esc(active.name)}</b><span class="n" id="el">${dauer()}</span><button class="b" data-a="finish">Beenden</button></div>
  <div class="seg">${active.ex.map((x,i)=>{const d=x.sets.filter(s=>s.done).length;return`<button data-a="goto" data-i="${i}" ${i===c?'aria-current="step"':''} aria-label="${esc(nm(x.eid))}, ${d} von ${x.sets.length} Sätzen"><i style="width:${x.sets.length?d/x.sets.length*100:0}%"></i></button>`}).join('')}</div>`;
  if(!e)return h+`<p style="margin-top:14px">Noch keine Übung in diesem Training.</p></div><button class="b w" style="margin-top:18px" data-a="pick" data-v="train">+ Übung hinzufügen</button><button class="b d w" data-a="discard">Training verwerfen</button>`;
  const x=X(e.eid),g=suggest(e.eid,e.n||3),nx=e.sets.find(s=>!s.done)||e.sets.at(-1),done=e.sets.length&&e.sets.every(s=>s.done),m={[x.m]:1},next=active.ex.findIndex((y,i)=>i>c&&y.sets.some(s=>!s.done)),open=next>=0?next:active.ex.findIndex((y,i)=>i!==c&&y.sets.some(s=>!s.done));
  h+=`<div class="exh"><div class="grow"><div class="s">Übung ${c+1} von ${active.ex.length}${x.m?', '+esc(x.m):''}</div><h1 class="en">${esc(nm(e.eid))}</h1>${e.von?`<div class="s">statt ${esc(nm(e.von))}</div>`:''}</div>${figur(m,HINTEN_MUSKELN.includes(x.m)||cat(e.eid)?.[0]==='hinten')}</div></div>`;
  h+=`<div class="hint">${e.tipp?`<b>${esc(e.tipp)}</b>`:g?.hit?`<b class="up">↑ Ziel erreicht, heute ${wt(g.top+x.step,e.eid)}</b>`:x.goal?`<span class="m">Ziel ${x.goal.join(' / ')}, dann +${f(x.step)} kg</span>`:'<span class="m">Kein Steigerungsziel gesetzt</span>'}${x.note?`<br><span class="m s">${esc(x.note)}</span>`:''}</div>
  <div class="row two"><button class="b l s grow" data-a="swap" data-i="${c}">⇄ Besetzt</button><button class="b l s" data-a="later" data-i="${c}">Später</button><button class="b l s n" data-a="pause">Pause ${mmss(e.rest)}</button></div>
  ${x.t==='bar'&&nx?`<div id="bb${c}">${barbell(nx.w??nx.pw??20,true)}</div>`:''}
  <div class="st sh"><span></span><span>Letztes Mal</span><span>${x.t==='bw'?'+ kg':x.t==='db'?'kg je Hand':'kg'}</span><span>Wdh.</span><span></span></div>
  ${e.sets.map((s,j)=>row(e,c,s,j,g)).join('')}
  <div class="row" style="margin-top:8px"><button class="b l s grow" data-a="addset" data-i="${c}">+ Satz</button><button class="b l s grow" data-a="addwu" data-i="${c}">+ Aufwärmsatz</button><button class="b l s" data-a="exmenu" data-i="${c}" aria-label="Mehr">•••</button></div>`;
  h+=open>=0?`<button class="next ${done?'on':''}" style="${col()}" data-a="goto" data-i="${open}"><span class="grow"><span class="s">${done?'Geschafft. Weiter mit':'Danach'}</span><br><b>${esc(nm(active.ex[open].eid))}</b></span><span aria-hidden="true">›</span></button>`:`<button class="next ${fin?'on':''}" style="${col()}" data-a="finish"><span class="grow"><b>${fin?'Alles geschafft. Training speichern':'Training beenden'}</b></span><span aria-hidden="true">›</span></button>`;
  return h+`<button class="b l w" style="margin-top:12px" data-a="pick" data-v="train">+ Übung hinzufügen</button><button class="b d w" data-a="discard">Training verwerfen</button>`};
const row=(e,i,s,j,g)=>{const k=work(e.sets.slice(0,j)).length,l=!s.wu&&g?.l.sets[k];
  return`<div class="st ${s.done?'done':''}"><button class="no" data-a="setmenu" data-i="${i}" data-j="${j}" aria-label="Satz ${k+1} Optionen">${s.wu?'W':k+1}</button><span class="m n">${s.wu?'Aufwärmen':l?setTxt(l,e.eid):'neu'}</span>
  <input id="w${i}-${j}" inputmode="decimal" autocomplete="off" aria-label="Gewicht in kg" data-f="w" data-i="${i}" data-j="${j}" value="${f(s.w)}" placeholder="${X(e.eid).t==='bw'&&!s.pw?'+0':f(s.pw)||'kg'}">
  <input id="r${i}-${j}" inputmode="numeric" autocomplete="off" aria-label="Wiederholungen" data-f="r" data-i="${i}" data-j="${j}" value="${f(s.r)}" placeholder="${s.pr??'Wdh.'}">
  <button class="ck" data-a="check" data-i="${i}" data-j="${j}" aria-pressed="${!!s.done}" aria-label="Satz erledigt">✓</button></div>`};

/* Pausenblatt */
const pauseSheet=()=>{const e=active.ex[active.cur],all=active.ex.map(x=>x.rest),gl=all.every(v=>v===all[0])?all[0]:null,im=active.day&&state.days.some(d=>d.id===active.day);
  sheet(`<h3 class="dt">Pause</h3><h2>Nur ${esc(nm(e.eid))}</h2><div class="row stp"><button data-a="pz" data-v="-15" aria-label="15 Sekunden kürzer">−15</button><b class="n">${mmss(e.rest)}</b><button data-a="pz" data-v="15" aria-label="15 Sekunden länger">+15</button></div>
  <h2>Ganzes Training</h2><div class="row stp"><button data-a="pza" data-v="-15" aria-label="Alle Pausen 15 Sekunden kürzer">−15</button><b class="n">${gl!=null?mmss(gl):`${mmss(Math.min(...all))} bis ${mmss(Math.max(...all))}`}</b><button data-a="pza" data-v="15" aria-label="Alle Pausen 15 Sekunden länger">+15</button></div>
  <p class="m s" style="margin:12px 0 6px">Oder überall gleich:</p><div class="chips wrap">${[45,60,75,90,120,150,180].map(v=>`<button data-a="pzs" data-v="${v}" ${gl===v?'aria-pressed="true"':''}>${mmss(v)}</button>`).join('')}</div>
  <div class="row" style="margin-top:14px"><button class="b l s grow" data-a="pzr">Wie im Plan</button>${im?'<button class="b l s grow" data-a="pzp">Für immer übernehmen</button>':''}</div><button class="b w" style="margin-top:10px" data-a="close">Fertig</button>`)};
const pz=v=>Math.min(900,Math.max(0,v)),pzOk=()=>{saveActive();render();pauseSheet()};
/* Tauschblatt */
let swF='';
const swapSheet=i=>{const e=active.ex[i],basis=e.von||e.eid,n=Math.max(1,work(e.sets).filter(s=>!s.done).length),jetzt=X(e.eid).c||nm(e.eid),orig=X(basis).c||nm(basis),all=[...(e.von&&CAT[orig]?[{n:orig,t:X(basis).t,nah:false,heute:false}]:[]),...alternativen(basis).filter(a=>a.n!==jetzt)],ty=[...new Set(all.map(a=>a.t))];if(swF&&!ty.includes(swF))swF='';
  const L=all.filter(a=>!swF||a.t===swF),it=a=>{const p=vorschlag(basis,a.n,n),q=p.at(0),bw=a.t==='bw',rs=[...Array(n)].map((_,k)=>p.at(k).r);return`<button class="sw" data-a="doswap" data-i="${i}" data-v="${esc(a.n)}"><span class="grow"><b>${esc(a.n)}</b><br><span class="m s">${a.heute?'Heute noch im Plan. ':''}${esc(p.text)}</span></span><span class="val n">${q.w?(bw?'+':'')+f(q.w)+' kg':bw?'Körper':'offen'}<small>${q.r?rs.join(' / '):''}</small></span></button>`};
  const own=L.filter(a=>!a.nah),nah=L.filter(a=>a.nah);
  sheet(`<h3 class="dt">Statt ${esc(nm(e.eid))}</h3><p class="m s" style="margin:4px 0 10px">Tippe an, was gerade frei ist. Gilt nur für heute.</p><div class="chips"><button data-a="swf" data-i="${i}" data-v="" ${swF?'':'aria-pressed="true"'}>Alle</button>${ty.map(t=>`<button data-a="swf" data-i="${i}" data-v="${t}" ${swF===t?'aria-pressed="true"':''}>${TYP[t].replace(' (20 kg)','')}</button>`).join('')}</div>
  ${own.map(it).join('')}${nah.length?`<h2>Ähnliche Übungen</h2>${nah.map(it).join('')}`:''}${L.length?'':'<p class="m">Dafür habe ich keine passende Alternative. Such dir über „Andere Übung“ eine aus.</p>'}<div class="row" style="margin-top:16px"><button class="b l grow" data-a="pick" data-v="swap${i}">Andere Übung</button><button class="b l grow" data-a="close">Schließen</button></div>`)};
const doSwap=(i,id,p)=>{const e=active.ex[i],done=e.sets.filter(s=>s.done),n=Math.max(1,work(e.sets).filter(s=>!s.done).length),von=e.von||e.eid;
  const neu={eid:id,rest:e.rest,rest0:e.rest0??e.rest,n,sets:[...Array(n)].map((_,k)=>({w:null,r:null,done:false,pw:p?.at(k).w??null,pr:p?.at(k).r??null}))};
  if(von!==id)neu.von=von;else delete neu.von;if(p){neu.fix=1;if(p.art==='schätz'||p.art==='ohne')neu.est=1;neu.tipp=p.art==='eigen'?'':p.text+(p.art==='schätz'?'. Mach Satz 1 so, dass noch 1 bis 2 Wiederholungen gehen würden.':'.')}
  if(done.length){e.sets=done;e.n=work(done).length||1;active.ex.splice(i+1,0,neu);active.cur=i+1}else{active.ex[i]=neu;active.cur=i}
  saveActive();dlg.close();render();scrollTo(0,0);say(von===id?'Zurück zu '+nm(von)+'.':'Getauscht. Beim nächsten Mal steht wieder '+nm(von)+' im Plan.')};

const vVerlauf=()=>{let m='';return`<div class="top"><h1>Verlauf</h1><p class="m">${sessions.length} Trainings${sessions.length?` seit ${dt(sessions.at(-1).start)}, zusammen ${Math.round(sessions.reduce((a,s)=>a+tonnen(s),0)/1000).toLocaleString('de-AT')} Tonnen bewegt`:''}</p></div>`+sessions.map(s=>{const k=dt(s.start,{month:'long',year:'numeric'}),d=dayOf(s);let h='';if(k!==m){m=k;h=`<h2>${k}</h2>`}
  return h+`<button class="li" data-a="open" data-v="${esc(s.id)}"><span class="dot" style="${farbe(s)||'--c:var(--line)'}"></span><span class="grow"><b>${esc(sName(s))}</b><br><span class="m s">${dt(s.start,{weekday:'short',day:'numeric',month:'numeric'})}, ${Math.max(1,Math.round((s.end-s.start)/6e4))} min, ${s.ex.length} ${s.ex.length===1?'Übung':'Übungen'}</span></span><span class="n s">${kgT(tonnen(s))}</span></button>`}).join('')};
const vDetail=()=>{const s=sessions.find(x=>x.id===sub.id);if(!s){sub=null;return vVerlauf()}
  const kg=tonnen(s),v=vglOf(s),q=v&&vglText(v,kg),vor=sessions.find(x=>x.start<s.start&&x.day&&x.day===s.day),dif=vor?kg-tonnen(vor):0,n=s.ex.reduce((a,e)=>a+e.sets.length,0),min=Math.max(1,Math.round((s.end-s.start)/6e4)),iso=new Date(s.start-new Date(s.start).getTimezoneOffset()*6e4).toISOString().slice(0,16).replace('T',' ');
  return`<div class="hero sum" style="${farbe(s)||'--c:#3a3d42;--ci:#fff'}"><button class="zur" data-a="tab" data-v="verlauf">‹ Verlauf</button><div>${sub.neu?'Geschafft! ':''}${esc(sName(s))}, ${dt(s.start,{weekday:'long',day:'numeric',month:'long'})}</div>
  <h1>${kgT(kg)}</h1><div>insgesamt bewegt${dif>0?`, ${kgT(dif)} mehr als beim letzten Mal`:''}</div>
  ${v?`<div class="vg"><div class="em" aria-hidden="true">${v[3].repeat(q.n)}</div><div>Das sind ungefähr</div><b>${esc(q.t)}</b><button data-a="vgl">Anderer Vergleich</button></div>`:''}
  <dl><div><dt>Minuten</dt><dd>${min}</dd></div><div><dt>Sätze</dt><dd>${n}</dd></div><div><dt>Übungen</dt><dd>${s.ex.length}</dd></div></dl>
  ${sub.pr?.length?`<p class="pr"><b>Neue Bestwerte</b><br>${sub.pr.map(esc).join('<br>')}</p>`:''}</div>
  ${state.set.health&&!PREVIEW?`<a class="b w hl" href="shortcuts://run-shortcut?name=Satzbuch&input=text&text=${encodeURIComponent(JSON.stringify({start:iso,minuten:min,name:sName(s)}))}">An Apple Health senden</a>`:''}`+
  s.ex.map((e,i)=>`<h2>${esc(nm(e.eid))}</h2>${e.von?`<p class="m s" style="margin-top:-6px">statt ${esc(nm(e.von))}</p>`:''}`+(sub.edit?e.sets.map((t,j)=>`<div class="row" style="padding:4px 0"><span class="m" style="width:30px">${t.wu?'W':j+1}</span><input inputmode="decimal" aria-label="Gewicht in kg" data-e="w" data-i="${i}" data-j="${j}" value="${f(t.w)}" placeholder="kg"><input inputmode="numeric" aria-label="Wiederholungen" data-e="r" data-i="${i}" data-j="${j}" value="${t.r}"><button aria-label="Satz löschen" style="width:44px;flex:none" data-a="delset" data-i="${i}" data-j="${j}">✕</button></div>`).join(''):`<div class="n">${e.sets.map(t=>(t.wu?'<span class="m">W </span>':'')+setTxt(t,e.eid)).join(' &nbsp; ')}</div>`)).join('')+
  `<button class="b l w" style="margin-top:26px" data-a="edit">${sub.edit?'Fertig':'Bearbeiten'}</button><button class="b d w" data-a="delsession">Training löschen</button>`};

const vWerte=()=>{const c={};sessions.forEach(s=>s.ex.forEach(e=>{(c[e.eid]??={n:0,t:s.start}).n++}));
  const wk=sessions.filter(s=>s.start>Date.now()-7*DAY),mu={};wk.forEach(s=>s.ex.forEach(e=>{const m=X(e.eid).m||'Sonstige';mu[m]=(mu[m]||0)+work(e.sets).length}));const ml=Object.entries(mu).sort((a,b)=>b[1]-a[1]),mx=Math.max(1,...ml.map(x=>x[1])),heat=Object.fromEntries(ml.map(([m,n])=>[m,n/mx]));
  return`<div class="top"><h1>Fortschritt</h1></div><h2>Arbeitssätze in den letzten 7 Tagen</h2><div class="figs">${figur(heat,0,'Vorderseite')}${figur(heat,1,'Rückseite')}</div>${ml.map(([m,n])=>`<div class="mb"><span>${esc(m)}</span><i style="width:${n/mx*100}%"></i><b class="n">${n}</b></div>`).join('')||'<p class="m">Noch keine Trainings in diesem Zeitraum.</p>'}
  <h2>Übungen</h2>`+Object.entries(c).sort((a,b)=>b[1].t-a[1].t||b[1].n-a[1].n).map(([id,x])=>`<button class="li" data-a="exopen" data-v="${esc(id)}"><span class="grow"><b>${esc(nm(id))}</b><br><span class="m s">${x.n}-mal, zuletzt ${ago(x.t)}</span></span><span aria-hidden="true">›</span></button>`).join('')};
const series=id=>sessions.map(s=>{const e=s.ex.find(e=>e.eid===id),k=e&&work(e.sets);if(!k?.length)return null;const bw=X(id).t==='bw'&&k.every(t=>!t.w);return{t:s.start,v:bw?Math.max(...k.map(t=>t.r)):Math.max(...k.map(e1)),k,bw}}).filter(Boolean).reverse();
const vEx=()=>{const a=series(sub),x=X(sub),bw=x.t==='bw',h=Math.max(...a.map(p=>Math.max(...p.k.map(t=>t.w||0)))),b=a.reduce((m,p)=>p.v>m.v?p:m,a[0]);
  return`<div class="top"><button data-a="tab" data-v="werte">‹ Fortschritt</button><h1>${esc(nm(sub))}</h1></div><div class="row" style="margin:12px 0;gap:26px"><div><div class="n big">${bw?b.v+' Wdh.':f(Math.round(b.v*10)/10)+' kg'}</div><span class="m s">${bw?'Bester Satz':'Bestes geschätztes 1RM'}, ${dt(b.t)}</span></div>${bw?'':`<div><div class="n big">${f(h)} kg</div><span class="m s">Schwerstes Gewicht</span></div>`}</div>
  <svg id="ch" width="100%" height="200" role="img" aria-label="Verlauf über ${a.length} Trainings"></svg><p class="m s">${bw?'Meiste Wiederholungen in einem Satz.':'Geschätztes 1RM (Gewicht × (1 + Wiederholungen ÷ 30)), bester Satz je Training.'}</p>
  <button class="b l w" data-a="exset" data-v="${esc(sub)}">Ziel, Schritt und Notiz ändern</button><h2>Alle Trainings</h2>${[...a].reverse().map(p=>`<div class="li"><span class="m s" style="width:84px">${dt(p.t)}</span><span class="grow n">${p.k.map(t=>setTxt(t,sub)).join(' &nbsp; ')}</span></div>`).join('')}`};
const draw=()=>{const s=$('#ch');if(!s)return;const a=series(sub),W=s.clientWidth||340,H=200,L=38,lo=Math.min(...a.map(p=>p.v)),hi=Math.max(...a.map(p=>p.v)),pad=(hi-lo||hi*.2||1)*.15,y0=Math.max(0,lo-pad),y1=hi+pad,t0=a[0].t,t1=a.at(-1).t;
  const px=t=>t1===t0?W/2:L+6+(t-t0)/(t1-t0)*(W-L-16),py=v=>H-26-(v-y0)/(y1-y0)*(H-40);
  s.innerHTML=[lo,hi].filter((v,i,q)=>q.indexOf(v)===i).map(v=>`<line x1="${L}" x2="${W}" y1="${py(v)}" y2="${py(v)}" stroke="var(--line)"/><text x="0" y="${py(v)+4}">${Math.round(v)}</text>`).join('')+`<polyline fill="none" stroke="var(--red)" stroke-width="2.5" stroke-linejoin="round" points="${a.map(p=>px(p.t)+','+py(p.v)).join(' ')}"/>`+a.map(p=>`<circle cx="${px(p.t)}" cy="${py(p.v)}" r="3.5" fill="var(--red)"/>`).join('')+`<text x="${L}" y="${H-4}">${dt(t0,{month:'short',year:'2-digit'})}</text>${t1>t0?`<text x="${W-4}" y="${H-4}" text-anchor="end">${dt(t1,{month:'short',year:'2-digit'})}</text>`:''}`};
addEventListener('resize',()=>{if(tab==='werte'&&sub)draw()});

const ablage=()=>{if(state.days.length)(state.arch??=[]).unshift({name:'Plan bis '+dt(Date.now()),days:state.days})};
const vPlan=()=>`<div class="top"><h1>Pläne</h1></div>`+state.days.map((d,i)=>`<button class="li" data-a="day" data-v="${d.id}"><span class="dot" style="${cs(i)}"></span><span class="grow"><b>${esc(d.name)}</b><br><span class="m s">${d.ex.map(e=>esc(nm(e.eid))).join(', ')||'Noch leer'}</span></span><span aria-hidden="true">›</span></button>`).join('')+`<button class="b w" style="margin-top:18px" data-a="newday">Neuen Trainingstag anlegen</button>${state.days.length?`<button class="b l w" style="margin-top:10px" data-a="archiv">Komplett neuen Plan beginnen</button>`:''}${state.arch?.length?`<h2>Frühere Pläne</h2>`+state.arch.map((a,i)=>`<div class="li"><span class="grow"><b>${esc(a.name)}</b><br><span class="m s">${a.days.map(d=>esc(d.name)).join(', ')}</span></span><button data-a="reuse" data-i="${i}">Verwenden</button></div>`).join(''):''}`;
const vTag=()=>{const d=state.days.find(x=>x.id===sub);if(!d){sub=null;return vPlan()}
  return`<div class="top"><button data-a="tab" data-v="plan">‹ Pläne</button><label><span>Name</span><input id="dn" data-p="name" value="${esc(d.name)}"></label></div>`+d.ex.map((e,i)=>`<div class="pe"><div class="row"><b class="grow">${esc(nm(e.eid))}</b><button data-a="pick" data-v="repl${i}" aria-label="Durch andere Übung ersetzen">⇄</button><button data-a="mv" data-i="${i}" data-v="-1" aria-label="Nach oben">↑</button><button data-a="mv" data-i="${i}" data-v="1" aria-label="Nach unten">↓</button><button data-a="rmx" data-i="${i}" aria-label="Entfernen">✕</button></div><div class="row"><label class="grow"><span>Sätze</span><input inputmode="numeric" data-p="sets" data-i="${i}" value="${e.sets}"></label><label class="grow"><span>Pause (s)</span><input inputmode="numeric" data-p="rest" data-i="${i}" value="${e.rest}"></label><button data-a="exset" data-v="${esc(e.eid)}" style="width:auto;padding:0 14px;align-self:flex-end;margin-bottom:12px">Ziel</button></div></div>`).join('')+`<button class="b w" style="margin-top:18px" data-a="pick" data-v="plan">+ Übung hinzufügen</button><label style="margin-top:20px"><span>Pause für alle Übungen (s)</span><input id="ra" inputmode="numeric" data-p="alle" placeholder="z. B. 90"></label><button class="b l w" data-a="copyday">Trainingstag kopieren</button><button class="b d w" data-a="delday">Trainingstag löschen</button>`};

const vMehr=()=>`<div class="top"><h1>Mehr</h1></div><h2>Daten</h2><p class="m">${sessions.length} Trainings, ${sessions.reduce((a,s)=>a+s.ex.reduce((b,e)=>b+e.sets.length,0),0)} Sätze, ${Object.keys(state.ex).length} Übungen. Alles liegt nur auf diesem Gerät.</p>
  ${PREVIEW?'<p>Dies ist die Vorschau. Backups und der Betrieb ohne Internet funktionieren erst in der installierten App.</p>':`<button class="b w" data-a="export">Backup sichern</button><p class="m s" style="margin-top:8px">${state.set.backup?'Letztes Backup '+ago(state.set.backup):'Noch kein Backup'}. Am besten in iCloud Drive ablegen.</p>`}
  <button class="b l w" data-a="import">Jefit-Export oder Backup laden</button>
  <h2>Einstellungen</h2><label><span>Körpergewicht in kg (für Klimmzüge und Dips)</span><input id="bw" inputmode="decimal" data-s="bw" value="${f(state.set.bw)}" placeholder="80"></label>
  <label><span>Ton am Ende der Pause</span><select id="snd" data-s="sound"><option value="1" ${state.set.sound?'selected':''}>An</option><option value="" ${state.set.sound?'':'selected'}>Aus</option></select></label>
  <p class="m s">Der Pausentimer meldet sich nur, solange die App offen ist. Während des Trainings bleibt das Display deshalb an.</p>
  ${PREVIEW?'':`<label><span>Apple Health über den Kurzbefehl „Satzbuch“</span><select id="hl" data-s="health"><option value="">Aus</option><option value="1" ${state.set.health?'selected':''}>Knopf nach dem Training zeigen</option></select></label>`}<h2>Zurücksetzen</h2><button class="b d w" data-a="wipe">Alle Daten löschen</button><p class="m s">Übungsliste: free-exercise-db (gemeinfrei). Richtwerte beim Gerätetausch: Vergleichswerte von StrengthLevel, teils geschätzt.${db?'':' Achtung: Dieser Browser erlaubt kein dauerhaftes Speichern.'}</p>`;

/* ---------- Übungen auswählen und einstellen ---------- */
const picker=async(target)=>{
  sheet(`<h3>Übung auswählen</h3><label><span>Suche</span><input id="q" autocomplete="off" placeholder="z. B. Rudern oder Bench"></label><div id="hits"></div><button class="b l w" style="margin-top:14px" data-a="close">Schließen</button>`);
  if(!lib)try{lib=await(await fetch('exercises.json')).json()}catch{lib=[]}
  const alt=target.startsWith('repl')?state.days.find(d=>d.id===sub).ex[+target.slice(4)].eid:null;
  const show=()=>{const q=$('#q');if(!q)return;const w=q.value.toLowerCase().split(/\s+/).filter(Boolean),ok=t=>w.every(k=>t.toLowerCase().includes(k));
    const own=Object.entries(state.ex).filter(([,x])=>ok(x.n+' '+x.m)),names=new Set(Object.values(state.ex).map(x=>x.n));
    const kat=w.length?Object.entries(CAT).filter(([n,c])=>!idOf(n)&&ok(n+' '+c[1])).slice(0,20):[];const more=w.length?lib.filter(l=>!names.has(l[0])&&!CAT[l[0]]&&ok(l[0]+' '+l[1])).slice(0,40):[];
    $('#hits').innerHTML=(alt&&!w.length?`<h2>Passt statt ${esc(nm(alt))}</h2>`+alternativen(alt).filter(a=>!a.nah).map(a=>{const id=idOf(a.n);return`<button class="li" ${id?`data-x="${esc(id)}"`:`data-c="${esc(a.n)}"`}><span class="grow">${esc(a.n)}<br><span class="m s">${TYP[a.t]}</span></span></button>`}).join('')+'<h2>Alle deine Übungen</h2>':'')+own.slice(0,60).map(([id])=>`<button class="li" data-x="${esc(id)}"><span class="grow">${esc(nm(id))}<br><span class="m s">${esc(X(id).m)}</span></span></button>`).join('')+kat.map(([n,c])=>`<button class="li" data-c="${esc(n)}"><span class="grow">${esc(n)}<br><span class="m s">${esc(c[1])}</span></span></button>`).join('')+(more.length?'<h2>Weitere Übungen</h2>':'')+more.map(l=>`<button class="li" data-l="${lib.indexOf(l)}"><span class="grow">${esc(l[0])}<br><span class="m s">${esc(l[1])}</span></span></button>`).join('')+(q.value.trim()?`<button class="li" data-new="1"><b>„${esc(q.value.trim())}“ neu anlegen</b></button>`:'')};
  if(!$('#q'))return;$('#q').oninput=show;show();
  $('#hits').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;let id=b.dataset.x;
    if(b.dataset.c){id='x'+uid();state.ex[id]=newEx(b.dataset.c);saveState()}else if(!id){id='x'+uid();const l=b.dataset.l!=null?lib[b.dataset.l]:[$('#q').value.trim(),'','other'];state.ex[id]={n:l[0],m:l[1],t:l[2],step:STEP[l[2]],goal:null,note:''};saveState()}
    if(target.startsWith('repl')){state.days.find(d=>d.id===sub).ex[+target.slice(4)].eid=id;saveState()}else if(target==='plan'){state.days.find(d=>d.id===sub).ex.push({eid:id,sets:3,rest:90});saveState()}else if(target.startsWith('swap')){const i=+target.slice(4);doSwap(i,id,CAT[X(id).c||nm(id)]?vorschlag(active.ex[i].von||active.ex[i].eid,X(id).c||nm(id),work(active.ex[i].sets).filter(s=>!s.done).length||1):null);return}else{active.ex.push(mkEx({eid:id,sets:3,rest:90}));active.cur=active.ex.length-1;saveActive()}
    dlg.close();render();if(b.dataset.new)exset(id)}};
const exset=id=>{const x=X(id);sheet(`<h3>${esc(nm(id))}</h3><label><span>Name</span><input id="xn" value="${esc(x.n)}"></label><label><span>Ziel-Wiederholungen, danach wird gesteigert (leer = kein Ziel)</span><input id="xg" value="${(x.goal||[]).join(' / ')}" placeholder="10 / 10 / 10"></label><label><span>Steigerung in kg</span><input id="xs" inputmode="decimal" value="${f(x.step)}"></label><label><span>Gerät</span><select id="xt">${Object.entries(TYP).map(([k,v])=>`<option value="${k}" ${k===x.t?'selected':''}>${v}</option>`).join('')}</select></label><label><span>Muskelgruppe</span><select id="xm"><option value="">Keine</option>${MUS.map(m=>`<option ${m===x.m?'selected':''}>${m}</option>`).join('')}</select></label><label><span>Notiz</span><textarea id="xo" rows="3">${esc(x.note)}</textarea></label><div class="row"><button class="b l grow" data-a="close">Abbrechen</button><button class="b grow" id="xok">Speichern</button></div>`);
  $('#xok').onclick=()=>{const n=$('#xn').value.trim();if(n)x.n=n;const g=($('#xg').value.match(/\d+/g)||[]).map(Number).filter(v=>v>0);x.goal=g.length?g:null;x.step=num($('#xs').value)||STEP[$('#xt').value];x.t=$('#xt').value;x.m=$('#xm').value;x.note=$('#xo').value.trim();saveState();if(active){active.ex.filter(e=>e.eid===id).forEach(plan);saveActive()}dlg.close();render()}};

/* ---------- Training ---------- */
const plan=e=>{if(e.fix)return e;const g=suggest(e.eid,e.n);let k=0;for(const s of e.sets){if(s.wu)continue;const a=g?.at(k++);s.pw=a?.w??null;s.pr=a?.r??X(e.eid).goal?.[0]??null}return e};
const mkEx=p=>plan({eid:p.eid,rest:p.rest,rest0:p.rest,n:p.sets,sets:[...Array(p.sets)].map(()=>({w:null,r:null,done:false}))});
const start=id=>{const d=state.days.find(x=>x.id===id),t=Date.now();active={id:'s'+t,start:t,day:d?.id||null,name:d?.name||'Freies Training',cur:0,ex:(d?.ex||[]).map(mkEx)};saveActive();awake();go('heute')};
const finish=()=>{const n=active.ex.reduce((a,e)=>a+e.sets.filter(s=>s.done).length,0),o=active.ex.reduce((a,e)=>a+e.sets.filter(s=>!s.done).length,0);
  if(!n)return say('Noch kein Satz abgehakt.');
  ask('Training beenden?',`${n} Sätze werden gespeichert.${o?` ${o} nicht abgehakte Sätze entfallen.`:''}`,'Speichern',async()=>{
    const s={id:active.id,start:active.start,end:Date.now(),day:active.day,name:active.name,ex:active.ex.map(e=>({eid:e.eid,...(e.von?{von:e.von}:{}),sets:e.sets.filter(t=>t.done).map(t=>({w:t.w||null,r:t.r,...(t.wu?{wu:1}:{})}))})).filter(e=>e.sets.length)};
    const pr=s.ex.filter(e=>{const old=bestOf(e.eid,s.start);return old&&Math.max(0,...work(e.sets).map(t=>X(e.eid).t==='bw'?t.r+(t.w||0)/100:e1(t)))>old+.01}).map(e=>nm(e.eid));
    wuerfel(s);if(state.days.some(d=>d.id===s.day))s.col=state.days.findIndex(d=>d.id===s.day);sessions.push(s);sortS();await saveSession(s);active=null;await saveActive();stopRest();sleepy();go('verlauf',{id:s.id,neu:1,pr})})};
const check=(i,j)=>{const e=active.ex[i],s=e.sets[j];if(s.done){s.done=false}else{
    if(s.w==null)s.w=s.pw??null;if(s.r==null)s.r=s.pr??null;
    if(!s.r){say('Bitte Wiederholungen eintragen.');$(`#r${i}-${j}`)?.focus();return}
    if(s.w==null&&X(e.eid).t!=='bw'){say('Bitte Gewicht eintragen.');$(`#w${i}-${j}`)?.focus();return}
    s.done=true;beep(true);startRest(s.wu?45:e.rest);awake();
    if(e.est&&!s.wu&&s.w&&(s.pw==null||s.w!==s.pw||Math.abs(s.r-(s.pr??s.r))>=2)){const t=X(e.eid).t,k=s.w*(1+s.r/30);let neu=null;for(const o of e.sets)if(!o.done&&!o.wu&&o.w==null){o.pw=neu=stufe(k/(1+(o.pr||s.r)/30),t,true)}if(neu!=null){e.tipp='An deinen Satz angepasst: weiter mit '+f(neu)+' kg.';say(e.tipp)}}}
  saveActive();render()};

/* ---------- Pausentimer, Ton, Display ---------- */
let restEnd=0,restI,ac,lock;
const beep=silent=>{if(!state.set.sound)return;try{ac??=new(window.AudioContext||window.webkitAudioContext)();ac.resume?.();const t=ac.currentTime;for(const k of silent?[0]:[0,.25,.5]){const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=880;g.gain.value=silent?0:.25;o.connect(g).connect(ac.destination);o.start(t+k);o.stop(t+k+.15)}}catch{}};
const tick=()=>{const l=Math.ceil((restEnd-Date.now())/1000);if(l>0){$('#rt').textContent='Pause '+mmss(l);$('#rest').classList.remove('z')}else{$('#rt').textContent='Weiter geht’s';if(!$('#rest').classList.contains('z')){$('#rest').classList.add('z');if(l>-3)beep()}if(l<-20)stopRest()}};
const startRest=s=>{if(!s)return;restEnd=Date.now()+s*1000;$('#rest').hidden=false;$('#rest').classList.remove('z');clearInterval(restI);restI=setInterval(tick,250);tick()};
const stopRest=()=>{clearInterval(restI);$('#rest').hidden=true};
$('#rm').onclick=()=>{restEnd=Math.max(restEnd,Date.now())+15e3;$('#rest').classList.remove('z');tick()};$('#rl').onclick=()=>{restEnd=Math.max(Date.now(),restEnd-15e3);tick()};$('#rt').onclick=()=>{if(active)pauseSheet()};$('#rx').onclick=stopRest;
const awake=async()=>{try{if(active&&!lock&&document.visibilityState==='visible'){lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>lock=null)}}catch{lock=null}};
const sleepy=()=>{lock?.release?.();lock=null};
document.addEventListener('visibilitychange',awake);
setInterval(()=>{const e=$('#el');if(e&&active)e.textContent=dauer()},1000);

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
  for(const e of[...L.map(l=>[l.belongSys+'-'+l.eid,l.ename]),...(T['ROUTINES:ex']||[]).map(l=>[l.belongSys+'-'+l.exercise_id,l.exercisename])])if(!ex['j'+e[0]]){const d=CAT[e[1]],ty=d?.[2]||(/dumbbell/i.test(e[1])?'db':/cable/i.test(e[1])?'cable':/smith/i.test(e[1])?'smith':/barbell/i.test(e[1])?'bar':/machine|lever/i.test(e[1])?'machine':'other');ex['j'+e[0]]={n:e[1],...(d?{c:e[1]}:{}),m:d?.[1]||'',t:ty,step:STEP[ty],goal:null,note:''}}
  const set={};for(const s of S)(set[s.exercise_log_id]??=[]).push(s);
  const ses={};for(const w of W)ses[w._id]={id:'j'+w._id,start:+w.starttime*1000,end:+w.endtime*1000,day:null,name:'',ex:[]};
  let dropped=0,total=0;
  for(const l of L){const s=ses[l.belongsession];if(!s)continue;const a=(set[l._id]||[]).sort((a,b)=>a.set_index-b.set_index).map(x=>({w:kg(x.weight_lbs),r:+x.reps||0,...(x.set_type==='warm-up'?{wu:1}:{})})).filter(x=>x.r>0||(dropped++,false));total+=a.length;if(a.length)s.ex.push({eid:'j'+l.belongSys+'-'+l.eid,sets:a})}
  for(const n of(T.NOTES||[]).sort((a,b)=>a.logTime-b.logTime)){const x=ex['j'+n.belongSys+'-'+n.eid],t=n.mynote.trim();if(!x)continue;const g=t.match(/\d+(?:\s*[-/]\s*\d+){2,}/),one=t.match(/(\d+)\s*stück/i);
    if(g)x.goal=g[0].match(/\d+/g).map(Number);else if(one)x.goal=[+one[1]];
    const st=t.match(/\+\s*(\d+(?:[.,]\d+)?)\s*kg/i);if(st)x.step=num(st[1]);
    if(!g&&!one)x.note=[x.note,t].filter(Boolean).join('\n');else if(/\d\s*kg/i.test(t)&&!st)x.note=t.replace(/\s*\n\s*/g,', ')}
  const days=(T['ROUTINES:day']||[]).filter(d=>d.rest_day!=='1').sort((a,b)=>a.sort_order-b.sort_order).map(d=>({id:'j'+d._id,name:d.name,ex:(T['ROUTINES:ex']||[]).filter(e=>e.belongplan===d._id).sort((a,b)=>a.mysort-b.mysort).map(e=>({eid:'j'+e.belongSys+'-'+e.exercise_id,sets:+e.setcount||3,rest:+e.timer||90}))}));
  const gw=(T.PROFILE||[]).filter(x=>+x.weight>0).sort((a,b)=>b.logTime-a.logTime)[0],st=fresh();if(gw)st.set.bw=lbs?Math.round(gw.weight*.4536):+gw.weight;
  return{state:{...st,days,ex},sessions:Object.values(ses).filter(s=>s.ex.length),total,dropped,lbs}};
const merge=async(d)=>{ // bereits vorhandene Trainings, Ziele und Pläne bleiben unverändert
  const have=new Set(sessions.map(s=>s.id)),neu=d.sessions.filter(s=>!have.has(s.id));sessions.push(...neu);sortS();
  for(const[k,v]of Object.entries(d.state.ex))state.ex[k]??=v;if(!state.days.length)state.days=d.state.days;state.set.bw??=d.state.set.bw;freeze();await saveAll();return neu.length};
const load=async file=>{try{const t=await file.text();
    if(t.trimStart().startsWith('{')){const j=JSON.parse(t);if(j.app!=='satzbuch'||!Array.isArray(j.sessions)||!j.state?.ex)throw Error('Das ist kein Satzbuch-Backup.');
      const put=async()=>{state={...fresh(),...j.state,set:{...fresh().set,...j.state.set}};upgrade();sessions=j.sessions;sortS();freeze();await saveAll();go('heute');say(`Backup geladen: ${sessions.length} Trainings.`)};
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
  addset:b=>{const e=active.ex[b.dataset.i],l=e.sets.at(-1);e.sets.push({w:null,r:null,done:false});e.n++;plan(e);const s=e.sets.at(-1);if(e.fix&&l){s.pw=l.pw;s.pr=l.pr}if(l&&!l.wu&&l.w!=null)s.pw=l.w;saveActive();render()},
  addwu:b=>{const e=active.ex[b.dataset.i],k=e.sets.filter(s=>s.wu).length,p=e.sets.find(s=>!s.wu)?.pw;e.sets.splice(k,0,{w:null,r:null,done:false,wu:1,pw:p?(X(e.eid).t==='bar'?Math.max(20,Math.round(p*(k?.7:.5)/5)*5):Math.round(p*(k?.7:.5))):null,pr:k?5:10});saveActive();render()},
  setmenu:b=>{const{i,j}=b.dataset;sheet(`<h3>Satz</h3><button class="li" data-a="towu" data-i="${i}" data-j="${j}">Aufwärmsatz ein oder aus</button><button class="li" style="color:var(--bad)" data-a="rmset" data-i="${i}" data-j="${j}">Satz entfernen</button><button class="b l w" style="margin-top:14px" data-a="close">Schließen</button>`)},
  towu:b=>{const e=active.ex[b.dataset.i],s=e.sets[b.dataset.j];s.wu?delete s.wu:s.wu=1;plan(e);saveActive();dlg.close();render()},
  rmset:b=>{const e=active.ex[b.dataset.i];const[s]=e.sets.splice(b.dataset.j,1);if(!s.wu)e.n=Math.max(1,e.n-1);plan(e);saveActive();dlg.close();render()},
  exmenu:b=>{const i=+b.dataset.i,e=active.ex[i];sheet(`<h3>${esc(nm(e.eid))}</h3><button class="li" data-a="exset" data-v="${esc(e.eid)}">Ziel, Schritt und Notiz</button><button class="li" data-a="mvx" data-i="${i}" data-v="-1">Früher machen</button><button class="li" data-a="mvx" data-i="${i}" data-v="1">Eine Übung später machen</button><button class="li" style="color:var(--bad)" data-a="rmex" data-i="${i}">Heute weglassen</button><button class="b l w" style="margin-top:14px" data-a="close">Schließen</button>`)},
  pause:pauseSheet,pz:b=>{const e=active.ex[active.cur];e.rest=pz(e.rest+ +b.dataset.v);pzOk()},pza:b=>{active.ex.forEach(e=>e.rest=pz(e.rest+ +b.dataset.v));pzOk()},pzs:b=>{active.ex.forEach(e=>e.rest=+b.dataset.v);pzOk()},pzr:()=>{active.ex.forEach(e=>e.rest=e.rest0??e.rest);pzOk()},
  pzp:()=>{const d=state.days.find(d=>d.id===active.day);active.ex.forEach(e=>{const p=d.ex.find(p=>p.eid===(e.von||e.eid));if(p)p.rest=e.rest0=e.rest});saveState();saveActive();dlg.close();say('Pausen im Plan '+d.name+' gespeichert.')},
  vgl:()=>{const x=sessions.find(x=>x.id===sub.id);wuerfel(x);saveSession(x);const y=scrollY;render();scrollTo(0,y)},
  goto:b=>{active.cur=+b.dataset.i;saveActive();render();scrollTo(0,0)},
  swap:b=>{swF='';swapSheet(+b.dataset.i)},swf:b=>{swF=b.dataset.v;swapSheet(+b.dataset.i)},
  doswap:b=>{const i=+b.dataset.i,n=b.dataset.v,e=active.ex[i],p=vorschlag(e.von||e.eid,n,Math.max(1,work(e.sets).filter(s=>!s.done).length));let id=idOf(n);if(!id){id='x'+uid();state.ex[id]=newEx(n);saveState()}doSwap(i,id,p)},
  later:b=>{const i=+b.dataset.i;if(i>=active.ex.length-1)return say('Das ist schon die letzte Übung.');const[e]=active.ex.splice(i,1);active.ex.push(e);saveActive();render();scrollTo(0,0);say(nm(e.eid)+' kommt jetzt zum Schluss.')},
  mvx:b=>{const i=+b.dataset.i,k=i+ +b.dataset.v,a=active.ex;if(a[k]){[a[i],a[k]]=[a[k],a[i]];active.cur=k}saveActive();dlg.close();render()},
  rmex:b=>{active.ex.splice(b.dataset.i,1);saveActive();dlg.close();render()},
  pick:b=>picker(b.dataset.v),exset:b=>exset(b.dataset.v),
  open:b=>go('verlauf',{id:b.dataset.v}),edit:()=>{sub.edit=!sub.edit;render()},
  delset:b=>{const s=sessions.find(x=>x.id===sub.id);s.ex[b.dataset.i].sets.splice(b.dataset.j,1);s.ex=s.ex.filter(e=>e.sets.length);saveSession(s);render()},
  delsession:()=>ask('Training löschen?','Das lässt sich nicht rückgängig machen.','Löschen',async()=>{const id=sub.id;sessions=sessions.filter(s=>s.id!==id);await tx(['sessions'],t=>t.objectStore('sessions').delete(id));go('verlauf')},true),
  exopen:b=>go('werte',b.dataset.v),day:b=>go('plan',b.dataset.v),
  newday:()=>{const d={id:uid(),name:'Neuer Tag',ex:[]};state.days.push(d);saveState();go('plan',d.id)},
  mv:b=>{const a=state.days.find(d=>d.id===sub).ex,i=+b.dataset.i,k=i+ +b.dataset.v;if(a[k]){[a[i],a[k]]=[a[k],a[i]];saveState();render()}},
  rmx:b=>{state.days.find(d=>d.id===sub).ex.splice(b.dataset.i,1);saveState();render()},
  copyday:()=>{const d=state.days.find(x=>x.id===sub),k={id:uid(),name:d.name+' Kopie',ex:d.ex.map(e=>({...e}))};state.days.push(k);saveState();go('plan',k.id);say('Kopie angelegt.')},
  archiv:()=>ask('Neuen Plan beginnen?','Dein jetziger Plan wandert zu „Frühere Pläne“ und lässt sich jederzeit zurückholen. Verlauf und Fortschritt bleiben erhalten.','Neu beginnen',()=>{ablage();state.days=[];saveState();go('plan')}),
  reuse:b=>{const[a]=state.arch.splice(b.dataset.i,1);ablage();state.days=a.days;saveState();go('plan');say('Plan gewechselt.')},
  delday:()=>ask('Trainingstag löschen?','Bereits gespeicherte Trainings bleiben erhalten.','Löschen',()=>{state.days=state.days.filter(d=>d.id!==sub);saveState();go('plan')},true),
  wipe:()=>ask('Alle Daten löschen?','Trainings, Pläne und Ziele werden von diesem Gerät entfernt. Ohne Backup sind sie verloren.','Alles löschen',async()=>{state=fresh();sessions=[];active=null;await saveAll();await saveActive();stopRest();go('heute')},true)
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)A[b.dataset.a](b)});
document.addEventListener('input',e=>{const{f:k,i,j}=e.target.dataset;if(k&&active){const s=active.ex[i].sets[j];s[k]=k==='r'?(Math.round(num(e.target.value))||null):num(e.target.value);saveActive()}});
document.addEventListener('change',e=>{const d=e.target.dataset,v=e.target.value;
  if(d.e){const s=sessions.find(x=>x.id===sub.id),t=s.ex[d.i].sets[d.j],n=num(v);if(d.e==='r'){if(n>0)t.r=Math.round(n)}else t.w=n||null;saveSession(s)}
  if(d.p){const y=state.days.find(x=>x.id===sub);if(d.p==='name')y.name=v.trim()||y.name;else if(d.p==='alle'){const n=Math.round(num(v)??-1);if(n>=0&&n<=900){y.ex.forEach(x=>x.rest=n);render();say('Pause für alle Übungen auf '+n+' s gesetzt.')}}else{const n=Math.round(num(v)??-1),lo=d.p==='sets'?1:0,hi=d.p==='sets'?15:900;if(n>=lo&&n<=hi)y.ex[d.i][d.p]=n;else render()}saveState()}
  if(d.s){if(d.s==='bw'){const n=num(v);if(n>=30&&n<=250)state.set.bw=n}else state.set[d.s]=!!v;saveState();render()}
  if(d.f==='w'&&active){const g=$('#bb'+d.i);if(g)g.innerHTML=barbell(active.ex[d.i].sets[d.j].w??20,true)}});
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});

/* ---------- Start ---------- */
(async()=>{
  state=fresh();
  try{db=await openDB();const k=await all('kv',true),v=await all('kv');k.forEach((n,i)=>{if(n==='state')state=v[i];if(n==='active')active=v[i]});sessions=await all('sessions');sortS()}catch{db=null}
  const alt=state.v<2;if(alt&&PREVIEW&&!active&&!sessions.some(x=>x.id[0]==='s')){state=fresh();sessions=[]}
  upgrade();if(alt)await saveState();
  if(PREVIEW&&!sessions.length&&!state.days.length)try{const r=await fetch('vorschau.json');if(r.ok){const j=await r.json();state=j.state;sessions=j.sessions;sortS();await saveAll()}}catch{}
  if(freeze().length)await saveAll();
  render();if(active)awake();
  try{navigator.storage?.persist?.()}catch{}
  if(!PREVIEW&&'serviceWorker'in navigator)navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{});
})();
}
