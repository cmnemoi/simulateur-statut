import type { Comparaison, Paire } from "../../core/application/comparaison.ts";
import {
  type CleDeLigne,
  LIBELLES,
  type LigneDeDetail,
  type Rapport,
  type StrategieClassee,
} from "../../core/application/rapport.ts";
import type { SessionDeSimulation } from "../../core/application/session-de-simulation.ts";
import { afficheLigne, enEuros, enMilliers } from "../formats.ts";
import { ancetreClique, type Gabarit } from "./dom.ts";

const ABSENTE = "—";
const ECART_NEGLIGEABLE = 0.005;
const MOINS_C_EST_MIEUX = new Set<CleDeLigne>(["expenses", "fees", "contributions", "taxes"]);
const SANS_JUGEMENT = new Set<CleDeLigne>(["revenue", "donations", "living"]);
const PIED =
  "« Net pour toi » : ce que tu toucherais en retirant ce que tu as investi, sans les gains. En société, l'IS taxe les gains chaque année ; en PEA ou en CTO perso, seulement à la vente. Le classement en tient compte.";

type DeuxTextes = readonly [premier: string, second: string];
type DeuxMontants = readonly [premier: number, second: number];

/** Deux stratégies côte à côte, de l'euro facturé à la poche du freelance. */
export class TableauComparatif {
  readonly #gabarit: Gabarit;
  #horizon: Rapport["horizon"] | null = null;
  #classement: readonly StrategieClassee[] = [];

  constructor(gabarit: Gabarit, session: SessionDeSimulation, comparaison: Comparaison) {
    this.#gabarit = gabarit;
    gabarit.element("cmpFoot").textContent = PIED;
    gabarit.element("cmpc").addEventListener("change", (evenement) => {
      const liste = ancetreClique(evenement, "select");
      const choisie = this.#classement.find(
        ({ key }) => liste instanceof HTMLSelectElement && key === liste.value,
      );
      if (!choisie) return;
      if (liste?.id === "cmpA") comparaison.choisitLaPremiere(choisie.key);
      else comparaison.choisitLaSeconde(choisie.key);
    });
    session.ecoute(({ rapport }) => {
      this.#horizon = rapport.horizon;
      this.#classement = rapport.ranking;
    });
    comparaison.ecoute((paire) => this.#affiche(paire));
  }

  #affiche(paire: Paire | null): void {
    if (!paire || !this.#horizon) {
      this.#gabarit.element("cmp").innerHTML = "";
      return;
    }
    const { premiere, seconde } = paire;
    this.#gabarit.element("cmpc").innerHTML =
      `<label for="cmpA">Comparer</label>${this.#listeDesStrategies("cmpA", premiere)}<label for="cmpB">avec</label>${this.#listeDesStrategies("cmpB", seconde)}`;
    this.#gabarit.element("cmp").innerHTML =
      `<thead><tr><th scope="col"><span class="sr">Ligne</span></th><th scope="col">${premiere.name}</th><th scope="col">${seconde.name}</th></tr></thead><tbody>${corpsDe(paire, this.#horizon.endAge)}</tbody>`;
    const moyenne =
      premiere.investedIsAverage || seconde.investedIsAverage
        ? " En micro, les montants sont une moyenne sur tes années de travail."
        : "";
    this.#gabarit.element("cmpNote").textContent =
      `Première année. Clique sur une stratégie du classement pour la comparer à la première.${moyenne}`;
  }

  #listeDesStrategies(id: string, choisie: StrategieClassee): string {
    const options = this.#classement.map(
      (strategie) =>
        `<option value="${strategie.key}"${strategie === choisie ? " selected" : ""}>${strategie.name}</option>`,
    );
    return `<select id="${id}" data-c="${id.slice(-1)}">${options.join("")}</select>`;
  }
}

function corpsDe(paire: Paire, ageDuBilan: number): string {
  const repartition = paire.premiere.details
    .filter(({ group }) => group === "flow")
    .flatMap((ligne) => {
      const jumelle = paire.seconde.details.find(({ key }) => key === ligne.key);
      return jumelle ? [lignesComparees(paire, ligne, jumelle)] : [];
    });
  return [...repartition, ...bilanDeLaPaire(paire, ageDuBilan)].join("");
}

function lignesComparees(paire: Paire, ligne: LigneDeDetail, jumelle: LigneDeDetail): string {
  const textes: DeuxTextes = [afficheLigne(ligne), afficheLigne(jumelle)];
  if (ligne.kind === "eurResult") {
    const classes = reperes([montantDe(ligne), montantDe(jumelle)], "haut");
    return passageParLaHolding(paire) + rangee("Investi", textes, { classes, rangee: "tot sp" });
  }
  const classes: DeuxTextes = SANS_JUGEMENT.has(ligne.key)
    ? ["", ""]
    : reperes(
        [montantDe(ligne), montantDe(jumelle)],
        MOINS_C_EST_MIEUX.has(ligne.key) ? "bas" : "haut",
      );
  return rangee(ligne.label, textes, { classes }) + sousLignes(paire, ligne.key);
}

/** Les sous-lignes n'apprennent rien si chaque total n'a qu'une seule origine. */
function sousLignes({ premiere, seconde }: Paire, total: CleDeLigne): string {
  const deCeTotal = ({ details }: StrategieClassee) =>
    details.filter((ligne) => ligne.group === "sub" && ligne.parentKey === total);
  const [unes, autres] = [deCeTotal(premiere), deCeTotal(seconde)];
  if (unes.length <= 1 && autres.length <= 1) return "";
  return rangeesDe(unes, autres, "subr");
}

