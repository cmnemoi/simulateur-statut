import {LAW_PKG} from './generated/law.js'
import {LAW_MANUAL} from './law-manual.js'
import {MICRO_MAX,retirementNeed,simulate} from './model.js'

// ===== Application : cas d'usage. Ni DOM, ni mise en forme. Les règles métier restent dans simulate().
const SCENARIOS=[
 {id:'tout',t:'Tout comparer',q:'Les onze stratégies.',ks:['micro','microPortage','portage','eurlRem','eurlCto','sasuDiv','sasuAll','sasuCto','sasuCapi','sasuHold','eurlHold']},
 {id:'micro',t:'Micro, portage ou société ?',q:'Micro à vie en travaillant moins une année sur deux, portage salarial, ou société à plein temps. Tout l\'argent ressort en perso.',ks:['micro','microPortage','portage','eurlRem','sasuAll','sasuDiv']},
 {id:'perso',t:'Perso ou société ?',q:'En SASU : tu sors l\'argent pour remplir ton PEA, ou tu le laisses dans la société.',ks:['sasuDiv','sasuCto','sasuCapi','sasuHold']},
 {id:'statut',t:'EURL ou SASU ?',q:'EURL et SASU, avec ou sans holding.',ks:['eurlRem','eurlCto','eurlHold','sasuAll','sasuDiv']}];
// [clé, libellé, min, max, pas, défaut, nature de la valeur, aide]
const SETTINGS=[['r','Rendement nominal de l\'ETF World',0.02,0.1,0.0025,0.06,'ratio','Médiane de 13 prévisions pour le MSCI World, frais déduits'],['peaRoom','Place restante sur le PEA',0,LAW_MANUAL.values.peaCap.value,5000,100000,'eur'],['infl','Inflation',0,0.04,0.0025,0.02,'ratioYear'],
 ['frais','Expert-comptable en activité',0,10000,100,1600,'eurYear','EURL ou SASU seule ; la holding ajoute son surcoût'],['fraisMicro','Autres frais en micro',0,3000,100,0,'eurYear'],
  ['portFees','Frais de gestion du portage',0.03,0.12,0.005,0.07,'ratio','De 5 à 10 % selon la société de portage'],
 ['sCost','Frais de la société après l\'arrêt',0,4000,100,1000,'eurYear'],['hCost','Surcoût de la holding en activité',0,5000,100,1000,'eurYear'],
 ['swr','Taux de retrait sûr',0.025,0.05,0.001,0.039,'ratio','Morningstar 2026 : 3,9 % sur 30 ans de retraite. Baisse-le si ta retraite dure plus longtemps'],
 ['lifeEnd','Espérance de vie',78,95,1,88,'age','Insee : à 65 ans, un homme vit encore 20 ans en moyenne en 2025, un peu plus pour ta génération. Sert à convertir la pension en capital'],
 ['priorQ','Trimestres de retraite déjà validés ailleurs',0,172,1,19,'quarters','CDI, alternance, jobs d\'été : regarde ton relevé sur info-retraite.fr'],
 ['ccFees','Frais du contrat de capitalisation',0,0.015,0.0005,0.005,'ratioYear'],
 ['officeM2','Bureau à domicile loué à ta société',0,30,1,0,'m2','Pièce réservée au travail ; 0 pour ne pas en tenir compte. Stratégies en société seulement'],
 ['officeRent','Loyer du bureau au m²',8,30,0.5,16.5,'eurM2Month','Loyer moyen d\'un appartement à Lille : 16,57 €/m² (SeLoger, septembre 2026)'],];
const INPUTS=[['tjm','TJM','eurDay'],['jours','Jours facturés par an','days'],['salaire','Salaire net pour vivre, après impôt','eurMonth'],['don','Dons, pour toi et pour ta société','ratio'],
 ['cap0','Capital déjà investi','eur'],['dCour','Dépenses pro courantes','eurMonth'],['dSemi','Formation','eurYear'],['dEquip','Équipement','eurYear'],['assur','Assurances','eurYear']];
