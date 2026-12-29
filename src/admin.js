import {initNews} from "./news-admin.js";
import {initDocuments} from "./documents-admin.js";
import {initTrials} from "./trial-admin.js";
import {allPages,matches,pageState,paged,record} from "./admin-list.js";
import {initTraining} from "./trainer.js";
import {initFinance} from "./finance-admin.js";
import {initOnboarding} from "./onboarding-admin.js";
import {initFamilyAdmin} from "./family-admin.js";
import {initMembers,memberNumber} from "./members.js";
import {api} from "./supabase-public.js";
import {ageGroupForDate} from "./registration-utils.js";
const login=document.querySelector("#admin-login"), panel=document.querySelector("#admin-panel"), info=document.querySelector("#admin-status"), list=document.querySelector("#admin-list"), filter=document.querySelector("#admin-filter");
let token=null, timer=null, rows=[], generation=0, isAdmin=false,current="overview";const requestPage=pageState();const loaded=new Set(), inflight=new Map();const $=id=>document.getElementById(id);
const credentials=document.querySelector("#admin-credentials");
const manual=document.querySelector("#manual-membership"), manualFields=document.querySelector("#manual-fields"), manualEntry=document.querySelector("#manual-entry"), manualAge=document.querySelector("#manual-age"), manualStatus=document.querySelector("#manual-status");
let manualBusy=false;
const membersView=document.querySelector("#members-view"),requestsView=document.querySelector("#requests-view"),membersTab=document.querySelector("#show-members"),requestsTab=document.querySelector("#show-requests");
const members=initMembers({getToken:()=>token,setMessage,onUnauthorized:()=>signOut("Session expirée. Reconnectez-vous.")});
const familyView=document.querySelector("#family-view"),familyTab=document.querySelector("#show-family");
const family=initFamilyAdmin({getToken:()=>token,setMessage,onUnauthorized:()=>signOut("Session expirée. Reconnectez-vous.")});
const onboardingView=document.querySelector("#onboarding-view"),onboardingTab=document.querySelector("#show-onboarding");const onboarding=initOnboarding({getToken:()=>token,setMessage,onUnauthorized:()=>signOut("Session expirée. Reconnectez-vous.")});
const financeView=document.querySelector("#finance-view"),financeTab=document.querySelector("#show-finance");const finance=initFinance({getToken:()=>token,setMessage,onUnauthorized:()=>signOut("Session expirée. Reconnectez-vous.")});
const training=initTraining({getToken:()=>token,setMessage,onUnauthorized:()=>signOut("Session expirée. Reconnectez-vous."),isAdmin:()=>isAdmin});
const trials=initTrials({getToken:()=>token,setMessage,onUnauthorized:()=>signOut("Session expirée. Reconnectez-vous.")});
const documents=initDocuments({getToken:()=>token,setMessage,onUnauthorized:()=>signOut("Session expirée. Reconnectez-vous.")});
const news=initNews({getToken:()=>token,setMessage,onUnauthorized:()=>signOut("Session expirée.")});
const tabs=["news","documents","overview","members","requests","trials","family","onboarding","finance","training"];
const loaders={news:news.load,documents:documents.load,members:members.load,family:family.load,onboarding:onboarding.load,finance:finance.load,training:training.load,requests:loadRequests,trials:trials.load};
async function ensure(which,force=false){if(!token)return;if(which==="overview"){await Promise.all([ensure("members",force),ensure("requests",force),ensure("trials",force)]);if(token)renderOverview();return;}if(!force&&loaded.has(which))return;if(inflight.has(which))return inflight.get(which);const active=token;const work=(async()=>{try{await loaders[which]();if(token===active)loaded.add(which);}finally{if(inflight.get(which)===work)inflight.delete(which);}})();inflight.set(which,work);return work;}
function showTab(which){if(!isAdmin&&which!=="training")which="training";current=which;for(const key of tabs){const view=$(key+"-view"),tab=$("show-"+key),active=key===which;view.hidden=!active;tab.hidden=!isAdmin&&key!=="training";tab.setAttribute("aria-pressed",String(active));tab.classList.toggle("secondary",!active);}if(token)ensure(which,true).catch(e=>{if(e.status===401)signOut("Session expirée.");else setMessage("Impossible de charger cette section. Actualisez.");});}
for(const key of tabs)$("show-"+key).onclick=()=>showTab(key);
document.querySelectorAll("[data-open-tab]").forEach(b=>b.onclick=()=>showTab(b.dataset.openTab));
function renderOverview(){const stats=members.stats(),root=$("overview-metrics");root.replaceChildren();const pending=rows.filter(r=>r.status==="pending"||r.status==="contacted").length;for(const [title,n,target] of [["Membres actifs",stats.active,"members"],["Adhésions à traiter",pending,"requests"],["Essais à traiter",trials.stats().pending,"trials"],["Enfants",stats.children,"members"],["Adolescents",stats.teens,"members"],["Adultes",stats.adults,"members"],["Total membres",stats.total,"members"]]){const b=el("button",undefined,"overview-metric");b.type="button";b.append(el("small",title),el("strong",n));b.onclick=()=>showTab(target);root.append(b);}}
const labels={pending:"En attente",contacted:"Contacté",approved:"Accepté",declined:"Refusé"};
const kind={trial:"Essai",membership:"Adhésion"};
function setMessage(text){info.textContent=text}
function signOut(message="Déconnecté."){
  generation++;token=null;isAdmin=false;loaded.clear();inflight.clear();training.clear();trials.clear();documents.clear();news.clear();clearTimeout(timer);rows=[];requestPage.page=1;$("request-search").value="";filter.value="action";$("overview-metrics").replaceChildren();$("pending-count").textContent="";list.replaceChildren();members.clear();family.clear();onboarding.clear();finance.clear();showTab("overview");login.reset();manual.reset();manualFields.disabled=true;manualEntry.open=false;manualStatus.textContent="";manualAge.textContent="";manualBusy=false;login.hidden=false;panel.hidden=true;setMessage(message);
}
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node}
function render(){
  list.replaceChildren();const visible=rows.filter(r=>(filter.value==="all"||filter.value==="action"&&["pending","contacted"].includes(r.status)||r.status===filter.value)&&matches($("request-search").value,r.contact_name,r.athlete_first_name,r.athlete_last_name,r.email,r.phone));$("pending-count").textContent=String(rows.filter(r=>["pending","contacted"].includes(r.status)).length);
  if(!visible.length){list.append(el("p","Aucune demande dans cette catégorie."));return;}
  paged(list,visible,requestPage,r=>{
    const compact=card=>record([["Pratiquant",r.kind==="membership"?[r.athlete_first_name,r.athlete_last_name].join(" "):r.contact_name],["Type",kind[r.kind]],["Groupe",r.age_group],["Date",new Date(r.created_at).toLocaleDateString("fr-LU")],["Statut",labels[r.status],r.status==="pending"?"state-warn":r.status==="approved"?"state-good":"state-muted"]],card,"requests");
    const card=el("article",undefined,"request-card");card.append(el("h3",r.contact_name),el("p",kind[r.kind]+" · "+r.age_group+" · "+new Date(r.created_at).toLocaleString("fr-LU"),"request-meta"));
    if(r.kind==="membership"){const details=el("dl",undefined,"member-details");for(const [label,value] of [["Pratiquant",[r.athlete_first_name,r.athlete_last_name].filter(Boolean).join(" ")],["Date de naissance",r.birth_date],["Adresse",[r.street,r.postal_code,r.city,r.country].filter(Boolean).join(", ")],["Expérience",r.experience==="experienced"?"Expérimenté(e)":r.experience==="beginner"?"Débutant(e)":""],["Grade / ceinture",r.belt],["Ancien club",r.previous_club]]){if(value){details.append(el("dt",label),el("dd",value));}}card.append(details);}
    card.append(el("p",(r.email||"")+(r.email&&r.phone?" · ":"")+(r.phone||"")),el("p","Langue : "+r.language.toUpperCase()+" · "+labels[r.status]));
    const linked=Array.isArray(r.sando_members)?r.sando_members[0]:r.sando_members;if(linked){const b=el("button","Fiche membre · "+memberNumber(linked.member_number),"button secondary");b.type="button";b.addEventListener("click",async()=>{showTab("members");await ensure("members");document.querySelector("#member-search").value=memberNumber(linked.member_number);document.querySelector("#member-filter").value="all";document.querySelector("#member-age").value="all";document.querySelector("#member-search").dispatchEvent(new Event("input"));});card.append(b);return compact(card);}
    const actions=el("div",undefined,"request-actions");for(const next of Object.keys(labels)){
      const b=el("button",labels[next],next==="approved"?"button":"button secondary");b.type="button";b.disabled=next===r.status;
      b.addEventListener("click",async()=>{
        if(!token)return;
        const active=token;
        for(const x of actions.querySelectorAll("button"))x.disabled=true;
        try{const updated=await api("/rest/v1/sando_requests?id=eq."+encodeURIComponent(r.id)+"&select=id,status",{token,method:"PATCH",body:{status:next},prefer:"return=representation"});if(token!==active)return;if(updated?.length!==1)throw Error();setMessage("Statut mis à jour.");await reloadAfterRequest();}
        catch(e){if(token!==active)return;if(e.status===401)signOut("Session expirée. Reconnectez-vous.");else{setMessage("Modification impossible.");render()}}
      });actions.append(b);
    }card.append(actions);
    if(r.kind==="membership"&&r.status!=="approved"&&onboarding.isEmailEnabled()){
      const form=el("form",undefined,"relationship-form invite-approval");form.method="post";const label=el("label","Relation"),select=el("select");
      for(const [v,t] of [["self","Personnel"],["guardian","Parent / représentant légal"]]){const opt=el("option",t);opt.value=v;opt.disabled=v==="self"&&r.age_group!=="18+";select.append(opt);}select.value=r.age_group==="18+"?"self":"guardian";label.append(select);
      const verify=el("label",undefined,"check-label"),check=el("input");check.type="checkbox";check.required=true;verify.append(check,el("span","J’ai vérifié le contact et son droit d’accès."));
      const b=el("button","Accepter et inviter","button");b.type="submit";form.append(label,verify,b);
      form.addEventListener("submit",async e=>{e.preventDefault();if(!token||!check.checked||!form.reportValidity())return;const active=token;b.disabled=true;let approved=false;try{
        const changed=await api("/rest/v1/sando_requests?id=eq."+encodeURIComponent(r.id)+"&select=id,status",{token:active,method:"PATCH",body:{status:"approved"},prefer:"return=representation"});if(token!==active)return;if(changed?.length!==1)throw Error();approved=true;
        const profiles=await api("/rest/v1/sando_members?select=id&request_id=eq."+encodeURIComponent(r.id),{token:active});if(token!==active)return;if(profiles?.length!==1)throw Error();
        const response=await api("/functions/v1/sando-onboarding",{token:active,method:"POST",body:{action:"invite",member_id:profiles[0].id,relationship:select.value,verified:true}});if(token!==active)return;
        setMessage(response?.status==="linked"?"Adhésion acceptée, compte existant associé.":response?.status==="invited"?"Adhésion acceptée, invitation envoyée au service de messagerie.":"Adhésion acceptée. Vérification du compte requise.");
      }catch(e){if(token!==active)return;if(e.status===401){signOut("Session expirée.");return;}setMessage(approved?"Adhésion acceptée. Invitation non confirmée — consultez Invitations.":"Approbation non confirmée. Actualisez.");}
      finally{if(token===active){b.disabled=false;await reloadAfterRequest().catch(()=>{});}}});
      card.append(form);
    }
    return compact(card);
  },render);
}
async function loadRequests(){
  const active=token;if(!active)return;
  const data=await allPages("/rest/v1/sando_requests?select=id,created_at,kind,age_group,contact_name,email,phone,language,status,athlete_first_name,athlete_last_name,birth_date,street,postal_code,city,country,experience,belt,previous_club,sando_members(member_number)&kind=eq.membership&order=created_at.desc,id.desc&limit=200",{token});
  if(token!==active)return;rows=Array.isArray(data)?data:[];await onboarding.loadStatus();if(token===active)render();
}
async function reloadAfterRequest(){loaded.clear();await Promise.all([ensure("requests",true),ensure("members",true)]);if(current==="overview")renderOverview();}
login.addEventListener("submit",async e=>{
  e.preventDefault();const attempt=++generation;const button=login.querySelector("button");button.disabled=true;setMessage("Connexion…");
  try{
    const d=new FormData(login);const auth=await api("/auth/v1/token?grant_type=password",{method:"POST",body:{email:d.get("email"),password:d.get("password")}});
    const candidate=auth.access_token;if(!candidate)throw Error();
    const [allowed,coach]=await Promise.all([api("/rest/v1/sando_admins?select=user_id",{token:candidate}),api("/rest/v1/sando_trainers?select=user_id,enabled",{token:candidate})]);if(allowed?.length!==1&&!coach?.some(x=>x.enabled)){await api("/auth/v1/logout",{method:"POST",token:candidate}).catch(()=>{});throw Error()}
    if(attempt!==generation)return;token=candidate;isAdmin=allowed?.length===1;login.reset();login.hidden=true;panel.hidden=false;manualFields.disabled=!isAdmin;setMessage(isAdmin?"Connecté · Administration":"Connecté · Entraîneur");const initial=!isAdmin||location.pathname.startsWith("/trainer")||new URLSearchParams(location.search).get("section")==="training"?"training":"overview";showTab(initial);
    timer=setTimeout(()=>signOut("Session expirée. Reconnectez-vous."),Math.max(1000,(Math.min(auth.expires_in||900,900)-10)*1000));
    await ensure(initial);
  }catch{if(attempt===generation)signOut("Connexion impossible ou accès non autorisé.");}
  finally{button.disabled=false}
});
document.querySelector("#admin-logout").addEventListener("click",async()=>{const old=token;signOut();if(old)await api("/auth/v1/logout",{method:"POST",token:old}).catch(()=>{});});
document.querySelector("#admin-refresh").addEventListener("click",async()=>{try{await ensure(current,true);setMessage("Section actualisée.");}catch(e){if(e.status===401)signOut("Session expirée.");else setMessage("Impossible d’actualiser.");}});
for(const [field,event] of [[filter,"change"],[$("request-search"),"input"]])field.addEventListener(event,()=>{requestPage.page=1;render();});
addEventListener("pagehide",()=>signOut());
credentials.disabled=false;

