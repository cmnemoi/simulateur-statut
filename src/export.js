import {RESCRIT,buildReport,runSimulation} from './app.js'

// ===== Présentation partagée : formats de nombres, sans règle métier
const sp=s=>s.replace(/[  ]/g,' ');
function eur(v){return sp(Math.round(v).toLocaleString('fr-FR'))+' €'}
function k(v){return sp(Math.round(v/1000).toLocaleString('fr-FR'))+' k€'}
function pct(v){return sp((v*100).toLocaleString('fr-FR',{maximumFractionDigits:2}))+' %'}
function fmtValue(kind,v){
 switch(kind){case 'eur':return eur(v);case 'eurYear':return eur(v)+'/an';case 'eurMonth':return eur(v)+'/mois';case 'eurDay':return eur(v)+' HT/jour';
  case 'text':return v;case 'costShare':return `${k(v.cost)}, tu gardes ${Math.round(v.keep*100)} %`;case 'pension':return `${eur(v.monthly)}/mois dès ${v.claimAge} ans`;case 'age':return Math.round(v)+' ans';case 'quarters':return Math.round(v)+' trimestres';case 'm2':return Math.round(v)+' m²';case 'eurM2Month':return sp(v.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}))+' €/m²/mois';case 'eurOut':return '– '+eur(v);case 'eurResult':return '= '+eur(v);case 'exitGains':return `${pct(v.pea)} des gains (PEA), ${pct(v.cto)} (CTO)`;case 'exitAll':return `${pct(v)} des retraits`;case 'eurPair':return v.map(eur).join(' / ');case 'ratio':return pct(v);case 'ratioYear':return pct(v)+'/an';case 'days':return Math.round(v)+' jours';default:return String(v)}}

// ===== Adaptateurs de sortie : prennent le DTO, le mettent en forme, rien d'autre
const jsonExporter={ext:'json',async render(dto){return JSON.stringify(dto,null,2)}};

