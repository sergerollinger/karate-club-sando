import {financeCopy} from "./finance-copy.js";
import {metrics,bankBlock,chargeCard} from "./finance-view.js";
import {api} from "./supabase-public.js";
import {portalCopy,portalPath} from "./portal-copy.js";
import {memberNumber} from "./members.js";
let t=portalCopy[document.documentElement.lang]||portalCopy.fr;
const login=document.querySelector("#portal-login"),credentials=document.querySelector("#portal-credentials"),panel=document.querySelector("#portal-panel"),message=document.querySelector("#portal-message"),account=document.querySelector("#portal-account"),access=document.querySelector("#portal-access"),accessMessage=document.querySelector("#portal-access-message"),request=document.querySelector("#portal-request"),list=document.querySelector("#portal-members");
const financeSection=document.querySelector("#portal-finance"),financeRoot=document.querySelector("#portal-finance-content");
let financeLang=document.documentElement.lang,ft=financeCopy[financeLang]||financeCopy.fr;
function clearFinance(){financeRoot.replaceChildren();financeSection.hidden=true;document.querySelector("#finance-print")?.remove();}
function renderFinance(links,bank){clearFinance();if(!links.length)return;financeSection.hidden=false;const entries=links.flatMap(l=>{const m=one(l.sando_members);return (m?.sando_fee_charges||[]).map(c=>({c,name:m.portal_first_name+" "+m.portal_last_name}));});financeRoot.append(metrics(entries.map(e=>e.c),ft,financeLang),el("p",ft.refreshHint,"form-hint"),bankBlock(bank,ft));if(!entries.length)financeRoot.append(el("p",ft.noFees));for(const {c,name} of entries)financeRoot.append(chargeCard(c,ft,financeLang,bank,name));}
let token=null,userId=null,timer=null,generation=0,memberSnapshot=null;
const recovery=document.querySelector("#portal-recovery"),recoveryFields=document.querySelector("#recovery-fields"),passwordForm=document.querySelector("#portal-password"),passwordFields=document.querySelector("#password-fields");
let passwordToken=null;
const redirect="https://karate-club-sando.vercel.app/portal/";

