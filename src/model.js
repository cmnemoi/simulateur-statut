import {LAW_PKG} from './generated/law.js'
import {LAW_MANUAL} from './law-manual.js'

// Règles de droit : paramètres extraits du paquet officiel modele-social (LAW_PKG, généré au build)
// et règles absentes du paquet, sourcées une à une (LAW_MANUAL). Aucun taux légal n'est écrit ici.
const LP=LAW_PKG,LM=Object.fromEntries(Object.entries(LAW_MANUAL.values).map(([k,v])=>[k,v.value]));
const PS=LP.socialLevies,PFU=LP.pfuIr+PS,BRK=LP.isReducedCeiling,MICRO_MAX=LP.microCeiling,PASS=LP.pass;
const TR=LP.irBrackets.map(([hi,r])=>[hi??Infinity,r]);
// impôt sur le revenu d'une personne seule : barème, puis décote
function irGross(x){let t=0,lo=0;for(const[hi,r]of TR){if(x>lo)t+=(Math.min(x,hi)-lo)*r;lo=hi}return t}
function irBar(x){const b=irGross(x),d=Math.max(0,LP.decoteSingle-LP.decoteRate*b);return Math.max(0,b-Math.min(b,d))}
function isTax(p,red){if(p<=0)return 0;return red?LP.isReduced*Math.min(p,BRK)+LP.isNormal*Math.max(p-BRK,0):LP.isNormal*p}
// salaire ou rémunération de gérant : abattement de 10 % pour frais, avec plancher et plafond
const SA=LP.salaryAllowance,salaryTaxable=x=>Math.max(0,x-Math.min(SA.max,Math.max(SA.min,SA.rate*x)));
// le net imposable ajoute au net la CSG et la CRDS non déductibles (et, pour un salarié, la mutuelle payée par l'employeur).
// Ratios de secours, remplacés par ceux du moteur de l'URSSAF dès qu'il a chargé.
const IMP_TNS=1.039,IMP_SAL=1.064;
// net avant impôt qui laisse L après impôt, pour un ratio net imposable / net donné
function solveNet(L,imp){let lo=L,hi=L*2+20000;for(let i=0;i<60;i++){const m=(lo+hi)/2;(m-irBar(salaryTaxable(imp*m))<L)?lo=m:hi=m}return hi}
// cotisations TNS sur des dividendes d'EURL (au-delà de 10 % du capital) : courbe du moteur URSSAF, ou taux de secours
function eurlDiv(o,W){const g=o.eurlDivGrid;if(!g||!g.length)return {cot:LM.eurlDividendContrib*W,csgDed:0};
  if(W<=g[0][0])return {cot:g[0][1]*W/g[0][0],csgDed:g[0][2]*W/g[0][0]};
  for(let i=1;i<g.length;i++)if(W<=g[i][0]){const [a,ca,da]=g[i-1],[b,cb,db]=g[i],f=(W-a)/(b-a);return {cot:ca+f*(cb-ca),csgDed:da+f*(db-da)}}
  const [a,ca,da]=g[g.length-1];return {cot:ca*W/a,csgDed:da*W/a}}
