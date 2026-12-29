import assert from "node:assert/strict";
import {initDocuments} from "../src/documents-admin.js";
class Element {
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.value="";this._text="";}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join("");}
 set textContent(t){this._text=String(t);this.children=[];}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this._text="";this.children=nodes;}
 setAttribute(k,v){this.attrs[k]=String(v);}
 get all(){return [this,...this.children.flatMap(n=>n.all)];}
}
const root=new Element("div");
globalThis.document={createElement:t=>new Element(t),getElementById:id=>id==="documents-root"?root:null};
globalThis.window={confirm:()=>true};
let rights=true,token="admin",writes=0,notice="";
const rows=[{document_id:"b6c1a8b7-4b3b-4a2d-90f2-4c90601a2d9a",version:1,title:"Example rules",category:"Gouvernance",status:"draft",created_at:"2026-12-29T12:00:00Z",body:"# Article one\nOriginal text"}];
globalThis.fetch=async (url,opt)=>{
 const u=new URL(url);assert.equal(opt.headers.Authorization,"Bearer "+token);
 if(u.pathname.endsWith("/sando_document_editors"))return Response.json(rights?[{user_id:"admin"}]:[]);
 if(opt.method==="POST"){writes++;assert.ok(rights);const next={...JSON.parse(opt.body),created_at:"2026-12-29T13:00:00Z"};rows.push(next);return Response.json([next]);}
 const match=u.searchParams.get("version");
 return Response.json(match?rows.filter(r=>r.version===Number(match.slice(3))):rows);
};
const docs=initDocuments({getToken:()=>token,setMessage:t=>notice=t,onUnauthorized:()=>{throw Error("unexpected unauthorized");}});
const find=(tag,text)=>root.all.find(n=>n.tag===tag&&n.textContent.includes(text));
await docs.load();assert.ok(find("button","Example rules"));assert.ok(find("button","Nouveau document"));
await find("button","Example rules").onclick();assert.ok(root.textContent.includes("Original text"));assert.ok(find("button","Imprimer"));
find("button","Modifier").onclick();const body=root.all.find(n=>n.tag==="textarea");body.value="# Article one\nRevised text";body.oninput();
await root.all.find(n=>n.tag==="form").onsubmit({preventDefault(){}});
assert.equal(writes,1);assert.equal(rows.length,2);assert.equal(rows[1].version,2);assert.ok(notice.includes("V2"));assert.ok(root.textContent.includes("Revised text"));
const hist=root.all.find(n=>n.tag==="select"&&n.children.some(o=>o.textContent.includes("V1")));
hist.value="1";await hist.onchange();for(let i=0;i<20;i++)await Promise.resolve();assert.ok(root.textContent.includes("Original text"));
docs.clear();assert.equal(root.textContent,"");rights=false;token="reader";await docs.load();await find("button","Example rules").onclick();
assert.equal(find("button","Modifier"),undefined);assert.equal(find("button","Nouveau document"),undefined);assert.ok(find("button","Imprimer"));
docs.clear();assert.equal(root.textContent,"");console.log("PASS: documents read, edit, immutable version, history, read-only and logout clearing");
