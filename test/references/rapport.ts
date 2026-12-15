import {DEFAULTS, buildReport, runSimulation} from '../../src/app.js'
import {payLevels} from '../../src/model.js'

const ANS_ENTRE_DEUX_POINTS = 5

/** Ce que l'utilisateur obtient pour ces réglages, sans les textes de loi ni la répétition des saisies. */
export function rapportDeReference(reglages: Record<string, unknown>, taux: object | null): Record<string, unknown> {
  const complets = {...DEFAULTS, ...reglages}
  const {format, version, scenario, money, horizon, exit, socialCharges, summary, ranking, series} =
    buildReport(complets, runSimulation(complets, taux), new Date('2026-12-15'))
  const garde = (_: unknown, index: number) => index % ANS_ENTRE_DEUX_POINTS === 0 || index === series.ages.length - 1
  const net = Object.fromEntries(Object.entries(series.net as Record<string, number[]>).map(([cle, valeurs]) => [cle, valeurs.filter(garde)]))
  // le passage par JSON retire les champs indéfinis, comme l'export
  return JSON.parse(JSON.stringify({format, version, niveauxEnvoyesAuMoteur: payLevels({...complets, ...taux}), scenario, money, horizon, exit, socialCharges, summary, ranking, series: {ages: series.ages.filter(garde), net}}))
}
