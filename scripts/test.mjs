import assert from "node:assert/strict";
import {test} from "node:test";
import {readFile} from "node:fs/promises";
import {copy,languages,founders,club} from "../src/content.mjs";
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
  assert.ok(!text.includes("undefined"));
});
test("All translations have matching keys",()=>{
  const keys=Object.keys(copy.fr).sort();
  for(const c of Object.values(copy)){assert.deepEqual(Object.keys(c).sort(),keys);assert.equal(c.groups.length,3);assert.equal(c.bios.length,3);assert.equal(c.ranks.length,3);assert.equal(c.highlights.length,3);assert.ok(c.highlights.every(items=>items.length>=3));assert.equal(c.values.length,3);}
});
test("Assets exist",async()=>{for(const p of ["style.css","site.js","sando-logo.webp","serge-rollinger.webp","carole-hoffmann.webp","luca-tomasi.webp"])assert.ok((await readFile(new URL("../dist/assets/"+p,import.meta.url))).length>0);});
