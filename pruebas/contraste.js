// Contraste de todas las paletas que pueden salir de los escudos
const T=require('../tema.js'),d=require('../rffm.json'),bad={},C=T.contrast;let n=0;
const pairs=[['ink','bg',7],['ink','s1',7],['ink','s2',7],['mute','bg',4.5],['mute','s1',4.5],['mute','s2',4.5],['lnk','bg',4.5],['lnk','s1',4.5],['lnk','s2',4.5],['onact','act',4.5],['act','s1',3],['act','s2',3],['hot','s1',3],['hotink','s2',4.5],['#fff','field',7],['#fff','field2',7],['#fff','rail',7],['#fff','ramp',4.5],['sec','field',3],['sec','rail',3],['hotink','hotbg',4.5],['ink','hotbg',4.5]];
const pal=d.crests.map(c=>c.filter(x=>x!==1)).concat([null,['#ffffff','#000000'],['#ffff00','#000000'],['#ffff00'],['#000000','#ffff00'],['#00ff00','#ff00ff'],['#0000ff','#ff0000']]);
for(let r=0;r<216;r++)pal.push([r%36*7%6*51,Math.floor(r/36)*51,Math.floor(r/6)%6*51].map(v=>v.toString(16).padStart(2,'0')).join('').replace(/^/,'#')).toString();
const P=pal.map(p=>typeof p==='string'?[p]:p);
for(const p of P){n++;const t=T.build(p);for(const [a,b,m] of pairs){const v=C(t[a]||'#ffffff',t[b]);if(v<m)(bad[a+'/'+b]??=[]).push([p&&p.slice(0,2).join(),v.toFixed(2)])}}
console.log(n,'paletas; fallos:',Object.entries(bad).map(([k,v])=>k+' '+v.length+' p.ej. '+v[0]).join(' | ')||'ninguno');
let rows=0,no=0;const miss={};for(const c of d.comps)for(const g of c.groups)for(const r of g.table||g.teams){rows++;if(r[1]<0){no++;miss[r[0].replace(/ '.*/,'')]=1}}console.log('filas',rows,'sin escudo',no,'clubes',Object.keys(miss).length,Object.keys(miss).slice(0,6).join(' / '));
const find=n=>{for(const c of d.comps)for(const g of c.groups)for(const r of g.table||g.teams)if(r[0].includes(n)&&r[1]>=0)return d.crests[r[1]].join(' ')};
for(const n of ['RAYO VALLECANO','REAL MADRID','ATLETICO DE MADRID','LEGANES','GETAFE C.F','ALCORCON','FUENLABRADA S','MOSTOLES U','CANILLAS','ALCOBENDAS C.F','MAJADAHONDA','ADARVE','PARLA','ARAVACA','CARABANCHEL'])console.log(n,'→',find(n));
