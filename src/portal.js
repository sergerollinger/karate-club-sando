import {api} from "./supabase-public.js";
import {portalCopy} from "./portal-copy.js";
import {memberNumber} from "./members.js";
const t=portalCopy[document.documentElement.lang]||portalCopy.fr;
const login=document.querySelector("#portal-login"),credentials=document.querySelector("#portal-credentials"),panel=document.querySelector("#portal-panel"),message=document.querySelector("#portal-message"),account=document.querySelector("#portal-account"),access=document.querySelector("#portal-access"),accessMessage=document.querySelector("#portal-access-message"),request=document.querySelector("#portal-request"),list=document.querySelector("#portal-members");
let token=null,userId=null,timer=null,generation=0;
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const one=r=>Array.isArray(r)?r[0]:r;
function signOut(text=t.signedOut){generation++;token=null;userId=null;clearTimeout(timer);login.reset();list.replaceChildren();account.textContent="";accessMessage.textContent="";access.hidden=true;panel.hidden=true;login.hidden=false;message.textContent=text;}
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
  const [accounts,links]=await Promise.all([
    api("/rest/v1/sando_portal_accounts?select=user_id&user_id=eq."+encodeURIComponent(uid),{token:active}),
    api("/rest/v1/sando_portal_links?select=relationship,sando_members(member_number,portal_first_name,portal_last_name,portal_group,portal_initial_grade,membership_status,licence_number,joined_at,sando_member_grades(grade,recorded_at))&enabled=eq.true&user_id=eq."+encodeURIComponent(uid),{token:active})
  ]);
  if(token!==active)return;
  const found=accounts?.length===1,visible=Array.isArray(links)?links:[];
  access.hidden=!!visible.length;request.hidden=found;accessMessage.textContent=found?t.waiting:t.notRequested;
  render(visible);
}
login.addEventListener("submit",async e=>{
  e.preventDefault();const attempt=++generation,button=login.querySelector("button");button.disabled=true;message.textContent=t.connecting;
  try{
    const d=new FormData(login),auth=await api("/auth/v1/token?grant_type=password",{method:"POST",body:{email:d.get("email"),password:d.get("password")}});
    if(!auth.access_token||!auth.user?.id)throw Error();
    if(attempt!==generation)return;
    token=auth.access_token;userId=auth.user.id;account.textContent=auth.user.email||"";login.reset();login.hidden=true;panel.hidden=false;message.textContent="";
    timer=setTimeout(()=>signOut(t.expired),Math.max(1000,(Math.min(auth.expires_in||900,900)-10)*1000));await load();
  }catch{if(generation===attempt)signOut(t.loginFailed);}
  finally{button.disabled=false;}
});
request.addEventListener("click",async()=>{
  const active=token;if(!active)return;request.disabled=true;
  try{await api("/rest/v1/sando_portal_accounts",{token:active,method:"POST",body:{requested:true},prefer:"return=minimal"});if(token!==active)return;message.textContent=t.requestSent;await load();}
  catch(e){if(token!==active)return;if(e.status===401)signOut(t.expired);else{message.textContent=t.error;try{await load();}catch{}}}
  finally{request.disabled=false;}
});
document.querySelector("#portal-refresh").addEventListener("click",async()=>{try{await load();}catch(e){if(e.status===401)signOut(t.expired);else{list.replaceChildren();message.textContent=t.error;}}});
document.querySelector("#portal-logout").addEventListener("click",async()=>{const old=token;signOut();if(old)await api("/auth/v1/logout",{method:"POST",token:old}).catch(()=>{});});
addEventListener("pagehide",()=>signOut());credentials.disabled=false;