function exitRates(o,L){
  // en FIRE on retire chaque année de quoi vivre : W tel que W - impôts = L
  const DA=LP.dividendAllowance,CD=LP.csgDeductible;
  const bar=W=>(irBar((1-DA-CD)*W)+PS*W)/W;
  const eurlPfu=W=>eurlDiv(o,W).cot/W+LP.pfuIr;
  const eurlBar=W=>{const d=eurlDiv(o,W);return d.cot/W+irBar(Math.max(0,(1-DA)*W-d.csgDed))/W};
  const gainBar=W=>Math.min(PFU,PS+irBar((1-CD)*W)/W);
  const solve=f=>{let W=L;for(let i=0;i<40;i++)W=L/(1-f(W));return f(W)};
  // taxe PUMa (cotisation subsidiaire maladie) : en FIRE, sans revenus d'activité, sur les revenus du capital au-delà de 50 % du PASS.
  // Elle cesse avec la pension : on donne donc deux taux, avant et après la pension.
  // Pas pour l'EURL : ses dividendes paient des cotisations TNS et comptent comme revenus d'activité. Côté perso, on suppose
  // que le retrait est fait de plus-values (prudent : au début, une partie est du capital versé, non taxé).
  const floor=LM.csmFloorPass*PASS,csm=W=>W>0?LM.csmRate*Math.max(0,W-floor)/W:0,no=()=>0;
  const both=f=>({pre:f(csm),post:f(no)});
  const eurl=o.fire!=='bareme'?solve(eurlPfu):Math.min(solve(eurlPfu),solve(eurlBar));
  if(o.fire!=='bareme')return {sas:both(c=>solve(W=>PFU+c(W))),eurl:{pre:eurl,post:eurl},gain:both(c=>solve(W=>PFU+c(W)))};
  // l'option barème n'est retenue que si elle bat le PFU
  return {sas:both(c=>Math.min(solve(W=>PFU+c(W)),solve(W=>bar(W)+c(W)))),eurl:{pre:eurl,post:eurl},gain:both(c=>solve(W=>gainBar(W)+c(W)))};
}
// niveaux de rémunération : net du salaire pour vivre (vivre + ton don) en EURL et en SASU, marge avant rémunération, CA
function payLevels(o){const L=o.salaire*12,dr=o.don||0,E=(o.dCour||0)*12+(o.dSemi||0)+(o.dEquip||0),A=o.assur||0;
  const ca=o.tjm*o.jours,caLow=ca>MICRO_MAX?o.tjm*Math.min(o.jours,Math.floor(MICRO_MAX/o.tjm)):ca;
  return {live:solveNet(L/(1-dr),o.impTns??IMP_TNS),liveSal:solveNet(L/(1-dr),o.impSal??IMP_SAL),need:L,rem:ca-o.frais-E-A,ca,caLow,
    pBase:Math.max(0,ca-ca*o.portFees-E),qBase:(ca-caLow)*(1-o.portFees)}}
// retraite : droits d'une année type (base « carrière complète à ce revenu », complémentaire acquise dans l'année),
// fournis par le moteur de l'URSSAF. Pension = base × trimestres / 172 + complémentaire cumulée.
// Sans les 172 trimestres, départ à 67 ans, l'âge du taux plein automatique : pas de décote, mais une pension proratisée.
const Q_FULL=172;
// capital nécessaire à l'arrêt pour vivre : sans pension, dépenses ÷ taux de retrait sûr ; avec pension, le capital paie seul
// jusqu'au départ en retraite, puis seulement ce que la pension ne couvre pas
function retirementNeed(L,swr,p,stopAge,rr){
  if(!p)return L/swr;
  const b=Math.max(0,p.claimAge-stopAge),disc=Math.pow(1+rr,-b),bridge=rr>0?L*(1-disc)/rr:L*b;
  return bridge+Math.max(0,L-p.monthly*12)/swr*disc}
function pension(ret,kinds,N,o){
  if(!ret)return null;
  let base=0,comp=0,q=o.priorQ||0;
  for(let i=0;i<N;i++){const k=kinds.length?kinds[i%kinds.length]:null,parts=k?[].concat(k):[];
    let b=0,c=0,t=0;parts.forEach(p=>{const r=ret[p];if(r){b+=r.base;c+=r.comp;t+=r.trim}});
    base+=Math.min(b,ret.baseMax);comp+=c;q+=Math.min(4,t)}
  const avg=N?base/N:0,claimAge=q>=Q_FULL?Math.max(64,o.stop):67;
  return {monthly:avg*Math.min(1,q/Q_FULL)+comp/12,claimAge,quarters:q}}
