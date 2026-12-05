(async function(){
"use strict";
const $=s=>document.querySelector(s);
const content=$("#content"), dialog=$("#dialog"), form=$("#form");
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const dateKey=date=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
const asDate=day=>new Date(day+"T12:00:00");
const fmt=(d,opts)=>d.toLocaleDateString("es-AR",opts);
const id=()=>crypto.randomUUID();
const seedCases=[
 {id:"c1",number:"1248/2026",title:"Rivera c/ Olmos s/ daños y perjuicios",court:"Juzgado Civil N.º 4",area:"Civil"},
 {id:"c2",number:"0386/2026",title:"Luna c/ Taller del Sur s/ despido",court:"Juzgado del Trabajo N.º 2",area:"Laboral"},
 {id:"c3",number:"2190/2026",title:"Sucesión de Amalia Prado",court:"Juzgado Civil N.º 8",area:"Sucesiones"}];
function plusDays(n){const d=new Date();d.setDate(d.getDate()+n);return dateKey(d)}
const request=indexedDB.open("folio-expedientes-v1",1);
request.onupgradeneeded=()=>{
 const db=request.result;
 const cases=db.createObjectStore("cases",{keyPath:"id"});
 const events=db.createObjectStore("events",{keyPath:"id"});
 db.createObjectStore("files",{keyPath:"id"});
 seedCases.forEach((c,i)=>cases.add({...c,created:3-i}));
 events.add({id:"e1",caseId:"c1",title:"Audiencia preliminar",type:"Audiencia",day:plusDays(1),time:"10:00",done:false});
 events.add({id:"e2",caseId:"c2",title:"Presentar escrito",type:"Vencimiento",day:plusDays(3),time:"",done:false});
};
const db=await new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)});
let cases=[],events=[],files=[],mode="",currentCase="",timer;
function all(name){return new Promise((resolve,reject)=>{const r=db.transaction(name).objectStore(name).getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function save(name,callback){return new Promise((resolve,reject)=>{const tx=db.transaction(name,"readwrite");tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error);callback(tx.objectStore(name));})}
function notify(value){clearTimeout(timer);$("#notice").textContent=value;timer=setTimeout(()=>$("#notice").textContent="",4200)}
async function refresh(){
 [cases,events,files]=await Promise.all(["cases","events","files"].map(all));
 cases.sort((a,b)=>b.created-a.created);
 events.sort((a,b)=>(a.day+a.time).localeCompare(b.day+b.time));
 render();
}
const button=(action,label,css="primary",key="")=>`<button type="button" class="${css}" data-action="${action}" data-key="${esc(key)}">${label}</button>`;
const empty=t=>`<p class="empty">${t}</p>`;
const title=(eyebrow,heading,buttons="")=>`<div class="intro"><div><p class="eyebrow">${esc(eyebrow)}</p><h1>${esc(heading)}</h1></div><div class="actions">${buttons}</div></div>`;
const panel=(heading,body,action="")=>`<section class="panel"><div class="sectionhead"><h2>${heading}</h2>${action}</div>${body}</section>`;
const caseList=list=>list.map(c=>`<a href="#causa/${esc(c.id)}" class="case"><div class="recordhead"><span class="mono">EXP. ${esc(c.number)}</span><span class="tag">${esc(c.area)}</span></div><b>${esc(c.title)}</b><span class="meta">${esc(c.court)}</span></a>`).join("")||empty("No hay causas para mostrar.");
function eventList(list,editable=false){
 return list.map(e=>{
 const c=cases.find(c=>c.id===e.caseId),day=asDate(e.day);
 return `<div class="eventrow"><div class="day"><b>${day.getDate()}</b><small>${esc(fmt(day,{month:"short"}))}</small></div><div><span class="kind ${e.type==="Vencimiento"?"deadline":""}">${esc(e.type)} · ${day.getFullYear()}${e.time?" · "+esc(e.time):""}${e.done?" · Cumplido":""}</span><h3>${esc(e.title)}</h3><a href="#causa/${esc(e.caseId)}">Exp. ${esc(c?.number)}</a></div>${editable?button("toggle",e.done?"Reabrir":"Cumplir","secondary",e.id):""}</div>`;
 }).join("")||empty("No hay eventos para mostrar.");
}
function render(){
 const [route="inicio",key]=location.hash.slice(1).split("/");currentCase="";
 const active=route==="causa"?"causas":route||"inicio";
 document.querySelectorAll("nav a").forEach(a=>{if(a.hash==="#"+active)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
 if(route==="causas"){
 content.innerHTML=title("Expedientes","Causas",button("case","Nueva causa"))+`<section class="panel"><div class="filter"><label for="search">Buscar por carátula, número o juzgado</label><input class="search" id="search" type="search" placeholder="Buscar causa…"></div><div id="matches">${caseList(cases)}</div></section>`;
 $("#search").oninput=e=>{const q=e.target.value.toLocaleLowerCase().trim();$("#matches").innerHTML=caseList(cases.filter(c=>[c.title,c.number,c.court].join(" ").toLocaleLowerCase().includes(q)))};return;
 }
 if(route==="agenda"){
 content.innerHTML=title("Audiencias y vencimientos","Agenda",button("event","Agendar evento"))+panel("Eventos",`<div class="filter"><label for="status">Mostrar</label><select id="status" class="search"><option>Pendientes</option><option>Cumplidos</option><option>Todos</option></select></div><div id="eventlist">${eventList(events.filter(e=>!e.done),true)}</div>`);
 $("#status").onchange=e=>{$("#eventlist").innerHTML=eventList(events.filter(v=>e.target.value==="Todos"||v.done===(e.target.value==="Cumplidos")),true)};return;
 }
 if(route==="causa"){
 const c=cases.find(c=>c.id===key);
 if(!c){content.innerHTML='<a href="#causas" class="back">Volver a causas</a>'+empty("No se encontró la causa.");return}
 currentCase=c.id;
 const docs=files.filter(f=>f.caseId===c.id).sort((a,b)=>b.created-a.created);
 content.innerHTML='<a class="back" href="#causas">Volver a causas</a>'+title("Exp. "+c.number,c.title)+`<div class="caseinfo"><span class="tag">${esc(c.area)}</span> <span class="meta">${esc(c.court)}</span></div><div class="grid">`+panel("Documentos",docs.map(f=>`<div class="file"><div><b>${esc(f.name)}</b><p class="meta">${fmt(new Date(f.created),{day:"numeric",month:"short",year:"numeric"})} · ${Math.max(1,Math.ceil(f.blob.size/1024))} KB</p></div>${button("download","Descargar","download",f.id)}</div>`).join("")||empty("Todavía no hay archivos en esta causa."),button("file","Adjuntar","secondary"))+panel("Agenda de la causa",eventList(events.filter(e=>e.caseId===c.id),true),button("event","Agendar","secondary"))+"</div>";return;
 }
 const pending=events.filter(e=>!e.done);
 content.innerHTML=title(fmt(new Date(),{weekday:"long",day:"numeric",month:"long"}),"Mesa de entradas",button("event","Agendar evento","secondary")+button("case","Nueva causa"))+`<div class="overview">${[[cases.length,"Causas registradas"],[pending.length,"Eventos pendientes"],[files.length,"Documentos"]].map(([n,l])=>`<div class="metric"><strong>${n}</strong><span>${l}</span></div>`).join("")}</div><div class="grid">`+panel("Últimas causas",caseList(cases.slice(0,4)),'<a class="link" href="#causas">Ver todas</a>')+panel("Agenda pendiente",eventList(pending.slice(0,4)),'<a class="link" href="#agenda">Ver agenda</a>')+"</div>";
}
const field=(name,label,attrs="")=>`<label for="${name}">${label}</label><input id="${name}" name="${name}" ${attrs}>`;
const select=(name,label,options)=>`<label for="${name}">${label}</label><select id="${name}" name="${name}" required>${options}</select>`;
const options=items=>items.map(v=>`<option>${esc(v)}</option>`).join("");
function openForm(action){
 mode=action;$("#error").textContent="";
 const headings={case:"Nueva causa",event:"Agendar evento",file:"Adjuntar documento"};
 $("#formtitle").textContent=headings[action];
 if(action==="case")$("#fields").innerHTML=field("number","Número de expediente",'required maxlength="80" placeholder="Ej. 1542/2026"')+field("title","Carátula",'required maxlength="250"')+field("court","Juzgado o tribunal",'required maxlength="180"')+select("area","Materia",options(["Civil","Comercial","Laboral","Familia","Sucesiones","Penal","Otra"]));
 if(action==="event")$("#fields").innerHTML=select("caseId","Causa",cases.map(c=>`<option value="${esc(c.id)}" ${c.id===currentCase?"selected":""}>${esc(c.number)} · ${esc(c.title)}</option>`).join(""))+select("type","Tipo",options(["Audiencia","Vencimiento","Otro evento"]))+field("title","Descripción",'required maxlength="200"')+field("day","Fecha",'type="date" required value="'+plusDays(0)+'"')+field("time","Hora (opcional)",'type="time"');
 if(action==="file")$("#fields").innerHTML=field("doc","Archivo de prueba (hasta 10 MB)",'type="file" required');
 dialog.showModal();
}
content.addEventListener("click",async ev=>{
 const btn=ev.target.closest("button[data-action]");if(!btn)return;
 const {action,key}=btn.dataset;
 if(["case","event","file"].includes(action)){openForm(action);return}
 if(action==="download"){
 const f=files.find(x=>x.id===key);if(!f)return;
 const url=URL.createObjectURL(f.blob);const a=document.createElement("a");a.href=url;a.download=f.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);return;
 }
 if(action==="toggle"){
 const filter=$("#status")?.value;
 try{await save("events",s=>{const r=s.get(key);r.onsuccess=()=>{if(r.result)s.put({...r.result,done:!r.result.done})}});await refresh();if(filter&&$("#status")){$("#status").value=filter;$("#status").dispatchEvent(new Event("change"))}notify("Evento actualizado.")}catch{notify("No se pudo actualizar el evento.")}
 }
});
form.onsubmit=async ev=>{
 ev.preventDefault();const submit=form.querySelector('[type="submit"]');if(submit.disabled)return;
 const values=Object.fromEntries(new FormData(form));
 for(const k of Object.keys(values))if(typeof values[k]==="string")values[k]=values[k].trim();
 if(Object.entries(values).some(([k,v])=>k!=="time"&&v==="")){$("#error").textContent="Completá los campos obligatorios.";return}
 const newId=id();submit.disabled=true;
 try{
 if(mode==="case")await save("cases",s=>s.add({...values,id:newId,created:Date.now()}));
 if(mode==="event")await save("events",s=>s.add({...values,id:newId,done:false}));
 if(mode==="file"){const file=values.doc;if(file.size>10*1024*1024){$("#error").textContent="Elegí un archivo de hasta 10 MB.";return}await save("files",s=>s.add({id:newId,caseId:currentCase,name:file.name,blob:file,created:Date.now()}))}
 dialog.close();if(mode==="case")location.hash="causa/"+newId;await refresh();notify(mode==="file"?"Archivo guardado.":mode==="event"?"Evento agendado.":"Causa creada.");
 }catch{$("#error").textContent="No se pudo guardar. Comprobá el espacio disponible e intentá de nuevo."}finally{submit.disabled=false}
};
dialog.querySelectorAll(".close,.cancel").forEach(b=>b.onclick=()=>dialog.close());
window.addEventListener("hashchange",()=>{if(dialog.open)dialog.close();render()});
await refresh();
})().catch(()=>{document.querySelector('#content').textContent='No se pudo abrir el almacenamiento local. Permití que este navegador guarde datos y volvé a cargar la página.'});
