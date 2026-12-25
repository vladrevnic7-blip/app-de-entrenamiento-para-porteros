// Servidor local, almacenamiento simulado y recorrido básico. Las demás pruebas lo usan. PORT elige el puerto
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),S=path.join(__dirname,'capturas')+path.sep;
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0])==='/'?'index.html':q.url.split('?')[0]);fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':{'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.webp':'image/webp'}[path.extname(f)]});r.end(b)})}).listen(+process.env.PORT||8123);
const mock=()=>{const D=JSON.parse(localStorage.db||'{}'),subs=[];const fire=()=>{localStorage.db=JSON.stringify(D);subs.forEach(s=>s())};
 const snap=(id,d)=>({id,exists:!!d,data:()=>Object.freeze(JSON.parse(JSON.stringify(d))),metadata:{fromCache:false}});
 const db={doc:p=>{if(p.split('/').length%2)throw new TypeError('doc '+p);return{set:async d=>{D[p]=d;fire()},delete:async()=>{delete D[p];fire()}}},collection:p=>{if(!(p.split('/').length%2))throw new TypeError('col '+p);return{onSnapshot:f=>{const g=()=>f({docs:Object.keys(D).filter(k=>k.startsWith(p+'/')).map(k=>snap(k.split('/').pop(),D[k])),metadata:{fromCache:false}});subs.push(g);setTimeout(g,30);return()=>{}}}}};
 window.claude={use:async n=>({db,user:{id:async()=>'u1'},downloads:{save:async x=>{window.saved=x}},assets:{upload:async b=>({id:'as1',url:'/_blob/as1',contentType:b.type})}})[n]||null}};
module.exports={srv,mock,S,chromium};
if(require.main===module)(async()=>{
 const b=await chromium.launch();const errs=[];
 const mk=async(o)=>{const c=await b.newContext(o);await c.addInitScript(mock);const p=await c.newPage();p.on('pageerror',e=>errs.push(e.stack));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));await p.goto('http://localhost:'+(process.env.PORT||8123)+'/');await p.waitForTimeout(900);return p};
 for(const [n,o] of [['d',{viewport:{width:1280,height:860}}],['m',{viewport:{width:390,height:844},colorScheme:'dark'}]]){
  const p=await mk(o);await p.screenshot({path:S+n+'-0start.png'});
  await p.click('[data-a=demo]');await p.waitForTimeout(300);
  for(const h of ['inicio','porteros','portero-k1','sesiones','cargas','evaluacion','equipos']){await p.evaluate(h=>location.hash=h,h);await p.waitForTimeout(250);
   const w=await p.evaluate(()=>{const m=document.getElementById('main');return [m.scrollWidth-m.clientWidth,m.scrollHeight]});if(w[0]>0)errs.push(n+' '+h+' overflow '+w);
   await p.setViewportSize({width:o.viewport.width,height:Math.min(2600,w[1]+120)});await p.waitForTimeout(150);await p.screenshot({path:S+n+'-'+h+'.png'});await p.setViewportSize(o.viewport)}
 }
 console.log(errs.join('\n')||'sin errores');await b.close();srv.close()})();
