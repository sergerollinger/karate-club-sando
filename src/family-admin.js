import {allPages,matches,pageState,paged,record} from "./admin-list.js";
import {api} from "./supabase-public.js";
import {memberNumber} from "./members.js";
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const one=r=>Array.isArray(r)?r[0]:r;
export function initFamilyAdmin({getToken,setMessage,onUnauthorized}){
  const form=document.querySelector("#family-link-form"),fields=document.querySelector("#family-fields"),account=form.elements.user_id,member=form.elements.member_id,list=document.querySelector("#family-links"),pending=document.querySelector("#family-accounts");
  let accounts=[],members=[],links=[];const page=pageState(), search=document.querySelector("#family-search"),filter=document.querySelector("#family-filter"),accountSearch=document.querySelector("#family-account-search"),memberSearch=document.querySelector("#family-member-search");
  function clear(){accounts=[];members=[];links=[];page.page=1;search.value=accountSearch.value=memberSearch.value="";filter.value="all";form.reset();fields.disabled=true;account.replaceChildren();member.replaceChildren();list.replaceChildren();pending.replaceChildren();}
  function options(){
    const a=account.value,m=member.value;account.replaceChildren();member.replaceChildren();
    function option(select,value,label){const o=el("option",label);o.value=value;select.append(o);}
    option(account,"","Choisir un compte");for(const r of accounts.filter(r=>r.user_id===a||matches(accountSearch.value,r.email)))option(account,r.user_id,r.email);
    option(member,"","Choisir un membre");for(const r of members.filter(r=>r.id===m||matches(memberSearch.value,memberNumber(r.member_number),r.portal_first_name,r.portal_last_name)))option(member,r.id,memberNumber(r.member_number)+" · "+r.portal_first_name+" "+r.portal_last_name);
    if(accounts.some(r=>r.user_id===a))account.value=a;if(members.some(r=>r.id===m))member.value=m;
  }
  function render(){options();
    pending.replaceChildren();list.replaceChildren();
    const linked=new Set(links.filter(l=>l.enabled).map(l=>l.user_id));const waiting=accounts.filter(a=>!linked.has(a.user_id));
    pending.append(el("p",waiting.length?waiting.length+" compte(s) sans accès actif. Utilisez le formulaire pour les associer.":"Aucun compte en attente."));
    const am=new Map(accounts.map(a=>[a.user_id,a])),mm=new Map(members.map(m=>[m.id,m]));const visible=links.filter(l=>(filter.value==="all"||l.enabled===(filter.value==="enabled"))&&matches(search.value,am.get(l.user_id)?.email,mm.get(l.member_id)?.portal_first_name,mm.get(l.member_id)?.portal_last_name,memberNumber(mm.get(l.member_id)?.member_number||0)));
    paged(list,visible,page,l=>{
      const a=am.get(l.user_id),m=mm.get(l.member_id),card=el("article",undefined,"request-card");
      card.append(el("h3",a?.email||"Compte"),el("p",(m?memberNumber(m.member_number)+" · "+m.portal_first_name+" "+m.portal_last_name:"Membre")+" · "+(l.relationship==="self"?"Personnel":"Parent / représentant légal")+" · "+(l.enabled?"Accès actif":"Accès révoqué")));
      const edit=el("form",undefined,"relationship-form");edit.method="post";const label=el("label","Relation"),select=el("select");for(const [v,t] of [["self","Personnel"],["guardian","Parent / représentant légal"]]){const o=el("option",t);o.value=v;o.selected=v===l.relationship;select.append(o);}label.append(select);const save=el("button","Modifier la relation","button secondary");save.type="submit";edit.append(label,save);edit.addEventListener("submit",async e=>{e.preventDefault();if(select.value===l.relationship)return;if(!confirm("Confirmez-vous avoir vérifié cette relation ?"))return;const active=getToken();if(!active)return;save.disabled=true;try{const result=await api("/rest/v1/sando_portal_links?user_id=eq."+encodeURIComponent(l.user_id)+"&member_id=eq."+encodeURIComponent(l.member_id)+"&select=user_id",{token:active,method:"PATCH",body:{relationship:select.value},prefer:"return=representation"});if(getToken()!==active)return;if(result?.length!==1)throw Error();setMessage("Relation modifiée.");await load();}catch(e){if(getToken()!==active)return;if(e.status===401)onUnauthorized();else setMessage("Modification non confirmée. Actualisez.");}finally{save.disabled=false;}});card.append(edit);
      const b=el("button",l.enabled?"Révoquer l’accès":"Rétablir l’accès","button secondary");b.type="button";b.addEventListener("click",async()=>{
        if(!l.enabled&&!confirm("Confirmez-vous avoir vérifié l’identité et le droit d’accès de ce compte ?"))return;
        const active=getToken();if(!active)return;b.disabled=true;
        try{const result=await api("/rest/v1/sando_portal_links?user_id=eq."+encodeURIComponent(l.user_id)+"&member_id=eq."+encodeURIComponent(l.member_id)+"&select=user_id",{token:active,method:"PATCH",body:{enabled:!l.enabled},prefer:"return=representation"});if(getToken()!==active)return;if(result?.length!==1)throw Error();setMessage("Accès mis à jour.");await load();}
        catch(e){if(getToken()!==active)return;if(e.status===401)onUnauthorized();else setMessage("Modification non confirmée. Actualisez.");}
        finally{b.disabled=false;}
      });card.append(b);return record([["Compte",a?.email||"Compte"],["Membre",m?m.portal_first_name+" "+m.portal_last_name:"Membre"],["Relation",l.relationship==="self"?"Personnel":"Parent"],["Accès",l.enabled?"Actif":"Révoqué",l.enabled?"state-good":"state-muted"]],card,"family");
    },render,"Aucun lien trouvé.");
    fields.disabled=!accounts.length||!members.length;
  }
  async function load(){
    const active=getToken();if(!active)return;
    const data=await Promise.all([
      allPages("/rest/v1/sando_portal_accounts?select=user_id,email&order=created_at.desc,user_id&limit=500",{token:active}),
      allPages("/rest/v1/sando_members?select=id,member_number,portal_first_name,portal_last_name&order=member_number.asc&limit=500",{token:active}),
      allPages("/rest/v1/sando_portal_links?select=user_id,member_id,relationship,enabled&order=created_at.desc,user_id,member_id&limit=1000",{token:active})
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
  search.oninput=filter.onchange=()=>{page.page=1;render();};accountSearch.oninput=memberSearch.oninput=options;
  return {load,clear};
}
