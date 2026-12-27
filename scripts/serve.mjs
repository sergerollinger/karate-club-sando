import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
await import("./build.mjs");
const root=fileURLToPath(new URL("../dist/",import.meta.url));
const types={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".webp":"image/webp"};
const port=Number(process.env.PORT||3000);
createServer(async(req,res)=>{
  try{
    let p=resolve(root,"."+decodeURIComponent(new URL(req.url,"http://localhost").pathname));
    if(p!==root.slice(0,-1)&&!p.startsWith(root))throw Error("path");
    if((await stat(p)).isDirectory())p=resolve(p,"index.html");
    res.writeHead(200,{"Content-Type":types[extname(p)]||"application/octet-stream"});
    res.end(await readFile(p));
  }catch{res.writeHead(404);res.end("Not found");}
}).listen(port,"127.0.0.1",()=>console.log("http://127.0.0.1:"+port));