const OPTIONS=[['countPension','Compter la pension étatique dans le classement'],['donRed','Dons avec reçu fiscal français'],['officeRefund','Bureau remboursé en frais, sans sous-location']];
// Demander à l'administration avant de te lancer : sa réponse l'engage
const RESCRIT={urssaf:'https://www.urssaf.fr/accueil/services/rescrit-social.html',dgfip:'https://www.impots.gouv.fr/professionnel/je-demande-un-rescrit-0'};
const EXIT_LABELS={pfu:'Sortie au PFU',bareme:'Sortie étalée au barème'};
// La loi n'est pas un réglage : ses paramètres viennent de LAW_PKG (paquet officiel) et de LAW_MANUAL (règles sourcées).
// Taux de secours, utilisés seulement le temps que le moteur de l'URSSAF charge dans le navigateur.
const LAW={microRate:0.258,cotTNS:0.455,chSASU:0.80,chPortage:0.81,reduced:true,mtm:true,urssaf:true};
const DEFAULTS={tjm:600,jours:214,salaire:3000,age:28,stop:64,after:0,don:0.1,dCour:348,dSemi:450,dEquip:450,assur:1350,cap0:0,fire:'bareme',sc:'tout',reduced:true,mtm:true,donRed:false,officeRefund:false,urssaf:true,countPension:false,unit:'real'};
SETTINGS.forEach(a=>DEFAULTS[a[0]]=a[5]);

const o_days=(st,res)=>st.jours-res.lowDays;

// Cas d'usage 1 : simuler et classer. L'écran et les exports lisent ce résultat.
function runSimulation(st0,rates){
 // la loi, pas des options : IS réduit (conditions remplies par une EURL ou SASU de freelance), IS annuel sur les ETF (209-0 A), moteur URSSAF
 const st={...st0,...LAW};
 const stop=Math.max(st.stop,st.age+1),N=stop-st.age,H=N+st.after,real=st.unit==='real'&&st.infl>0;
 const eng=st.urssaf&&rates?rates:{};
 const res=simulate({...st,stop,N,H,real,...eng});
 const sc=SCENARIOS.find(s=>s.id===st.sc)||SCENARIOS[0];
 // retraite couverte : à l'arrêt, le capital net finance tes dépenses au taux de retrait sûr
 const target=res.L/st.swr*(real?1:Math.pow(1+st.infl,N));
 const rr=(1+st.r)/(1+st.infl)-1,toUnit=real?1:Math.pow(1+st.infl,N);
 const need=s=>retirementNeed(res.L,st.swr,st.countPension?s.pension:null,stop,rr)*toUnit;
 const ranked=res.S.filter(s=>sc.ks.includes(s.k)).map(s=>({...s,end:s.end,deficit:s.inv<=0,risk:s.risk||'',atStop:s.d[N-1],need:need(s),covers:s.d[N-1]>=need(s),
   sub:s.sub})).sort((a,b)=>b.end-a.end);
 // pour chaque ligne qui a un sens : la stratégie la plus avantageuse et la moins avantageuse du scénario
 ranked.forEach(s=>{s.lines=s.det.map(detail)});
 if(ranked.length>1)ranked[0].lines.forEach(d=>{if(!d.dir)return;const num=x=>typeof x==='number'?x:x.cost??x.monthly,at=s=>s.lines.find(e=>e.label===d.label&&e.group===d.group),v=ranked.map(s=>num(at(s).value)),lo=Math.min(...v),hi=Math.max(...v);if(hi-lo<1)return;
  ranked.forEach(s=>{const e=at(s),x=num(e.value),good=d.dir==='low'?lo:hi,bad=d.dir==='low'?hi:lo;e.tone=x===good?'best':x===bad?'worst':null})});
 // la micro en alternance travaille moins : on le dit dans la question du scénario
 const q=sc.ks.includes('micro')&&res.caFull>MICRO_MAX?`${sc.q} En micro, tu factures ${o_days(st,res)} jours de moins une année sur deux pour rester sous le plafond.`:sc.q;
 return {q,res,sc,ranked,rates:{source:eng.tnsLive==null?'fixed':'urssaf',tnsLive:eng.tnsLive??st.cotTNS,tnsRem:eng.tnsRem??st.cotTNS,chSal:eng.chSal??st.chSASU,microCot:eng.microCot??st.microRate,chPort:eng.chPortEng??st.chPortage},stop,N,H,real,target,expenses:st.dCour*12+st.dSemi+st.dEquip+st.assur};
}

