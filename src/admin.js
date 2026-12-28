import {api} from "./supabase-public.js";
const login=document.querySelector("#admin-login"), panel=document.querySelector("#admin-panel"), info=document.querySelector("#admin-status"), list=document.querySelector("#admin-list"), filter=document.querySelector("#admin-filter");
let token=null, timer=null, rows=[], generation=0;
const credentials=document.querySelector("#admin-credentials");
const labels={pending:"En attente",contacted:"Contacté",approved:"Accepté",declined:"Refusé"};
const kind={trial:"Essai",membership:"Adhésion"};
function setMessage(text){info.textContent=text}
function signOut(message="Déconnecté."){
  generation++;token=null;clearTimeout(timer);rows=[];list.replaceChildren();login.reset();login.hidden=false;panel.hidden=true;setMessage(message);
}
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node}
function render(){
  list.replaceChildren();const visible=rows.filter(r=>filter.value==="all"||r.status===filter.value);
  if(!visible.length){list.append(el("p","Aucune demande dans cette catégorie."));return;}
  for(const r of visible){
    const card=el("article",undefined,"request-card");card.append(el("h3",r.contact_name),el("p",kind[r.kind]+" · "+r.age_group+" · "+new Date(r.created_at).toLocaleString("fr-LU"),"request-meta"));
    if(r.kind==="membership"){const details=el("dl",undefined,"member-details");for(const [label,value] of [["Pratiquant",[r.athlete_first_name,r.athlete_last_name].filter(Boolean).join(" ")],["Date de naissance",r.birth_date],["Adresse",[r.street,r.postal_code,r.city,r.country].filter(Boolean).join(", ")],["Expérience",r.experience==="experienced"?"Expérimenté(e)":r.experience==="beginner"?"Débutant(e)":""],["Grade / ceinture",r.belt],["Ancien club",r.previous_club]]){if(value){details.append(el("dt",label),el("dd",value));}}card.append(details);}
    card.append(el("p",(r.email||"")+(r.email&&r.phone?" · ":"")+(r.phone||"")),el("p","Langue : "+r.language.toUpperCase()+" · "+labels[r.status]));
    const actions=el("div",undefined,"request-actions");for(const next of Object.keys(labels)){
      const b=el("button",labels[next],next==="approved"?"button":"button secondary");b.type="button";b.disabled=next===r.status;
      b.addEventListener("click",async()=>{
        if(!token)return;
        const active=token;
        for(const x of actions.querySelectorAll("button"))x.disabled=true;
        try{const updated=await api("/rest/v1/sando_requests?id=eq."+encodeURIComponent(r.id)+"&select=id,status",{token,method:"PATCH",body:{status:next},prefer:"return=representation"});if(token!==active)return;if(updated?.length!==1)throw Error();setMessage("Statut mis à jour.");await load();}
        catch(e){if(token!==active)return;if(e.status===401)signOut("Session expirée. Reconnectez-vous.");else{setMessage("Modification impossible.");render()}}
      });actions.append(b);
    }card.append(actions);list.append(card);
  }
}
async function load(){
  const active=token;if(!active)return;
  const data=await api("/rest/v1/sando_requests?select=id,created_at,kind,age_group,contact_name,email,phone,language,status,athlete_first_name,athlete_last_name,birth_date,street,postal_code,city,country,experience,belt,previous_club&order=created_at.desc&limit=200",{token});
  if(token!==active)return;rows=Array.isArray(data)?data:[];render();
}
login.addEventListener("submit",async e=>{
  e.preventDefault();const attempt=++generation;const button=login.querySelector("button");button.disabled=true;setMessage("Connexion…");
  try{
    const d=new FormData(login);const auth=await api("/auth/v1/token?grant_type=password",{method:"POST",body:{email:d.get("email"),password:d.get("password")}});
    const candidate=auth.access_token;if(!candidate)throw Error();
    const allowed=await api("/rest/v1/sando_admins?select=user_id",{token:candidate});if(allowed?.length!==1){await api("/auth/v1/logout",{method:"POST",token:candidate}).catch(()=>{});throw Error()}
    if(attempt!==generation)return;token=candidate;login.reset();login.hidden=true;panel.hidden=false;setMessage("Connecté.");
    timer=setTimeout(()=>signOut("Session expirée. Reconnectez-vous."),Math.max(1000,(Math.min(auth.expires_in||900,900)-10)*1000));
    await load();
  }catch{if(attempt===generation)signOut("Connexion impossible ou accès non autorisé.");}
  finally{button.disabled=false}
});
document.querySelector("#admin-logout").addEventListener("click",async()=>{const old=token;signOut();if(old)await api("/auth/v1/logout",{method:"POST",token:old}).catch(()=>{});});
document.querySelector("#admin-refresh").addEventListener("click",async()=>{try{await load();setMessage("Demandes actualisées.");}catch(e){if(e.status===401)signOut("Session expirée.");else setMessage("Impossible d’actualiser.");}});
filter.addEventListener("change",render);
addEventListener("pagehide",()=>signOut());
credentials.disabled=false;
