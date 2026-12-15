import {scenario} from '../dsl/scenario.ts'

/** @spec micro::reste-sous-le-plafond */
scenario('un chiffre d\'affaires égal au plafond reste une année pleine', async simulateur => {
  await simulateur.etantDonneUnFreelance({tjm: 400, joursParAn: 209})
  await simulateur.alorsLePatrimoineNetEst('micro', {milliersDEuros: 340})
  await simulateur.alorsLePatrimoineNetEst('microPortage', {milliersDEuros: 340})
})

/** @spec micro::reste-sous-le-plafond */
scenario('un jour de plus oblige la micro à facturer moins une année sur deux', async simulateur => {
  await simulateur.etantDonneUnFreelance({tjm: 400, joursParAn: 210})
  await simulateur.alorsLePatrimoineNetEst('micro', {milliersDEuros: 346})
  await simulateur.alorsLePatrimoineNetEst('microPortage', {milliersDEuros: 352})
})
