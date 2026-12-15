import {SCENARIOS,SETTINGS,DEFAULTS,RESCRIT,runSimulation} from '../app.js'
import {MICRO_MAX,payLevels} from '../model.js'
import {eur,k,pct,fmtValue,jsonExporter,pdfExporter,readAnnex,urssafRates,fileSaver,exportSimulation} from '../export.js'

// Branche l'interface sur une racine (ShadowRoot) qui contient déjà le gabarit.
export function mountSimulator(root){
  const SC=SCENARIOS,ADV=SETTINGS,DEF=DEFAULTS;
  const st={...DEF};try{Object.assign(st,JSON.parse(localStorage.getItem('fire-sim-pub-v3')||'{}'))}catch(e){}
  const $=id=>root.getElementById(id);
  const rng=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
  $('s-age').innerHTML=rng(18,60).map(n=>`<option value="${n}">${n} ans</option>`).join('');
  $('s-after').innerHTML=[[0,'à l\'arrêt'],[10,'10 ans après'],[20,'20 ans après'],[30,'30 ans après']].map(([v,l])=>`<option value="${v}">${l}</option>`).join('');
  $('s-don').innerHTML=[0,0.05,0.1,0.15,0.2].map(v=>`<option value="${v}">${Math.round(v*100)} %</option>`).join('');
  function fillStop(){const s=$('s-stop');s.innerHTML=rng(st.age+1,75).map(n=>`<option value="${n}">${n} ans</option>`).join('')}
  $('tabs').innerHTML=SC.map(s=>`<button role="tab" data-sc="${s.id}">${s.t}</button>`).join('');
  $('adv').innerHTML=ADV.map(a=>`<div class="f"><label for="a-${a[0]}">${a[1]}<output id="o-${a[0]}"></output></label><input type="range" id="a-${a[0]}" min="${a[2]}" max="${a[3]}" step="${a[4]}">${a[7]?`<small>${a[7]}</small>`:''}</div>`).join('');
  $('tgs').innerHTML=`<label class="tg"><input type="checkbox" id="t-countPension"><span>Compter la pension étatique dans le classement<small>Ta pension convertie en capital : ce qu'il faudrait placer pour la toucher jusqu'à ton espérance de vie. Désactivé par défaut : les règles auront changé d'ici là</small></span></label>
  <label class="tg"><input type="checkbox" id="t-donRed"><span>Dons avec reçu fiscal français<small>66 % de réduction d'impôt en perso, 60 % en société. Faux pour la plupart des associations étrangères</small></span></label>
  <label class="tg"><input type="checkbox" id="t-officeRefund"><span>Bureau remboursé en frais, sans sous-location<small>Locataire : la société te rembourse la part du loyer, non imposable pour toi. Pratique discutée : sinon, sous-location imposée en revenus fonciers</small></span></label>
  <button class="reset" id="reset">Revenir aux valeurs par défaut</button>`;
  const clamp=(k,v)=>{const lim={tjm:[100,3000],jours:[20,254],salaire:[500,20000],dCour:[0,5000],dSemi:[0,50000],dEquip:[0,50000],assur:[0,20000],cap0:[0,5000000]}[k];return lim?Math.min(lim[1],Math.max(lim[0],v)):v};
  root.querySelectorAll('[data-k]').forEach(el=>el.addEventListener(el.tagName==='INPUT'&&el.type!=='range'?'change':'input',()=>{
   const v=parseFloat(String(el.value).replace(/\s/g,'').replace(',','.'));if(!isNaN(v)){st[el.dataset.k]=clamp(el.dataset.k,v)}run()}));
  ADV.forEach(a=>$('a-'+a[0]).addEventListener('input',e=>{st[a[0]]=+e.target.value;run()}));
  ['donRed','countPension','officeRefund'].forEach(x=>$('t-'+x).addEventListener('change',e=>{st[x]=e.target.checked;run()}));
  $('reset').addEventListener('click',()=>{Object.assign(st,DEF);run()});
  $('tabs').addEventListener('click',e=>{const b=e.target.closest('button');if(b){st.sc=b.dataset.sc;prevRank={};cmp={A:null,B:null};run()}});
  root.querySelectorAll('.seg button[data-f]').forEach(b=>b.addEventListener('click',()=>{st.fire=b.dataset.f;run()}));
  root.querySelectorAll('#unit button').forEach(b=>b.addEventListener('click',()=>{st.unit=b.dataset.u;run()}));
  let prevRank={},R,shown=[],cmp={A:null,B:null};
  $('tbl').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.classList.contains('rowbtn')){e.preventDefault();e.target.click()}});
  root.addEventListener('click',e=>{const a=e.target.closest('a.jump');if(!a)return;const el=root.getElementById(a.getAttribute('href').slice(1));if(!el)return;e.preventDefault();const d=el.closest('details');if(d)d.open=true;el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})});
  $('tbl').addEventListener('click',e=>{if(e.target.closest('a'))return;const b=e.target.closest('.rowbtn');if(!b)return;const kk=b.parentElement.dataset.k,A=cmpPick().A;if(kk===A.k)return;cmp.B=kk;renderCmp();markSel();const c=$('cmpH');if(c.getBoundingClientRect().top>innerHeight)c.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})});
  $('cmpc').addEventListener('change',e=>{const s=e.target.closest('select');if(!s)return;cmp[s.dataset.c]=s.value;renderCmp();markSel()});
  function cmpPick(){const f=k=>shown.find(s=>s.k===k);const A=f(cmp.A)||shown[0];let B=f(cmp.B);if(!B||B===A)B=shown.find(s=>s!==A);return {A,B}}
  function markSel(){const {A,B}=cmpPick();root.querySelectorAll('#tbl .row').forEach(li=>{const on=li.dataset.k===B.k||li.dataset.k===A.k;li.classList.toggle('sel',on);li.querySelector('.rowbtn').setAttribute('aria-pressed',on)})}
  function renderCmp(){const {A,B}=cmpPick();if(!A||!B){$('cmp').innerHTML='';return}
   const L=s=>Object.fromEntries(s.lines.map(d=>[d.label,d])),la=L(A),lb=L(B);
   const opt=sel=>shown.map(s=>`<option value="${s.k}"${s===sel?' selected':''}>${s.n}</option>`).join('');
   const kept=s=>{const x=s.lines.find(d=>d.label==='Impôt de sortie'),inv=Math.max(0,s.inv);return x&&x.kind==='exitAll'?inv*(1-x.value):inv};
   const tone=(a,b,low)=>{if(Math.abs(a-b)<=Math.max(1,0.005*Math.max(Math.abs(a),Math.abs(b))))return['',''];const aw=low?a<b:a>b;return aw?['best','']:['','best']};
   const LOW={'Dépenses pro, assurances':1,'Comptable et frais':1,'Charges sociales':1,'Impôts':1},NOTONE={"Chiffre d'affaires":1,'Dons':1,'Pour vivre':1};
   let h=`<thead><tr><th scope="col"><span class="sr">Ligne</span></th><th scope="col">${A.n}</th><th scope="col">${B.n}</th></tr></thead><tbody>`;
   $('cmpc').innerHTML=`<label for="cmpA">Comparer</label><select id="cmpA" data-c="A">${opt(A)}</select><label for="cmpB">avec</label><select id="cmpB" data-c="B">${opt(B)}</select>`;
   const row=(lab,a,b,cls='')=>`<tr${cls?` class="${cls}"`:''}><th scope="row">${lab}</th>${a}${b}</tr>`;
   const hA=A.lines.filter(x=>x.group==='hold'),hB=B.lines.filter(x=>x.group==='hold'),anyH=hA.length||hB.length;
   for(const d of A.lines.filter(d=>d.group==='flow')){const e=lb[d.label];if(!e)continue;const res=d.kind==='eurResult';
    if(res&&anyH){const before=s=>{const h=s.lines.find(x=>x.group==='hold');return h?h.value:Math.max(0,s.inv)};
     h+=row('Reste après charges, impôts et dons',`<td>${eur(before(A))}</td>`,`<td>${eur(before(B))}</td>`,'tot sp');
     const labs=[...new Set([...hA,...hB].slice(0).filter(x=>!x.label.startsWith('Versé')).map(x=>x.label))];
     const c=(arr,lab)=>{const v=arr.find(x=>x.label===lab);return v?fmtValue(v.kind,v.value):'—'};
     h+=row('Dont versé à une holding',`<td>${c(hA,'Versé à la holding en dividendes')}</td>`,`<td>${c(hB,'Versé à la holding en dividendes')}</td>`,'subr');
     for(const lab of labs)h+=row(lab,`<td>${c(hA,lab)}</td>`,`<td>${c(hB,lab)}</td>`)}
    const [ta,tb]=NOTONE[d.label]?['','']:tone(d.value,e.value,!!LOW[d.label]);
    h+=`<tr${res?' class="tot sp"':''}><th scope="row">${res?'Investi':d.label}</th><td class="${ta}">${fmtValue(d.kind,d.value)}</td><td class="${tb}">${fmtValue(e.kind,e.value)}</td></tr>`;
    const sa=A.lines.filter(x=>x.parent===d.label),sb=B.lines.filter(x=>x.parent===d.label),labs=[...new Set([...sa,...sb].map(x=>x.label))];
    if(sa.length>1||sb.length>1)for(const lab of labs){const x=sa.find(y=>y.label===lab),y=sb.find(z=>z.label===lab),c=v=>v?fmtValue(v.kind,v.value):'—';
     h+=`<tr class="subr"><th scope="row">${lab}</th><td>${c(x)}</td><td>${c(y)}</td></tr>`}}
   h+=row('Placé sur',`<td class="tx">${la['Placé sur'].value}</td>`,`<td class="tx">${lb['Placé sur'].value}</td>`);
   h+=row('Impôt de sortie',`<td class="tx">${fmtValue(la['Impôt de sortie'].kind,la['Impôt de sortie'].value)}</td>`,`<td class="tx">${fmtValue(lb['Impôt de sortie'].kind,lb['Impôt de sortie'].value)}</td>`);
   const ka=kept(A),kb=kept(B),[t1,t2]=tone(ka,kb,false);
   h+=row('Net pour toi, hors gains',`<td class="${t1}">${eur(ka)}</td>`,`<td class="${t2}">${eur(kb)}</td>`,'tot sp');
   const gap=Math.abs(ka-kb);
   h+=`<tr class="gapr"><th scope="row">Écart sur cette année</th><td colspan="2">${gap<1?'aucun':`+${eur(gap)} pour ${(ka>kb?A:B).n}`}</td></tr>`;
   const [e1,e2]=tone(A.end,B.end,false);
   h+=row(`Net à ${st.age+st.H} ans, gains compris (classement)`,`<td class="${e1}">${k(A.end)}</td>`,`<td class="${e2}">${k(B.end)}</td>`,'sp');
   const ca=la['Coût total'],cb=lb['Coût total'],[c1,c2]=tone(ca.value.cost,cb.value.cost,true);
   h+=row('Coût total : impôts, charges, frais et dons sur toute la période',`<td class="${c1}">${k(ca.value.cost)}</td>`,`<td class="${c2}">${k(cb.value.cost)}</td>`);
   $('cmp').innerHTML=h+'</tbody>';
   $('cmpNote').textContent=`Première année. Clique sur une stratégie du classement pour la comparer à la première.${(A.alt||B.alt)?' En micro, les montants sont une moyenne sur tes années de travail.':''}`;
   $('cmpFoot').textContent="« Net pour toi » : ce que tu toucherais en retirant ce que tu as investi, sans les gains. En société, l'IS taxe les gains chaque année ; en PEA ou en CTO perso, seulement à la vente. Le classement en tient compte."}
  function sync(){
   for(const kk of ['tjm','jours','salaire']){const n=$('n-'+kk);if(root.activeElement!==n)n.value=st[kk].toLocaleString('fr-FR');$('r-'+kk).value=st[kk]}
   for(const kk of ['dCour','dSemi','dEquip','assur','cap0']){const n=$('n-'+kk);if(root.activeElement!==n)n.value=st[kk].toLocaleString('fr-FR')}
   fillStop();$('s-age').value=st.age;$('s-stop').value=st.stop;$('s-after').value=st.after;$('s-don').value=st.don;
   ADV.forEach(a=>{$('a-'+a[0]).value=st[a[0]];$('o-'+a[0]).textContent=fmtValue(a[6],st[a[0]])});
   $('t-donRed').checked=st.donRed;$('t-countPension').checked=st.countPension;$('t-officeRefund').checked=!!st.officeRefund;
   root.querySelectorAll('#tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.sc===st.sc));
   root.querySelectorAll('.seg button[data-f]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.f===st.fire));
   root.querySelectorAll('#unit button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.u===st.unit));$('unit').hidden=!st.infl;
  }
  const chev='<svg class="chev" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>';
  const tri=d=>`<svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true"><path d="${d>0?'M4 1l3.5 6h-7z':'M4 7L.5 1h7z'}" fill="currentColor"/></svg>`;
  function run(){
   if(st.stop<=st.age)st.stop=st.age+1;
   try{localStorage.setItem('fire-sim-pub-v3',JSON.stringify(st))}catch(e){}
   sync();
   const lv=payLevels({...st,...(st.urssaf&&lastRates||{})}),cached=st.urssaf?urssafRates.get(lv):null;if(cached)lastRates=cached;else if(st.urssaf)askRates(lv);
   const sim=runSimulation(st,st.urssaf?lastRates:null);showTns(sim);
   const real=sim.real,H=sim.H,sc=sim.sc;st.N=sim.N;st.H=H;R=sim.res;
   $('q').textContent=sim.q;$('ch').textContent='Net à '+(st.age+H)+' ans'+(st.infl?(real?', euros 2026':', euros courants'):'');
   const ca=R.caFull,live=R.L;
   $('meta').innerHTML=`<span>Chiffre d'affaires <b>${eur(ca)}</b> par an</span><span>Capital de départ <b>${eur(st.cap0)}</b></span><span>Pour vivre <b>${eur(live)}</b> par an</span>${st.countPension?'<span>Pour couvrir ta retraite : selon la pension de chaque stratégie</span>':`<span>Pour couvrir ta retraite <b>${k(sim.target)}</b> à ${sim.stop} ans</span>`}<span>Dépenses pro et assurances <b>${eur(sim.expenses)}</b> par an</span>${st.don?`<span>Dons : <b>${Math.round(st.don*100)} %</b> pour toi et pour ta société</span>`:''}`+(ca>MICRO_MAX?`<span>Plafond micro : <b>${eur(MICRO_MAX)}</b>, soit ${R.lowDays} jours à ce TJM</span>`:'');
   shown=sim.ranked;
   const best=shown[0];
   const tbl=$('tbl'),before={};tbl.querySelectorAll('.row').forEach(li=>before[li.dataset.k]=li.getBoundingClientRect().top);
   tbl.innerHTML=shown.map((s,i)=>{
    const was=prevRank[s.k],mv=was===undefined?0:was-i;
    const neg=s.deficit,sub=s.sub;
    return `<li class="row" data-k="${s.k}"><div class="rowbtn" role="button" tabindex="0" aria-pressed="false" aria-label="Comparer ${s.n}">
    <span class="rk"><span class="tag">${String(i+1).padStart(2,'0')}</span><span class="mv ${mv>0?'up':mv<0?'down':''}">${mv?tri(mv)+Math.abs(mv):''}</span></span>
    <span class="nm"><span class="sw" style="background:var(--c-${s.k})"></span><span><b>${s.n}</b><small>${neg?'<span class="warn">Ton salaire dépasse ce que ce statut rapporte</span>':sub}${s.risk?`<span class="risk">${s.risk} : demande avant de te lancer à l'<a href="${RESCRIT.urssaf}" target="_blank" rel="noopener">URSSAF</a> et aux <a href="${RESCRIT.dgfip}" target="_blank" rel="noopener">impôts</a></span>`:''}${s.covers?'<span class="ok">Couvre ta retraite 🏝️</span>':''}</small></span></span>
    <span class="v inv"><b style="font-size:15px">${eur(Math.max(0,s.inv))}</b><small>${s.alt?'en moyenne':'par an'}</small></span>
    <span class="v"><b>${k(s.end)}</b><small>${i?'<span class="gap">'+k(s.end-best.end)+'</span>':'<span class="lead">✓ en tête</span>'}</small></span>
    </div></li>`}).join('');
   tbl.querySelectorAll('.row').forEach(li=>{const b=before[li.dataset.k];if(b===undefined||matchMedia('(prefers-reduced-motion: reduce)').matches)return;const d=b-li.getBoundingClientRect().top;if(Math.abs(d)<1)return;li.animate([{transform:`translateY(${d}px)`},{transform:'none'}],{duration:260,easing:'cubic-bezier(.2,.7,.2,1)'})});
   prevRank={};shown.forEach((s,i)=>prevRank[s.k]=i);
   renderCmp();markSel();
  }
  const failedLevels=new Set();let lastRates=null,rateTimer=0,tnsState='';
  function askRates(lv){clearTimeout(rateTimer);if(urssafRates.failed||failedLevels.has(urssafRates.key(lv))){tnsState='failed';return}tnsState='loading';
   rateTimer=setTimeout(()=>urssafRates.request(lv).then(r=>{lastRates=r;tnsState='';run()},()=>{failedLevels.add(urssafRates.key(lv));lastRates=null;run()}),250)}
  function showTns(sim){const el=$('tnsSrc');if(!el)return;const r=sim.rates;
   if(tnsState==='failed'){el.textContent='Le moteur de l\'URSSAF n\'a pas pu charger ici : le simulateur utilise des taux fixes proches de ceux du moteur.';return}
   if(r.source!=='urssaf'){el.textContent='Chargement du moteur de l\'URSSAF…';return}
   el.textContent=`Avec tes réglages actuels, le moteur donne : en EURL, ${pct(r.tnsRem)} de cotisations sur ton net si tu te verses tout, ${pct(r.tnsLive)} sur un salaire pour vivre ; en SASU, ${pct(r.chSal)} de charges sur ton net ; en micro, ${pct(r.microCot)} du chiffre d'affaires ; en portage, ${pct(r.chPort)} de charges sur ton net, après les frais de gestion.`}
  run();
  const EXPORTERS={pdf:pdfExporter,json:jsonExporter};
  const XMSG={declined:'Export annulé.',rate_limited:'Un export est déjà en cours, réessaie dans un instant.',host_unavailable:'Cette app ne peut pas enregistrer de fichier : ouvre la page dans un navigateur.'};
  $('exp').addEventListener('click',async e=>{const b=e.target.closest('button[data-x]');if(!b)return;const m=$('xmsg');m.textContent=b.dataset.x==='pdf'?'Préparation du PDF…':'';
   try{await exportSimulation(st,st.urssaf?lastRates:null,EXPORTERS[b.dataset.x],fileSaver,{annex:readAnnex(root.querySelector('.notes'))});m.textContent='Fichier enregistré.'}
   catch(err){m.textContent=XMSG[err&&err.code]||(err&&err.message==='jspdf'?'Le générateur de PDF n\'a pas chargé. Réessaie.':'Export impossible ici.')}});
}
