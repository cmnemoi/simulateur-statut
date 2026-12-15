import { Activite } from "./activite.ts";
import { type BureauADomicile, BureauRembourse, BureauSousLoue } from "./bureau-a-domicile.ts";
import { type Dons, DonsAvecRecu, DonsSansRecu } from "./fiscalite/dons.ts";
import { ImpotSurLeRevenu } from "./fiscalite/impot-sur-le-revenu.ts";
import { ImpotSurLesSocietes } from "./fiscalite/impot-sur-les-societes.ts";
import { OptionBareme, Pfu } from "./fiscalite/imposition-du-capital.ts";
import type { Loi } from "./fiscalite/loi.ts";
import { Sortie } from "./fiscalite/sortie.ts";
import { TaxePuma } from "./fiscalite/taxe-puma.ts";
import { Freelance } from "./freelance.ts";
import type { Reglages } from "./reglages.ts";
import { Cotisations } from "./social/cotisations.ts";
import { ageDeLaPension, trimestresApres } from "./social/pension.ts";
import type { TauxDeCotisations } from "./social/taux-de-cotisations.ts";
import { Horizon } from "./valeurs/horizon.ts";
import { Inflation } from "./valeurs/inflation.ts";
import { Montant } from "./valeurs/montant.ts";
import { EurosConstants, EurosCourants, type UniteMonetaire } from "./valeurs/unite-monetaire.ts";

/** Les acteurs communs à toutes les stratégies. */
export interface Contexte {
  reglages: Reglages;
  loi: Loi;
  activite: Activite;
  freelance: Freelance;
  horizon: Horizon;
  inflation: Inflation;
  unite: UniteMonetaire;
  cotisations: Cotisations;
  dons: Dons;
  impotSurLesSocietes: ImpotSurLesSocietes;
  pfu: Pfu;
  taxePuma: TaxePuma;
  sortie: Sortie;
  bureau: BureauADomicile;
}

/** Seul endroit où un réglage choisit entre deux comportements. */
export function contexteDe(reglages: Reglages, loi: Loi, taux: TauxDeCotisations): Contexte {
  const impotSurLeRevenu = new ImpotSurLeRevenu(loi.impotSurLeRevenu);
  const pfu = new Pfu(loi.capital);
  const taxePuma = new TaxePuma(loi.taxePuma);
  const inflation = new Inflation(reglages.inflation);
  const horizon = new Horizon(reglages);
  const dons = reglages.donsAvecRecu
    ? new DonsAvecRecu(reglages.partDonnee, loi.dons)
    : new DonsSansRecu(reglages.partDonnee);
  const besoinAnnuel = Montant.euros(reglages.salaireMensuel * 12);
  const loyerDuBureau = Montant.euros(reglages.bureauEnM2 * reglages.loyerMensuelAuM2 * 12);
  return {
    reglages,
    loi,
    activite: activiteDe(reglages, loi),
    freelance: new Freelance({
      besoinAnnuel,
      partDonnee: reglages.partDonnee,
      impotSurLeRevenu,
      dons,
    }),
    horizon,
    inflation,
    unite: litEnEurosConstants(reglages)
      ? new EurosConstants(inflation)
      : new EurosCourants(inflation),
    cotisations: new Cotisations(taux, loi.dividendesDEurl.tauxDeSecours),
    dons,
    impotSurLesSocietes: new ImpotSurLesSocietes(loi.impotSurLesSocietes),
    pfu,
    taxePuma,
    sortie: new Sortie({
      besoinAnnuel,
      impositions:
        reglages.sortie === "bareme"
          ? [pfu, new OptionBareme(loi.capital, impotSurLeRevenu)]
          : [pfu],
      taxePuma,
      ageDeLaPension: ageDeLaPension(
        trimestresApres(horizon.anneesDeTravail, reglages.trimestresDejaValides),
        horizon.ageDArret,
      ),
    }),
    bureau: reglages.bureauRembourse
      ? new BureauRembourse(loyerDuBureau)
      : new BureauSousLoue(loyerDuBureau, loi.microFoncier, impotSurLeRevenu),
  };
}

/** Sans inflation, les deux unités se confondent. */
export function litEnEurosConstants({ euros, inflation }: Reglages): boolean {
  return euros === "constants" && inflation > 0;
}

function activiteDe(reglages: Reglages, loi: Loi): Activite {
  return new Activite({
    tjm: Montant.euros(reglages.tjm),
    joursParAn: reglages.joursParAn,
    depensesPro: Montant.euros(
      reglages.depensesCourantesMensuelles * 12 +
        reglages.formationAnnuelle +
        reglages.equipementAnnuel,
    ),
    assurances: Montant.euros(reglages.assurancesAnnuelles),
    plafondMicro: loi.micro.plafond,
  });
}