function simulate(o){
  const H=o.H,N=o.N,r=o.r,red=o.reduced,L=o.salaire*12;
  const ex=exitRates(o,L),claimAt=((o.priorQ||0)+4*N>=Q_FULL)?Math.max(64,o.age+N):67,at=(p,t)=>o.age+t>=claimAt?p.post:p.pre,defl=y=>o.real?Math.pow(1+o.infl,y):1,gi=t=>Math.pow(1+o.infl,t-1); // flux indexés sur l'inflation
  const caFull=o.tjm*o.jours,lowDays=Math.min(o.jours,Math.floor(MICRO_MAX/o.tjm)),caLow=o.tjm*lowDays;
  // dépenses pro HT que tu fais de toute façon : payées avant impôt en société et en portage, après impôt en micro
  const E=(o.dCour||0)*12+(o.dSemi||0)+(o.dEquip||0),A=o.assur||0; // assurances : déductibles en société, après impôt en micro, incluses en portage
  const K=(o.officeM2||0)*(o.officeRent||0)*12,lv=payLevels(o),M=lv.rem-K,tT=x=>salaryTaxable((o.impTns??IMP_TNS)*x),tS=x=>salaryTaxable((o.impSal??IMP_SAL)*x),microRate=o.microCot??o.microRate;
  // portage : charges d'un salarié cadre (la loi, via le moteur) ; les frais de gestion relèvent de la société de portage
  const chPort=o.chPortEng??o.chPortage,tP=x=>salaryTaxable((o.impPort??IMP_SAL)*x); // marge société avant rémunération
  const dr=o.don||0;
  // dons perso : réduction de 66 % (dons plafonnés à 20 % du revenu imposable), limitée à l'impôt dû
  const pRed=(D,irDue,revImp)=>!o.donRed?0:Math.min(LM.donPersoRate*Math.min(D,LM.donPersoCap*revImp),Math.max(0,irDue));
  // mécénat : réduction de 60 % (dons plafonnés à 20 000 € ou 0,5 % du CA), limitée à l'IS dû
  const cRed=(D,isDue,ca)=>!o.donRed?0:Math.min(LM.donCorpRate*Math.min(D,Math.max(LM.donCorpCapFixed,LM.donCorpCapCa*ca)),Math.max(0,isDue));
  // la société donne aussi : une part de son bénéfice après IS
  const cDon=(pt,opIS,t)=>{const after=Math.max(0,pt-opIS),D=dr*after,R=cRed(D,opIS,caFull*gi(t));return {D,R,inv:Math.max(0,after-D+R)}};
  // --- Micro : année pleine / année sous le plafond en alternance
  const micro=ca=>{const cot=ca*microRate,ir=irBar(ca*LP.microTaxableShare),base=ca-cot-ir-o.fraisMicro-E-A,D=dr*base,R=pRed(D,ir,ca*LP.microTaxableShare),inv=base-D+R-L;return{ca,cot,ir,D,R,inv}};
  const mF=micro(caFull),mL=micro(caLow);
  const microYears=[...Array(N)].map((_,i)=>i%2===0||caFull<=MICRO_MAX?mF:mL);
  // une année basse qui ne suffit pas pour vivre est payée par l'épargne de l'année pleine qui la précède
  const microC=microYears.map((y,i)=>Math.max(0,y.inv+Math.min(0,y===mF&&microYears[i+1]===mL?mL.inv:0)));
  // --- EURL : rémunération TNS
  const RlE=lv.live,RlS=lv.liveSal,eurlLive=RlE*(1+(o.tnsLive??o.cotTNS)); // salaire = vivre + ton don sur ce salaire
  const Rt=M/(1+(o.tnsRem??o.cotTNS)),irRt=irBar(tT(Rt)),dRt=dr*(Rt-irRt),rRt=pRed(dRt,irRt,tT(Rt)),eurlRemInv=Rt-irRt-dRt+rRt-L;
  const eurlProfit=M-eurlLive;
  // --- SASU : salaire pour vivre
  const sasuLive=RlS*(1+(o.chSal??o.chSASU)),sasuProfit=M-sasuLive;
  const isS=isTax(sasuProfit,red),cS1=cDon(sasuProfit,isS,1),dvS=cS1.inv,dS=dr*dvS*(1-PFU),rS=pRed(dS,LP.pfuIr*dvS,tS(RlS)+dvS),sasuDivInv=dvS*(1-PFU)-dS+rS;
  const isAll=isTax(M,red),cA1=cDon(M,isAll,1),dvA=cA1.inv,dA=dr*dvA*(1-PFU),rA=pRed(dA,LP.pfuIr*dvA,dvA),
    // sans aucune rémunération, la taxe PUMa est due dès les années de travail sur les dividendes au-delà de 50 % du PASS
    csmA=LM.csmRate*Math.max(0,dvA-LM.csmFloorPass*PASS),sasuAllInv=dvA*(1-PFU)-dA+rA-L-csmA;
  const isE=isTax(eurlProfit,red);
  function perso(cs){
    let pv=0,pb=0,cv=0,cb=0,room=o.peaRoom,out=[];
    for(let t=1;t<=H;t++){
      pv*=1+r;cv*=1+r;
      if(t<=N){const c=Math.max(0,cs[t-1])*gi(t),a=Math.min(c,room);room-=a;pv+=a;pb+=a;cv+=c-a;cb+=c-a}
      const peaTax=(t>=5?PS:PFU)*Math.max(pv-pb,0);
      out.push((pv-peaTax+cv-at(ex.gain,t)*Math.max(cv-cb,0))/defl(t));
    }return out}
  // société qui capitalise (CTO), ou holding qui reçoit les dividendes
  function corp(profit,exitRate,holding){
    const inv0=cDon(profit,isTax(profit,red),1).inv;
    let v=0,b=0,carry=0,out=[];
    for(let t=1;t<=H;t++){
      const pt=profit*gi(t),opIS=isTax(pt,red),inv=cDon(pt,opIS,t).inv;
      const g=v*r,cost=(t>N?o.sCost:(holding?o.hCost:0))*gi(t),qp=(holding&&t<=N)?LM.motherDaughterQuota*inv:0;
      // la moins-value latente d'une année s'impute d'abord sur le bénéfice d'exploitation de la même année
      const raw=(o.mtm?g:0)-cost+qp+carry,base=(!holding&&t<=N)?pt+raw:raw;carry=Math.min(0,base);
      const tax=(!holding&&t<=N)?isTax(Math.max(0,base),red)-opIS:isTax(Math.max(0,base),red);
      v+=g-cost-tax;if(o.mtm)b=v;
      if(t<=N){v+=inv;b+=inv}
      const exitIS=o.mtm?0:isTax(Math.max(v-b+carry,0),red);
      out.push(Math.max(0,v-exitIS)*(1-at(exitRate,t))/defl(t));
    }return {inv:inv0,out}}
  function capi(profit,exitRate){
    const inv0=cDon(profit,isTax(profit,red),1).inv;
    let v=0,B=0,pr0=0,F=0,W=0,carry=0,out=[];
    for(let t=1;t<=H;t++){
      const pt=profit*gi(t),opIS=isTax(pt,red),inv=cDon(pt,opIS,t).inv;
      v*=1+r-o.ccFees;
      const f=B*LM.tmeMultiplier*LM.tme;B+=f;F+=f;
      const cost=t>N?o.sCost*gi(t):0;
      let taxable=f-cost+carry;carry=0;if(taxable<0){carry=taxable;taxable=0}
      const tax=t<=N?isTax(pt+taxable,red)-opIS:isTax(taxable,red),w=tax+cost;
      if(v>0)B*=Math.max(0,1-w/v);v-=w;W+=w;
      if(t<=N){v+=inv;B+=inv;pr0+=inv}
      const xIS=isTax(Math.max(v+W-pr0-F+carry,0),red);
      out.push(Math.max(0,v-xIS)*(1-at(exitRate,t))/defl(t));
    }return {inv:inv0,out}}
  // Mêmes lignes pour toutes les stratégies, première année : le chiffre d'affaires se répartit
  // entre dépenses, frais, cotisations, impôts, dons, vie et investissement.
  const PERSO={kind:'exitGains',value:{pea:PS,cto:ex.gain.pre}};
  const out=v=>({kind:'eurOut',value:v});
  // [libellé, valeur, groupe, sens] : le sens dit quelle valeur t'avantage (high : plus c'est haut, mieux c'est)
  const flow=f=>[['Net par mois, après impôt',{kind:'eurMonth',value:f.net/12},'key'],['Investi par an',Math.max(0,f.inv),'key','high'],
    ['Coût total',0,'key','low'],['Placé sur',{kind:'text',value:f.where},'key'],['Impôt de sortie',f.exit,'key'],
    ['Chiffre d\'affaires',f.ca??caFull,'flow'],['Dépenses pro, assurances',out(f.dep??E+A),'flow'],['Comptable et frais',out(f.fees),'flow','low'],['Charges sociales',out(f.cot),'flow','low'],
    ['Impôts',out(f.tax),'flow','low'],['Dons',out(f.don),'flow'],['Pour vivre',out(L),'flow'],
    // holding : ce que la société lui verse, puis ce que la holding paie avant d'investir
    ...(f.hold?[['Versé à la holding en dividendes',f.hold.div,'hold'],['Frais de la holding',out(f.hold.fees),'hold'],
      ...(f.hold.cot0?[['Cotisations sur ces dividendes (contestable)',out(0),'hold']]:[]),['IS de la holding, sur 5 % de ces dividendes',out(f.hold.qp),'hold']]:[]),
    ['Reste à investir',{kind:'eurResult',value:f.inv},'flow','high']]
    // sous-lignes : de quoi se compose chaque total, placées juste après lui
    .flatMap(l=>{const pp=(f.parts||{})[{'Comptable et frais':'fees','Charges sociales':'cot','Impôts':'tax'}[l[0]]];
      return pp?[l,...pp.filter(([,v,kind])=>kind||Math.abs(v)>=0.5).map(([lab,v,kind])=>[lab,{kind:kind||'eurOut',value:v},'sub',null,l[0]])]:[l]});
  const IR='Impôt sur le revenu',ISS='IS de la société',REM='Sur ta rémunération',CPT='Comptable de la société';
  // salaire juste pour vivre (EURL et SASU) : net = vivre + ton don sur ce salaire
  const salNet=L/(1-dr),salIRE=RlE-salNet,salIRS=RlS-salNet,salDon=salNet-L;
  const ctoInv=(p,isDue)=>{const c=cDon(p,isDue,1);return {don:c.D-c.R,inv:c.inv}};
  const holdInv=inv=>{const qp=isTax(Math.max(0,LM.motherDaughterQuota*inv-o.hCost),red);return {qp,inv:inv-o.hCost-qp}};
  const S=[];
  const avg=f=>microYears.reduce((a,y)=>a+y[f],0)/N;
  S.push({k:'micro',n:'Micro à vie, en alternance',sub:caFull>MICRO_MAX?`Moins de jours facturés : ${o.jours} une année, ${lowDays} la suivante`:'Sous le plafond chaque année, mêmes jours que les autres',
    inv:avg('inv'),d:perso(microC),days:caFull>MICRO_MAX?(o.jours-lowDays):0,alt:true,
    det:flow({net:avg('ca')-avg('cot')-avg('ir')-o.fraisMicro-E-A,inv:avg('inv'),where:'PEA puis CTO perso',ca:avg('ca'),fees:o.fraisMicro,cot:avg('cot'),tax:avg('ir'),don:avg('D')-avg('R'),exit:PERSO,parts:{fees:[['Frais de la micro',o.fraisMicro]],cot:[['Sur ton chiffre d\'affaires',avg('cot')]],tax:[[IR,avg('ir')]]}})});
  S.push({k:'eurlRem',n:'EURL, tout en rémunération',sub:'Puis PEA, puis CTO perso',inv:eurlRemInv,d:perso(Array(N).fill(eurlRemInv)),
    det:flow({net:Rt-irRt,inv:eurlRemInv,where:'PEA puis CTO perso',fees:o.frais,cot:M-Rt,tax:irRt,don:dRt-rRt,exit:PERSO,parts:{fees:[[CPT,o.frais]],cot:[[REM,M-Rt]],tax:[[IR,irRt]]}})});
  // Portage salarial : frais de gestion, puis tout le reste en salaire ; l'assurance RC est incluse
  const pFees=caFull*o.portFees,pNet=Math.max(0,caFull-pFees-E)/(1+chPort),pIR=irBar(tP(pNet)),pD=dr*(pNet-pIR),pR=pRed(pD,pIR,tP(pNet)),pInv=pNet-pIR-pD+pR-L;
  S.push({k:'portage',n:'Portage salarial',sub:`Frais de gestion ${Math.round(o.portFees*100)} %, tout en salaire, chômage inclus`,inv:pInv,d:perso(Array(N).fill(pInv)),
    det:flow({net:pNet-pIR,inv:pInv,where:'PEA puis CTO perso',dep:E,fees:pFees,cot:caFull-pFees-E-pNet,tax:pIR,don:pD-pR,exit:PERSO,parts:{fees:[['Frais de gestion du portage',pFees]],cot:[[REM,caFull-pFees-E-pNet]],tax:[[IR,pIR]]}})});
  // Micro sous le plafond + portage salarial pour les jours au-delà. Montage à risque : une même mission
  // coupée en deux pour garder la micro peut être requalifiée en abus de droit.
  const qCa=caFull>MICRO_MAX?caLow:caFull,qP=caFull-qCa,qFees=qP*o.portFees,qNet=qP>0?Math.max(0,qP-qFees)/(1+chPort):0;
  const qCot=qCa*microRate,qIR=irBar(LP.microTaxableShare*qCa+tP(qNet)),qBase=qCa-qCot-o.fraisMicro-E-A+qNet-qIR,qD=dr*qBase,qR=pRed(qD,qIR,LP.microTaxableShare*qCa+tP(qNet)),qInv=qBase-qD+qR-L;
  S.push({k:'microPortage',n:'Micro et portage pour le surplus',risk:'Contestable par l\'administration',sub:qP>0?`Micro ${lowDays} j, portage ${o.jours-lowDays} j, chaque année`:'Sous le plafond : pas besoin de portage',inv:qInv,d:perso(Array(N).fill(qInv)),
    det:flow({net:qBase,inv:qInv,where:'PEA puis CTO perso',fees:o.fraisMicro+qFees,cot:qCot+(qP-qFees-qNet),tax:qIR,don:qD-qR,exit:PERSO,parts:{fees:[['Frais de la micro',o.fraisMicro],['Frais de gestion du portage',qFees]],cot:[['Sur ton chiffre d\'affaires',qCot],[REM,qP-qFees-qNet]],tax:[[IR,qIR]]}})});
  S.push({k:'sasuDiv',n:'SASU, salaire et dividendes',sub:'Dividendes au PFU, puis PEA',inv:sasuDivInv,d:perso(Array(N).fill(sasuDivInv)),
    det:flow({net:salNet+dvS*(1-PFU),inv:sasuDivInv,where:'PEA puis CTO perso',fees:o.frais,cot:sasuLive-RlS+dvS*PS,tax:salIRS+isS+dvS*(PFU-PS),don:salDon+cS1.D-cS1.R+dS-rS,exit:PERSO,parts:{fees:[[CPT,o.frais]],cot:[[REM,sasuLive-RlS],['Sur tes dividendes',dvS*PS]],tax:[[IR,salIRS],[ISS,isS],['Impôt sur tes dividendes',dvS*(PFU-PS)]]}})});
  S.push({k:'sasuAll',risk:'Contestable par l\'administration',n:'SASU, 100 % dividendes',sub:'Pas de salaire ni de retraite',inv:sasuAllInv,d:perso(Array(N).fill(sasuAllInv)),
    det:flow({net:dvA*(1-PFU),inv:sasuAllInv,where:'PEA puis CTO perso',fees:o.frais,cot:dvA*PS+csmA,tax:isAll+dvA*(PFU-PS),don:cA1.D-cA1.R+dA-rA,exit:PERSO,parts:{fees:[[CPT,o.frais]],cot:[['Sur tes dividendes',dvA*PS],['Taxe PUMa, faute de revenus d\'activité',csmA]],tax:[[ISS,isAll],['Impôt sur tes dividendes',dvA*(PFU-PS)]]}})});
  const sC=ctoInv(sasuProfit,isS),eC=ctoInv(eurlProfit,isE);
  const cS=corp(sasuProfit,ex.sas,false);
  S.push({k:'sasuCto',n:'SASU, CTO dans la société',sub:'Salaire pour vivre, le reste dans la société',inv:cS.inv,d:cS.out,
    det:flow({net:salNet,inv:cS.inv,where:'CTO de la société',fees:o.frais,cot:sasuLive-RlS,tax:salIRS+isS,don:salDon+sC.don,exit:{kind:'exitAll',value:ex.sas.pre},parts:{fees:[[CPT,o.frais]],cot:[[REM,sasuLive-RlS]],tax:[[IR,salIRS],[ISS,isS]]}})});
  const kS=capi(sasuProfit,ex.sas);
  S.push({k:'sasuCapi',n:'SASU, contrat de capitalisation',sub:'Taxé chaque année sur 105 % du TME',inv:kS.inv,d:kS.out,
    det:flow({net:salNet,inv:kS.inv,where:'Contrat de capitalisation de la société',fees:o.frais,cot:sasuLive-RlS,tax:salIRS+isS,don:salDon+sC.don,exit:{kind:'exitAll',value:ex.sas.pre},parts:{fees:[[CPT,o.frais]],cot:[[REM,sasuLive-RlS]],tax:[[IR,salIRS],[ISS,isS]]}})});
  const cE=corp(eurlProfit,ex.eurl,false);
  S.push({k:'eurlCto',n:'EURL, CTO dans la société',sub:'Rémunération pour vivre, le reste dans l\'EURL',inv:cE.inv,d:cE.out,
    det:flow({net:salNet,inv:cE.inv,where:'CTO de l\'EURL',fees:o.frais,cot:eurlLive-RlE,tax:salIRE+isE,don:salDon+eC.don,exit:{kind:'exitAll',value:ex.eurl.pre},parts:{fees:[[CPT,o.frais]],cot:[[REM,eurlLive-RlE]],tax:[[IR,salIRE],[ISS,isE]]}})});
  const hS=corp(sasuProfit,ex.sas,true),hSi=holdInv(hS.inv);
  S.push({k:'sasuHold',n:'SASU et holding',sub:'Dividendes remontés, CTO dans la holding',inv:hSi.inv,d:hS.out,
    det:flow({net:salNet,inv:hSi.inv,where:'CTO de la holding',fees:o.frais,cot:sasuLive-RlS,tax:salIRS+isS,don:salDon+sC.don,exit:{kind:'exitAll',value:ex.sas.pre},hold:{div:hS.inv,fees:o.hCost,qp:hSi.qp},parts:{fees:[[CPT,o.frais]],cot:[[REM,sasuLive-RlS]],tax:[[IR,salIRS],[ISS,isS]]}})});
  const hE=corp(eurlProfit,ex.sas,true),hEi=holdInv(hE.inv);
  S.push({k:'eurlHold',risk:'Contestable par l\'administration',n:'EURL et holding',sub:'Rémunération pour vivre, dividendes à la holding',inv:hEi.inv,d:hE.out,
    det:flow({net:salNet,inv:hEi.inv,where:'CTO de la holding',fees:o.frais,cot:eurlLive-RlE,tax:salIRE+isE,don:salDon+eC.don,exit:{kind:'exitAll',value:ex.sas.pre},hold:{div:hE.inv,fees:o.hCost,qp:hEi.qp,cot0:true},parts:{fees:[[CPT,o.frais]],cot:[[REM,eurlLive-RlE]],tax:[[IR,salIRE],[ISS,isE]]}})});
  // Bureau à domicile : la société paie un loyer (ou rembourse ta part du loyer), déductible ; tu le touches sans cotisations.
  // Sous-location : revenus fonciers au micro-foncier (abattement de 30 %, IR et prélèvements sociaux à 17,2 %).
  if(K>0){
    const COMP=['eurlRem','sasuDiv','sasuAll','sasuCto','sasuCapi','eurlCto','sasuHold','eurlHold'],PERSO_ONLY={eurlRem:1,sasuDiv:1,sasuAll:1};
    const baseOf=k=>k==='eurlRem'?tT(Rt):k==='sasuAll'?0:k.startsWith('eurl')?tT(RlE):tS(RlS);
    S.forEach(s=>{
      const det=s.det,iOf=(l,g='flow')=>det.findIndex(d=>d[0]===l&&d[2]===g);
      const addTo=(i,delta)=>{const v=det[i][1];det[i][1]=typeof v==='number'?v+delta:{...v,value:v.value+delta}};
      const comp=COMP.includes(s.k);
      if(!comp){const iD=iOf('Dépenses pro, assurances'),dv=det[iD][1];det.splice(iD+1,0,['Dépenses pro et assurances',{kind:'eurOut',value:typeof dv==='number'?dv:dv.value},'sub',null,'Dépenses pro, assurances']);det.splice(iOf('Reste à investir'),0,['Loyer de ton bureau, versé à toi',0,'flow']);return}
      const taxable=(1-LM.microFoncierAllowance)*K,b=baseOf(s.k);
      const tx=o.officeRefund?0:irBar(b+taxable)-irBar(b)+LM.landIncomeLevies*taxable,net=K-tx;
      if(PERSO_ONLY[s.k]){s.inv+=net;s.d=perso(Array(N).fill(s.inv))}else{const p=perso(Array(N).fill(net));s.d=s.d.map((v,i)=>v+p[i]);s.inv+=net}
      const iDep=iOf('Dépenses pro, assurances');addTo(iDep,K);
      det.splice(iDep+1,0,['Dépenses pro et assurances',{kind:'eurOut',value:E+A},'sub',null,'Dépenses pro, assurances'],['Loyer de ton bureau',{kind:'eurOut',value:K},'sub',null,'Dépenses pro, assurances']);
      if(tx>0){const iT=iOf('Impôts');addTo(iT,tx);let j=iT+1;while(det[j]&&det[j][4]==='Impôts')j++;det.splice(j,0,['Impôt et prélèvements sur le loyer',{kind:'eurOut',value:tx},'sub',null,'Impôts'])}
      const iR=iOf('Reste à investir');det.splice(iR,0,['Loyer de ton bureau, versé à toi',K,'flow']);addTo(iR+1,net);
      addTo(iOf('Investi par an','key'),net);
    });
  }
  // capital déjà investi en perso : le même pour toutes les stratégies ; ses plus-values futures sont taxées comme un CTO
  const c0=o.cap0||0;
  if(c0)S.forEach(s=>{s.d=s.d.map((v,i)=>{const g=Math.pow(1+r,i+1);return v+(c0*g-at(ex.gain,i+1)*c0*(g-1))/defl(i+1)})});
  // retraite de chaque stratégie, et sa valeur en capital au bilan : la pension versée jusqu'à l'âge de fin choisi,
  // actualisée au rendement réel du portefeuille (ce qu'il faudrait placer pour la reproduire)
  const alt=caFull>MICRO_MAX,RK={micro:alt?['microFull','microLow']:['microFull'],eurlRem:['eurlRem'],portage:['portage'],
    microPortage:alt?[['microLow','portQ']]:['microFull'],sasuDiv:['sasLive'],sasuCto:['sasLive'],sasuCapi:['sasLive'],sasuHold:['sasLive'],sasuAll:[],eurlCto:['eurlLive'],eurlHold:['eurlLive']};
  const rr=(1+r)/(1+o.infl)-1;
  S.forEach(s=>{const p=pension(o.ret,RK[s.k]||[],N,o);s.pension=p;
    if(p){const bilan=o.age+H,yrs=Math.max(0,(o.lifeEnd||87)-p.claimAge),ann=rr>0?(1-Math.pow(1+rr,-yrs))/rr:yrs;let cap=p.monthly*12*ann;if(p.claimAge>bilan)cap/=Math.pow(1+rr,p.claimAge-bilan);if(!o.real)cap*=Math.pow(1+o.infl,H);p.capital=cap}
    s.end=s.d[H-1]+(o.countPension&&p?p.capital:0);
    const i=s.det.findIndex(d=>d[0]==='Coût total');
    if(o.countPension)s.det.splice(i+1,0,['Pension étatique estimée',p?{kind:'pension',value:p}:{kind:'text',value:'Moteur de l\'URSSAF requis'},'key',p?'high':undefined])});
  // coût total : ce que tu aurais au bilan sans charges, impôts, frais ni dons, à plein temps, moins ce que tu gardes.
  // Il compte aussi la croissance perdue sur l'argent versé.
  let G=c0;for(let t=1;t<=H;t++){G*=1+r;if(t<=N)G+=(caFull-E-A-L)*gi(t)}G/=defl(H);
  S.forEach(s=>{const keep=s.end;s.cost=G-keep;s.det.find(d=>d[0]==='Coût total')[1]={kind:'costShare',value:{cost:G-keep,keep:keep/G}}});
  // contrôle : le chiffre d'affaires moins les sorties redonne le reste à investir
  S.forEach(s=>{const f=s.det.filter(d=>d[2]==='flow').map(d=>typeof d[1]==='number'?d[1]:d[1].value);s.check=f[0]-f.slice(1,-1).reduce((a,b)=>a+b,0)-f[f.length-1]});
  return {S,caFull,caLow,lowDays,M,ex,L};
}

export {LP,MICRO_MAX,irBar,salaryTaxable,isTax,payLevels,retirementNeed,simulate};
