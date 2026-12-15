import { BilanAnnuel } from "./bilan-annuel.ts";
import type { Contexte } from "./contexte.ts";
import type { ImpotDeSortie } from "./fiscalite/sortie.ts";
import { CapitalDejaInvesti } from "./placements/capital-deja-investi.ts";
import type { Placement } from "./placements/placement.ts";
import { PortefeuillePersonnel } from "./placements/portefeuille-personnel.ts";
import type { Pension } from "./social/pension.ts";
import type { Strategie } from "./strategies/strategie.ts";
import { Montant } from "./valeurs/montant.ts";
import { RendementReel } from "./valeurs/rendement-reel.ts";
import { Solde } from "./valeurs/solde.ts";
import { Versement } from "./valeurs/versement.ts";

/** Ce que devient le freelance, de la première année au bilan, s'il suit une stratégie. */
export class Trajectoire {
  readonly strategie: Strategie;
  /** Le bilan moyen des années de travail, affiché et jugé. */
  readonly bilanMoyen: BilanAnnuel;
  readonly pension: Pension | null;
  readonly impotDesGainsPersonnels: ImpotDeSortie;
  /** Le patrimoine net à la fin de chaque année, dans l'unité choisie. */
  readonly patrimoineNet: readonly Montant[];
  readonly #contexte: Contexte;
  readonly #rendementReel: RendementReel;

  constructor(strategie: Strategie, pension: Pension | null, contexte: Contexte) {
    this.strategie = strategie;
    const bilans = contexte.horizon.anneesTravaillees((annee) => strategie.bilan(annee));
    this.bilanMoyen = BilanAnnuel.moyenne(bilans);
    this.pension = pension;
    this.impotDesGainsPersonnels = contexte.sortie.gains();
    this.#contexte = contexte;
    this.#rendementReel = new RendementReel(
      contexte.inflation.rendementReel(contexte.reglages.rendement),
    );
    this.patrimoineNet = this.#additionne(this.#placements(bilans));
  }

  patrimoineALArret(): Montant {
    return this.patrimoineNet[this.#contexte.horizon.anneesDeTravail - 1] ?? Montant.ZERO;
  }

  /** Le montant qui classe les stratégies. @spec classement::suit-le-patrimoine-net */
  patrimoineFinal(): Montant {
    const patrimoine = this.patrimoineNet.at(-1) ?? Montant.ZERO;
    return this.#contexte.reglages.pensionComptee
      ? patrimoine.plus(this.capitalDeLaPension())
      : patrimoine;
  }

  capitalDeLaPension(): Montant {
    const { horizon, reglages, unite } = this.#contexte;
    if (!this.pension) return Montant.ZERO;
    return unite.depuisEurosConstants(
      this.pension.capitalEquivalent(
        horizon.ageDuBilan(),
        reglages.esperanceDeVie,
        this.#rendementReel,
      ),
      horizon.duree,
    );
  }

  /** Le capital qui permet d'arrêter : il paie tout jusqu'à la pension, puis ce qu'elle ne couvre pas. */
  capitalPourArreter(): Montant {
    const { freelance, horizon, reglages } = this.#contexte;
    if (!this.pension || !reglages.pensionComptee)
      return capitalPourVivreSansPension(this.#contexte);
    const anneesSansPension = Math.max(0, this.pension.ageDeDepart - horizon.ageDArret);
    const complement = freelance.besoinAnnuel
      .auDelaDe(this.pension.annuelle())
      .divisePar(reglages.tauxDeRetraitSur);
    const capital = this.#rendementReel
      .capitalPourUneRente(freelance.besoinAnnuel, anneesSansPension)
      .plus(this.#rendementReel.valeurActuelle(complement, anneesSansPension));
    return this.#contexte.unite.depuisEurosConstants(capital, horizon.anneesDeTravail);
  }

  couvreLaRetraite(): boolean {
    return !this.capitalPourArreter().depasse(this.patrimoineALArret());
  }

  #placements(bilans: readonly BilanAnnuel[]): Placement[] {
    const { horizon, inflation, pfu, reglages } = this.#contexte;
    const { rendement } = reglages;
    const impotDesGains = this.impotDesGainsPersonnels;
    const enSociete = this.strategie.argentEnSociete;
    const soldes = bilans.map((bilan) => (enSociete ? bilan.soldeHorsSociete() : bilan.solde()));
    const portefeuille = new PortefeuillePersonnel(Solde.enVersements(soldes), {
      horizon,
      inflation,
      rendement,
      placeSurLePea: Montant.euros(reglages.placeSurLePea),
      pfu,
      impotDesGains,
    });
    const capital = new CapitalDejaInvesti({
      capital: Versement.de(Montant.euros(reglages.capitalDejaInvesti)),
      rendement,
      impotDesGains,
      horizon,
    });
    return enSociete ? [portefeuille, capital, enSociete.placement] : [portefeuille, capital];
  }

  #additionne(placements: readonly Placement[]): Montant[] {
    const valeursDesPlacements = placements.map((placement) => placement.valeursNettes());
    return this.#contexte.horizon
      .annees()
      .map((annee) =>
        this.#contexte.unite.depuisEurosCourants(
          Montant.somme(valeursDesPlacements.map((valeurs) => valeurs[annee - 1] ?? Montant.ZERO)),
          annee,
        ),
      );
  }
}

export function capitalPourVivreSansPension({
  freelance,
  horizon,
  reglages,
  unite,
}: Contexte): Montant {
  return unite.depuisEurosConstants(
    freelance.besoinAnnuel.divisePar(reglages.tauxDeRetraitSur),
    horizon.anneesDeTravail,
  );
}

/** Ce que le freelance aurait sans charges, impôts, frais ni dons : la mesure du coût total. */
export function patrimoineSansPrelevements(contexte: Contexte): Montant {
  const { activite, freelance, horizon, inflation, reglages, unite } = contexte;
  const epargne = activite.chiffreDAffaires
    .moins(activite.depenses())
    .moins(freelance.besoinAnnuel);
  const valeurs = horizon.parcours(Montant.euros(reglages.capitalDejaInvesti), (valeur, annee) =>
    valeur
      .fois(1 + reglages.rendement)
      .plus(horizon.estTravaillee(annee) ? inflation.indexe(epargne, annee) : Montant.ZERO),
  );
  return unite.depuisEurosCourants(valeurs.at(-1) ?? Montant.ZERO, horizon.duree);
}
