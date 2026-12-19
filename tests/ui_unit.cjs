// Dependency-free logic and localization tests. The DOM stub is not a visual/browser audit.
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const base=path.join(__dirname,"..","frontend"),html=fs.readFileSync(path.join(base,"index.html"),"utf8");
const byId={};
function element(id=""){return {id,dataset:{},style:{setProperty(k,v){this[k]=v}},value:"",textContent:"",hidden:false,checked:false,disabled:false,rows:[],listeners:{},addEventListener(k,fn){this.listeners[k]=fn},setAttribute(k,v){this[k]=v},replaceChildren(){this.rows=[]},insertRow(){const row={cells:[],insertCell(){const cell={textContent:""};this.cells.push(cell);return cell}};this.rows.push(row);return row},focus(){},scrollIntoView(){},contains(){return false},click(){this.listeners.click?.({target:this})}}}
for(const match of html.matchAll(/id="([^"]+)"/g))byId[match[1]]=element(match[1]);
const root=element(),store=new Map(),events={};
const context=vm.createContext({console,Intl,document:{documentElement:root,getElementById:id=>{assert.ok(byId[id],id);return byId[id]},querySelectorAll:()=>[],addEventListener(k,fn){events[k]=fn}},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},matchMedia:()=>({matches:false,addEventListener(){}}),getSelection:()=>null});
vm.runInContext(fs.readFileSync(path.join(base,"translations.js"),"utf8"),context);
const keys=[...html.matchAll(/data-(?:t|aria|placeholder)="([^"]+)"/g)].map(m=>m[1]);
context.keys=keys;
assert.equal(vm.runInContext("keys.every(k=>strings[k]?.length===5&&strings[k].every(v=>typeof v==='string'&&v.length))",context),true);
vm.runInContext(fs.readFileSync(path.join(base,"app.js"),"utf8"),context);
for(const language of ["ta","hi","te","ml","en"]){byId.language.listeners.change({target:{value:language}});assert.equal(root.lang,language)}
byId.theme.listeners.change({target:{value:"dark"}});assert.equal(root.dataset.theme,"dark");
byId.contrast.listeners.change({target:{checked:true}});assert.equal(root.dataset.contrast,"true");
byId["text-size"].listeners.change({target:{value:"200"}});assert.equal(root.style["--size"],"200%");
byId.magnifier.listeners.change({target:{checked:true}});assert.equal(byId.lens.hidden,false);
byId["magnifier-size"].listeners.change({target:{value:"250"}});assert.equal(root.style["--lens-size"],"250%");
events.pointerover({target:{closest:()=>({tagName:"P",textContent:"Magnified text"})}});
assert.equal(byId["lens-text"].textContent,"Magnified text");
assert.equal(JSON.parse(store.get("spectra.preferences.v1")).magnifier,true);
context.demo=JSON.parse(fs.readFileSync(path.join(base,"demo-analysis.json"),"utf8"));
vm.runInContext('setAnalysis(demo,"synthetic")',context);
assert.equal(byId["count-transfers"].textContent,"3");
assert.equal(byId["count-nodes"].textContent,"6");
assert.equal(byId["count-edges"].textContent,"6");
byId.search.value="DEMO-C";byId.search.listeners.input();assert.equal(byId.rows.rows.length,2);
byId.search.value="not-present";byId.search.listeners.input();assert.equal(byId.rows.rows[0].cells[0].textContent,"No matching transfers.");
assert.throws(()=>vm.runInContext('setAnalysis({},"loaded")',context));
byId["clear-case"].click();assert.equal(byId["count-transfers"].textContent,"—");
byId.reset.click();assert.equal(root.style["--size"],"100%");assert.equal(root.dataset.contrast,"false");
console.log("PASS: five complete UI string sets, themes, preference persistence, text size, magnifier logic, sample validation, metrics, filtering and clearing.");
