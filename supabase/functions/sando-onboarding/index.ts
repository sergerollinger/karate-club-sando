import { createClient } from "npm:@supabase/supabase-js@2.49.4";
const origins = new Set(["https://karate-club-sando.vercel.app","https://sando.lu","https://www.sando.lu"]);
const redirect = "https://karate-club-sando.vercel.app/portal/";
const url = Deno.env.get("SUPABASE_URL")!;
const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(url, secret, {auth:{persistSession:false,autoRefreshToken:false}});
const validUuid = (x: unknown) => typeof x === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const emailOf = (x: string | null | undefined) => (x||"").trim().toLowerCase();
async function setState(memberId: string, values: Record<string, unknown>){
  const {error}=await db.from("sando_onboarding").update({...values,updated_at:new Date().toISOString()}).eq("member_id",memberId);
  if(error) throw Error("queue_update_failed");
}
async function link(row: any, user: any){
  const expected=emailOf(row.recipient_email);
  const {data:member,error:memberError}=await db.from("sando_members").select("membership_status,portal_group").eq("id",row.member_id).maybeSingle();
  if(memberError)throw Error("member_check_failed");
  if(!member||member.membership_status!=="active"||(member.portal_group!=="18+"&&row.relationship!=="guardian"))return "review";
  if(!user?.id||!user.email_confirmed_at||emailOf(user.email)!==expected||!row.relationship) return "review";
  const {data:admin,error:adminError}=await db.from("sando_admins").select("user_id").eq("user_id",user.id).maybeSingle();
  if(adminError)throw Error("admin_check_failed");
  if(admin)return "review"; // keep admin credentials separate from parent access
  const {error:aError}=await db.from("sando_portal_accounts").upsert({user_id:user.id,email:expected,requested:true},{onConflict:"user_id",ignoreDuplicates:true});
  if(aError)throw Error("account_link_failed");
  const {data:a,error:aRead}=await db.from("sando_portal_accounts").select("email").eq("user_id",user.id).single();
  if(aRead||emailOf(a?.email)!==expected)return "review";
  const {error:lError}=await db.from("sando_portal_links").upsert({user_id:user.id,member_id:row.member_id,relationship:row.relationship},{onConflict:"user_id,member_id",ignoreDuplicates:true});
  if(lError)throw Error("profile_link_failed");
  const {data:l,error:lRead}=await db.from("sando_portal_links").select("enabled,relationship").eq("user_id",user.id).eq("member_id",row.member_id).single();
  if(lRead)throw Error("profile_link_check_failed");
  return l?.enabled&&l?.relationship===row.relationship?"linked":"review"; // never silently restore a revoked link
}
Deno.serve(async req=>{
  const origin=req.headers.get("origin")||"";
  const headers={"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin","Access-Control-Allow-Origin":origins.has(origin)?origin:"https://karate-club-sando.vercel.app","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS"};
  const result=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
  if(req.method!=="POST"||(origin&&!origins.has(origin)))return result({error:"forbidden"},403);
  const bearer=req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if(!bearer)return result({error:"unauthorized"},401);
  const {data:{user},error:authError}=await db.auth.getUser(bearer);
  if(authError||!user||!user.email_confirmed_at)return result({error:"unauthorized"},401);
  let input:any;
  try{input=await req.json();}catch{return result({error:"bad_request"},400);}
  try{
    if(input?.action==="activate"){
      // Only a confirmed account with the exact invited Auth ID can activate.
      const {data:rows,error}=await db.from("sando_onboarding").select("member_id,recipient_email,relationship,invited_user_id").eq("invited_user_id",user.id).eq("status","invited");
      if(error)throw Error("queue_read_failed");
      let linked=0;
      for(const row of rows||[]){
        const state=await link(row,user);await setState(row.member_id,{status:state,error_code:state==="review"?"relationship_review":null});if(state==="linked")linked++;
      }
      return result({linked});
    }
    const {data:admin,error:check}=await db.from("sando_admins").select("user_id").eq("user_id",user.id).maybeSingle();
    if(check||!admin)return result({error:"forbidden"},403);
    if(input?.action!=="invite"||!validUuid(input.member_id)||!["self","guardian"].includes(input.relationship)||input.verified!==true)return result({error:"bad_request"},400);
    const memberId=input.member_id;
    const {data:setting,error:settingError}=await db.from("sando_settings").select("email_onboarding_open").eq("id",true).single();
    if(settingError||!setting?.email_onboarding_open)return result({error:"email_setup_required"},409);
    const {data:member,error:memberError}=await db.from("sando_members").select("id,membership_status,request_id,portal_group").eq("id",memberId).single();
    if(memberError||member?.membership_status!=="active")return result({error:"member_not_active"},409);
    if(member.portal_group!=="18+"&&input.relationship!=="guardian")return result({error:"minor_requires_guardian"},400);
    const {data:application,error:appError}=await db.from("sando_requests").select("email,status,kind,adult_contact,contact_consent").eq("id",member.request_id).single();
    const email=emailOf(application?.email);
    if(appError||application?.status!=="approved"||application?.kind!=="membership"||!application?.adult_contact||!application?.contact_consent||!email)return result({error:"contact_not_eligible"},409);
    const {error:prepare}=await db.from("sando_onboarding").upsert({member_id:memberId},{onConflict:"member_id",ignoreDuplicates:true});
    if(prepare)throw Error("queue_create_failed");
    const {data:claim,error:claimError}=await db.from("sando_onboarding").update({status:"sending",relationship:input.relationship,recipient_email:email,updated_at:new Date().toISOString(),error_code:null}).eq("member_id",memberId).in("status",["pending","failed","review"]).select("member_id,relationship,recipient_email").maybeSingle();
    if(claimError)throw Error("queue_claim_failed");
    if(!claim)return result({error:"already_processed"},409);
    try{
      // Lookup stays server-side, bounded and never reveals Auth user records.
      let existing:any=null,finished=false;
      for(let page=1;page<=20;page++){
        const {data,error}=await db.auth.admin.listUsers({page,perPage:1000});
        if(error)throw Error("auth_lookup_failed");
        existing=data.users.find(u=>emailOf(u.email)===email);
        if(existing||data.users.length<1000){finished=true;break;}
      }
      if(!finished)throw Error("auth_lookup_limit");
      if(existing){
        if(!existing.email_confirmed_at){await setState(memberId,{status:"review",error_code:"existing_unconfirmed",invited_user_id:existing.id});return result({status:"review"});}
        const state=await link(claim,existing);await setState(memberId,{status:state,invited_user_id:existing.id,error_code:state==="review"?"relationship_review":null});return result({status:state});
      }
      const {data,error}=await db.auth.admin.inviteUserByEmail(email,{redirectTo:redirect});
      if(error||!data?.user?.id){await setState(memberId,{status:"failed",error_code:"email_delivery_failed"});return result({status:"failed"},502);}
      await setState(memberId,{status:"invited",invited_user_id:data.user.id,error_code:null});
      return result({status:"invited"});
    }catch{await setState(memberId,{status:"failed",error_code:"processing_failed"}).catch(()=>{});return result({error:"processing_failed"},500);}
  }catch{return result({error:"processing_failed"},500);}
});
