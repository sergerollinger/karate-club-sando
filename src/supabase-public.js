// Public key only; private access is enforced by database grants and RLS.
export const url = "https://iwfrjvgvfzyxwgedilap.supabase.co";
export const publishableKey = "sb_publishable_iZBPdXU7JJmQLLGV6y_39w_ZP6XLPtf";
export async function api(path,{token,method="GET",body,prefer}={}) {
  const headers={apikey:publishableKey,Accept:"application/json"};
  if(token) headers.Authorization="Bearer "+token;
  if(body!==undefined)headers["Content-Type"]="application/json";
  if(prefer)headers.Prefer=prefer;
  const response=await fetch(url+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:"no-store",credentials:"omit"});
  if(!response.ok)throw Object.assign(new Error("Request failed"),{status:response.status});
  if(response.status===204||response.headers.get("content-length")==="0")return null;
  const text=await response.text();
  return text?JSON.parse(text):null;
}
