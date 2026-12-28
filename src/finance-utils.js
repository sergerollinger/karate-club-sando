export function parseCents(value){const s=String(value??"").trim().replace(",",".");if(!/^\d{1,6}(\.\d{1,2})?$/.test(s))return null;const [whole,fraction=""]=s.split(".");const cents=Number(whole)*100+Number(fraction.padEnd(2,"0"));return Number.isSafeInteger(cents)&&cents<=10000000?cents:null;}
export const euro=(cents,lang="fr-LU")=>new Intl.NumberFormat(lang,{style:"currency",currency:"EUR"}).format((Number(cents)||0)/100);
export const feeNumber=n=>"SANDO-FEE-"+String(n).padStart(5,"0");
export const amountPaid=c=>Array.isArray(c.sando_fee_payments)?c.sando_fee_payments.reduce((sum,p)=>sum+Number(p.amount_cents),0):0;
export const outstanding=c=>c.voided?0:Math.max(0,Number(c.total_cents)-amountPaid(c));
export const feeStatus=c=>c.voided?"voided":outstanding(c)===0?"paid":amountPaid(c)>0?"partial":"pending";
export function validIban(value){const s=String(value||"").replace(/\s/g,"").toUpperCase();if(!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(s))return false;let r=0;for(const c of s.slice(4)+s.slice(0,4)){const v=/[A-Z]/.test(c)?String(c.charCodeAt(0)-55):c;for(const digit of v)r=(r*10+Number(digit))%97;}return r===1;}
export function feeTotals(charges){return charges.filter(c=>!c.voided).reduce((a,c)=>({total:a.total+Number(c.total_cents),paid:a.paid+amountPaid(c),due:a.due+outstanding(c)}),{total:0,paid:0,due:0});}
export const discountPreview=(base,fixedCents)=>Math.min(base,fixedCents);
