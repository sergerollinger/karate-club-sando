import {euro,feeNumber,amountPaid,outstanding,feeStatus,feeTotals} from "./finance-utils.js";
export const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
export const one=r=>Array.isArray(r)?r[0]:r;
export function metrics(charges,t,lang){const totals=feeTotals(charges),root=el("div",undefined,"finance-metrics");for(const [label,value] of [[t.total,totals.total],[t.received,totals.paid],[t.due,totals.due]]){const box=el("div",undefined,"finance-metric");box.append(el("small",label),el("strong",euro(value,lang)));root.append(box);}return root;}
export function bankBlock(bank,t){const b=el("div",undefined,"bank-transfer");if(bank?.iban&&bank?.payee){b.append(el("h3",t.bank),el("p",t.payee+" : "+bank.payee),el("p",t.iban+" : "+bank.iban),...(bank.bic?[el("p",t.bic+" : "+bank.bic)]:[]),el("p",t.paymentInstructions,"form-hint"));}else b.append(el("p",t.noBank,"form-hint"));return b;}
export function chargeCard(c,t,lang,bank,memberName){
 const card=el("article",undefined,"request-card fee-card");card.append(el("p",feeNumber(c.charge_number)+" · "+t[feeStatus(c)],"member-id"),el("h3",c.fee_name+(memberName?" · "+memberName:"")),el("p",t.period+" : "+c.period+(c.due_on?" · "+t.dueDate+" : "+c.due_on:"")));
 const dl=el("dl",undefined,"member-details");
 for(const [label,value] of [[t.base,euro(c.base_cents,lang)],[t.discount,euro(c.discount_cents,lang)],[t.total,euro(c.total_cents,lang)],[t.received,euro(amountPaid(c),lang)],[t.balance,euro(outstanding(c),lang)]])dl.append(el("dt",label),el("dd",value));
 card.append(dl);
 const hist=el("details");hist.append(el("summary",t.history));const items=el("ul",undefined,"grade-history");for(const p of [...(c.sando_fee_payments||[])].sort((a,b)=>a.paid_on.localeCompare(b.paid_on)))items.append(el("li",p.paid_on+" · "+t[p.reversal_of?"reversal":"transfer"]+" · "+euro(p.amount_cents,lang)));if(!items.children.length)items.append(el("li","—"));hist.append(items);card.append(hist);
 const print=el("button",t.print,"button secondary");print.type="button";print.addEventListener("click",()=>printStatement(c,t,lang,bank,memberName));card.append(print);return card;
}
function printStatement(c,t,lang,bank,memberName){
 document.querySelector("#finance-print")?.remove();const sheet=el("section",undefined,"finance-print");sheet.id="finance-print";sheet.append(el("h1","Karate Club Sandō"),el("h2",t.statement),el("p",memberName||""),el("p",feeNumber(c.charge_number)+" · "+t[feeStatus(c)]),el("p",c.fee_name+" · "+c.period+(c.due_on?" · "+t.dueDate+" : "+c.due_on:"")),metrics([c],t,lang),bankBlock(bank,t),el("p",t.notInvoice));document.body.append(sheet);
 const cleanup=()=>sheet.remove();window.addEventListener("afterprint",cleanup,{once:true});window.print();setTimeout(cleanup,60000);
}