const PDF_COLORS={micro:'#257de0',microPortage:'#7d8a1f',eurlRem:'#f47230',eurlCto:'#9a6b3c',sasuDiv:'#00b894',sasuAll:'#f2a600',sasuCto:'#ee7fac',sasuCapi:'#008a17',sasuHold:'#6a4ce2',eurlHold:'#ec4647',portage:'#5f6b69'};
// jsPDF pèse lourd : il n'est chargé qu'au premier export PDF
const loadJsPdf=()=>import('jspdf').catch(()=>{throw new Error('jspdf')});
const pdfExporter={ext:'pdf',async render(dto,{annex=[],lib}={}){
 const {jsPDF}=lib||await loadJsPdf();
 const doc=new jsPDF({unit:'mm',format:'a4'}),W=210,M=16,CW=W-2*M,BOTTOM=280;
 const ink=[18,26,28],mute=[95,107,105],line=[220,226,224];
 let y=M;
 const pdfSafe=s=>sp(String(s)).replace(/≈\s?/g,'~').replace(/≤/g,'<=').replace(/≥/g,'>=').replace(/→/g,'->').replace(/\u2212/g,'-').replace(/[\u{1F000}-\u{1FFFF}\uFE0F]/gu,'').trim();
 const t=(s,x,yy,o={})=>doc.text(pdfSafe(s),x,yy,o);
 const font=(sz,bold,c=ink)=>{doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(sz);doc.setTextColor(...c)};
 const need=h=>{if(y+h>BOTTOM){doc.addPage();y=M}};
 const rule=()=>{doc.setDrawColor(...line);doc.setLineWidth(0.2);doc.line(M,y,W-M,y)};
 const wrap=(s,w)=>doc.splitTextToSize(pdfSafe(s),w);
 const h2=(s,keep=14)=>{need(keep);y+=3;font(13,true);t(s,M,y);y+=6};
 const date=new Date(dto.generatedAt).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'});
 const basis=dto.money.basis==='constant-2026'?'euros de 2026':'euros courants';

 // En-tête
 font(19,true);t('Micro, EURL ou SASU : simulation FIRE',M,y+4);y+=11;
 font(10,false,mute);
 wrap(`${date} · ${dto.scenario.title} · ${dto.exit.label} · Net à ${dto.horizon.endAge} ans en ${basis}, inflation ${pct(dto.money.inflation)} par an`,CW).forEach(l=>{t(l,M,y);y+=4.6});
 y+=3;
 const kv=[['Chiffre d\'affaires',eur(dto.summary.revenue)+' par an'],['Pour vivre',eur(dto.summary.living)+' par an'],['Dépenses pro et assurances',eur(dto.summary.proExpenses)+' par an'],['Pour couvrir ta retraite',k(dto.summary.retirementTarget)+` à ${dto.horizon.stopAge} ans`]];
 const cw=CW/kv.length;kv.forEach(([a,b],i)=>{font(8.5,false,mute);t(a,M+i*cw,y);font(11,true);t(b,M+i*cw,y+5)});y+=11;

 // Graphique
 h2('Patrimoine net si tu sortais tout à cet âge');
 const gx=M+16,gw=CW-18,gy=y+2,gh=30,ages=dto.series.ages,vals=Object.values(dto.series.net).flat();
 const mx=Math.max(1,...vals)*1.05,st=Math.pow(10,Math.floor(Math.log10(mx/4))),step=[1,2,2.5,5,10].map(m=>m*st).find(s=>mx/s<=5);
 const X=i=>gx+(i/ages.length)*gw,Y=v=>gy+gh-(v/mx)*gh;
 font(7.5,false,mute);doc.setDrawColor(...line);doc.setLineWidth(0.15);
 for(let v=0;v<=mx;v+=step){doc.line(gx,Y(v),gx+gw,Y(v));t(k(v),gx-2,Y(v)+1,{align:'right'})}
 const every=ages.length>40?10:ages.length>15?5:2;
 for(let i=0;i<=ages.length;i+=every)t((dto.horizon.startAge+i)+' ans',X(i),gy+gh+4.5,{align:'center'});
 const xs=X(dto.horizon.yearsWorked);doc.setLineDashPattern([0.8,1],0);doc.setDrawColor(...mute);doc.line(xs,gy,xs,gy+gh);doc.setLineDashPattern([],0);
 t(`arrêt à ${dto.horizon.stopAge} ans`,xs+(xs>gx+gw-30?-1.5:1.5),gy+3,{align:xs>gx+gw-30?'right':'left'});
 [...dto.ranking].reverse().forEach(r=>{const d=dto.series.net[r.key];doc.setDrawColor(PDF_COLORS[r.key]||'#888888');doc.setLineWidth(r.rank===1?0.7:0.45);
  doc.lines(d.map((v,i)=>[X(i+1)-(i?X(i):X(0)),Y(v)-(i?Y(d[i-1]):Y(0))]),X(0),Y(0))});
 y=gy+gh+9;
 font(8,false);let lx=M;dto.ranking.forEach(r=>{const w=doc.getTextWidth(r.name)+7;if(lx+w>W-M){lx=M;y+=4.5}doc.setFillColor(PDF_COLORS[r.key]||'#888888');doc.rect(lx,y-2.2,3,2.2,'F');font(8,false,mute);t(r.name,lx+4,y);lx+=w});
 y+=6;

 // Classement
 h2(`Classement à ${dto.horizon.endAge} ans`);
 const cx=[M,M+10,M+CW-70,M+CW-36,M+CW];
 font(8.5,false,mute);t('#',cx[0],y);t('Stratégie',cx[1],y);t('Investi par an',cx[3]-4,y,{align:'right'});t('Net final',cx[4]-22,y,{align:'right'});t('Écart',cx[4],y,{align:'right'});y+=2;rule();y+=5;
 dto.ranking.forEach(r=>{
  const dw=cx[2]-cx[1]+4,desc=wrap(r.deficit?'Ton salaire dépasse ce que ce statut rapporte':r.description,dw).map(text=>({text,c:r.deficit?[17,19,24]:mute}))
   .concat(r.risk?wrap(r.risk+' : demande avant de te lancer',dw).map(text=>({text,c:ink,b:true})).concat([{text:'Rescrit social (URSSAF)',c:[30,90,160],b:true,url:RESCRIT.urssaf},{text:'Rescrit fiscal (impôts)',c:[30,90,160],b:true,url:RESCRIT.dgfip}]):[])
   .concat(r.coversRetirement?[{text:'Couvre ta retraite',c:[29,59,191],b:true}]:[]);need(7+desc.length*3.4);
  doc.setFillColor(PDF_COLORS[r.key]||'#888888');doc.circle(cx[0]+1.5,y-1.2,1.4,'F');
  font(10,true);t(r.rank,cx[0]+7.2,y,{align:'right'});t(r.name,cx[1],y);
  font(10,false);t(eur(r.investedPerYear),cx[3]-4,y,{align:'right'});font(10,true);t(k(r.finalNet),cx[4]-22,y,{align:'right'});
  font(9,false,mute);t(r.rank===1?'en tête':k(r.gapToLeader),cx[4],y,{align:'right'});
  font(8.5,false,r.deficit?[17,19,24]:mute);desc.forEach((l,i)=>{font(8.5,!!l.b,l.c);l.url?doc.textWithLink(pdfSafe(l.text),cx[1],y+3.6+i*3.4,{url:l.url}):t(l.text,cx[1],y+3.6+i*3.4)});
  y+=3.6+(desc.length-1)*3.4+1.6;rule();y+=4});

 // Détail
 doc.addPage();y=M;h2('Détail par stratégie, première année');
 dto.ranking.forEach(r=>{
  const key=r.details.filter(d=>d.group==='key'),fl=r.details.filter(d=>d.group==='flow'||d.group==='sub'||d.group==='hold');
  need(16+fl.length*4.3);
  font(10.5,true);t(`${r.rank}. ${r.name}`,M,y);y+=5.5;
  const kw=(CW-3)/key.length;let kh=0;key.forEach((d,i)=>{font(7.5,false,mute);t(d.label,M+3+i*kw,y);font(9,true,d.tone==='best'?[29,59,191]:d.tone==='worst'?[17,19,24]:ink);const ls=wrap(fmtValue(d.kind,d.value),kw-3);ls.forEach((l,j)=>t(l,M+3+i*kw,y+4.2+j*3.8));kh=Math.max(kh,ls.length)});y+=5.7+kh*3.8;
  const half=M+CW/2;font(7.5,false,mute);t('Où va ton chiffre d\'affaires',M+3,y);y+=4;
  fl.forEach(d=>{const last=d.kind==='eurResult',sb=d.group==='sub';font(sb?7.8:8.5,last,last?ink:mute);t(d.label,M+(sb?8:3),y);font(8.5,last||!!d.tone,d.tone==='best'?[29,59,191]:d.tone==='worst'?[17,19,24]:ink);t(fmtValue(d.kind,d.value),half+20,y,{align:'right'});y+=4.3});
  y+=2;rule();y+=5});

 // Paramètres
 const block=(title,rows)=>{h2(title,30);rows.forEach(([a,b])=>{need(5);font(9,false,mute);t(a,M,y);font(9,false);t(b,W-M,y,{align:'right'});y+=4.6})};
 block('Tes paramètres',dto.inputs.map(i=>[i.label,fmtValue(i.kind,i.value)]).concat([['Travail',`de ${dto.horizon.startAge} à ${dto.horizon.stopAge} ans`],['Âge',`${dto.horizon.startAge} ans`],['Arrêt',`${dto.horizon.stopAge} ans`],['Bilan',dto.horizon.yearsAfterStop?`${dto.horizon.yearsAfterStop} ans après l'arrêt`:'à l\'arrêt'],['Sortie en FIRE',dto.exit.label]]));
 block('Réglages avancés',dto.settings.map(s=>[s.label,fmtValue(s.kind,s.value)]).concat(dto.options.map(o=>[o.label,o.enabled?'oui':'non'])));

 // Annexe : hypothèses, limites et sources
 if(annex.length){doc.addPage();y=M;font(15,true);t('Annexe : hypothèses, limites et sources',M,y+3);y+=11;
  annex.forEach(b=>{
   if(b.type==='h'){need(16);y+=2;font(11,true);t(b.text,M,y);y+=5.5}
   else if(b.type==='p'){const ls=wrap(b.text,CW);font(9,false);ls.forEach(l=>{need(4.5);font(9,false);t(l,M,y);y+=4.2});y+=2.5}
   else if(b.type==='table'){const n=b.rows[0].length,first=n>2?CW*0.4:CW*0.6,cw2=(CW-first)/(n-1);
    b.rows.forEach((r,i)=>{const cells=r.map((c,j)=>wrap(c,(j?cw2:first)-3)),h=Math.max(...cells.map(c=>c.length))*3.8+1.5;need(h+2);
     cells.forEach((c,j)=>{font(8.5,i===0,i===0?mute:ink);c.forEach((l,k)=>t(l,j?M+first+(j-1)*cw2:M,y+k*3.8))});y+=h;doc.setDrawColor(...line);doc.setLineWidth(0.15);doc.line(M,y-2.2,W-M,y-2.2);y+=1.2});y+=3}
   else if(b.type==='links'){b.items.forEach(l=>{need(8.5);font(9,false,[30,90,160]);doc.textWithLink(pdfSafe(l.text),M,y,{url:l.url});y+=3.6;font(7.5,false,mute);wrap(l.url,CW).forEach(u=>{t(u,M,y);y+=3.3});y+=1.4});y+=2}
  })}

 const n=doc.getNumberOfPages();
 for(let p=1;p<=n;p++){doc.setPage(p);font(7.5,false,mute);t('Pas un conseil juridique ou comptable. Refais les calculs et fais-toi accompagner par un expert-comptable.',M,290);t(`${p} / ${n}`,W-M,290,{align:'right'})}
 return doc.output('arraybuffer');
}};

