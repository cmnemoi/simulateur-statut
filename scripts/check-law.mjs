// Vérifie que les fonctions du simulateur donnent les mêmes montants que le moteur officiel modele-social.
// Le build échoue au moindre écart : si le paquet change de règle, on le voit avant de publier.
import Engine from 'publicodes'
import rules from 'modele-social'
import * as M from '../src/model.js'

const engine=new Engine(rules,{logger:{log(){},warn(){},error(){}}})
const ev=(sit,rule)=>{engine.setSituation({date:`'${M.LP.date}'`,...sit});return engine.evaluate({valeur:rule,unité:'€/an'}).nodeValue}
const eur=n=>`${n} €/an`
let fails=0
const check=(label,ours,official,tol=0.5)=>{if(typeof official!=='number'){fails++;console.log(`ÉCHEC  ${label} : le moteur ne donne pas de valeur`);return}const ok=Math.abs(ours-official)<=tol;if(!ok)fails++;console.log(`${ok?'ok ':'ÉCART'}  ${label} : simulateur ${ours.toFixed(2)}, moteur ${official.toFixed(2)}`)}

// Impôt sur le revenu d'une personne seule sur un revenu d'activité : abattement de 10 % (plancher, plafond), barème, décote
for(const x of [8000,15000,20000,30000,47464,90000,200000]){
 const sit={"impôt . foyer fiscal . revenu imposable . revenu d'activité":eur(x),'impôt . foyer fiscal . situation de famille':"'célibataire'"}
 check(`IR sur ${x} € de revenu d'activité`,M.irBar(M.salaryTaxable(x)),ev(sit,'impôt . foyer fiscal . impôt sur le revenu'))
}
// Impôt sur les sociétés, taux réduit puis normal
for(const p of [10000,42500,60000,250000])
 check(`IS sur ${p} € de bénéfice`,M.isTax(p,true),ev({'entreprise . imposition':"'IS'",'entreprise . imposition . IS . résultat imposable':eur(p)},'entreprise . imposition . IS . montant'))
// Dividendes au PFU : impôt et prélèvements sociaux
for(const d of [10000,50000]){
 const sit={'entreprise . catégorie juridique':"'SAS'",'entreprise . associés':"'unique'",'entreprise . imposition':"'IS'",'bénéficiaire':'oui','impôt . méthode de calcul':"'PFU'",'bénéficiaire . dividendes . bruts':eur(d)}
 check(`Prélèvements sociaux sur ${d} € de dividendes`,M.LP.socialLevies*d,ev(sit,'bénéficiaire . dividendes . cotisations et contributions'))
 check(`PFU (part impôt) sur ${d} € de dividendes`,M.LP.pfuIr*d,ev(sit,'impôt . dividendes . PFU'))
}
// Dividendes au barème : base imposable après l'abattement de 40 % et la CSG déductible (le barème est vérifié plus haut)
for(const d of [20000,40000,80000]){
 const sit={'entreprise . catégorie juridique':"'SAS'",'entreprise . associés':"'unique'",'entreprise . imposition':"'IS'",'bénéficiaire':'oui','impôt . méthode de calcul':"'barème standard'",'bénéficiaire . dividendes . bruts':eur(d),'impôt . foyer fiscal . situation de famille':"'célibataire'"}
 check(`Base imposable au barème de ${d} € de dividendes`,(1-M.LP.dividendAllowance-M.LP.csgDeductible)*d,ev(sit,'bénéficiaire . dividendes . imposables'))
}
if(fails){console.error(`${fails} écart(s) avec le moteur officiel`);process.exit(1)}
console.log(`Toutes les règles recalculées par le simulateur concordent avec ${M.LP.package}.`)
