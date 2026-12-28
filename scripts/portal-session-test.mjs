import assert from "node:assert/strict";
import {renderPortal} from "../src/portal-template.mjs";
import {portalCopy} from "../src/portal-copy.js";
import {financeCopy} from "../src/finance-copy.js";
// Minimal DOM fixture built from the generated production template. No browser
// dependencies, credentials or live Supabase writes are used.
class Element {
 constructor(tag,attrs={}){this.tag=tag;this.attrs=attrs;this.dataset={};for(const [k,v] of Object.entries(attrs))if(k.startsWith("data-"))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=v;this.hidden=Object.hasOwn(attrs,"hidden");this.disabled=Object.hasOwn(attrs,"disabled");this.children=[];this.listeners={};this._text="";this.value="";this.name=attrs.name||"";}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join("");}
 set textContent(v){this._text=String(v);this.children=[];}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this._text="";this.children=nodes;}
 setAttribute(key,v){this.attrs[key]=String(v);}
 getAttribute(key){return this.attrs[key]??null;}
 removeAttribute(key){delete this.attrs[key];}
 addEventListener(event,fn){(this.listeners[event]??=[]).push(fn);}
 dispatchEvent(event){for(const fn of this.listeners[event.type]||[])fn(event);}
 querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
 querySelectorAll(sel){const out=[];for(const c of this.children){if(matches(c,sel))out.push(c);out.push(...c.querySelectorAll(sel));}return out;}
 remove(){}
}
function matches(node,selector){
 if(selector.startsWith("#"))return node.attrs.id===selector.slice(1);
 const attr=selector.match(/^\[([^=\]]+)(?:=([^\]]+))?\]$/);
 if(attr)return Object.hasOwn(node.attrs,attr[1])&&(attr[2]===undefined||node.attrs[attr[1]]===attr[2]);
 return node.tag===selector;
}
const html=renderPortal("fr"),root=new Element("root"),nodes=[],ids={};
const nesting=[root];
for(const token of html.matchAll(/<!--.*?-->|<\/([a-z0-9-]+)>|<([a-z0-9-]+)([^>]*?)>|([^<]+)/gis)){
 if(token[1]){while(nesting.length>1){let e=nesting.pop();if(e.tag===token[1])break;}continue;}
 if(token[2]){
  const attrs={};for(const a of token[3].matchAll(/([\w-]+)(?:="([^"]*)")?/g))attrs[a[1]]=a[2]??"";
  const e=new Element(token[2],attrs);nodes.push(e);nesting.at(-1).append(e);if(attrs.id)ids[attrs.id]=e;
  if(!["meta","link","img","input","br","hr"].includes(e.tag))nesting.push(e);
 }else if(token[4])nesting.at(-1)._text+=token[4];
}
const document={
 documentElement:nodes.find(n=>n.tag==="html"),title:"",createElement:tag=>new Element(tag),
 querySelector:sel=>sel==="#portal-finance h2"?ids["portal-finance"].querySelector("h2"):root.querySelector(sel),
 querySelectorAll:sel=>root.querySelectorAll(sel)
};
document.documentElement.lang="fr";
const window={Event:class{constructor(type){this.type=type;this.defaultPrevented=false;}preventDefault(){this.defaultPrevented=true;}}};
let loginCalls=0,logoutCalls=0,reads=0,activationCalls=0;
const globEvents={};globalThis.document=document;globalThis.location={pathname:"/portal/",search:"",hash:""};
const stack=["/portal/"];globalThis.history={pushState(_s,_t,path){stack.push(path);location.pathname=path;},replaceState(_s,_t,path){location.hash="";location.pathname=path;}};
globalThis.addEventListener=(event,callback)=>globEvents[event]=callback;
globalThis.FormData=class {constructor(form){this.form=form;}get(key){return this.form.querySelector("[name="+key+"]")?.value||"mock-password";}};
let scheduled;globalThis.setTimeout=(fn)=>{scheduled=fn;return 1;};globalThis.clearTimeout=()=>{scheduled=null;};
for(const form of document.querySelectorAll("form")){form.reset=()=>{for(const inp of form.querySelectorAll("input"))inp.value="";};form.reportValidity=()=>true;form.elements=Object.fromEntries([...form.querySelectorAll("input")].map(x=>[x.name,x]));}
const member={member_number:7,portal_first_name:"Demo",portal_last_name:"Child",portal_group:"4-12",portal_initial_grade:"White",membership_status:"active",licence_number:"",joined_at:"2026-12-01T10:00:00Z",sando_member_grades:[],sando_fee_charges:[{id:"fee",charge_number:1,fee_name:"Annual",period:"2027",total_cents:10000,base_cents:10000,discount_cents:0,voided:false,sando_fee_payments:[]}]};
globalThis.fetch=async (url,options)=>{
 const u=new URL(url),p=u.pathname;let result=[];
 if(p.endsWith("/token")){loginCalls++;result={access_token:"mock-valid-only",expires_in:900,user:{id:"fake-parent",email:"parent@example.invalid"}};}
 else if(p.endsWith("/logout")){logoutCalls++;result={};}
 else if(p.endsWith("/sando-onboarding")){activationCalls++;result={linked:0};}
 else if(p.endsWith("/sando_portal_accounts"))result=[{user_id:"fake-parent"}];
 else if(p.endsWith("/sando_portal_links")){reads++;assert.equal(options.headers.Authorization,"Bearer mock-valid-only");assert.equal(u.searchParams.get("user_id"),"eq.fake-parent");result=[{relationship:"guardian",sando_members:member}];}
 else if(p.endsWith("/sando_bank_config"))result=[];
 else throw Error("Unexpected "+url);
 return Response.json(result);
};
await import("../src/portal.js");
const q=x=>document.querySelector(x);
const submit=new window.Event("submit",{bubbles:true,cancelable:true});
q("#portal-login").dispatchEvent(submit);
for(let i=0;i<30;i++)await Promise.resolve();
assert.equal(q("#portal-panel").hidden,false);
assert.ok(q("#portal-members").textContent.includes("Demo Child"));
const originalTimer=scheduled;
for(const [lang,path] of [["lb","/portal/lu/"],["de","/portal/de/"],["en","/portal/en/"],["fr","/portal/"]]){
 const e=new window.Event("click",{bubbles:true,cancelable:true});Object.defineProperty(e,"button",{value:0});
 q("[data-portal-language="+lang+"]").dispatchEvent(e);
 assert.equal(e.defaultPrevented,true);
 assert.equal(location.pathname,path);
 assert.equal(document.documentElement.lang,lang);
 assert.equal(q("h1").textContent,portalCopy[lang].title);
 assert.equal(q("#portal-finance h2").textContent,financeCopy[lang].finance);
 assert.ok(q("#portal-members").textContent.includes("Demo Child"));
 assert.ok(q("#portal-finance-content").textContent.includes("Annual"));
 assert.equal(q("#portal-panel").hidden,false);assert.equal(q("#portal-login").hidden,true);
 assert.equal(q("[data-portal-language="+lang+"]").getAttribute("aria-current"),"page");
}
assert.equal(loginCalls,1);assert.equal(reads,1);assert.equal(scheduled,originalTimer);
location.pathname="/portal/en/";globEvents.popstate();assert.equal(document.documentElement.lang,"en");assert.equal(q("#portal-panel").hidden,false);
q("#portal-logout").dispatchEvent(new window.Event("click"));for(let i=0;i<20;i++)await Promise.resolve();assert.equal(logoutCalls,1);assert.equal(q("#portal-panel").hidden,true);assert.equal(q("#portal-login").hidden,false);assert.equal(q("#portal-members").textContent,"");
// A second login after explicit logout still expires normally.
q("#portal-login").dispatchEvent(new window.Event("submit",{bubbles:true,cancelable:true}));
for(let i=0;i<30;i++)await Promise.resolve();
assert.equal(loginCalls,2);assert.equal(q("#portal-panel").hidden,false);
scheduled();assert.equal(q("#portal-panel").hidden,true);assert.equal(q("#portal-members").textContent,"");
assert.equal(q("#portal-message").textContent,portalCopy.en.expired);
console.log("PASS: generated HTML fixture + executed portal module, mock login; four languages, member and payment details preserved, one login, same expiry timer, back navigation and logout.");
