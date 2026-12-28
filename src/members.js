import {allPages,matches,pageState,paged,record} from "./admin-list.js";
import {api} from "./supabase-public.js";
import {ageGroupForDate} from "./registration-utils.js";
export const memberNumber=n=>"SANDO-"+String(n).padStart(5,"0");
export const memberStatuses={active:"Actif",inactive:"Inactif",suspended:"Suspendu"};
export function csvCell(value){
  let s=String(value??"");
  if(/^[\s]*[=+@-]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}
const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const one=r=>Array.isArray(r)?r[0]:r;
const grades=m=>[...(m.sando_member_grades||[])].sort((a,b)=>b.recorded_at.localeCompare(a.recorded_at));
const grade=m=>grades(m)[0]?.grade||one(m.sando_requests)?.belt||"";
const group=m=>ageGroupForDate(one(m.sando_requests)?.birth_date)||one(m.sando_requests)?.age_group||"";
const name=m=>{const r=one(m.sando_requests)||{};return [r.athlete_first_name,r.athlete_last_name].filter(Boolean).join(" ")};
export function initMembers({getToken,setMessage,onUnauthorized}){
  let rows=[];const page=pageState();const sort=document.querySelector("#member-sort");
  const root=document.querySelector("#member-list"), search=document.querySelector("#member-search"), status=document.querySelector("#member-filter"), age=document.querySelector("#member-age"), summary=document.querySelector("#member-summary");
  function filtered(){
    const term=search.value.trim().toLocaleLowerCase();
    return rows.filter(m=>{
      const r=one(m.sando_requests)||{};
      return (status.value==="all"||status.value===m.membership_status)&&(age.value==="all"||age.value===group(m))&&matches(term,memberNumber(m.member_number),name(m),r.contact_name,r.email,r.phone,grade(m),m.licence_number);
    }).sort((a,b)=>sort.value==="number"?a.member_number-b.member_number:sort.value==="recent"?b.joined_at.localeCompare(a.joined_at):String(one(a.sando_requests)?.athlete_last_name||"").localeCompare(String(one(b.sando_requests)?.athlete_last_name||""),"fr",{sensitivity:"base"})||name(a).localeCompare(name(b),"fr"));
  }
  function clear(){rows=[];page.page=1;sort.value="name";search.value="";status.value="all";age.value="all";root.replaceChildren();summary.textContent="";}
  async function load(){
    const active=getToken();if(!active)return;
    const data=await allPages("/rest/v1/sando_members?select=id,member_number,request_id,joined_at,membership_status,licence_number,sando_requests!sando_members_request_id_fkey(athlete_first_name,athlete_last_name,birth_date,age_group,street,postal_code,city,country,contact_name,email,phone,language,experience,belt,previous_club),sando_member_grades(id,grade,recorded_at)&order=member_number.asc&limit=500",{token:active});
    if(getToken()!==active)return;
    rows=Array.isArray(data)?data:[];render();
  }
  async function mutate(path,method,body,button,success){
    const active=getToken();if(!active)return;
    button.disabled=true;
    try{const data=await api(path,{token:active,method,body,prefer:"return=representation"});if(getToken()!==active)return;if(data?.length!==1)throw Error();setMessage(success);try{await load();}catch{if(getToken()===active)setMessage(success+" Actualisez la liste.");}}
    catch(e){if(getToken()!==active)return;if(e.status===401)onUnauthorized();else setMessage("Modification non confirmée. Actualisez avant de réessayer.");}
    finally{if(getToken()===active)button.disabled=false;}
  }
  function render(){
    root.replaceChildren();
    const visible=filtered();
    summary.textContent=visible.length+" / "+rows.length+" membre(s) affiché(s)";
    if(!visible.length){root.append(make("p","Aucun membre trouvé."));return;}
    const families=new Map();
    for(const m of rows){const key=one(m.sando_requests)?.email?.trim().toLowerCase();if(key)families.set(key,(families.get(key)||0)+1);}
    paged(root,visible,page,m=>{
      const r=one(m.sando_requests)||{},card=make("article",undefined,"request-card member-card");
      card.append(make("p",memberNumber(m.member_number)+" · "+memberStatuses[m.membership_status],"member-id"),make("h3",name(m)),make("p",group(m)+" ans · "+(grade(m)||"Grade non renseigné")+" · Membre depuis le "+new Date(m.joined_at).toLocaleDateString("fr-LU"),"request-meta"));
      const details=make("details");details.append(make("summary","Fiche et coordonnées"));
      const dl=make("dl",undefined,"member-details");
      const related=families.get(r.email?.trim().toLowerCase())||0;
      for(const [label,value] of [["Date de naissance",r.birth_date],["Adresse",[r.street,r.postal_code,r.city,r.country].filter(Boolean).join(", ")],["Contact adulte",r.contact_name],["E-mail",r.email],["Téléphone",r.phone],["Langue",r.language?.toUpperCase()],["Expérience",r.experience==="experienced"?"Expérimenté(e)":"Débutant(e)"],["Ancien club",r.previous_club],["Contact commun",related>1?related+" membres utilisent cette adresse e-mail (à vérifier)":""]]){
        if(value)dl.append(make("dt",label),make("dd",value));
      }
      details.append(dl);card.append(details);
      const edit=make("form",undefined,"member-edit");edit.method="post";const grid=make("div",undefined,"form-grid");
      const stateLabel=make("label","Statut du membre"),select=make("select");for(const [v,l] of Object.entries(memberStatuses)){const option=make("option",l);option.value=v;option.selected=v===m.membership_status;select.append(option);}stateLabel.append(select);
      const licenceLabel=make("label","Numéro de licence"),licence=make("input");licence.value=m.licence_number||"";licence.maxLength=80;licenceLabel.append(licence);
      grid.append(stateLabel,licenceLabel);const save=make("button","Enregistrer le profil","button secondary");save.type="submit";edit.append(grid,save);
      edit.addEventListener("submit",e=>{e.preventDefault();mutate("/rest/v1/sando_members?id=eq."+encodeURIComponent(m.id)+"&select=id","PATCH",{membership_status:select.value,licence_number:licence.value.trim()||null},save,"Profil mis à jour.");});
      card.append(edit);
      const history=make("details");history.append(make("summary","Historique des grades"));
      const entries=make("ul",undefined,"grade-history");
      for(const x of grades(m))entries.append(make("li",x.grade+" · enregistré le "+new Date(x.recorded_at).toLocaleDateString("fr-LU")));
      if(r.belt)entries.append(make("li",r.belt+" · déclaré à l’inscription"));
      if(!entries.children.length)entries.append(make("li","Aucun grade enregistré."));
      history.append(entries);
      const f=make("form",undefined,"grade-form");f.method="post";const label=make("label","Nouveau grade"),input=make("input");input.required=true;input.maxLength=50;label.append(input);const add=make("button","Enregistrer le grade","button secondary");add.type="submit";f.append(label,add);
      f.addEventListener("submit",e=>{e.preventDefault();const value=input.value.trim();if(value&&getToken())mutate("/rest/v1/sando_member_grades?select=id","POST",{member_id:m.id,grade:value},add,"Grade enregistré.");});
      history.append(f);card.append(history);return record([["Membre",name(m)],["Numéro",memberNumber(m.member_number)],["Groupe",group(m)+" ans"],["Grade",grade(m)||"—"],["Statut",memberStatuses[m.membership_status],m.membership_status==="active"?"state-good":"state-muted"]],card,"members");
    },render);
  }
  document.querySelector("#members-export").addEventListener("click",()=>{
    if(!getToken())return;
    const visible=filtered();if(!visible.length){setMessage("Aucun membre à exporter.");return;}
    const header=["Numéro","Prénom et nom","Groupe","Statut","Grade","Licence","Date d’adhésion"];
    const data=visible.map(m=>[memberNumber(m.member_number),name(m),group(m),memberStatuses[m.membership_status],grade(m),m.licence_number,m.joined_at.slice(0,10)]);
    const csv="\uFEFF"+[header,...data].map(row=>row.map(csvCell).join(";")).join("\r\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
    const a=make("a");a.href=url;a.download="sando-membres.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  const reset=()=>{page.page=1;render();};search.addEventListener("input",reset);status.addEventListener("change",reset);age.addEventListener("change",reset);sort.addEventListener("change",reset);
  return {load,clear,stats:()=>({total:rows.length,active:rows.filter(m=>m.membership_status==="active").length,children:rows.filter(m=>m.membership_status==="active"&&group(m)==="4-12").length,teens:rows.filter(m=>m.membership_status==="active"&&group(m)==="13-17").length,adults:rows.filter(m=>m.membership_status==="active"&&group(m)==="18+").length})};
}
