import {api} from "./supabase-public.js";
import {allPages,matches} from "./admin-list.js";
const categories=["Gouvernance","Administration","Sport","Autre"];
const states={draft:"Projet",approved:"Adopté",archived:"Archivé"};
const metadata="document_id,version,title,category,status,created_at";
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(text,action,secondary=true)=>{const b=el("button",text,"button"+(secondary?" secondary":""));b.type="button";b.onclick=action;return b;};
const versionLabel=n=>"V"+n;
const dateLabel=s=>new Date(s).toLocaleDateString("fr-LU");
function content(root,body){
 root.replaceChildren();
 let list=null;
 for(const raw of body.split("\n")){
  const t=raw.trim(); if(!t){list=null;continue;}
  if(t.startsWith("- ")){if(!list){list=el("ul");root.append(list);}list.append(el("li",t.slice(2)));continue;}
  list=null;
  if(t.startsWith("## "))root.append(el("h3",t.slice(3)));
  else if(t.startsWith("# "))root.append(el("h2",t.slice(2)));
  else root.append(el("p",t));
 }
}
function printDoc(doc){
 const old=document.getElementById("sando-document-print");if(old)old.remove();
 const paper=el("article",undefined,"document-print");paper.id="sando-document-print";
 const header=el("header",undefined,"document-print-header"),logo=el("img");logo.src="/assets/sando-logo.webp";logo.alt="";header.append(logo,el("div","KARATE CLUB SANDŌ · KAIZEN / KIZUNA / TAKUMI"));
 paper.append(header,el("h1",doc.title),el("p",versionLabel(doc.version)+" · "+states[doc.status]+" · "+dateLabel(doc.created_at),"document-meta"));
 const body=el("div",undefined,"document-body");content(body,doc.body);paper.append(body,el("footer","Karate Club Sando ASBL · sando.lu"));
 document.body.append(paper);document.body.classList.add("printing-sando-doc");
 const cleanup=()=>{paper.remove();document.body.classList.remove("printing-sando-doc");};
 window.addEventListener("afterprint",cleanup,{once:true});try{window.print();}catch(e){cleanup();throw e;}
}
export function initDocuments({getToken,setMessage,onUnauthorized}){
 const root=document.getElementById("documents-root");
 let rows=[],canEdit=false,selected=null,editing=false,dirty=false,serial=0,search="",category="all",busy=false;
 function error(e){if(e.status===401)onUnauthorized();else setMessage("Impossible de charger ou enregistrer le document. Vérifiez vos droits et réessayez.");}
 function clear(){document.getElementById("sando-document-print")?.remove();document.body?.classList.remove("printing-sando-doc");serial++;rows=[];canEdit=false;selected=null;editing=dirty=busy=false;search="";category="all";root.replaceChildren();}
 function latest(){const map=new Map();for(const r of rows){const old=map.get(r.document_id);if(!old||r.version>old.version)map.set(r.document_id,r);}return [...map.values()].sort((a,b)=>a.category.localeCompare(b.category)||a.title.localeCompare(b.title));}
 function discard(){return !dirty||window.confirm("Abandonner les modifications non enregistrées ?");}
 async function load(){
  const token=getToken(),request=++serial;if(!token)return;
  const [rights,data]=await Promise.all([api("/rest/v1/sando_document_editors?select=user_id",{token}),allPages("/rest/v1/sando_document_versions?select="+metadata+"&order=document_id.asc,version.desc",{token})]);
  if(token!==getToken()||request!==serial)return;
  canEdit=rights.length===1;rows=data;
  if(!editing){selected=null;render();}
 }
 async function open(id,version){
  if(busy||!discard())return;const token=getToken(),request=++serial;if(!token)return;
  try{const data=await api("/rest/v1/sando_document_versions?select=*&document_id=eq."+encodeURIComponent(id)+"&version=eq."+version,{token});
   if(request!==serial||token!==getToken())return;if(data.length!==1)throw Error();selected=data[0];editing=dirty=false;render();
  }catch(e){if(request===serial&&token===getToken())error(e);}
 }
 function render(){
  root.replaceChildren();
  const bar=el("div",undefined,"admin-toolbar documents-toolbar");
  const searchLabel=el("label","Rechercher"),input=el("input");input.type="search";input.placeholder="Titre ou catégorie";input.value=search;searchLabel.append(input);
  const catLabel=el("label","Catégorie"),select=el("select");for(const value of ["all",...categories]){const opt=el("option",value==="all"?"Toutes":value);opt.value=value;select.append(opt);}select.value=category;catLabel.append(select);bar.append(searchLabel,catLabel);
  if(canEdit)bar.append(button("+ Nouveau document",()=>{if(busy||!discard())return;serial++;selected=null;editing=true;dirty=false;render();},false));
  root.append(bar);
  const list=el("div",undefined,"documents-list");root.append(list);
  function drawList(){
   list.replaceChildren();const visible=latest().filter(r=>(category==="all"||r.category===category)&&matches(search,r.title,r.category));
   if(!visible.length){list.append(el("p","Aucun document.","admin-empty"));return;}
   for(const doc of visible){const item=el("button",undefined,"document-row");item.type="button";item.setAttribute("aria-current",String(selected?.document_id===doc.document_id));item.append(el("strong",doc.title),el("span",doc.category),el("span",versionLabel(doc.version)+" · "+states[doc.status],"document-row-status"),el("span",dateLabel(doc.created_at)));item.onclick=()=>open(doc.document_id,doc.version);list.append(item);}
  }
  input.oninput=()=>{search=input.value;drawList();};select.onchange=()=>{category=select.value;drawList();};drawList();
  if(editing){renderEditor();return;}if(!selected){root.append(el("p",canEdit?"Sélectionnez un document pour le consulter ou le modifier.":"Sélectionnez un document pour le consulter et l’imprimer.","form-hint"));return;}
  const doc=selected,card=el("section",undefined,"document-card");
  card.append(el("h2",doc.title),el("p",doc.category+" · "+versionLabel(doc.version)+" · "+states[doc.status]+" · "+dateLabel(doc.created_at),"document-meta"));
  const actions=el("div",undefined,"request-actions");actions.append(button("Imprimer / PDF",()=>printDoc(doc)));
  const versions=rows.filter(r=>r.document_id===doc.document_id).sort((a,b)=>b.version-a.version),isLatest=versions[0]?.version===doc.version;
  if(canEdit&&isLatest)actions.append(button("Modifier",()=>{editing=true;dirty=false;render();},false));
  if(canEdit&&!isLatest)actions.append(button("Copier comme nouvelle version",()=>{editing=true;dirty=false;render();},false));
  const history=el("label","Historique"),historySelect=el("select");for(const v of versions){const o=el("option",versionLabel(v.version)+" · "+states[v.status]+" · "+dateLabel(v.created_at));o.value=v.version;historySelect.append(o);}historySelect.value=doc.version;historySelect.onchange=()=>open(doc.document_id,Number(historySelect.value));history.append(historySelect);actions.append(history);card.append(actions);
  const preview=el("div",undefined,"document-body");content(preview,doc.body);card.append(preview);root.append(card);
 }
 function renderEditor(){
  const doc=selected,form=el("form",undefined,"request-box document-editor"),fields=el("fieldset");
  const make=(name,label,tag,value,options)=>{const l=el("label",label),f=el(tag);f.name=name;f.required=true;if(options)for(const [v,t] of options){const o=el("option",t);o.value=v;f.append(o);}f.value=value;f.oninput=()=>{dirty=true;};l.append(f);fields.append(l);return f;};
  const title=make("title","Titre","input",doc?.title||"");title.maxLength=200;
  const cat=make("category","Catégorie","select",doc?.category||categories[0],categories.map(c=>[c,c]));
  const status=make("status","Statut","select",doc?.status||"draft",Object.entries(states));status.value="draft";
  const body=make("body","Contenu","textarea",doc?.body||"");body.maxLength=200000;body.rows=22;
  fields.append(el("p","Mise en forme : # Titre, ## Sous-titre, - Liste. Chaque enregistrement crée une nouvelle version ; les anciennes restent consultables. Ne saisissez pas de données personnelles dans les modèles.","form-hint"));
  const actions=el("div",undefined,"request-actions"),save=el("button","Enregistrer une nouvelle version","button");save.type="submit";actions.append(save,button("Annuler",()=>{if(!busy&&discard()){editing=dirty=false;render();}}));fields.append(actions);form.append(fields);root.append(form);
  form.onsubmit=async e=>{
   e.preventDefault();if(busy||!canEdit||!title.value.trim()||!body.value.trim())return;
   const token=getToken();if(!token)return;busy=true;fields.disabled=true;
   const id=doc?.document_id||crypto.randomUUID(),v=doc?Math.max(...rows.filter(r=>r.document_id===id).map(r=>r.version))+1:1;
   try{const result=await api("/rest/v1/sando_document_versions",{token,method:"POST",prefer:"return=representation",body:{document_id:id,version:v,title:title.value.trim(),category:cat.value,status:status.value,body:body.value}});
    if(token!==getToken())return;if(result.length!==1)throw Error();
    selected=result[0];rows.push(result[0]);editing=dirty=false;busy=false;render();setMessage("Document enregistré : "+versionLabel(v)+".");
   }catch(e){if(token!==getToken())return;busy=false;fields.disabled=false;if(e.status===409)setMessage("Une nouvelle version existe déjà. Copiez votre texte avant d’actualiser.");else error(e);}
  };
 }
 return {load,clear};
}
