import {allPages,matches,pageState,paged,record} from "./admin-list.js";
import {api} from "./supabase-public.js";
import {memberNumber} from "./members.js";
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const one=r=>Array.isArray(r)?r[0]:r;
const labels={pending:"À vérifier",sending:"En cours",invited:"Invitation envoyée",linked:"Profil lié",failed:"Échec d’envoi",review:"Vérification requise"};
export function initOnboarding({getToken,setMessage,onUnauthorized}){
  const root=document.querySelector("#onboarding-list"),notice=document.querySelector("#onboarding-notice");
  let members=[],queue=[],enabled=false;const page=pageState(),search=document.querySelector("#onboarding-search"),filter=document.querySelector("#onboarding-filter");
  function clear(){members=[];queue=[];enabled=false;page.page=1;search.value="";filter.value="all";root.replaceChildren();notice.textContent="";}
  async function loadStatus(){const active=getToken();if(!active)return;const data=await api("/rest/v1/sando_settings?select=email_onboarding_open&id=eq.true",{token:active});if(getToken()===active)enabled=data?.[0]?.email_onboarding_open===true;}
  async function load(){
    const active=getToken();if(!active)return;
    const data=await Promise.all([
      api("/rest/v1/sando_settings?select=email_onboarding_open&id=eq.true",{token:active}),
      allPages("/rest/v1/sando_members?select=id,member_number,portal_first_name,portal_last_name,portal_group,membership_status,sando_requests!sando_members_request_id_fkey(email,contact_name),sando_onboarding(status,relationship,recipient_email,error_code)&order=member_number.asc&limit=500",{token:active})
    ]);
    if(getToken()!==active)return;
    enabled=data[0]?.[0]?.email_onboarding_open===true;members=Array.isArray(data[1])?data[1]:[];render();
  }
  function render(){
    root.replaceChildren();
    notice.textContent=enabled?"Envoi des invitations activé. Vérifiez le destinataire et son droit d’accès avant chaque envoi.":"Invitations en attente de configuration SMTP et URL de redirection Supabase. Aucun e-mail ne sera envoyé.";
    const visible=members.filter(m=>{const r=one(m.sando_requests)||{},q=one(m.sando_onboarding),status=q?.status||"none";return (filter.value==="all"||filter.value==="action"&&["pending","failed","review"].includes(status)||filter.value===status)&&matches(search.value,m.portal_first_name,m.portal_last_name,memberNumber(m.member_number),r.email,r.contact_name);});
    paged(root,visible,page,m=>{
      const r=one(m.sando_requests)||{},q=one(m.sando_onboarding),card=el("article",undefined,"request-card");
      card.append(el("h3",memberNumber(m.member_number)+" · "+m.portal_first_name+" "+m.portal_last_name),el("p",(r.contact_name||"")+" · "+(r.email||"Aucune adresse e-mail")),el("p",q?labels[q.status]||q.status:"Non planifié (membre existant)"));
      if(q?.error_code)card.append(el("p","Vérifiez la configuration ou le compte existant avant de réessayer.","form-hint"));
      if(!q||["pending","failed","review"].includes(q.status)){
        const form=el("form",undefined,"onboarding-form");form.method="post";const fieldset=el("fieldset");fieldset.disabled=!enabled||m.membership_status!=="active";
        const label=el("label","Relation"),select=el("select");for(const [v,l] of [["self","Membre lui-même"],["guardian","Parent / représentant légal"]]){
          const o=el("option",l);o.value=v;if(v==="self"&&m.portal_group!=="18+")o.disabled=true;select.append(o);
        }select.value=m.portal_group==="18+"?"self":"guardian";label.append(select);
        const confirmLabel=el("label",undefined,"check-label"),check=el("input");check.type="checkbox";check.required=true;confirmLabel.append(check,el("span","J’ai vérifié cette adresse e-mail, l’identité et le droit d’accès du destinataire."));
        const button=el("button","Autoriser et envoyer l’invitation","button");button.type="submit";fieldset.append(label,confirmLabel,button);form.append(fieldset);
        form.addEventListener("submit",async e=>{
          e.preventDefault();const token=getToken();if(!token||!enabled||!check.checked||!form.reportValidity())return;
          fieldset.disabled=true;
          try{const response=await api("/functions/v1/sando-onboarding",{token,method:"POST",body:{action:"invite",member_id:m.id,relationship:select.value,verified:true}});if(getToken()!==token)return;setMessage(response?.status==="linked"?"Compte existant associé au profil.":response?.status==="invited"?"Invitation acceptée par le service d’envoi.":"Vérification manuelle requise.");await load();}
          catch(e){if(getToken()!==token)return;if(e.status===401)onUnauthorized();else{setMessage("Envoi non confirmé. Consultez le statut avant de réessayer.");await load().catch(()=>{});fieldset.disabled=false;}}
        });
        card.append(form);
      }
      return record([["Membre",m.portal_first_name+" "+m.portal_last_name],["Numéro",memberNumber(m.member_number)],["E-mail",r.email||"—"],["Statut",q?labels[q.status]||q.status:"Non planifié",q?.status==="linked"?"state-good":q?.status==="failed"?"state-warn":"state-muted"]],card,"onboarding");
    },render,"Aucune invitation trouvée.");
  }
  search.oninput=filter.onchange=()=>{page.page=1;render();};
  return {load,loadStatus,clear,isEmailEnabled:()=>enabled};
}
