import {api} from "./supabase-public.js";
export const normalize=s=>String(s??"").normalize("NFD").replace(/\p{Diacritic}/gu,"").toLocaleLowerCase().trim();
export const matches=(query,...values)=>normalize(query).split(/\s+/).every(word=>normalize(values.join(" ")).includes(word));
export async function allPages(path,{token,fetcher=api}={}){
 const base=new URL(path,"https://local.invalid");base.searchParams.delete("limit");base.searchParams.delete("offset");
 if(!base.searchParams.has("order"))throw Error("Stable ordering required");
 const rows=[],size=200;
 for(let offset=0;;offset+=size){base.searchParams.set("limit",size);base.searchParams.set("offset",offset);const page=await fetcher(base.pathname+base.search,{token});if(!Array.isArray(page))throw Error("Invalid page");rows.push(...page);if(page.length<size)return rows;}
}
export function pageSlice(rows,state){const total=rows.length,pages=Math.max(1,Math.ceil(total/state.size));state.page=Math.max(1,Math.min(pages,state.page));const start=(state.page-1)*state.size;return {items:rows.slice(start,start+state.size),start,total,pages};}
export const pageState=()=>({page:1,size:25});
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
export function paged(root,rows,state,make,redraw,empty="Aucun résultat."){
 const {items,start,total,pages}=pageSlice(rows,state);
 root.replaceChildren();if(!total){root.append(el("p",empty,"admin-empty"));return;}
 const list=el("div",undefined,"admin-record-list");for(const item of items)list.append(make(item));root.append(list);
 const bar=el("div",undefined,"admin-pagination");const caption=el("span",(start+1)+"–"+(start+items.length)+" sur "+total+" · Page "+state.page+"/"+pages);
 const label=el("label","Par page "),select=el("select");select.setAttribute("aria-label","Résultats par page");
 for(const n of [10,25,50,100]){const opt=el("option",String(n));opt.value=n;select.append(opt);}select.value=state.size;
 select.onchange=()=>{state.size=Number(select.value);state.page=1;redraw();};label.append(select);
 const prev=el("button","← Précédent","button secondary"),next=el("button","Suivant →","button secondary");prev.type=next.type="button";prev.disabled=state.page===1;next.disabled=state.page===pages;prev.onclick=()=>{state.page--;redraw();};next.onclick=()=>{state.page++;redraw();};bar.append(caption,label,prev,next);root.append(bar);
}
export function record(cells,card,group){
 const wrap=el("details",undefined,"admin-record");wrap.name=group;
 const summary=el("summary",undefined,"admin-record-summary");summary.style.setProperty("--cols",String(cells.length-1));
 for(let i=0;i<cells.length;i++){const [label,value,extra]=cells[i],cell=el("span",undefined,"admin-record-cell"+(i===0?" primary":""));cell.append(el("small",label),el("span",value??"—",extra||""));summary.append(cell);}
 const arrow=el("span","›","admin-record-arrow");arrow.setAttribute("aria-hidden","true");summary.append(arrow);card.classList.add("admin-record-body");wrap.append(summary,card);return wrap;
}