function passageParLaHolding({ premiere, seconde }: Paire): string {
  const deLaHolding = ({ details }: StrategieClassee) =>
    details.filter(({ group }) => group === "hold");
  const [unes, autres] = [deLaHolding(premiere), deLaHolding(seconde)];
  if (unes.length === 0 && autres.length === 0) return "";
  const avantHolding = (strategie: StrategieClassee) => {
    const dividendes = strategie.details.find((ligne) => ligne.key === "holdingDividends");
    return dividendes ? dividendes.value : strategie.investedPerYear;
  };
  const dividendes: DeuxTextes = [
    texteDe(unes, "holdingDividends"),
    texteDe(autres, "holdingDividends"),
  ];
  const estUneDepense = ({ key }: LigneDeDetail) => key !== "holdingDividends";
  return (
    rangee(
      "Reste après charges, impôts et dons",
      [enEuros(avantHolding(premiere)), enEuros(avantHolding(seconde))],
      { rangee: "tot sp" },
    ) +
    rangee("Dont versé à une holding", dividendes, { rangee: "subr" }) +
    rangeesDe(unes.filter(estUneDepense), autres.filter(estUneDepense))
  );
}

function bilanDeLaPaire({ premiere, seconde }: Paire, ageDuBilan: number): string[] {
  const textes = (cle: CleDeLigne): DeuxTextes => [
    texteDe(premiere.details, cle),
    texteDe(seconde.details, cle),
  ];
  const nets: DeuxMontants = [netSansGains(premiere), netSansGains(seconde)];
  const finals: DeuxMontants = [premiere.finalNet, seconde.finalNet];
  const couts: DeuxMontants = [coutTotal(premiere), coutTotal(seconde)];
  const ecart = Math.abs(nets[0] - nets[1]);
  const gagnante = nets[0] > nets[1] ? premiere : seconde;
  const texteDeLEcart = ecart < 1 ? "aucun" : `+${enEuros(ecart)} pour ${gagnante.name}`;
  return [
    rangee(LIBELLES.placement, textes("placement"), { classes: ["tx", "tx"] }),
    rangee(LIBELLES.exitTax, textes("exitTax"), { classes: ["tx", "tx"] }),
    rangee("Net pour toi, hors gains", [enEuros(nets[0]), enEuros(nets[1])], {
      classes: reperes(nets, "haut"),
      rangee: "tot sp",
    }),
    `<tr class="gapr"><th scope="row">Écart sur cette année</th><td colspan="2">${texteDeLEcart}</td></tr>`,
    rangee(
      `Net à ${ageDuBilan} ans, gains compris (classement)`,
      [enMilliers(finals[0]), enMilliers(finals[1])],
      { classes: reperes(finals, "haut"), rangee: "sp" },
    ),
    rangee(
      "Coût total : impôts, charges, frais et dons sur toute la période",
      [enMilliers(couts[0]), enMilliers(couts[1])],
      { classes: reperes(couts, "bas") },
    ),
  ];
}

/** Ce que le freelance toucherait en retirant tout de suite ce qu'il vient d'investir. */
function netSansGains(strategie: StrategieClassee): number {
  const sortie = chiffreCle(strategie, "exitTax");
  const tauxDeSortie = sortie.kind === "exitAll" ? sortie.value : 0;
  return strategie.investedPerYear * (1 - tauxDeSortie);
}

function coutTotal(strategie: StrategieClassee): number {
  return chiffreCle(strategie, "totalCost").value.cost;
}

/** Une ligne présente dans tous les rapports, avec le type de valeur de sa clé. */
function chiffreCle<Cle extends "totalCost" | "exitTax">(
  { details, name }: StrategieClassee,
  cle: Cle,
): Extract<LigneDeDetail, { key: Cle }> {
  const trouvee = details.find(
    (ligne): ligne is Extract<LigneDeDetail, { key: Cle }> => ligne.key === cle,
  );
  if (!trouvee) throw new Error(`Ligne absente du rapport : ${cle}, ${name}`);
  return trouvee;
}

function texteDe(lignes: readonly LigneDeDetail[], cle: CleDeLigne): string {
  const ligne = lignes.find(({ key }) => key === cle);
  return ligne ? afficheLigne(ligne) : ABSENTE;
}

function montantDe(ligne: LigneDeDetail): number {
  return typeof ligne.value === "number" ? ligne.value : 0;
}

/** Signale le meilleur des deux montants, si l'écart se voit. */
function reperes([premier, second]: DeuxMontants, meilleurCote: "haut" | "bas"): DeuxTextes {
  const ecartVisible = Math.max(
    1,
    ECART_NEGLIGEABLE * Math.max(Math.abs(premier), Math.abs(second)),
  );
  if (Math.abs(premier - second) <= ecartVisible) return ["", ""];
  const premierGagne = meilleurCote === "bas" ? premier < second : premier > second;
  return premierGagne ? ["best", ""] : ["", "best"];
}

function rangeesDe(
  unes: readonly LigneDeDetail[],
  autres: readonly LigneDeDetail[],
  classe = "",
): string {
  const cles = new Set([...unes, ...autres].map(({ key }) => key));
  return [...cles]
    .map((cle) =>
      rangee(LIBELLES[cle], [texteDe(unes, cle), texteDe(autres, cle)], { rangee: classe }),
    )
    .join("");
}

function rangee(
  libelle: string,
  [premier, second]: DeuxTextes,
  classes: { classes?: DeuxTextes; rangee?: string } = {},
): string {
  const [unePart, autrePart] = classes.classes ?? ["", ""];
  return `<tr${attributClasse(classes.rangee)}><th scope="row">${libelle}</th><td${attributClasse(unePart)}>${premier}</td><td${attributClasse(autrePart)}>${second}</td></tr>`;
}

function attributClasse(classe = ""): string {
  return classe ? ` class="${classe}"` : "";
}
