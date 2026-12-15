// Extrait du paquet officiel modele-social (URSSAF, version épinglée dans package.json) les paramètres
// fiscaux et sociaux que le simulateur calcule lui-même, et les écrit dans src/generated/law.js.
// Les valeurs sont évaluées par le moteur publicodes à la date choisie : rien n'est recopié à la main.
import Engine from 'publicodes'
import rules from 'modele-social'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'

const DATE='01/01/2026'
const pkg=JSON.parse(readFileSync(new URL('../node_modules/modele-social/package.json',import.meta.url)))
const engine=new Engine(rules,{logger:{log(){},warn(){},error(){}}})
engine.setSituation({date:`'${DATE}'`})

const num=(expr)=>{const n=engine.evaluate(expr).nodeValue;if(typeof n!=='number'||!isFinite(n))throw new Error(`Pas de valeur numérique pour ${JSON.stringify(expr)}`);return n}
const pct=expr=>num(expr)/100
const src={}
const take=(key,value,rule)=>{src[key]={rule,package:`modele-social@${pkg.version}`};return value}

// Barème de l'impôt sur le revenu, par part : plafonds de tranche évalués à la date choisie
const IR='impôt . foyer fiscal . impôt sur le revenu'
const scale=rules[`${IR} . impôt brut . par part`]['barème'].tranches
const brackets=scale.map((t,i)=>{
 const rate=num({valeur:t.taux})/100
 if(t.plafond===undefined)return [null,rate]
 const ceil=typeof t.plafond==='string'?num(`${IR} . impôt brut . par part . ${t.plafond}`):num(t.plafond)
 return [ceil,rate]})
const decote=rules[`${IR} . décote`]
engine.setSituation({date:`'${DATE}'`})
const law={
 date:DATE,
 irBrackets:take('irBrackets',brackets,`${IR} . impôt brut . par part`),
 decoteSingle:take('decoteSingle',num(decote.variations.find(v=>v.sinon).sinon),`${IR} . décote`),
 decoteRate:take('decoteRate',parseFloat(decote.abattement)/100,`${IR} . décote`),
 salaryAllowance:take('salaryAllowance',{
   rate:0.1,
   max:num(rules['impôt . foyer fiscal . revenu imposable . revenu d\'activité abattu'].abattement.plafond),
   min:num(rules['impôt . foyer fiscal . revenu imposable . revenu d\'activité abattu'].abattement.plancher)},
   'impôt . foyer fiscal . revenu imposable . revenu d\'activité abattu'),
 pass:take('pass',num('plafond sécurité sociale')*12,'plafond sécurité sociale'),
 isReduced:take('isReduced',pct('entreprise . imposition . IS . montant . taux réduit'),'entreprise . imposition . IS . montant'),
 isNormal:take('isNormal',pct('entreprise . imposition . IS . montant . taux normal'),'entreprise . imposition . IS . montant'),
 isReducedCeiling:take('isReducedCeiling',num(rules['entreprise . imposition . IS . montant'].variations[0].alors['barème'].tranches[0].plafond),'entreprise . imposition . IS . montant'),
 microCeiling:take('microCeiling',num("entreprise . chiffre d'affaires . seuil micro . libérale"),"entreprise . chiffre d'affaires . seuil micro . libérale"),
}
// Dividendes : PFU (part impôt), prélèvements sociaux, CSG déductible, abattement de 40 %
const div=rules['bénéficiaire . dividendes . cotisations et contributions'].avec
engine.setSituation({date:`'${DATE}'`,'impôt . méthode de calcul':"'PFU'"})
const pfuIr=num({valeur:rules['impôt . dividendes . PFU'].produit[1]})/100
const psRate=['CSG non déductible','CSG déductible','CRDS','prélèvement de solidarité'].reduce((a,k)=>a+num({valeur:div[k].produit[1]})/100,0)
engine.setSituation({date:`'${DATE}'`,'impôt . méthode de calcul':"'barème standard'"})
const csgDed=num({valeur:div['CSG déductible'].produit[1]})/100
law.pfuIr=take('pfuIr',pfuIr,'impôt . dividendes . PFU')
law.socialLevies=take('socialLevies',+psRate.toFixed(4),'bénéficiaire . dividendes . cotisations et contributions')
law.csgDeductible=take('csgDeductible',csgDed,'bénéficiaire . dividendes . cotisations et contributions . CSG déductible')
law.dividendAllowance=take('dividendAllowance',parseFloat(rules['bénéficiaire . dividendes . imposables'].somme[0].abattement)/100,'bénéficiaire . dividendes . imposables')
// Micro-entreprise libérale (BNC) : part du chiffre d'affaires imposable après l'abattement forfaitaire
const microSit={date:`'${DATE}'`,'entreprise . catégorie juridique':"'EI'",'entreprise . imposition':"'IR'",'entreprise . imposition . IR . régime micro-fiscal':'oui','entreprise . activité . nature':"'libérale'",'dirigeant . auto-entrepreneur':'oui',"entreprise . chiffre d'affaires":'50000 €/an'}
engine.setSituation(microSit)
law.microTaxableShare=take('microTaxableShare',+(num({valeur:'entreprise . imposition . régime . micro-entreprise . revenu abattu',unité:'€/an'})/50000).toFixed(4),'entreprise . imposition . régime . micro-entreprise . revenu abattu')
law.package=`modele-social@${pkg.version}`
law.sources=src

mkdirSync(new URL('../src/generated/',import.meta.url),{recursive:true})
writeFileSync(new URL('../src/generated/law.js',import.meta.url),
 `// Fichier généré par scripts/extract-law.mjs depuis modele-social@${pkg.version}. Ne pas modifier à la main.\nexport const LAW_PKG=${JSON.stringify(law,null,1)};\n`)
console.log(`modele-social@${pkg.version}, date ${DATE}`);console.log(JSON.stringify({...law,sources:undefined}))