const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const one=r=>Array.isArray(r)?r[0]:r;
function signOut(text=t.signedOut){generation++;token=null;userId=null;passwordToken=null;memberSnapshot=null;clearTimeout(timer);recovery.reset();recovery.hidden=true;recoveryFields.disabled=true;passwordForm.reset();passwordForm.hidden=true;passwordFields.disabled=true;login.reset();list.replaceChildren();clearFinance();account.textContent="";accessMessage.textContent="";access.hidden=true;panel.hidden=true;login.hidden=false;message.textContent=text;}
function render(links){
  list.replaceChildren();
  if(!links.length){list.append(el("p",t.noProfiles));return;}
  for(const link of links){
    const m=one(link.sando_members);if(!m)continue;
    const history=[...(m.sando_member_grades||[])].sort((a,b)=>b.recorded_at.localeCompare(a.recorded_at));
    const card=el("article",undefined,"request-card");card.append(el("p",memberNumber(m.member_number)+" · "+(t[link.relationship]||""),"member-id"),el("h3",m.portal_first_name+" "+m.portal_last_name));
    const details=el("dl",undefined,"member-details");
    for(const [label,value] of [[t.status,t[m.membership_status]],[t.group,m.portal_group],[t.grade,history[0]?.grade||m.portal_initial_grade||t.notSet],[t.licence,m.licence_number||t.notSet],[t.since,new Date(m.joined_at).toLocaleDateString(document.documentElement.lang)]]){
      details.append(el("dt",label),el("dd",value));
    }
    card.append(details);
    const hist=el("details");hist.append(el("summary",t.history));const items=el("ul",undefined,"grade-history");
    for(const g of history)items.append(el("li",g.grade+" · "+t.recorded+" "+new Date(g.recorded_at).toLocaleDateString(document.documentElement.lang)));
    if(m.portal_initial_grade)items.append(el("li",m.portal_initial_grade+" · "+t.initial));
    if(!items.children.length)items.append(el("li",t.notSet));hist.append(items);card.append(hist);list.append(card);
  }
}
async function load(){
  const active=token,uid=userId;if(!active||!uid)return;
  // Even an administrator using the portal sees only their explicit links here.
  const [accounts,links,bank]=await Promise.all([
    api("/rest/v1/sando_portal_accounts?select=user_id&user_id=eq."+encodeURIComponent(uid),{token:active}),
    api("/rest/v1/sando_portal_links?select=relationship,sando_members(member_number,portal_first_name,portal_last_name,portal_group,portal_initial_grade,membership_status,licence_number,joined_at,sando_member_grades(grade,recorded_at),sando_fee_charges(id,charge_number,fee_name,period,due_on,base_cents,discount_cents,total_cents,voided,sando_fee_payments(id,amount_cents,paid_on,reversal_of)))&enabled=eq.true&user_id=eq."+encodeURIComponent(uid),{token:active}),
    api("/rest/v1/sando_bank_config?select=payee,iban,bic&id=eq.true",{token:active})
  ]);
  if(token!==active)return;
  const found=accounts?.length===1,visible=Array.isArray(links)?links:[];
  access.hidden=!!visible.length;request.hidden=found;accessMessage.textContent=found?t.waiting:t.notRequested;
  memberSnapshot={links:visible,bank:bank?.[0]};render(visible);renderFinance(visible,bank?.[0]);
}
login.addEventListener("submit",async e=>{
  e.preventDefault();const attempt=++generation,button=login.querySelector("button");button.disabled=true;message.textContent=t.connecting;
  try{
    const d=new FormData(login),auth=await api("/auth/v1/token?grant_type=password",{method:"POST",body:{email:d.get("email"),password:d.get("password")}});
    if(!auth.access_token||!auth.user?.id)throw Error();
    if(attempt!==generation)return;
    token=auth.access_token;userId=auth.user.id;account.textContent=auth.user.email||"";login.reset();login.hidden=true;panel.hidden=false;message.textContent="";
    timer=setTimeout(()=>signOut(t.expired),Math.max(1000,(Math.min(auth.expires_in||900,900)-10)*1000));await api("/functions/v1/sando-onboarding",{token,method:"POST",body:{action:"activate"}}).catch(()=>{});if(generation===attempt)await load();
  }catch{if(generation===attempt)signOut(t.loginFailed);}
  finally{button.disabled=false;}
});
request.addEventListener("click",async()=>{
  const active=token;if(!active)return;request.disabled=true;
  try{await api("/rest/v1/sando_portal_accounts",{token:active,method:"POST",body:{requested:true},prefer:"return=minimal"});if(token!==active)return;message.textContent=t.requestSent;await load();}
  catch(e){if(token!==active)return;if(e.status===401)signOut(t.expired);else{message.textContent=t.error;try{await load();}catch{}}}
  finally{request.disabled=false;}
});
document.querySelector("#portal-refresh").addEventListener("click",async()=>{try{await load();}catch(e){if(e.status===401)signOut(t.expired);else{memberSnapshot=null;list.replaceChildren();clearFinance();message.textContent=t.error;}}});
document.querySelector("#portal-logout").addEventListener("click",async()=>{const old=token;signOut();if(old)await api("/auth/v1/logout",{method:"POST",token:old}).catch(()=>{});});
document.querySelector("#portal-forgot").addEventListener("click",()=>{login.hidden=true;recovery.hidden=false;recoveryFields.disabled=false;recovery.elements.email.value=login.elements.email.value;message.textContent="";});
document.querySelector("#recovery-back").addEventListener("click",()=>{recovery.reset();recovery.hidden=true;recoveryFields.disabled=true;login.hidden=false;message.textContent="";});
recovery.addEventListener("submit",async e=>{
  e.preventDefault();if(recoveryFields.disabled||!recovery.reportValidity())return;const data=new FormData(recovery);recoveryFields.disabled=true;
  try{const setting=await api("/rest/v1/sando_settings?select=email_onboarding_open&id=eq.true");if(setting?.[0]?.email_onboarding_open!==true){message.textContent=t.emailClosed;return;}await api("/auth/v1/recover?redirect_to="+encodeURIComponent(redirect),{method:"POST",body:{email:data.get("email")}}).catch(()=>{});message.textContent=t.resetSent;}
  catch{message.textContent=t.error;}finally{recoveryFields.disabled=false;}
});
passwordForm.addEventListener("submit",async e=>{
  e.preventDefault();const active=passwordToken;if(!active||passwordFields.disabled||!passwordForm.reportValidity())return;const d=new FormData(passwordForm);passwordFields.disabled=true;
  try{await api("/auth/v1/user",{token:active,method:"PUT",body:{password:d.get("password")}});await api("/functions/v1/sando-onboarding",{token:active,method:"POST",body:{action:"activate"}}).catch(()=>{});await api("/auth/v1/logout",{token:active,method:"POST"}).catch(()=>{});if(passwordToken===active)signOut(t.passwordSaved);}
  catch{if(passwordToken===active){message.textContent=t.passwordError;passwordFields.disabled=false;}}
});
async function handleLink(){
  const hash=new URLSearchParams(location.hash.slice(1));const supplied=hash.get("access_token"),type=hash.get("type");
  if(!supplied&&!hash.has("error")&&!hash.has("error_code"))return;
  history.replaceState(null,"",location.pathname+location.search);
  if(!supplied||!["invite","recovery"].includes(type)){message.textContent=t.invalidLink;return;}
  credentials.disabled=true;
  try{const user=await api("/auth/v1/user",{token:supplied});if(!user?.id)throw Error();passwordToken=supplied;login.hidden=true;passwordForm.hidden=false;passwordFields.disabled=false;document.querySelector("#password-account").textContent=user.email||"";}
  catch{message.textContent=t.invalidLink;}finally{credentials.disabled=false;}
}
// Locale switches stay in this document, so neither the authentication token
// nor the short-lived activation token needs browser storage or a new login.
const homePaths={fr:"/",lb:"/lu/",de:"/de/",en:"/en/"};
function changeLanguage(lang,{push=true}={}){
  if(!Object.hasOwn(portalCopy,lang)||lang===document.documentElement.lang)return;
  const previous=t;
  const translateStatus=node=>{
    if(!node.textContent)return;
    const key=Object.keys(previous).find(k=>previous[k]===node.textContent);
    if(key)node.textContent=portalCopy[lang][key];
  };
  translateStatus(message);translateStatus(accessMessage);
  document.documentElement.lang=lang;
  t=portalCopy[lang];financeLang=lang;ft=financeCopy[lang];
  document.title="Sandō · "+t.title;
  for(const node of document.querySelectorAll("[data-portal-copy]"))node.textContent=t[node.dataset.portalCopy];
  for(const node of document.querySelectorAll("[data-portal-finance-copy]"))node.textContent=ft[node.dataset.portalFinanceCopy];
  for(const node of document.querySelectorAll("[data-portal-home]"))node.setAttribute("href",homePaths[lang]);
  document.querySelector("[data-portal-languages]").setAttribute("aria-label",t.language);
  for(const node of document.querySelectorAll("[data-portal-language]")){
    if(node.dataset.portalLanguage===lang)node.setAttribute("aria-current","page");else node.removeAttribute("aria-current");
  }
  if(push)history.pushState(null,"",portalPath(lang)+location.search);
  if(token&&memberSnapshot){render(memberSnapshot.links);renderFinance(memberSnapshot.links,memberSnapshot.bank);}
}
for(const link of document.querySelectorAll("[data-portal-language]"))link.addEventListener("click",event=>{
  if(event.button!==0||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
  event.preventDefault();changeLanguage(link.dataset.portalLanguage);
});
addEventListener("popstate",()=>{
  const lang=Object.keys(portalCopy).find(key=>portalPath(key)===location.pathname);
  if(lang)changeLanguage(lang,{push:false});
});
addEventListener("pagehide",()=>signOut());credentials.disabled=false;handleLink();
