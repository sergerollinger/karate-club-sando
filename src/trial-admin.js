import {api} from "./supabase-public.js";
import {allPages,matches,paged,pageState,record} from "./admin-list.js";
import {trialStates,trialMatchesStatus} from "./trial-utils.js";
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
export function initTrials({getToken,setMessage,onUnauthorized}){
 const $=id=>document.getElementById(id),root=$("trial-list"),search=$("trial-search"),filter=$("trial-filter"),group=$("trial-group"),metrics=$("trial-metrics");let rows=[];const page=pageState();let busy=false;
 const date=x=>new Date(x).toLocaleDateString("fr-LU");
 function stats(){return {total:rows.length,pending:rows.filter(r=>["pending","contacted"].includes(r.status)).length,accepted:rows.filter(r=>r.status==="approved").length,invited:rows.filter(r=>r.trial_invited_at).length};}
 function clear(){rows=[];page.page=1;busy=false;search.value="";filter.value=group.value="all";root.replaceChildren();metrics.replaceChildren();$("trial-count").textContent="";}
 async function load(){const token=getToken();if(!token)return;const data=await allPages("/rest/v1/sando_requests?select=id,created_at,contact_name,email,phone,language,age_group,status,adult_contact,contact_consent,trial_invited_at,trial_invite_claimed_at&kind=eq.trial&order=created_at.desc,id.desc",{token});if(getToken()!==token)return;rows=data;render();}
 async function update(r,body,b,message){const token=getToken();if(!token||busy)return;busy=true;b.disabled=true;try{const changed=await api("/rest/v1/sando_requests?id=eq."+encodeURIComponent(r.id)+"&kind=eq.trial&select=id",{token,method:"PATCH",body,prefer:"return=representation"});if(getToken()!==token)return;if(changed?.length!==1)throw Error();setMessage(message);await load();}catch(e){if(getToken()===token){if(e.status===401)onUnauthorized();else setMessage("Modification non confirmée. Actualisez avant de réessayer.");}}finally{if(getToken()===token){busy=false;b.disabled=false;}}}
 function button(text,action,style="button secondary"){const b=el("button",text,style);b.type="button";b.onclick=action;return b;}
 function render(){
 const s=stats();$("trial-count").textContent=String(s.pending);metrics.replaceChildren();for(const [title,n] of [["Demandes d’essai",s.total],["À traiter",s.pending],["Essais acceptés",s.accepted],["Invitations enregistrées",s.invited]]){const box=el("div",undefined,"finance-metric");box.append(el("small",title),el("strong",n));metrics.append(box);}
 const visible=rows.filter(r=>trialMatchesStatus(r,filter.value)&&(group.value==="all"||group.value===r.age_group)&&matches(search.value,r.contact_name,r.email,r.phone));
 paged(root,visible,page,r=>{
 const card=el("article",undefined,"request-card");card.append(el("h3",r.contact_name),el("p","Groupe : "+r.age_group+" · Langue : "+r.language.toUpperCase()+" · "+date(r.created_at)),el("p",[r.email,r.phone].filter(Boolean).join(" · ")));
 const actions=el("div",undefined,"request-actions");for(const [value,title] of Object.entries(trialStates)){const b=button(title,()=>update(r,{status:value},b,"Statut de l’essai mis à jour."));b.disabled=r.status===value;actions.append(b);}card.append(actions);
 const status=r.trial_invited_at?"Envoyée · "+date(r.trial_invited_at):r.trial_invite_claimed_at?"Envoi à vérifier":"Non envoyée";
 const details=record([["Contact",r.contact_name],["Groupe",r.age_group],["Date",date(r.created_at)],["Statut",trialStates[r.status],r.status==="approved"?"state-good":r.status==="pending"?"state-warn":"state-muted"],["Invitation",status,r.trial_invited_at?"state-good":r.trial_invite_claimed_at?"state-warn":"state-muted"]],card,"trials");
 const row=el("div",undefined,"trial-row");row.append(details);
 const eligible=r.status!=="declined"&&r.adult_contact&&r.contact_consent&&r.email&&!r.trial_invited_at&&!r.trial_invite_claimed_at;
 const invite=button(r.trial_invited_at?"Invitation envoyée":r.trial_invite_claimed_at?"Envoi à vérifier":"Inviter à adhérer",async()=>{
  const token=getToken();if(!token||busy||!eligible)return;busy=true;invite.disabled=true;invite.textContent="Envoi…";
  try{
   const res=await fetch("/api/trial-invite/",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({id:r.id}),cache:"no-store"});
   const data=await res.json();
   if(getToken()!==token)return;
   if(res.status===401){onUnauthorized();return;}
   if(!res.ok){
    const messages={email_setup_required:"Messagerie du club non configurée. Aucun e-mail envoyé.",email_failed:"Envoi refusé. Vérifiez la configuration de la messagerie et réessayez.",sending_or_uncertain:"Envoi en cours ou résultat incertain. Actualisez avant toute nouvelle tentative.",contact_not_eligible:"Cette demande n’autorise pas l’envoi."};
    setMessage(messages[data.error]||"Envoi non confirmé. Actualisez avant de réessayer.");
   }else if(data.status==="sent"||data.status==="already_sent"){setMessage("Invitation envoyée. La date d’envoi est enregistrée.");}
   else setMessage("Envoi non confirmé.");
   await load();
  }catch{if(getToken()===token)setMessage("Envoi non confirmé. Actualisez avant de réessayer.");}
  finally{if(getToken()===token){busy=false;invite.disabled=false;invite.textContent="Inviter à adhérer";}}
 },"button trial-send");
 invite.disabled=!eligible;invite.title=eligible?"Envoyer automatiquement le lien d’adhésion":status;row.append(invite);return row;
 },render,"Aucune demande d’essai ne correspond aux filtres.");
 }
 for(const [x,event] of [[search,"input"],[filter,"change"],[group,"change"]])x.addEventListener(event,()=>{page.page=1;render();});
 return {load,clear,stats};
}
