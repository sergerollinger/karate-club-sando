import {api} from "./supabase-public.js";
import {ageGroupForDate} from "./registration-utils.js";
const form=document.querySelector("#request-form");
if(form){
  const fieldset=form.querySelector("fieldset");
  const fields=document.querySelector("#membership-fields");
  const status=document.querySelector("#request-status");
  const kind=form.elements.kind, age=form.elements.age_group, dob=form.elements.birth_date;
  const message=(type)=>form.dataset[type];
  let isOpen=false, busy=false;
  const membershipKeys=["athlete_first_name","athlete_last_name","birth_date","street","postal_code","city","country","experience","belt","previous_club"];
  function sync(){
    const full=kind.value==="membership";
    fields.hidden=!full;fields.disabled=!full;
    document.querySelector("#age-choice").hidden=full;age.disabled=full;
    document.querySelector("#contact-help").hidden=full;
    document.querySelector("#trial-privacy").hidden=full;
    document.querySelector("#membership-privacy").hidden=!full;
    form.elements.email.required=full;form.elements.phone.required=full;
    dob.setCustomValidity(full&&dob.value&&!ageGroupForDate(dob.value)?message("invalidAge"):"");
  }
  async function check(){
    try{
      const data=await api("/rest/v1/sando_settings?select=registration_open&id=eq.true");
      isOpen=data?.[0]?.registration_open===true;
    }catch{isOpen=false}
    fieldset.disabled=!isOpen;
    status.textContent=isOpen?"":message("closed");
  }
  if(new URLSearchParams(location.search).get("join")==="membership")kind.value="membership";
  kind.addEventListener("change",sync);dob.addEventListener("input",sync);sync();
  form.addEventListener("submit",async e=>{
    e.preventDefault();sync();
    if(!isOpen||busy||!form.reportValidity())return;
    const d=new FormData(form);
    if(d.get("website"))return;
    const full=d.get("kind")==="membership";
    const email=String(d.get("email")||"").trim()||null,phone=String(d.get("phone")||"").trim()||null;
    if(!email&&!phone){status.textContent=message("missing");return}
    const group=full?ageGroupForDate(d.get("birth_date")):d.get("age_group");
    if(!group){status.textContent=message("invalidAge");return}
    const body={kind:d.get("kind"),age_group:group,contact_name:String(d.get("contact_name")||"").trim(),email,phone,language:document.documentElement.lang,adult_contact:d.get("adult_contact")==="on",contact_consent:d.get("contact_consent")==="on"};
    if(full) for(const key of membershipKeys) body[key]=String(d.get(key)||"").trim()||null;
    busy=true;fieldset.disabled=true;kind.disabled=true;status.textContent=message("sending");
    try{await api("/rest/v1/sando_requests",{method:"POST",body,prefer:"return=minimal"});form.reset();sync();status.textContent=message("sent");}
    catch{status.textContent=message("failure");}
    finally{busy=false;fieldset.disabled=!isOpen;kind.disabled=false}
  });
  check();
}
