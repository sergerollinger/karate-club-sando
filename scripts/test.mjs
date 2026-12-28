import {portalCopy,portalPath} from "../src/portal-copy.js";
import {memberNumber,csvCell} from "../src/members.js";
import assert from "node:assert/strict";
import {test} from "node:test";
import {readFile} from "node:fs/promises";
import {copy,languages,founders,club} from "../src/content.mjs";
import {marketing} from "../src/marketing.mjs";
import {ageGroupForDate} from "../src/registration-utils.js";
import {registration} from "../src/registration.mjs";
await import("./build.mjs");
for (const [lang,l] of Object.entries(languages)) test("Localized page "+lang,async()=>{
  const text=await readFile(new URL("../dist"+l.path+"index.html",import.meta.url),"utf8");
  assert.ok(text.includes('<html lang="'+lang+'">'));
  assert.ok(text.includes(copy[lang].hero[0]));
  for(const rank of copy[lang].ranks) assert.ok(text.includes(rank));
  for(const items of copy[lang].highlights) for(const item of items) assert.ok(text.includes(item));
  for(const name of founders) assert.ok(text.includes(name));
  for(const name of ["serge-rollinger","carole-hoffmann","luca-tomasi"]) assert.ok(text.includes('src="/assets/'+name+'.webp"'));
  for(const word of ["Kaizen","Kizuna","Takumi","4–12","13–17","18+",club.phone])assert.ok(text.includes(word),word);
  assert.ok(text.includes('href="tel:'+club.tel+'"'));
  for(const id of ["club","training","founders","contact"]) {assert.ok(text.includes('id="'+id+'"'));assert.ok(text.includes('href="#'+id+'"'));}
  for(const l of Object.values(languages))assert.ok(text.includes('href="'+l.path+'"'));
  assert.ok(text.includes(copy[lang].pending));
  const m=marketing[lang];
  assert.ok(text.includes(m.scheduleTitle));
  assert.ok(text.includes(m.coaches));
  assert.ok(text.includes(m.mixed));
  assert.equal((text.match(/data-session="/g)||[]).length,2);
  assert.equal((text.match(/data-session="mixed"/g)||[]).length,1);
  assert.ok(text.includes(m.trialCall));
  assert.equal((text.match(/class="faq-item"/g)||[]).length,m.faq.length);
  for(const name of ["training-children","training-teenagers","training-adults"]) assert.ok(text.includes('src="/assets/'+name+'.webp"'));
  assert.ok(text.includes('id="request-form"'));
  assert.ok(text.includes('<fieldset disabled>'));
  assert.ok(text.includes(registration[lang].heading));
  assert.ok(text.includes('name="adult_contact"'));
  assert.ok(text.includes('name="contact_consent"'));
  assert.ok(text.includes('href="/admin/"'));
  assert.ok(!text.includes("undefined"));
});
test("All translations have matching keys",()=>{
  const keys=Object.keys(copy.fr).sort();
  for(const c of Object.values(copy)){assert.deepEqual(Object.keys(c).sort(),keys);assert.equal(c.groups.length,3);assert.equal(c.bios.length,3);assert.equal(c.ranks.length,3);assert.equal(c.highlights.length,3);assert.ok(c.highlights.every(items=>items.length>=3));assert.equal(c.values.length,3);}
});
test("Assets exist",async()=>{for(const p of ["style.css","site.js","sando-logo.webp","serge-rollinger.webp","carole-hoffmann.webp","luca-tomasi.webp","training-children.webp","training-teenagers.webp","training-adults.webp"])assert.ok((await readFile(new URL("../dist/assets/"+p,import.meta.url))).length>0);});

test("V1.1 translations are complete",()=>{const keys=Object.keys(marketing.en).sort();for(const m of Object.values(marketing)){assert.deepEqual(Object.keys(m).sort(),keys);assert.equal(m.groupText.length,3);assert.equal(m.groupFocus.length,3);assert.equal(m.method.length,3);assert.equal(m.faq.length,6);}});

test("V1.2 localized forms and admin assets",async()=>{const keys=Object.keys(registration.en).sort();for(const r of Object.values(registration))assert.deepEqual(Object.keys(r).sort(),keys);for(const p of ["request.js","admin.js","supabase-public.js"])assert.ok((await readFile(new URL("../dist/assets/"+p,import.meta.url))).length>0);const a=await readFile(new URL("../dist/admin/index.html",import.meta.url),"utf8");assert.ok(a.includes("noindex,nofollow"));assert.ok(a.includes('id="admin-panel" hidden'));});

test("Membership form fields in all languages",async()=>{for(const l of Object.values(languages)){const html=await readFile(new URL("../dist"+l.path+"index.html",import.meta.url),"utf8");for(const name of ["athlete_first_name","athlete_last_name","birth_date","street","postal_code","city","country","experience","belt","previous_club"])assert.ok(html.includes('name="'+name+'"'));assert.ok(html.includes('id="membership-fields" class="membership-fields" disabled hidden'));}});
test("Age group boundaries and invalid dates",()=>{const today=new Date(2026,11,28);for(const [dob,group] of [["2022-12-28","4-12"],["2022-12-29",null],["2013-12-28","13-17"],["2013-12-29","4-12"],["2008-12-28","18+"],["2008-12-29","13-17"],["2020-02-31",null],["2027-01-01",null]])assert.equal(ageGroupForDate(dob,today),group);});

test("Manual membership entry locked until admin login",async()=>{const html=await readFile(new URL("../dist/admin/index.html",import.meta.url),"utf8");assert.ok(html.includes('id="manual-membership" method="post"'));assert.ok(html.includes('id="manual-fields" disabled'));for(const name of ["athlete_first_name","athlete_last_name","birth_date","street","postal_code","city","country","experience","contact_name","email","phone","adult_contact","contact_consent"])assert.ok(html.includes('name="'+name+'"'));});

test("Member registry exists in admin and exports safely",async()=>{const html=await readFile(new URL("../dist/admin/index.html",import.meta.url),"utf8");assert.ok(html.includes('id="members-view"'));assert.ok(html.includes('id="member-search"'));assert.ok(html.includes('id="members-export"'));assert.equal(memberNumber(1),"SANDO-00001");assert.equal(csvCell('A"B'),'"A""B"');assert.equal(csvCell("=2+2"),'"\'=2+2"');});

test("Four localized private portals and family approval interface",async()=>{for(const lang of Object.keys(languages)){const html=await readFile(new URL("../dist"+portalPath(lang)+"index.html",import.meta.url),"utf8");assert.ok(html.includes(portalCopy[lang].title));assert.ok(html.includes('id="portal-credentials" disabled'));assert.ok(html.includes('id="portal-panel" hidden'));assert.ok(html.includes("noindex,nofollow"));assert.ok(Object.values(portalCopy[lang]).every(x=>typeof x==="string"&&x.length>0));}const a=await readFile(new URL("../dist/admin/index.html",import.meta.url),"utf8");assert.ok(a.includes('id="family-fields" disabled'));assert.ok(a.includes('name="verified"'));});

test("Onboarding controls and password flows exist",async()=>{for(const lang of Object.keys(languages)){const html=await readFile(new URL("../dist"+portalPath(lang)+"index.html",import.meta.url),"utf8");assert.ok(html.includes('id="portal-forgot"'));assert.ok(html.includes('id="password-fields" disabled'));assert.ok(html.includes('id="recovery-fields" disabled'));}const a=await readFile(new URL("../dist/admin/index.html",import.meta.url),"utf8");assert.ok(a.includes('id="onboarding-view" hidden'));const js=await readFile(new URL("../dist/assets/family-admin.js",import.meta.url),"utf8");assert.ok(js.includes("Modifier la relation"));});

import {parseCents,discountPreview,feeTotals,feeStatus,validIban,feeNumber} from "../src/finance-utils.js";
import {financeCopy} from "../src/finance-copy.js";
test("Fee arithmetic, partial payment, reversal and cancellation",()=>{
 assert.equal(parseCents("123,45"),12345);assert.equal(parseCents("1.234"),null);assert.equal(parseCents("-1"),null);assert.equal(discountPreview(36000,5000),5000);assert.equal(discountPreview(45000,5000),5000);assert.equal(discountPreview(3000,5000),3000);
 const c={total_cents:10000,sando_fee_payments:[{amount_cents:2500}]};assert.equal(feeStatus(c),"partial");assert.deepEqual(feeTotals([c]),{total:10000,paid:2500,due:7500});
 c.sando_fee_payments.push({amount_cents:-2500});assert.equal(feeStatus(c),"pending");c.sando_fee_payments.push({amount_cents:10000});assert.equal(feeStatus(c),"paid");
 assert.deepEqual(feeTotals([{...c,voided:true}]),{total:0,paid:0,due:0});assert.equal(feeNumber(12),"SANDO-FEE-00012");
 assert.ok(validIban("GB82 WEST 1234 5698 7654 32"));assert.ok(!validIban("GB83 WEST 1234 5698 7654 32"));
});
test("V1.5 localized finance portal and admin assets",async()=>{
 const keys=Object.keys(financeCopy.en);for(const lang of Object.keys(languages)){assert.deepEqual(Object.keys(financeCopy[lang]),keys);const html=await readFile(new URL("../dist"+portalPath(lang)+"index.html",import.meta.url),"utf8");assert.ok(html.includes('id="portal-finance" hidden'));assert.ok(html.includes(financeCopy[lang].finance));}
 const admin=await readFile(new URL("../dist/admin/index.html",import.meta.url),"utf8");assert.ok(admin.includes('id="finance-view" hidden'));
 for(const f of ["finance-admin.js","finance-copy.js","finance-utils.js","finance-view.js"])assert.ok((await readFile(new URL("../dist/assets/"+f,import.meta.url))).length);
});

import {localDate,filterSessions,countMarks,minutesValid} from "../src/trainer-utils.js";
test("V1.6 trainer area locked until login",async()=>{
 const html=await readFile(new URL("../dist/trainer/index.html",import.meta.url),"utf8");
 assert.ok(html.includes('id="admin-credentials" disabled'));assert.ok(html.includes('id="admin-panel" hidden'));assert.ok(html.includes('id="trainer-access" class="request-box manual-entry" hidden'));assert.ok(html.includes('value="mixed"'));assert.ok(html.includes('noindex,nofollow'));
 const admin=await readFile(new URL("../dist/admin/index.html",import.meta.url),"utf8");assert.equal(admin,html);assert.ok(admin.includes('id="show-training"'));assert.ok(admin.includes('id="overview-view"'));
 for(const f of ["trainer.js","trainer-utils.js"])assert.ok((await readFile(new URL("../dist/assets/"+f,import.meta.url))).length);
});
test("V1.6 Luxembourg time and attendance counts",()=>{
 assert.equal(localDate(new Date("2026-12-28T23:30:00Z")),"2026-12-29");
 assert.equal(minutesValid("18:45","20:00"),true);assert.equal(minutesValid("20:00","18:45"),false);
 assert.equal(filterSessions([{session_date:"2026-12-28",status:"planned"}],"today","2026-12-28").length,1);
 assert.deepEqual(countMarks([{attendance_status:null},{attendance_status:"present"},{attendance_status:"excused"}]),{unmarked:1,present:1,absent:0,excused:1});
});

import {allPages,matches,pageSlice,pageState} from "../src/admin-list.js";
test("V1.6.1 pagination handles 625 records without truncation",async()=>{
 const data=Array.from({length:625},(_,i)=>({id:i}));let calls=0;
 const actual=await allPages("/rest/v1/test?select=id&order=id&limit=500",{fetcher:async path=>{calls++;const u=new URL(path,"https://test.invalid");const offset=Number(u.searchParams.get("offset")),limit=Number(u.searchParams.get("limit"));return data.slice(offset,offset+limit);}});
 assert.deepEqual(actual,data);assert.equal(calls,4);const state=pageState();state.page=25;assert.equal(pageSlice(actual,state).items.length,25);state.page=99;assert.equal(pageSlice(actual,state).pages,25);assert.equal(state.page,25);
 assert.equal(matches("emile 625","Émile","SANDO-00625"),true);assert.equal(matches("missing","Émile"),false);
});

import {membershipLink,invitationFor,invitationMailto,trialMatchesStatus} from "../src/trial-utils.js";
test("V1.6.2 invitation templates for all four languages and safe email links",()=>{
 for(const lang of ["fr","lb","de","en"]){const t=invitationFor(lang);assert.ok(t.body.includes(membershipLink(lang)));assert.ok(t.link.endsWith("?join=membership#request"));const link=invitationMailto("parent@example.invalid",lang);assert.ok(link.startsWith("mailto:parent@example.invalid?subject="));assert.ok(decodeURIComponent(link).includes(t.link));}
 assert.equal(invitationMailto("evil@example.org\nBcc: other@example.org","fr"),null);
 assert.equal(invitationMailto(null,"fr"),null);
 assert.equal(trialMatchesStatus({status:"approved"},"all"),true);
 assert.equal(trialMatchesStatus({status:"approved"},"action"),false);
 assert.equal(trialMatchesStatus({status:"approved",trial_invited_at:"2026-12-28"},"invited"),true);
});
test("V1.6.2 trial section and membership deep link",async()=>{
 const html=await readFile(new URL("../dist/admin/index.html",import.meta.url),"utf8");assert.ok(html.includes('id="show-trials"'));assert.ok(html.includes('id="trials-view" hidden'));assert.ok(html.includes('id="trial-filter"><option value="all">Toutes</option>'));assert.ok(html.includes("Demandes d’adhésion"));
 const js=await readFile(new URL("../dist/assets/request.js",import.meta.url),"utf8");assert.ok(js.includes('get("join")==="membership"'));
});

import {createTrialInviteHandler} from "../server/trial-invite.js";
const trialId="01234567-89ab-cdef-0123-456789abcdef",adminId="11111111-2222-3333-4444-555555555555";
function mockTrial({admin=true,configured=true,consent=true,sendError}={}){
 let row={id:trialId,status:"approved",email:"trial@example.invalid",language:"lb",adult_contact:true,contact_consent:consent,trial_invite_claimed_at:null,trial_invited_at:null};
 const sent=[];
 const fetcher=async (url,options)=>{
  const u=new URL(url);
  if(u.pathname==="/auth/v1/user")return Response.json({id:adminId,email_confirmed_at:"2026-12-01"});
  if(u.pathname.endsWith("/sando_admins"))return Response.json(admin?[{user_id:adminId}]:[]);
  if(options.method==="PATCH"){
   if(u.searchParams.get("trial_invite_claimed_at")==="is.null"&&(row.trial_invite_claimed_at||row.trial_invited_at))return Response.json([]);
   Object.assign(row,JSON.parse(options.body));return Response.json([{...row}]);
  }
  return Response.json([{...row}]);
 };
 const sendMail=async m=>{sent.push(m);if(sendError)throw sendError;};
 const handler=createTrialInviteHandler({fetcher,configured:()=>configured,sendMail});
 const invoke=()=>handler(new Request("https://www.sando.lu/api/trial-invite/",{method:"POST",headers:{Authorization:"Bearer mock","Content-Type":"application/json"},body:JSON.stringify({id:trialId,email:"attacker@example.invalid"})}));
 return {row,sent,invoke};
}
test("V1.6.3 automatic invitation uses database contact and records successful send once",async()=>{
 const m=mockTrial();const r=await m.invoke();assert.equal(r.status,200);assert.equal((await r.json()).status,"sent");assert.equal(m.sent.length,1);assert.equal(m.sent[0].to,"trial@example.invalid");assert.ok(m.sent[0].text.includes("https://www.sando.lu/lu/?join=membership#request"));assert.ok(m.sent[0].html.includes("https://www.sando.lu/lu/?join=membership#request"));assert.ok(m.sent[0].html.includes("sando-logo.webp"));assert.ok(m.row.trial_invited_at);assert.equal(m.row.trial_invite_claimed_at,null);
 const r2=await m.invoke();assert.equal((await r2.json()).status,"already_sent");assert.equal(m.sent.length,1);
});
test("V1.6.3 rejects non-admin, missing config and missing consent before send",async()=>{
 for(const [options,code] of [[{admin:false},403],[{configured:false},503],[{consent:false},409]]){const m=mockTrial(options);assert.equal((await m.invoke()).status,code);assert.equal(m.sent.length,0);assert.equal(m.row.trial_invite_claimed_at,null);}
});
test("V1.6.3 claims concurrent sends and guards ambiguous SMTP failure",async()=>{
 const m=mockTrial();await Promise.all([m.invoke(),m.invoke()]);assert.equal(m.sent.length,1);
 const rejected=mockTrial({sendError:Object.assign(Error("rejected"),{code:"EAUTH"})});assert.equal((await rejected.invoke()).status,502);assert.equal(rejected.row.trial_invite_claimed_at,null);assert.equal(rejected.row.trial_invited_at,null);
 const uncertain=mockTrial({sendError:Error("unknown")});assert.equal((await uncertain.invoke()).status,502);assert.ok(uncertain.row.trial_invite_claimed_at);assert.equal(uncertain.row.trial_invited_at,null);assert.equal((await uncertain.invoke()).status,409);assert.equal(uncertain.sent.length,1);
});

import {trialEmailHtml} from "../server/email-design.js";
test("V1.6.4 trial HTML in all four languages shares branding and preserves direct link",()=>{
 for(const lang of ["fr","lb","de","en"]){
  const html=trialEmailHtml(lang,membershipLink(lang));
  assert.ok(html.includes('lang="'+lang+'"'));assert.ok(html.includes("sando-logo.webp"));
  assert.ok(html.includes('href="'+membershipLink(lang)+'"'));assert.ok(html.includes("#b18725"));
  assert.equal((html.match(/\?join=membership#request/g)||[]).length,1);
 }
});
test("V1.6.4 hosted auth templates have exactly one secure action",async()=>{
 for(const name of ["invite","recovery","confirmation","magic_link","email_change","reauthentication"]){
  const html=await readFile(new URL("../supabase/templates/"+name+".html",import.meta.url),"utf8");
  const subject=await readFile(new URL("../supabase/templates/"+name+"-subject.txt",import.meta.url),"utf8");
  const placeholder=name==="reauthentication"?"{{ .Token }}":"{{ .ConfirmationURL }}";
  assert.equal(html.split(placeholder).length,2,name);assert.ok(html.includes("sando-logo.webp"));assert.ok(html.includes("#b18725"));assert.ok(subject.trim());assert.ok(!html.includes("You've been invited"));
 }
});
test("V1.6.4 all localized portal pages support in-document switch without token persistence",async()=>{
 for(const lang of Object.keys(portalCopy)){
  const html=await readFile(new URL("../dist"+portalPath(lang)+"index.html",import.meta.url),"utf8");
  for(const key of ["fr","lb","de","en"])assert.ok(html.includes('data-portal-language="'+key+'"'));
  for(const m of html.matchAll(/data-portal-copy="([^"]+)"/g))assert.ok(portalCopy[lang][m[1]],m[1]);
 }
 const js=await readFile(new URL("../dist/assets/portal.js",import.meta.url),"utf8");
 assert.ok(js.includes("history.pushState"));assert.ok(js.includes("memberSnapshot"));assert.ok(!/localStorage|sessionStorage/.test(js));assert.ok(js.includes('addEventListener("pagehide",()=>signOut())'));
});