// ===== Annexe du PDF : les notes de la page, lues en blocs (titre, paragraphe, tableau, liens)
function readAnnex(root){
 if(!root)return [];
 const txt=n=>n.textContent.replace(/\s+/g,' ').trim(),out=[];
 for(const el of root.children){const tag=el.tagName.toLowerCase();
  if(tag==='h3')out.push({type:'h',text:txt(el)});
  else if(tag==='ul'){const a=[...el.querySelectorAll('a')];if(a.length)out.push({type:'links',items:a.map(l=>({text:txt(l),url:l.href}))})}
  else if(tag==='table')out.push({type:'table',rows:[...el.querySelectorAll('tr')].map(tr=>[...tr.children].map(txt))});
  else if(tag==='p'){const a=[...el.querySelectorAll('a')],rest=txt(el).replace(/[·\s]/g,''),inLinks=a.map(txt).join('').replace(/[·\s]/g,'');
   if(a.length&&rest===inLinks)out.push({type:'links',items:a.map(l=>({text:txt(l),url:l.href}))});else out.push({type:'p',text:txt(el)})}}
 return out}

// ===== Adaptateur URSSAF : le moteur de mon-entreprise tourne dans un worker, fichier livré à côté du widget
const urssafRates={worker:null,failed:false,version:'',cache:new Map(),pending:new Map(),waiting:new Map(),seq:0,
 key(l){return [l.live,l.rem,l.liveSal,l.ca,l.caLow,l.pBase,l.qBase,l.need].map(v=>Math.round(v/50)).join(':')},
 get(l){return this.cache.get(this.key(l))},
 request(l){const k=this.key(l);
  if(this.cache.has(k))return Promise.resolve(this.cache.get(k));
  if(this.pending.has(k))return this.pending.get(k);
  if(this.failed)return Promise.reject(new Error('urssaf'));
  if(!this.worker){try{this.worker=new Worker(new URL('./urssaf-worker.js',import.meta.url))}catch(e){this.failed=true;return Promise.reject(e)}
   this.worker.onmessage=({data})=>{if(data.ready){this.version=data.version;return}const p=this.waiting.get(data.id);if(!p)return;this.waiting.delete(data.id);data.error?p.ko(new Error(data.error)):p.ok(data.rates)};
   this.worker.onerror=e=>{e.preventDefault&&e.preventDefault();this.failed=true;for(const p of this.waiting.values())p.ko(new Error('urssaf'));this.waiting.clear()}}
  const id=++this.seq;
  const pr=new Promise((ok,ko)=>this.waiting.set(id,{ok,ko})).then(v=>{this.cache.set(k,v);this.pending.delete(k);return v},e=>{this.pending.delete(k);throw e});
  this.pending.set(k,pr);this.worker.postMessage({id,...l});return pr}};

// ===== Port de sauvegarde : le capability downloads dans un artifact Claude, un téléchargement classique ailleurs
const MIME={pdf:'application/pdf',json:'application/json'};
const fileSaver={async save(filename,data){
 if(globalThis.claude){const ns=await globalThis.claude.use('downloads');return ns.save({filename,data})}
 const url=URL.createObjectURL(new Blob([data],{type:MIME[filename.split('.').pop()]})),a=document.createElement('a');
 a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)}};

// Cas d'usage 3 : exporter. Le DTO ne dépend pas du format.
async function exportSimulation(st,rates,exporter,saver,opts={},now=new Date()){
 const dto=buildReport(st,runSimulation(st,rates),now);
 const data=await exporter.render(dto,opts);
 return saver.save(`simulation-fire-${dto.generatedAt.slice(0,10)}.${exporter.ext}`,data);
}

export {eur,k,pct,fmtValue,jsonExporter,pdfExporter,readAnnex,urssafRates,fileSaver,exportSimulation};
