"use strict";
const $=id=>document.getElementById(id);
const defaults={language:"en",theme:"system",textSize:"100",spacing:false,magnifier:false,magnifierSize:"200",contrast:false,focus:false,motion:false,links:false};
const enums={language:LOCALES,theme:["system","light","dark"],textSize:["100","125","150","175","200"],magnifierSize:["150","200","250","300"]};
const boolKeys=["spacing","magnifier","contrast","focus","motion","links"];
let prefs={...defaults}, storageWarning=false;
try{const stored=JSON.parse(localStorage.getItem("spectra.preferences.v1")||"null");if(stored&&typeof stored==="object"){for(const [k,values] of Object.entries(enums))if(values.includes(stored[k]))prefs[k]=stored[k];for(const k of boolKeys)if(typeof stored[k]==="boolean")prefs[k]=stored[k]}}catch{storageWarning=true}
const systemTheme=matchMedia("(prefers-color-scheme: dark)");
let analysis=null,transfers=[],filtered=[],page=0,caseKind="",messageKey="",prefMessage="",lensDefault=true;
let metrics={nodes:0,edges:0};
const pageSize=25;
function tr(key){return strings[key]?.[LOCALES.indexOf(prefs.language)]??strings[key]?.[0]??key}
function number(n){return new Intl.NumberFormat(prefs.language).format(n)}
function applyPrefs(save=true){
  const root=document.documentElement;root.lang=prefs.language;
  root.dataset.theme=prefs.theme==="system"?(systemTheme.matches?"dark":"light"):prefs.theme;
  for(const name of ["contrast","focus","motion","links","spacing"])root.dataset[name]=String(prefs[name]);
  root.dataset.lens=String(prefs.magnifier);
  root.style.setProperty("--size",prefs.textSize+"%");root.style.setProperty("--lens-size",prefs.magnifierSize+"%");
  $("language").value=prefs.language;$("theme").value=prefs.theme;$("text-size").value=prefs.textSize;$("magnifier-size").value=prefs.magnifierSize;
  for(const key of boolKeys)$(key).checked=prefs[key];
  $("lens").hidden=!prefs.magnifier;$("magnifier-controls").hidden=!prefs.magnifier;
  document.title="SPECTRA AI — "+tr("workspace");
  document.querySelectorAll("[data-t]").forEach(el=>{if(el.id==="lens-text"&&!lensDefault)return;el.textContent=tr(el.dataset.t)});
  document.querySelectorAll("[data-aria]").forEach(el=>el.setAttribute("aria-label",tr(el.dataset.aria)));
  document.querySelectorAll("[data-placeholder]").forEach(el=>el.placeholder=tr(el.dataset.placeholder));
  if(save){try{localStorage.setItem("spectra.preferences.v1",JSON.stringify(prefs));storageWarning=false}catch{storageWarning=true}}
  $("pref-message").textContent=storageWarning?tr("storageError"):prefMessage?tr(prefMessage):"";
  render();
}
function writeMessage(key){messageKey=key;$("message").textContent=key?tr(key):""}
function formatMoney(minor,currency){
  const digits=currency==="JPY"?0:2;
  try{return new Intl.NumberFormat(prefs.language,{style:"currency",currency}).format(minor/(10**digits))}catch{return String(minor)+" "+currency}
}
function render(){
  $("case-name").textContent=analysis?analysis.graph.case_id:tr("noCase");
  $("case-status").textContent=caseKind?tr(caseKind):tr("waiting");
  $("count-transfers").textContent=analysis?number(transfers.length):"—";
  $("count-nodes").textContent=analysis?number(metrics.nodes):"—";
  $("count-edges").textContent=analysis?number(metrics.edges):"—";
  $("count-shared").textContent=analysis?number(analysis.shared_indicators.length):"—";
  $("search").disabled=!analysis;$("clear-case").disabled=!analysis;
  const body=$("rows");body.replaceChildren();
  if(!analysis||!filtered.length){const row=body.insertRow();const cell=row.insertCell();cell.colSpan=6;cell.textContent=tr(analysis?"noMatch":"empty")}
  const start=page*pageSize,end=Math.min(start+pageSize,filtered.length);
  for(const edge of filtered.slice(start,end)){
    const row=body.insertRow();
    const cols=[edge.id.replace(/^transfer:/,""),edge.source.replace(/^account:/,""),edge.target.replace(/^account:/,""),formatMoney(edge.amount_minor,edge.currency),edge.timestamp,edge.source_ref];
    for(const value of cols){const cell=row.insertCell();cell.textContent=String(value)}
  }
  $("previous").disabled=page===0;$("next").disabled=end>=filtered.length;
  $("page-info").textContent=filtered.length?tr("page").replace("{start}",number(start+1)).replace("{end}",number(end)).replace("{total}",number(filtered.length)):"";
  $("message").textContent=messageKey?tr(messageKey):"";
}
function filter(){
 const query=$("search").value.trim().toLowerCase();
 filtered=query?transfers.filter(e=>[e.id,e.source,e.target].some(v=>v.toLowerCase().includes(query))):transfers;
 page=0;render();
}
function validate(data){
 if(!data||!data.graph||typeof data.graph.case_id!=="string"||!Array.isArray(data.graph.elements)||!Array.isArray(data.shared_indicators)||data.graph.elements.length>450000)throw Error("invalid");
 const seen=new Set(),nodes=new Set(),tx=[];let edgeCount=0;
 for(const el of data.graph.elements){const e=el?.data;if(!e||typeof e.id!=="string"||seen.has(e.id))throw Error("invalid");seen.add(e.id);
  if(e.type==="transfer"){if(![e.source,e.target,e.timestamp,e.source_ref,e.currency].every(v=>typeof v==="string")||!Number.isSafeInteger(e.amount_minor)||e.amount_minor<=0||!["INR","USD","EUR","GBP","JPY"].includes(e.currency))throw Error("invalid");tx.push(e);edgeCount++}
  else if(e.type==="association"){if(typeof e.source!=="string"||typeof e.target!=="string")throw Error("invalid");edgeCount++}
  else nodes.add(e.id);
 }
 if(tx.length>100000)throw Error("invalid");
 for(const el of data.graph.elements){const e=el.data;if(["association","transfer"].includes(e.type)&&(!nodes.has(e.source)||!nodes.has(e.target)))throw Error("invalid")}
 return {data,tx,nodes:nodes.size,edges:edgeCount};
}
function setAnalysis(data,kind){const parsed=validate(data);analysis=parsed.data;transfers=parsed.tx;metrics={nodes:parsed.nodes,edges:parsed.edges};caseKind=kind;$("search").value="";messageKey="loaded";filter()}
$("load-demo").addEventListener("click",async()=>{try{const res=await fetch("demo-analysis.json");if(!res.ok)throw Error();setAnalysis(await res.json(),"synthetic")}catch{writeMessage("error")}});
$("import-button").addEventListener("click",()=>$("import-file").click());
$("import-file").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    if (file.size > 128 * 1024 * 1024) {
      writeMessage("tooLarge");
      return;
    }
    const data = JSON.parse((await file.text()).replace(/^\uFEFF/, ""));
    if (data?.accounts && data?.transactions && !data.graph) {
      const { datasetReport } = await import("./dataset.mjs");
      setAnalysis(datasetReport(data), "loaded");
    } else {
      setAnalysis(data, "loaded");
    }
  } catch {
    writeMessage("error");
  } finally {
    e.target.value = "";
  }
});
$("clear-case").addEventListener("click",()=>{analysis=null;transfers=[];filtered=[];page=0;caseKind="";$("search").value="";writeMessage("cleared");render();$("load-demo").focus()});
$("search").addEventListener("input",filter);$("previous").addEventListener("click",()=>{if(page>0){page--;render()}});$("next").addEventListener("click",()=>{if((page+1)*pageSize<filtered.length){page++;render()}});
const selectors={language:"language",theme:"theme",textSize:"text-size",magnifierSize:"magnifier-size"};
for(const [key,id] of Object.entries(selectors))$(id).addEventListener("change",e=>{prefs[key]=e.target.value;prefMessage="";if(key==="language"){lensDefault=true}applyPrefs()});
for(const key of boolKeys)$(key).addEventListener("change",e=>{prefs[key]=e.target.checked;prefMessage="";if(key==="magnifier"){lensDefault=true}applyPrefs()});
$("settings-jump").addEventListener("click",()=>{$("prefs-heading").focus();$("preferences").scrollIntoView({block:"start"})});
$("reset").addEventListener("click",()=>{prefs={...defaults};lensDefault=true;prefMessage="resetDone";applyPrefs()});
$("close-lens").addEventListener("click",()=>{prefs.magnifier=false;applyPrefs();$("magnifier").focus()});
systemTheme.addEventListener("change",()=>{if(prefs.theme==="system")applyPrefs(false)});
function magnify(element){if(!prefs.magnifier||!element||$("lens").contains(element))return;const target=element.closest("td,th,button,label,p,h1,h2,legend,select,.stat,.status,a");if(!target)return;const text=target.tagName==="SELECT"?target.selectedOptions[0]?.textContent:target.textContent;if(text?.trim()){lensDefault=false;$("lens-text").textContent=text.trim().slice(0,2000)}}
document.addEventListener("pointerover",e=>magnify(e.target));document.addEventListener("focusin",e=>{magnify(e.target);if(prefs.magnifier&&!$("lens").contains(e.target)&&typeof e.target.getBoundingClientRect==="function"){const bounds=e.target.getBoundingClientRect(),lens=$("lens").getBoundingClientRect();if(bounds.bottom>lens.top&&bounds.left<lens.right&&bounds.right>lens.left)e.target.scrollIntoView({block:"start",behavior:"instant"})}});document.addEventListener("selectionchange",()=>{if(!prefs.magnifier)return;const selection=getSelection();if(selection&&selection.toString().trim()&&!$("lens").contains(selection.anchorNode)){lensDefault=false;$("lens-text").textContent=selection.toString().trim().slice(0,2000)}});
applyPrefs(false);
