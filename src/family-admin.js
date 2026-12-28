import {api} from "./supabase-public.js";
import {memberNumber} from "./members.js";
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const one=r=>Array.isArray(r)?r[0]:r;
export function initFamilyAdmin({getToken,setMessage,onUnauthorized}){
  const form=document.querySelector("#family-link-form"),fields=document.querySelector("#family-fields"),account=form.elements.user_id,member=form.elements.member_id,list=document.querySelector("#family-links"),pending=document.querySelector("#family-accounts");
  let accounts=[],members=[],links=[];
  function clear(){accounts=[];members=[];links=[];form.reset();fields.disabled=true;account.replaceChildren();member.replaceChildren();list.replaceChildren();pending.replaceChildren();}
  function render(){
    const a=account.value,m=member.value;account.replaceChildren();member.replaceChildren();
    function option(select,value,label){const o=el("option",label);o.value=value;select.append(o);}
    option(account,"","Choisir un compte");for(const r of accounts)option(account,r.user_id,r.email);
    option(member,"","Choisir un membre");for(const r of members)option(member,r.id,memberNumber(r.member_number)+" · "+r.portal_first_name+" "+r.portal_last_name);
    if(accounts.some(r=>r.user_id===a))account.value=a;if(members.some(r=>r.id===m))member.value=m;
    pending.replaceChildren();list.replaceChildren();
    const waiting=accounts.filter(a=>!links.some(l=>l.user_id===a.user_id&&l.enabled));
    pending.append(el("p",waiting.length?waiting.length+" compte(s) sans accès actif : "+waiting.map(a=>a.email).join(", "):"Aucun compte en attente."));
    for(const l of links){
      const a=accounts.find(a=>a.user_id===l.user_id),m=members.find(m=>m.id===l.member_id),card=el("article",undefined,"request-card");
      card.append(el("h3",a?.email||"Compte"),el("p",(m?memberNumber(m.member_number)+" · "+m.portal_first_name+" "+m.portal_last_name:"Membre")+" · "+(l.relationship==="self"?"Personnel":"Parent / représentant légal")+" · "+(l.enabled?"Accès actif":"Accès révoqué")));
      const edit=el("form",undefined,"relationship-form");edit.method="post";const label=el("label","Relation"),select=el("select");for(const [v,t] of [["self","Personnel"],["guardian","Parent / représentant légal"]]){const o=el("option",t);o.value=v;o.selected=v===l.relationship;select.append(o);}label.append(select);const save=el("button","Modifier la relation","button secondary");save.type="submit";edit.append(label,save);edit.addEventListener("submit",async e=>{e.preventDefault();if(select.value===l.relationship)return;if(!confirm("Confirmez-vous avoir vérifié cette relation ?"))return;const active=getToken();if(!active)return;save.disabled=true;try{const result=await api("/rest/v1/sando_portal_links?user_id=eq."+encodeURIComponent(l.user_id)+"&member_id=eq."+encodeURIComponent(l.member_id)+"&select=user_id",{token:active,method:"PATCH",body:{relationship:select.value},prefer:"return=representation"});if(getToken()!==active)return;if(result?.length!==1)throw Error();setMessage("Relation modifiée.");await load();}catch(e){if(getToken()!==active)return;if(e.status===401)onUnauthorized();else setMessage("Modification non confirmée. Actualisez.");}finally{save.disabled=false;}});card.append(edit);
      const b=el("button",l.enabled?"Révoquer l’accès":"Rétablir l’accès","button secondary");b.type="button";b.addEventListener("click",async()=>{
        if(!l.enabled&&!confirm("Confirmez-vous avoir vérifié l’identité et le droit d’accès de ce compte ?"))return;
        const active=getToken();if(!active)return;b.disabled=true;
        try{const result=await api("/rest/v1/sando_portal_links?user_id=eq."+encodeURIComponent(l.user_id)+"&member_id=eq."+encodeURIComponent(l.member_id)+"&select=user_id",{token:active,method:"PATCH",body:{enabled:!l.enabled},prefer:"return=representation"});if(getToken()!==active)return;if(result?.length!==1)throw Error();setMessage("Accès mis à jour.");await load();}
        catch(e){if(getToken()!==active)return;if(e.status===401)onUnauthorized();else setMessage("Modification non confirmée. Actualisez.");}
        finally{b.disabled=false;}
      });card.append(b);list.append(card);
    }
    if(!links.length)list.append(el("p","Aucun lien créé."));
    fields.disabled=!accounts.length||!members.length;
  }
  async function load(){
    const active=getToken();if(!active)return;
    const data=await Promise.all([
      api("/rest/v1/sando_portal_accounts?select=user_id,email&order=created_at.desc&limit=500",{token:active}),
      api("/rest/v1/sando_members?select=id,member_number,portal_first_name,portal_last_name&order=member_number.asc&limit=500",{token:active}),
      api("/rest/v1/sando_portal_links?select=user_id,member_id,relationship,enabled&order=created_at.desc&limit=1000",{token:active})
    ]);
    if(getToken()!==active)return;[accounts,members,links]=data.map(x=>Array.isArray(x)?x:[]);render();
  }
  form.addEventListener("submit",async e=>{
    e.preventDefault();const active=getToken();if(!active||fields.disabled||!form.reportValidity())return;
    const d=new FormData(form),body={user_id:d.get("user_id"),member_id:d.get("member_id"),relationship:d.get("relationship")};
    const existing=links.find(l=>l.user_id===body.user_id&&l.member_id===body.member_id);
    if(existing){setMessage("Un lien existe déjà. Utilisez la liste des accès pour le gérer.");return;}
    fields.disabled=true;
    try{const result=await api("/rest/v1/sando_portal_links?select=user_id",{token:active,method:"POST",body,prefer:"return=representation"});if(getToken()!==active)return;if(result?.length!==1)throw Error();form.reset();setMessage("Accès au profil autorisé.");await load();}
    catch(e){if(getToken()!==active)return;if(e.status===401)onUnauthorized();else{setMessage("Autorisation non confirmée. Actualisez avant de réessayer.");fields.disabled=false;}}
  });
  return {load,clear};
}