// Une ligne de détail : un montant en euros, ou une valeur typée {kind, value}
const detail=([label,v,group,dir,parent])=>({...(typeof v==='number'?{label,group,dir,kind:'eur',value:v}:{label,group,dir,kind:v.kind,value:v.value}),...(parent?{parent}:{})});

// Cas d'usage 2 : le DTO d'export. Données brutes, sans mise en forme.
function buildReport(st,sim,now){
 const lead=sim.ranked[0];
 return {
  format:'fire-freelance-simulation',version:1,generatedAt:now.toISOString(),
  scenario:{id:sim.sc.id,title:sim.sc.t,question:sim.q},
  money:{currency:'EUR',basis:sim.real?'constant-2026':'nominal',inflation:st.infl},
  horizon:{startAge:st.age,stopAge:sim.stop,endAge:st.age+sim.H,yearsWorked:sim.N,yearsAfterStop:st.after},
  exit:{mode:st.fire,label:EXIT_LABELS[st.fire]},
  inputs:INPUTS.map(([key,label,kind])=>({key,label,kind,value:st[key]})),
  settings:SETTINGS.map(([key,label,,,,,kind])=>({key,label,kind,value:st[key]})),
  socialCharges:{source:sim.rates.source==='urssaf'?`moteur URSSAF (${LAW_PKG.package})`:'taux de secours',eurlLivingRate:sim.rates.tnsLive,eurlFullRate:sim.rates.tnsRem,sasuSalaryRate:sim.rates.chSal,microRate:sim.rates.microCot,portageRate:sim.rates.chPort},
  law:{package:LAW_PKG.package,date:LAW_PKG.date,parameters:Object.fromEntries(Object.entries(LAW_PKG).filter(([k])=>!['sources','package','date'].includes(k))),sources:LAW_PKG.sources,manual:LAW_MANUAL},
  options:OPTIONS.map(([key,label])=>({key,label,enabled:!!st[key]})),
  summary:{revenue:sim.res.caFull,living:sim.res.L,proExpenses:sim.expenses,microCap:MICRO_MAX,reducedDays:sim.res.caFull>MICRO_MAX?sim.res.lowDays:null,retirementTarget:sim.target,pensionCounted:!!st.countPension,withdrawalRate:st.swr},
  ranking:sim.ranked.map((s,i)=>({rank:i+1,key:s.k,name:s.n,description:s.sub,deficit:s.deficit,
   risk:s.risk||'',investedPerYear:Math.max(0,s.inv),pension:st.countPension?s.pension:null,retirementNeed:s.need,investedIsAverage:!!s.alt,netAtStop:s.atStop,coversRetirement:s.covers,finalNet:s.end,gapToLeader:s.end-lead.end,
   details:s.lines.map(({dir,...d})=>d)})),
  series:{ages:Array.from({length:sim.H},(_,t)=>st.age+t+1),net:Object.fromEntries(sim.ranked.map(s=>[s.k,s.d.slice()]))}
 };
}

export {SCENARIOS,SETTINGS,DEFAULTS,RESCRIT,runSimulation,buildReport};
