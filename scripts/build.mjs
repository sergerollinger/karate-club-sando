import { mkdir, readFile, writeFile, copyFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { club, languages, founders, copy } from "../src/content.mjs";
import { marketing } from "../src/marketing.mjs";
import { registration } from "../src/registration.mjs";
const out = new URL("../dist/", import.meta.url);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ids = ["club","training","founders","contact"];
const kanji = ["改善","絆","匠"];
const trainingImages = ["training-children.webp","training-teenagers.webp","training-adults.webp"];
const portraits = ["serge-rollinger.webp","carole-hoffmann.webp","luca-tomasi.webp"];
const logo = '<img src="/assets/sando-logo.webp" width="800" height="800" alt="Karate Club Sandō – Kaizen, Kizuna, Takumi">';
function render(lang){
  const t = copy[lang], m = marketing[lang], r=registration[lang], e = esc;
  const nav = t.nav.map((n,i)=>'<a href="#'+ids[i]+'">'+e(n)+'</a>').join("");
  const langs = Object.entries(languages).map(([code,l])=>'<a href="'+l.path+'" lang="'+code+'" hreflang="'+code+'" aria-label="'+e(l.name)+'"'+(code===lang?' aria-current="page"':'')+'>'+l.label+'</a>').join("");
  const values = t.values.map((v,i)=>'<article class="value"><span class="kanji" lang="ja" aria-hidden="true">'+kanji[i]+'</span><div><h3>'+e(v[0])+'</h3><strong>'+e(v[1])+'</strong><p>'+e(v[2])+'</p></div></article>').join("");
  const groups = t.groups.map((g,i)=>'<article class="card training-card"><img class="training-photo" src="/assets/'+trainingImages[i]+'" width="168" height="168" alt="" loading="lazy" decoding="async"><div class="age">'+e(g[0])+' <small>'+e(t.age)+'</small></div><h3>'+e(g[1])+'</h3><p>'+e(m.groupText[i])+'</p><ul class="group-focus">'+m.groupFocus[i].map(item=>'<li>'+e(item)+'</li>').join("")+'</ul></article>').join("");
  const methods = m.method.map(item=>'<article class="method-card"><h3>'+e(item[0])+'</h3><strong>'+e(item[1])+'</strong><p>'+e(item[2])+'</p></article>').join("");
  const faq = m.faq.map(([q,a])=>'<details class="faq-item"><summary>'+e(q)+'</summary><p>'+e(a)+'</p></details>').join("");
  const team = founders.map((f,i)=>'<article class="card founder"><img class="founder-portrait" src="/assets/'+portraits[i]+'" width="94" height="150" loading="lazy" decoding="async" alt=""><h3>'+e(f)+'</h3><span class="role">'+e(t.roles[i])+'</span><span class="founder-rank">'+e(t.ranks[i])+'</span><p class="founder-bio">'+e(t.bios[i])+'</p><ul class="founder-highlights">'+t.highlights[i].map(item=>'<li>'+e(item)+'</li>').join("")+'</ul></article>').join("");
  return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#ffffff"><meta name="description" content="${e(t.description)}"><title>${e(club.name)} | ${e(t.footer)}</title><link rel="icon" type="image/webp" href="/assets/sando-logo.webp"><link rel="stylesheet" href="/assets/style.css">${Object.entries(languages).map(([code,l])=>'<link rel="alternate" hreflang="'+code+'" href="'+l.path+'">').join("")}</head>
<body><a class="skip" href="#main">${e(t.skip)}</a>
<header class="header"><div class="wrap header-inner"><a class="brand" href="${languages[lang].path}">${logo}<span><strong>${e(club.name)}</strong><small>KAIZEN · KIZUNA · TAKUMI</small></span></a><nav class="nav" aria-label="${e(t.menu)}">${nav}</nav><nav class="languages" aria-label="Languages">${langs}</nav><details class="mobile-nav"><summary>${e(t.menu)} ☰</summary><nav aria-label="${e(t.menu)}">${nav}</nav></details></div></header>
<main id="main">
<section class="hero wrap"><div><p class="eyebrow">${e(club.name)}</p><h1>${e(t.hero[0])}<span>${e(t.hero[1])}</span></h1><p class="lead">${e(t.intro)}</p><div class="actions"><a class="button" href="#request">${e(m.trial)} <span aria-hidden="true">→</span></a><a class="button secondary" href="#training">${e(t.cta)}</a></div><p class="note">${e(t.heroNote)}</p></div><div class="hero-visual">${logo.replace("<img","<img class=\"hero-logo\" fetchpriority=\"high\"")}</div></section>
<section class="section values" id="club"><div class="wrap"><h2>${e(t.philosophy)}</h2><div class="grid">${values}</div></div></section>
<section class="wrap section" id="training"><h2>${e(t.training)}</h2><p class="intro">${e(t.trainingIntro)}</p><div class="grid">${groups}</div><p class="photo-note">${e(m.photoNote)}</p><div class="schedule-panel" id="schedule"><h3>${e(m.scheduleTitle)}</h3><p>${e(m.scheduleIntro)}</p><div class="schedule-table"><table><thead><tr>${m.scheduleHeaders.map(h=>'<th scope="col">'+e(h)+'</th>').join("")}</tr></thead><tbody><tr data-session="children"><th scope="row">${e(m.children)}</th><td>${e(m.childrenFormat)}</td><td>${e(m.tbc)}</td></tr><tr data-session="mixed"><th scope="row">${e(m.mixed)}</th><td>${e(m.mixedFormat)}</td><td>${e(m.tbc)}</td></tr></tbody></table></div><p class="coach-note">${e(m.coaches)}</p><p class="schedule-pending">${e(t.pending)}</p><a class="button" href="#request">${e(m.trial)} →</a></div></section>
<section class="section method"><div class="wrap"><h2>${e(m.methodTitle)}</h2><p class="intro">${e(m.methodIntro)}</p><div class="grid">${methods}</div><p class="progress-note">${e(m.progress)}</p></div></section>
<section class="section team" id="founders"><div class="wrap"><h2>${e(t.team)}</h2><p class="intro">${e(t.teamIntro)}</p><div class="grid">${team}</div></div></section>
<section class="section wrap faq" id="faq"><h2>${e(m.faqTitle)}</h2><div class="faq-list">${faq}</div></section>
<section class="section request-section" id="request"><div class="wrap request-layout"><div><h2>${e(r.heading)}</h2><p class="intro">${e(r.intro)}</p><a class="phone-link" href="tel:${club.tel}">${e(m.trialCall)} · ${e(club.phone)}</a></div><div class="request-box"><p id="request-status" role="status" aria-live="polite">${e(r.checking)}</p><noscript><p>${e(r.closed)}</p></noscript><form id="request-form" method="post" data-closed="${e(r.closed)}" data-failure="${e(r.failure)}" data-missing="${e(r.missing)}" data-sent="${e(r.sent)}" data-sending="${e(r.sending)}"><fieldset disabled><div class="form-grid"><label>${e(r.kind)}<select name="kind" required><option value="trial">${e(r.trial)}</option><option value="membership">${e(r.membership)}</option></select></label><label>${e(r.age)}<select name="age_group" required>${t.groups.map((g,i)=>'<option value="'+["4-12","13-17","18+"][i]+'">'+e(g[1])+' · '+e(g[0])+'</option>').join("")}</select></label><label class="full">${e(r.name)}<input name="contact_name" required autocomplete="name" minlength="2" maxlength="100"></label><label>${e(r.email)}<input type="email" name="email" maxlength="254" autocomplete="email"></label><label>${e(r.phone)}<input type="tel" name="phone" maxlength="40" autocomplete="tel"></label></div><p class="form-hint">${e(r.contactHelp)}</p><div class="bot-trap" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div><label class="check-label"><input type="checkbox" name="adult_contact" required><span>${e(r.adult)}</span></label><label class="check-label"><input type="checkbox" name="contact_consent" required><span>${e(r.consent)}</span></label><p class="form-hint">${e(r.privacy)}</p><button class="button" type="submit">${e(r.send)}</button></fieldset></form></div></div></section>
<section class="section contact" id="contact"><div class="wrap"><div><h2>${e(t.contact)}</h2><p class="intro">${e(m.trialNote)}</p></div><div><a class="button" href="tel:${club.tel}">${e(m.trialCall)} ↗</a><a class="phone" href="tel:${club.tel}">${e(club.phone)}</a></div></div></section>
</main><footer class="footer"><div class="wrap"><strong>${e(club.name)}</strong><span>KAIZEN · KIZUNA · TAKUMI</span><span>${e(t.footer)} · ${e(club.domain)} · <a href="/admin/">${e(r.admin)}</a></span></div></footer><script src="/assets/site.js" defer></script><script type="module" src="/assets/request.js"></script></body></html>`;
}
await rm(out,{recursive:true,force:true});
await mkdir(new URL("assets/",out),{recursive:true});
for(const asset of ["sando-logo.webp",...portraits,...trainingImages]) await copyFile(new URL("../assets/"+asset,import.meta.url),new URL("assets/"+asset,out));
await copyFile(new URL("../src/style.css",import.meta.url),new URL("assets/style.css",out));
await copyFile(new URL("../src/site.js",import.meta.url),new URL("assets/site.js",out));
for(const asset of ["request.js","admin.js","supabase-public.js"]) await copyFile(new URL("../src/"+asset,import.meta.url),new URL("assets/"+asset,out));
await mkdir(new URL("admin/",out),{recursive:true});
await copyFile(new URL("../src/admin.html",import.meta.url),new URL("admin/index.html",out));
for(const [lang,l] of Object.entries(languages)){
  const dir=new URL("."+l.path,out);await mkdir(dir,{recursive:true});await writeFile(new URL("index.html",dir),render(lang));
}
console.log("Built 4 localized pages in dist/");
