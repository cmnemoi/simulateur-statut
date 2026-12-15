import { Montant } from "../valeurs/montant.ts";
import type { PointDeLaCourbe, TauxDeCotisations } from "./taux-de-cotisations.ts";

export interface CotisationsSurDividendes {
  total: Montant;
  csgDeductible: Montant;
}

/** Un revenu du travail, vu du net que reçoit le freelance. */
export class RegimeSocial {
  readonly #tauxSurLeNet: number;
  readonly #netImposableParEuroNet: number;

  constructor(tauxSurLeNet: number, netImposableParEuroNet: number) {
    this.#tauxSurLeNet = tauxSurLeNet;
    this.#netImposableParEuroNet = netImposableParEuroNet;
  }

  coutDe(net: Montant): Montant {
    return net.fois(1 + this.#tauxSurLeNet);
  }

  netPour(budget: Montant): Montant {
    return budget.divisePar(1 + this.#tauxSurLeNet);
  }

  netImposable(net: Montant): Montant {
    return net.fois(this.#netImposableParEuroNet);
  }
}

/** Ce que coûte chaque revenu en cotisations. @spec cotisations::preferent-le-moteur-officiel */
export class Cotisations {
  readonly gerantPourVivre: RegimeSocial;
  readonly gerantToutVerse: RegimeSocial;
  readonly salarie: RegimeSocial;
  readonly portage: RegimeSocial;
  readonly #tauxDeLaMicro: number;
  readonly #courbeDesDividendes: readonly PointDeLaCourbe[];
  readonly #tauxDeSecoursDesDividendes: number;

  constructor(taux: TauxDeCotisations, tauxDeSecoursDesDividendes: number) {
    this.gerantPourVivre = new RegimeSocial(taux.gerantPourVivre, taux.imposableDuGerant);
    this.gerantToutVerse = new RegimeSocial(taux.gerantToutVerse, taux.imposableDuGerant);
    this.salarie = new RegimeSocial(taux.salarie, taux.imposableDuSalarie);
    this.portage = new RegimeSocial(taux.portage, taux.imposableDuPortage);
    this.#tauxDeLaMicro = taux.micro;
    this.#courbeDesDividendes = taux.dividendesDEurl ?? [];
    this.#tauxDeSecoursDesDividendes = tauxDeSecoursDesDividendes;
  }

  surChiffreDAffairesDeMicro(chiffreDAffaires: Montant): Montant {
    return chiffreDAffaires.fois(this.#tauxDeLaMicro);
  }

  surDividendesDEurl(dividendes: Montant): CotisationsSurDividendes {
    const [premier] = this.#courbeDesDividendes;
    const dernier = this.#courbeDesDividendes.at(-1);
    if (!premier || !dernier)
      return {
        total: dividendes.fois(this.#tauxDeSecoursDesDividendes),
        csgDeductible: Montant.ZERO,
      };

    const retrait = dividendes.enEuros();
    const suivant = this.#courbeDesDividendes.findIndex((point) => retrait <= point.dividendes);
    if (suivant === 0) return proportionnel(premier, retrait);
    const apres = this.#courbeDesDividendes[suivant];
    const avant = this.#courbeDesDividendes[suivant - 1];
    return apres && avant
      ? entreDeuxPoints(avant, apres, retrait)
      : proportionnel(dernier, retrait);
  }
}

function proportionnel(point: PointDeLaCourbe, retrait: number): CotisationsSurDividendes {
  const proportion = retrait / point.dividendes;
  return {
    total: Montant.euros(point.cotisations * proportion),
    csgDeductible: Montant.euros(point.csgDeductible * proportion),
  };
}

function entreDeuxPoints(
  avant: PointDeLaCourbe,
  apres: PointDeLaCourbe,
  retrait: number,
): CotisationsSurDividendes {
  const avancement = (retrait - avant.dividendes) / (apres.dividendes - avant.dividendes);
  const interpole = (debut: number, fin: number) =>
    Montant.euros(debut + avancement * (fin - debut));
  return {
    total: interpole(avant.cotisations, apres.cotisations),
    csgDeductible: interpole(avant.csgDeductible, apres.csgDeductible),
  };
}
