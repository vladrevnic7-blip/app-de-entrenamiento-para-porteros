const {srv,mock,S,chromium}=require('./base.js');
(async()=>{const b=await chromium.launch(),errs=[];const c=await b.newContext({viewport:{width:740,height:900}});await c.addInitScript(mock);const p=await c.newPage();p.on('pageerror',e=>errs.push(e.stack));
await p.goto('http://localhost:'+(process.env.PORT||8123)+'/#equipos');await p.waitForTimeout(600);await p.click('.head [data-a=new-team]');
await p.click('[data-a=ftype][data-v="Fútbol 7"]');await p.click('[data-a=fcat][data-v="Benjamín"]');await p.click('#o-comp button:has-text("Primera Benjamín")');
await p.click('[data-a=fother]');await p.fill('#f-comp-name','División de Honor Juvenil');await p.fill('#f-group-name','Grupo 5');await p.fill('#f-name','Juvenil A');await p.screenshot({path:S+'t-team.png',fullPage:false});await p.click('[data-a=save]');await p.waitForTimeout(200);console.log((await p.locator('#view').innerText()).replace(/\n+/g,' | '),'||',await p.locator('h1').innerText());
await p.click('[data-a=edit-team]');console.log('edita:',await p.inputValue('#f-comp-name'));
await p.evaluate(()=>{location.hash='#inicio'});await p.waitForTimeout(100);await p.click('[data-a=demo]');await p.waitForTimeout(200);await p.screenshot({path:S+'t-home.png'});
for(const h of ['porteros','portero-k2','sesiones','cargas','evaluacion','equipos'])for(const w of [360,740]){await p.setViewportSize({width:w,height:800});await p.evaluate(h=>location.hash=h,h);await p.waitForTimeout(120);const o=await p.evaluate(()=>{const m=document.getElementById('main');return m.scrollWidth-m.clientWidth});if(o>0)errs.push(h+w+' overflow '+o)}
await p.setViewportSize({width:740,height:900});await p.evaluate(()=>location.hash='cargas');await p.waitForTimeout(150);await p.screenshot({path:S+'t-cargas.png'});
console.log('ERR',errs.join('\n')||'ninguno');await b.close();srv.close()})();
