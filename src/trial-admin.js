import {api} from "./supabase-public.js";
import {allPages,matches,paged,pageState,record} from "./admin-list.js";
import {trialStates,invitationFor,invitationMailto,trialMatchesStatus} from "./trial-utils.js";
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
export function initTrials({getToken,setMessage,onUnauthorized}){
 const $=id=>document.getElementById(id),root=$("trial-list"),search=$("trial-search"),filter=$("trial-filter"),group=$("trial-group"),metrics=$("trial-metrics");let rows=[];const page=pageState();let busy=false;
 const date=x=>new Date(x).toLocaleDateString("fr-LU");
 function stats(){return {total:rows.length,pending:rows.filter(r=>["pending","contacted"].includes(r.status)).length,accepted:rows.filter(r=>r.status==="approved").length,invited:rows.filter(r=>r.trial_invited_at).length};}
 function clear(){rows=[];page.page=1;busy=false;search.value="";filter.value=group.value="all";root.replaceChildren();metrics.replaceChildren();$("trial-count").textContent="";}
 async function load(){const token=getToken();if(!token)return;const data=await allPages("/rest/v1/sando_requests?select=id,created_at,contact_name,email,phone,language,age_group,status,adult_contact,contact_consent,trial_invited_at&kind=eq.trial&order=created_at.desc,id.desc",{token});if(getToken()!==token)return;rows=data;render();}
 async function update(r,body,b,message){const token=getToken();if(!token||busy)return;busy=true;b.disabled=true;try{const changed=await api("/rest/v1/sando_requests?id=eq."+encodeURIComponent(r.id)+"&kind=eq.trial&select=id",{token,method:"PATCH",body,prefer:"return=representation"});if(getToken()!==token)return;if(changed?.length!==1)throw Error();setMessage(message);await load();}catch(e){if(getToken()===token){if(e.status===401)onUnauthorized();else setMessage("Modification non confirmée. Actualisez avant de réessayer.");}}finally{if(getToken()===token){busy=false;b.disabled=false;}}}
 function button(text,action,style="button secondary"){const b=el("button",text,style);b.type="button";b.onclick=action;return b;}
 function render(){
 const s=stats();$("trial-count").textContent=String(s.pending);metrics.replaceChildren();for(const [title,n] of [["Demandes d’essai",s.total],["À traiter",s.pending],["Essais acceptés",s.accepted],["Invitations enregistrées",s.invited]]){const box=el("div",undefined,"finance-metric");box.append(el("small",title),el("strong",n));metrics.append(box);}
 const visible=rows.filter(r=>trialMatchesStatus(r,filter.value)&&(group.value==="all"||group.value===r.age_group)&&matches(search.value,r.contact_name,r.email,r.phone));
 paged(root,visible,page,r=>{
 const card=el("article",undefined,"request-card");card.append(el("h3",r.contact_name),el("p","Groupe : "+r.age_group+" · Langue : "+r.language.toUpperCase()+" · "+date(r.created_at)),el("p",[r.email,r.phone].filter(Boolean).join(" · ")));
 const actions=el("div",undefined,"request-actions");for(const [value,title] of Object.entries(trialStates)){const b=button(title,()=>update(r,{status:value},b,"Statut de l’essai mis à jour."));b.disabled=r.status===value;actions.append(b);}card.append(actions);
 const invite=el("div",undefined,"trial-invite");invite.append(el("h3","Invitation à devenir membre"),el("p",r.trial_invited_at?"Dernier envoi enregistré : "+date(r.trial_invited_at):"Aucune invitation enregistrée.","form-hint"));
 if(r.status==="declined"||!r.adult_contact||!r.contact_consent){invite.append(el("p","Invitation indisponible : demande clôturée ou autorisation de contact absente."));}
 else{const mail=invitationMailto(r.email,r.language),draft=invitationFor(r.language);if(mail){const a=el("a","Préparer l’e-mail","button");a.href=mail;invite.append(a);}else invite.append(el("p","Aucune adresse e-mail utilisable. Vous pouvez copier le message pour le contact téléphonique."));
 const copy=button("Copier le message",async()=>{try{await navigator.clipboard.writeText(draft.body);setMessage("Message copié.");}catch{preview.open=true;textarea.focus();textarea.select();setMessage("Sélectionnez et copiez le message.");}});invite.append(copy);
 const preview=el("details");preview.append(el("summary","Aperçu du message · "+r.language.toUpperCase()));const textarea=el("textarea");textarea.value=draft.body;textarea.readOnly=true;textarea.rows=8;preview.append(el("p",draft.subject),textarea);invite.append(preview);
 const link=el("a","Ouvrir le formulaire d’adhésion","button secondary");link.href=draft.link;link.target="_blank";link.rel="noopener noreferrer";invite.append(link);
 const mark=button(r.trial_invited_at?"Enregistrer un nouvel envoi":"Marquer l’invitation envoyée",()=>{if(confirm("Confirmez-vous avoir réellement envoyé cette invitation au contact ?"))update(r,{trial_invited_at:new Date().toISOString()},mark,"Envoi enregistré.");});invite.append(mark,el("p","L’e-mail s’ouvre dans votre messagerie. Envoyez-le depuis le compte du club, puis confirmez l’envoi ici. Le formulaire ne crée pas de membre sans validation.","form-hint"));}
 card.append(invite);return record([["Contact",r.contact_name],["Groupe",r.age_group],["Date",date(r.created_at)],["Statut",trialStates[r.status],r.status==="approved"?"state-good":r.status==="pending"?"state-warn":"state-muted"],["Invitation",r.trial_invited_at?"Envoyée · "+date(r.trial_invited_at):"Non envoyée",r.trial_invited_at?"state-good":"state-muted"]],card,"trials");
 },render,"Aucune demande d’essai ne correspond aux filtres.");
 }
 for(const [x,event] of [[search,"input"],[filter,"change"],[group,"change"]])x.addEventListener(event,()=>{page.page=1;render();});
 return {load,clear,stats};
}
