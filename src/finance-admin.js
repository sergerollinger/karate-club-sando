import {allPages,matches,pageState,paged,record} from "./admin-list.js";
import {api} from "./supabase-public.js";
import {ageGroupForDate} from "./registration-utils.js";
import {memberNumber,csvCell} from "./members.js";
import {parseCents,euro,feeNumber,amountPaid,outstanding,feeTotals,feeStatus,validIban,discountPreview} from "./finance-utils.js";
import {metrics,bankBlock,chargeCard,el,one} from "./finance-view.js";
import {financeCopy} from "./finance-copy.js";
const t=financeCopy.fr,lang="fr-LU";
const today=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Luxembourg",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;};
const kindLabels={membership:"Cotisation",licence:"Licence fédérale",other:"Autre"};
const groupLabels={all:"Tous", "4-12":"4–12 ans","13-17":"13–17 ans","18+":"Adultes"};
const cycles={annual:"Annuel",semester:"Semestriel",monthly:"Mensuel",oneoff:"Ponctuel"};
const pair=(label,node)=>{const l=el("label",label);l.append(node);return l;};
const field=(name,type="text",value="",required=true)=>{const i=el("input");i.name=name;i.type=type;i.value=value;i.required=required;return i;};
const choice=(name,items,value="")=>{const s=el("select");s.name=name;for(const [v,label] of items){const o=el("option",label);o.value=v;s.append(o);}s.value=value||items[0]?.[0]||"";return s;};
const button=(text,cls="button secondary")=>{const b=el("button",text,cls);b.type="submit";return b;};
const formBlock=(title)=>{const box=el("details",undefined,"request-box finance-settings");box.append(el("summary",title));const form=el("form");form.method="post";const grid=el("div",undefined,"form-grid");form.append(grid);box.append(form);return {box,form,grid};};
const memberName=m=>m?memberNumber(m.member_number)+" · "+m.portal_first_name+" "+m.portal_last_name:"Membre";
export function initFinance({getToken,setMessage,onUnauthorized}){
 const root=document.querySelector("#finance-root");let plans=[],rules=[],members=[],accounts=[],charges=[],bank=null,memberById=new Map(),query="",filter="all",opened=new Set();const page=pageState();
 function clear(){plans=[];rules=[];members=[];accounts=[];charges=[];bank=null;memberById.clear();query="";filter="all";opened.clear();page.page=1;root.replaceChildren();document.querySelector("#finance-print")?.remove();}
 async function load(){
   const active=getToken();if(!active)return;
   const data=await Promise.all([
    allPages("/rest/v1/sando_fee_plans?select=*&order=created_at.desc,id.desc&limit=500",{token:active}),
    allPages("/rest/v1/sando_discount_rules?select=*&order=created_at.desc,id.desc&limit=500",{token:active}),
    allPages("/rest/v1/sando_members?select=id,member_number,portal_first_name,portal_last_name,portal_group,membership_status,sando_requests!sando_members_request_id_fkey(birth_date)&order=member_number.asc&limit=500",{token:active}),
    allPages("/rest/v1/sando_portal_accounts?select=user_id,email,sando_portal_links(member_id,relationship,enabled)&order=user_id&limit=500",{token:active}),
    allPages("/rest/v1/sando_fee_charges?select=id,charge_number,member_id,fee_name,period,due_on,base_cents,discount_cents,discount_name,total_cents,voided,sando_fee_payments(id,amount_cents,paid_on,reversal_of)&order=charge_number.desc&limit=500",{token:active}),
    api("/rest/v1/sando_bank_config?select=payee,iban,bic&id=eq.true",{token:active})
   ]);
   if(getToken()!==active)return;[plans,rules,members,accounts,charges]=data.slice(0,5).map(x=>Array.isArray(x)?x:[]);bank=data[5]?.[0]||null;memberById=new Map(members.map(m=>[m.id,m]));render();
 }
 async function mutate(path,method,body,b,success){
   const active=getToken();if(!active||b.disabled)return;b.disabled=true;
   try{const x=await api(path,{token:active,method,body,prefer:"return=representation"});if(getToken()!==active)return;if(x?.length!==1)throw Error();setMessage(success);await load().catch(()=>{if(getToken()===active)setMessage(success+" Actualisez la liste.");});}
   catch(e){if(getToken()!==active)return;if(e.status===401)onUnauthorized();else setMessage("Opération non confirmée. Vérifiez les données, l’éligibilité ou le solde puis actualisez avant de réessayer.");}
   finally{if(getToken()===active)b.disabled=false;}
 }
 function toggleState(d,key){d.open=opened.has(key);d.addEventListener("toggle",()=>d.open?opened.add(key):opened.delete(key));}
 function planForm(p){
   const {box,form,grid}=formBlock(p?p.name+" · "+euro(p.amount_cents,lang)+(p.enabled?"":" · Inactif"):"+ Nouveau tarif");toggleState(box,p?"plan-"+p.id:"new-plan");
   const name=field("name","text",p?.name||"");name.maxLength=100;const k=choice("fee_kind",Object.entries(kindLabels),p?.fee_kind),g=choice("age_group",Object.entries(groupLabels),p?.age_group),cycle=choice("cycle",Object.entries(cycles),p?.cycle);
   const amount=field("amount","number",p?(p.amount_cents/100).toFixed(2):"");amount.min="0.01";amount.max="100000";amount.step="0.01";
   const state=choice("enabled",[["true","Actif"],["false","Inactif"]],String(p?.enabled??true));grid.append(pair("Nom",name),pair("Type",k),pair("Groupe",g),pair("Périodicité",cycle),pair("Montant en EUR",amount),pair("Statut",state));
   const b=button("Enregistrer le tarif");form.append(b);form.addEventListener("submit",e=>{e.preventDefault();const cents=parseCents(amount.value);if(!cents||!form.reportValidity())return;mutate("/rest/v1/sando_fee_plans"+(p?"?id=eq."+encodeURIComponent(p.id):"")+"",p?"PATCH":"POST",{name:name.value.trim(),fee_kind:k.value,age_group:g.value,cycle:cycle.value,amount_cents:cents,enabled:state.value==="true"},b,"Tarif enregistré.");});return box;
 }
 function discountForm(d){
   const {box,form,grid}=formBlock(d?d.name+" · "+euro(d.fixed_cents,lang)+" · "+d.minimum_members+" membres"+(d.enabled?"":" · Inactif"):"+ Nouvelle remise familiale");toggleState(box,d?"rule-"+d.id:"new-rule");
   const name=field("name","text",d?.name||"");name.maxLength=100;const min=field("minimum","number",d?.minimum_members||"");min.min="2";min.max="50";min.step="1";const fixed=field("fixed","number",d?(d.fixed_cents/100).toFixed(2):"");fixed.min="0.01";fixed.max="100000";fixed.step=".01";
   const state=choice("enabled",[["true","Actif"],["false","Inactif"]],String(d?.enabled??true));grid.append(pair("Nom",name),pair("Nombre minimum de membres actifs liés",min),pair("Remise fixe en EUR par membre facturé",fixed),pair("Statut",state));
   const b=button("Enregistrer la remise");form.append(b);form.addEventListener("submit",e=>{e.preventDefault();const cents=parseCents(fixed.value);if(!cents||cents>10000000||!form.reportValidity())return;mutate("/rest/v1/sando_discount_rules"+(d?"?id=eq."+encodeURIComponent(d.id):""),d?"PATCH":"POST",{name:name.value.trim(),minimum_members:Number(min.value),fixed_cents:cents,enabled:state.value==="true"},b,"Remise enregistrée.");});return box;
 }
 function bankForm(){
   const {box,form,grid}=formBlock("Coordonnées de virement");toggleState(box,"bank");
   const payee=field("payee","text",bank?.payee||"",false);payee.maxLength=120;const iban=field("iban","text",bank?.iban||"",false);iban.maxLength=42;const bic=field("bic","text",bank?.bic||"",false);bic.maxLength=11;grid.append(pair("Bénéficiaire",payee),pair("IBAN du club",iban),pair("BIC (facultatif)",bic));const b=button("Enregistrer les coordonnées");form.append(el("p","Utilisez exclusivement le compte bancaire confirmé du club.","form-hint"),b);
   form.addEventListener("submit",e=>{e.preventDefault();const v=iban.value.replace(/\s/g,"").toUpperCase(),n=payee.value.trim(),c=bic.value.replace(/\s/g,"").toUpperCase();if((v||n||c)&&(!n||!validIban(v))){setMessage("Le bénéficiaire et un IBAN valide sont requis.");return;}if(c&&!/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(c)){setMessage("BIC invalide.");return;}if(!confirm("Confirmez-vous les coordonnées bancaires du club ?"))return;mutate("/rest/v1/sando_bank_config?id=eq.true","PATCH",{payee:n||null,iban:v||null,bic:c||null},b,"Coordonnées enregistrées.");});return box;
 }
 function issueForm(){
   const {box,form,grid}=formBlock("+ Émettre une demande de paiement");toggleState(box,"issue");const activeMembers=members.filter(m=>m.membership_status==="active");
   const member=choice("member", [["","Choisir un membre"],...activeMembers.map(m=>[m.id,memberName(m)])]);member.required=true;
   const memberSearch=field("member_search","search","",false);memberSearch.placeholder="Nom ou numéro";memberSearch.oninput=()=>{const old=member.value;member.replaceChildren();for(const [v,l] of [["","Choisir un membre"],...activeMembers.filter(m=>m.id===old||matches(memberSearch.value,memberName(m))).map(m=>[m.id,memberName(m)])]){const opt=el("option",l);opt.value=v;member.append(opt);}member.value=old;};
   const plan=choice("plan",[["","Choisir un tarif"]]);plan.required=true;
   const discount=choice("discount",[["","Aucune remise"],...rules.filter(r=>r.enabled).map(r=>[r.id,r.name+" · "+euro(r.fixed_cents,lang)])]);const family=choice("family",[["","Choisir un compte familial"]]);
   const period=field("period");period.placeholder="Ex. 2027 / 2027-S1 / 2027-01";period.maxLength=40;
   const due=field("due","date","",false);const preview=el("p","Choisissez un membre et un tarif.","form-hint");
   function options(select,items){const old=select.value;select.replaceChildren();for(const [v,l] of items){const o=el("option",l);o.value=v;select.append(o);}if(items.some(x=>x[0]===old))select.value=old;}
   function sync(){
    const m=activeMembers.find(x=>x.id===member.value),group=m?(ageGroupForDate(one(m.sando_requests)?.birth_date)||m.portal_group):"";
    options(plan,[["","Choisir un tarif"],...plans.filter(p=>p.enabled&&(p.age_group==="all"||p.age_group===group)).map(p=>[p.id,p.name+" · "+euro(p.amount_cents,lang)+" · "+cycles[p.cycle]])]);
    const p=plans.find(x=>x.id===plan.value);discount.disabled=!p||p.fee_kind!=="membership";if(discount.disabled)discount.value="";
    const r=rules.find(x=>x.id===discount.value);
    const eligible=accounts.filter(a=>{const links=(a.sando_portal_links||[]).filter(l=>l.enabled&&activeMembers.some(m=>m.id===l.member_id));return links.some(l=>l.member_id===member.value)&&(!r||links.length>=r.minimum_members);});
    options(family,[["","Choisir un compte familial"],...eligible.map(a=>[a.user_id,a.email])]);family.disabled=!r;family.required=!!r;if(!r)family.value="";
    preview.textContent=p?euro(p.amount_cents,lang)+(r?" − "+euro(discountPreview(p.amount_cents,r.fixed_cents),lang)+" = "+euro(p.amount_cents-discountPreview(p.amount_cents,r.fixed_cents),lang):""):"Choisissez un membre et un tarif.";
   }
   [member,plan,discount].forEach(x=>x.addEventListener("change",sync));grid.append(pair("Rechercher un membre",memberSearch),pair("Membre",member),pair("Tarif",plan),pair("Période",period),pair("Échéance",due),pair("Remise familiale",discount),pair("Compte familial vérifié",family));const b=button("Émettre la demande","button");form.append(preview,b);sync();
   form.addEventListener("submit",e=>{e.preventDefault();if(!form.reportValidity()||!member.value||!plan.value||!period.value.trim()||!confirm("Émettre cette demande de paiement réelle ?"))return;mutate("/rest/v1/sando_fee_charges","POST",{member_id:member.value,plan_id:plan.value,discount_id:discount.value||null,family_account_id:discount.value?family.value:null,period:period.value.trim(),due_on:due.value||null},b,"Demande émise.");});return box;
 }
 function ledgerCard(c){
   const m=memberById.get(c.member_id),card=chargeCard(c,t,lang,bank,memberName(m));
   if(c.voided)return card;
   const due=outstanding(c);if(due>0){
     const f=el("form",undefined,"fee-transfer-form");f.method="post";const amount=field("amount","number","");amount.min=".01";amount.max=(due/100).toFixed(2);amount.step=".01";const date=field("paid_on","date",today());const b=button("Enregistrer le virement");f.append(pair("Montant reçu (EUR)",amount),pair("Date du virement",date),b);
     f.addEventListener("submit",e=>{e.preventDefault();const cents=parseCents(amount.value);if(!cents||cents>due||!f.reportValidity()||!confirm("Confirmer le virement effectivement reçu ?"))return;mutate("/rest/v1/sando_fee_payments","POST",{charge_id:c.id,amount_cents:cents,paid_on:date.value},b,"Virement enregistré.");});card.append(f);
   }
   const reversed=new Set((c.sando_fee_payments||[]).filter(p=>p.reversal_of).map(p=>p.reversal_of));
   for(const p of c.sando_fee_payments||[])if(p.amount_cents>0&&!reversed.has(p.id)){const b=el("button","Corriger le virement du "+p.paid_on+" · "+euro(p.amount_cents,lang),"button secondary");b.type="button";b.addEventListener("click",()=>{if(confirm("Enregistrer une annulation comptable de ce virement ? L’écriture initiale reste conservée."))mutate("/rest/v1/sando_fee_payments","POST",{charge_id:c.id,amount_cents:-p.amount_cents,paid_on:today(),reversal_of:p.id},b,"Correction enregistrée.");});card.append(b);}
   if(amountPaid(c)===0){const cancel=el("button","Annuler la demande","button secondary");cancel.type="button";cancel.addEventListener("click",()=>{if(confirm("Annuler cette demande sans supprimer son historique ?"))mutate("/rest/v1/sando_fee_charges?id=eq."+encodeURIComponent(c.id),"PATCH",{voided:true},cancel,"Demande annulée.");});card.append(cancel);}
   return card;
 }
 function filtered(){const q=query.trim().toLowerCase();return charges.filter(c=>(filter==="all"||feeStatus(c)===filter)&&matches(q,feeNumber(c.charge_number),c.fee_name,c.period,memberName(memberById.get(c.member_id))));}
 function render(){
    root.replaceChildren();root.append(metrics(charges,t,lang));
    const settings=el("details",undefined,"finance-config admin-action-box");settings.append(el("summary","Paramètres · tarifs, remises et coordonnées bancaires"),el("h3","Tarifs"),el("p","Les changements ne modifient pas les demandes déjà émises.","form-hint"),planForm(null),...plans.map(planForm),el("h3","Remises familiales"),el("p","Une remise est appliquée uniquement sur une demande de cotisation, via un compte familial vérifié et des membres actifs liés.","form-hint"),discountForm(null),...rules.map(discountForm),bankForm());root.append(settings,issueForm(),el("h3","Demandes et virements"));
    const toolbar=el("div",undefined,"admin-toolbar"),search=field("search","search",query,false);search.placeholder="Nom, référence, période…";const status=choice("status",[["all","Tous"],["pending",t.pending],["partial",t.partial],["paid",t.paid],["voided",t.voided]],filter);
    const exportButton=el("button","Exporter CSV (Excel)","button secondary");exportButton.type="button";toolbar.append(pair("Rechercher",search),pair("Statut",status),exportButton);root.append(toolbar);
    const list=el("div"),caption=el("p",undefined,"form-hint");root.append(caption,list);
    function draw(){list.replaceChildren();const visible=filtered();caption.textContent=visible.length+" / "+charges.length+" demandes";paged(list,visible,page,c=>record([["Membre",memberName(memberById.get(c.member_id))],["Cotisation",c.fee_name+" · "+c.period],["Total",euro(c.total_cents,lang)],["Solde",euro(outstanding(c),lang)],["Statut",t[feeStatus(c)],feeStatus(c)==="paid"?"state-good":feeStatus(c)==="voided"?"state-muted":"state-warn"]],ledgerCard(c),"finance"),draw,t.noFees);}
    search.addEventListener("input",()=>{query=search.value;page.page=1;draw();});status.addEventListener("change",()=>{filter=status.value;page.page=1;draw();});draw();
    exportButton.addEventListener("click",()=>{if(!getToken())return;const rows=filtered().map(c=>[feeNumber(c.charge_number),memberName(memberById.get(c.member_id)),c.fee_name,c.period,c.due_on,(c.base_cents/100).toFixed(2),(c.discount_cents/100).toFixed(2),(c.total_cents/100).toFixed(2),(amountPaid(c)/100).toFixed(2),(outstanding(c)/100).toFixed(2),t[feeStatus(c)]]);const csv="\uFEFF"+[["Référence","Membre","Tarif","Période","Échéance","Base EUR","Remise EUR","Total EUR","Reçu EUR","Solde EUR","Statut"],...rows].map(r=>r.map(csvCell).join(";")).join("\r\n");const href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=el("a");a.href=href;a.download="sando-cotisations.csv";a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);});
 }
 return {load,clear};
}

