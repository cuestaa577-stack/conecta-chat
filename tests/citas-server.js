const fs=require('fs');
const s=fs.readFileSync('server/server.js','utf8');
function extraer(nombre){
  const i=s.indexOf('function '+nombre+'(');
  if(i<0) throw new Error('no '+nombre);
  let d=0,j=i;
  for(;j<s.length;j++){const c=s[j];if(c==='{')d++;else if(c==='}'){d--;if(d===0){j++;break}}}
  return s.slice(i,j);
}
let TRAMITES={};
const tramitesDb=()=>TRAMITES;
eval(extraer('diasDeCitaDelMes'));
eval(extraer('revisarCitaPermitida'));
const y=2027,m=0;
const dias=diasDeCitaDelMes(y,m);
console.log('dias enero 2027:',dias);
console.log('dia permitido:',JSON.stringify(revisarCitaPermitida('u1',dias[0])));
console.log('dia cerrado:',JSON.stringify(revisarCitaPermitida('u1','2027-01-20')));
TRAMITES={t1:{userId:'u1',cita:{fecha:dias[0],estado:'pendiente'}}};
console.log('segunda cita mismo mes:',JSON.stringify(revisarCitaPermitida('u1',dias[1])));
console.log('otro usuario mismo dia:',JSON.stringify(revisarCitaPermitida('u2',dias[1])));
TRAMITES={t1:{userId:'u1',cita:{fecha:dias[0],estado:'cancelada'}}};
console.log('cita cancelada no bloquea:',JSON.stringify(revisarCitaPermitida('u1',dias[1])));