function manualGroup(){
  const dob=manual.elements.birth_date;
  const group=ageGroupForDate(dob.value);
  dob.setCustomValidity(dob.value&&!group?"Date de naissance invalide : âge minimum 4 ans.":"");
  manualAge.textContent=group?"Groupe : "+group+" ans":"";
  return group;
}
manual.elements.birth_date.addEventListener("input",manualGroup);
manual.addEventListener("submit",async e=>{
  e.preventDefault();
  if(!token||manualBusy)return;
  const group=manualGroup();
  if(!group||!manual.reportValidity())return;
  const active=token,d=new FormData(manual);
  const fields=["athlete_first_name","athlete_last_name","birth_date","street","postal_code","city","country","experience","belt","previous_club","contact_name","email","phone","language"];
  const body={kind:"membership",age_group:group,adult_contact:d.get("adult_contact")==="on",contact_consent:d.get("contact_consent")==="on"};
  for(const key of fields)body[key]=String(d.get(key)||"").trim()||null;
  manualBusy=true;manualFields.disabled=true;manualStatus.textContent="Enregistrement…";
  try{
    await api("/rest/v1/sando_requests",{token:active,method:"POST",body,prefer:"return=minimal"});
    if(token!==active)return;
    manual.reset();manualGroup();filter.value="all";manualStatus.textContent="Demande enregistrée. Elle est en attente de votre décision.";
    setMessage("Demande d’adhésion enregistrée.");
    try{await reloadAfterRequest();}catch{if(token===active)setMessage("Demande enregistrée. Cliquez sur Actualiser pour la voir.");}
  }catch(e){if(token!==active)return;if(e.status===401)signOut("Session expirée. Reconnectez-vous.");else manualStatus.textContent="Enregistrement non confirmé. Actualisez la liste avant de réessayer pour éviter un doublon.";}
  finally{if(token===active){manualBusy=false;manualFields.disabled=false;}}
});
