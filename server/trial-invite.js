import {url,publishableKey} from "../src/supabase-public.js";
import {trialEmailHtml} from "./email-design.js";
import {invitationFor} from "../src/trial-utils.js";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const email=/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i;
const origins=new Set(["https://www.sando.lu","https://sando.lu","https://karate-club-sando.vercel.app"]);
const response=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
export function createTrialInviteHandler({sendMail,configured,fetcher=fetch,now=()=>new Date()}){
 return async function handle(request){
  if(request.method!=="POST")return response({error:"method"},405);
  const origin=request.headers.get("origin");
  if(origin&&!origins.has(origin))return response({error:"forbidden"},403);
  const token=request.headers.get("authorization");
  if(!token?.match(/^Bearer [^\s]+$/))return response({error:"unauthorized"},401);
  const call=async(path,method="GET",body)=>{
   const res=await fetcher(url+path,{method,headers:{apikey:publishableKey,Authorization:token,Accept:"application/json",...(body?{"Content-Type":"application/json",Prefer:"return=representation"}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(8000)});
   if(!res.ok)throw Object.assign(Error("db_request_failed"),{status:res.status});
   return res.json();
  };
  let input;
  try{input=await request.json();}catch{return response({error:"bad_request"},400);}
  if(!uuid.test(input?.id||""))return response({error:"bad_request"},400);
  const id=input.id;
  const path="/rest/v1/sando_requests?id=eq."+id+"&kind=eq.trial";
  let claim,deliveryStarted=false;
  try{
   const user=await call("/auth/v1/user");
   if(!user?.id||!uuid.test(user.id)||!user.email_confirmed_at)return response({error:"unauthorized"},401);
   const admins=await call("/rest/v1/sando_admins?select=user_id&user_id=eq."+user.id);
   if(admins.length!==1)return response({error:"forbidden"},403);
   if(!configured())return response({error:"email_setup_required"},503);
   const rows=await call(path+"&select=id,email,language,adult_contact,contact_consent,status,trial_invited_at,trial_invite_claimed_at");
   const row=rows[0];
   if(!row||row.status==="declined"||!row.adult_contact||!row.contact_consent||!email.test(row.email||""))return response({error:"contact_not_eligible"},409);
   if(row.trial_invited_at)return response({status:"already_sent",sent_at:row.trial_invited_at});
   if(row.trial_invite_claimed_at)return response({error:"sending_or_uncertain"},409);
   claim=now().toISOString();
   const condition=path+"&trial_invited_at=is.null&trial_invite_claimed_at=is.null&status=neq.declined&adult_contact=eq.true&contact_consent=eq.true&select=id,email,language";
   const claimed=await call(condition,"PATCH",{trial_invite_claimed_at:claim});
   if(claimed.length!==1||!email.test(claimed[0].email||""))return response({error:"sending_or_uncertain"},409);
   const owned=path+"&trial_invite_claimed_at=eq."+encodeURIComponent(claim)+"&select=id";
   const draft=invitationFor(claimed[0].language);
   deliveryStarted=true;
   try{await sendMail({to:claimed[0].email,subject:draft.subject,text:draft.body,html:trialEmailHtml(claimed[0].language,draft.link)});}
   catch(e){
    // Only explicit pre-delivery failures or SMTP rejections are safe to retry.
    if(["EAUTH","EDNS","ECONNECTION","ETLS","EENVELOPE"].includes(e?.code)||Number(e?.responseCode)>=400&&Number(e?.responseCode)<600){
     await call(owned,"PATCH",{trial_invite_claimed_at:null});
     return response({error:"email_failed"},502);
    }
    return response({error:"sending_or_uncertain"},502);
   }
   const sent=now().toISOString();
   const saved=await call(owned,"PATCH",{trial_invited_at:sent,trial_invite_claimed_at:null});
   if(saved.length!==1)return response({error:"sending_or_uncertain"},502);
   return response({status:"sent",sent_at:sent});
  }catch(e){return response({error:deliveryStarted?"sending_or_uncertain":e?.status===401?"unauthorized":e?.status===403?"forbidden":"request_failed"},deliveryStarted?502:e?.status===401?401:e?.status===403?403:500);}
 };
}
