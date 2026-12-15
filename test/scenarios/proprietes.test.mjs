import test from 'node:test'
import assert from 'node:assert/strict'
import {DEFAULTS,buildReport,runSimulation} from '../../src/app.js'

const simulate=(changes={})=>runSimulation({...DEFAULTS,...changes},null)

// Les sorties (eurOut) se retranchent du chiffre d'affaires ; le loyer du bureau, versé à toi, s'y ajoute.
const balance=s=>{
 const lines=s.lines.filter(l=>l.group==='flow'||l.group==='hold'&&l.kind==='eurOut')
 const total=kind=>lines.filter(l=>l.kind===kind).reduce((sum,l)=>sum+l.value,0)
 return total('eur')-total('eurOut')-total('eurResult')
}

test('chaque euro facturé est réparti, sans reste, dans toutes les stratégies viables',()=>{
 for(const changes of [{},{tjm:350},{officeM2:10},{donRed:true}])
  for(const s of simulate(changes).ranked.filter(s=>!s.deficit)){
   const gap=balance(s)
   assert.ok(Math.abs(gap)<0.01,`${s.n} : écart de ${gap} €`)
  }
})

test('le classement va du plus grand au plus petit patrimoine net',()=>{
 const nets=simulate().ranked.map(s=>s.end)
 assert.equal(nets.length,11)
 assert.deepEqual(nets,[...nets].sort((a,b)=>b-a))
})

test('un capital de départ ne change pas le classement',()=>{
 const order=sim=>sim.ranked.map(s=>s.k)
 assert.deepEqual(order(simulate({cap0:100000})),order(simulate()))
})

test('les trois montages contestables sont signalés',()=>{
 const risky=simulate().ranked.filter(s=>s.risk).map(s=>s.k).sort()
 assert.deepEqual(risky,['eurlHold','microPortage','sasuAll'])
})

test("l'export reprend le classement affiché",()=>{
 const sim=simulate(),dto=buildReport(DEFAULTS,sim,new Date('2026-12-15'))
 assert.deepEqual(dto.ranking.map(r=>r.finalNet),sim.ranked.map(s=>s.end))
})
