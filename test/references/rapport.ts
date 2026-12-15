import { DEFAULTS, buildReport, runSimulation } from "../../src/app.js";
import { payLevels } from "../../src/model.js";

type Rapport = Record<string, unknown> & {
  series: { ages: number[]; net: Record<string, number[]> };
};

const ANS_ENTRE_DEUX_POINTS = 5;

/** Ce que l'utilisateur obtient pour ces réglages, sans les textes de loi ni la répétition des saisies. */
export function rapportDeReference(
  reglages: Record<string, unknown>,
  taux: object | null,
): Record<string, unknown> {
  const complets = { ...DEFAULTS, ...reglages };
  const rapport = buildReport(
    complets,
    runSimulation(complets, taux),
    new Date("2026-12-15"),
  ) as Rapport;
  const garde = (_: unknown, index: number) =>
    index % ANS_ENTRE_DEUX_POINTS === 0 || index === rapport.series.ages.length - 1;
  const net = Object.fromEntries(
    Object.entries(rapport.series.net).map(([cle, valeurs]) => [cle, valeurs.filter(garde)]),
  );
  const { format, version, scenario, money, horizon, exit, socialCharges, summary, ranking } =
    rapport;
  const niveauxEnvoyesAuMoteur = payLevels({ ...complets, ...taux }) as object;
  const series = { ages: rapport.series.ages.filter(garde), net };
  // le passage par JSON retire les champs indéfinis, comme l'export
  return JSON.parse(
    JSON.stringify({
      format,
      version,
      niveauxEnvoyesAuMoteur,
      scenario,
      money,
      horizon,
      exit,
      socialCharges,
      summary,
      ranking,
      series,
    }),
  ) as Record<string, unknown>;
}
