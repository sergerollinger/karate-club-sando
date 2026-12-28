import {api} from "./supabase-public.js";
const form=document.querySelector("#request-form");
if(form){
  const fieldset=form.querySelector("fieldset");
  const status=document.querySelector("#request-status");
  const message=(type)=>form.dataset[type];
  let isOpen=false, busy=false;
  async function check(){
    try{
      const data=await api("/rest/v1/sando_settings?select=registration_open&id=eq.true");
      isOpen=data?.[0]?.registration_open===true;
    }catch{isOpen=false}
    fieldset.disabled=!isOpen;
    status.textContent=isOpen?"":message("closed");
  }
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    if(!isOpen||busy||!form.reportValidity())return;
    const d=new FormData(form);
    if(d.get("website"))return;
    const email=String(d.get("email")||"").trim()||null,phone=String(d.get("phone")||"").trim()||null;
    if(!email&&!phone){status.textContent=message("missing");return}
    const body={kind:d.get("kind"),age_group:d.get("age_group"),contact_name:String(d.get("contact_name")||"").trim(),email,phone,language:document.documentElement.lang,adult_contact:d.get("adult_contact")==="on",contact_consent:d.get("contact_consent")==="on"};
    busy=true;fieldset.disabled=true;status.textContent=message("sending");
    try{await api("/rest/v1/sando_requests",{method:"POST",body,prefer:"return=minimal"});form.reset();status.textContent=message("sent");}
    catch{status.textContent=message("failure");}
    finally{busy=false;fieldset.disabled=!isOpen}
  });
  check();
}
