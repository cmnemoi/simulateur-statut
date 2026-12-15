// Adaptateur URSSAF : le moteur de mon-entreprise (publicodes + modele-social) dans un worker.
// Entrée : niveaux de rémunération annuels. Sortie : taux de cotisations et ratios net imposable / net.
import Engine from 'publicodes'
import rules from 'modele-social'
import pkg from 'modele-social/package.json' with {type:'json'}
const engine=new Engine(rules,{logger:{log(){},warn(){},error(){}}})
const val=(sit,rule)=>{engine.setSituation(sit);const v=engine.evaluate({valeur:rule,unité:'€/an'}).nodeValue;if(typeof v!=='number'||!isFinite(v))throw new Error(rule);return v}
const eurl={'entreprise . catégorie juridique':"'SARL'",'entreprise . associés':"'unique'",'entreprise . imposition':"'IS'"}
const sasu={'entreprise . catégorie juridique':"'SAS'",'entreprise . associés':"'unique'",'entreprise . imposition':"'IS'"}
const micro={'entreprise . catégorie juridique':"'EI'",'entreprise . imposition':"'IR'",'entreprise . imposition . IR . régime micro-fiscal':'oui','entreprise . activité . nature':"'libérale'",'dirigeant . auto-entrepreneur':'oui'}
const e=n=>`${Math.round(n)} €/an`
const num=(sit,rule,unit)=>{engine.setSituation(sit);const v=engine.evaluate(unit?{valeur:rule,unité:unit}:rule).nodeValue;return typeof v==='number'&&isFinite(v)?v:0};
// droits d'une année : base (€/mois si toute la carrière à ce revenu), comp (€/an de pension gagnés), trimestres
const rights=(sit,kind)=>{const base=num(sit,'protection sociale . retraite . base','€/mois'),trim=num(sit,'protection sociale . retraite . trimestres');
  const comp=kind==='sal'?num(sit,'protection sociale . retraite . complémentaire . points acquis','point/an')*num(sit,'protection sociale . retraite . complémentaire . valeur du point')
    :num(sit,'protection sociale . retraite . complémentaire . RCI','€/an'); // points RCI de l'année × valeur du point, par le moteur
  return {base,comp,trim}};
self.onmessage=({data:{id,live,rem,liveSal,ca,caLow,pBase,qBase,need}})=>{
  try{
    const sL={...eurl,'dirigeant . rémunération . net':e(live)};
    const tnsLive=val(sL,'dirigeant . rémunération . totale')/live-1, impTns=val(sL,'dirigeant . rémunération . net . imposable')/live;
    const tnsRem=rem/val({...eurl,'dirigeant . rémunération . totale':e(rem)},'dirigeant . rémunération . net')-1;
    const sS={...sasu,'salarié . rémunération . net . à payer avant impôt':e(liveSal)};
    const chSal=val(sS,'salarié . coût total employeur')/liveSal-1, impSal=val(sS,'salarié . rémunération . net . imposable')/liveSal;
    const microCot=val({...micro,"entreprise . chiffre d'affaires":e(ca)},'dirigeant . auto-entrepreneur . cotisations et contributions')/ca;
    // portage : salarié cadre, à partir de ce que la société de portage reverse après ses frais (coût employeur)
    const cost=c=>({'salarié . coût total employeur':e(Math.max(1,c)),'salarié . contrat . statut cadre':'oui'});
    const pNetE=val(cost(pBase),'salarié . rémunération . net . à payer avant impôt'),chPortEng=pBase/pNetE-1,impPort=val(cost(pBase),'salarié . rémunération . net . imposable')/pNetE;
    const sal=c=>({...cost(c),'entreprise . catégorie juridique':"'SAS'"}),ae=c=>({...micro,"entreprise . chiffre d'affaires":e(c)});
    const ret={eurlRem:rights({...eurl,'dirigeant . rémunération . totale':e(rem)},'ti'),eurlLive:rights(sL,'ti'),sasLive:rights(sS,'sal'),
      microFull:rights(ae(ca),'ae'),microLow:rights(ae(caLow),'ae'),portage:rights(sal(pBase),'sal'),portQ:qBase>0?rights(sal(qBase),'sal'):{base:0,comp:0,trim:0},
      baseMax:num({...eurl,'dirigeant . rémunération . totale':'1000000 €/an'},'protection sociale . retraite . base','€/mois')};
    // dividendes d'EURL en FIRE (sans rémunération) : cotisations TNS et CSG déductible, pour des retraits autour du besoin annuel
    const TI='dirigeant . indépendant . cotisations et contributions';
    const eurlDivGrid=[0.6,0.8,1,1.2,1.4,1.6,1.8,2,2.3,2.6,3,3.5].map(f=>{const W=Math.max(1000,need*f),s={...eurl,'dirigeant . indépendant . revenu professionnel':e(W)};
      const cot=val(s,TI),csg=val(s,TI+' . CSG-CRDS'),nd=val(s,TI+' . non déductibles');return [W,cot,Math.max(0,csg-nd)]});
    self.postMessage({id,rates:{tnsLive,tnsRem,impTns,chSal,impSal,microCot,chPortEng,impPort,ret,eurlDivGrid}});
  }catch(err){self.postMessage({id,error:String(err&&err.message||err)})}
}
self.postMessage({ready:true,version:`modele-social ${pkg.version}`})
