import type { CleDeStrategie } from "../domain/strategies/strategie.ts";
import type { NatureDeReglage } from "./catalogue-des-reglages.ts";

/**
 * Le résultat complet d'une simulation, sans mise en forme : l'écran et les exports ne lisent que lui.
 * C'est aussi le JSON exporté : ses clés sont publiées et ne changent pas.
 * @spec export::reprend-l-ecran
 */
export interface Rapport {
  format: "fire-freelance-simulation";
  version: 1;
  generatedAt: string;
  scenario: { id: string; title: string; question: string };
  money: { currency: "EUR"; basis: "constant-2026" | "nominal"; inflation: number };
  horizon: {
    startAge: number;
    stopAge: number;
    endAge: number;
    yearsWorked: number;
    yearsAfterStop: number;
  };
  exit: { mode: "pfu" | "bareme"; label: string };
  inputs: ValeurDeReglage[];
  settings: ValeurDeReglage[];
  socialCharges: {
    source: string;
    eurlLivingRate: number;
    eurlFullRate: number;
    sasuSalaryRate: number;
    microRate: number;
    portageRate: number;
  };
  law: TextesDeLoi;
  options: { key: string; label: string; enabled: boolean }[];
  summary: {
    revenue: number;
    living: number;
    proExpenses: number;
    microCap: number;
    reducedDays: number | null;
    retirementTarget: number;
    pensionCounted: boolean;
    withdrawalRate: number;
  };
  ranking: StrategieClassee[];
  series: { ages: number[]; net: Partial<Record<CleDeStrategie, number[]>> };
}

export interface ValeurDeReglage {
  key: string;
  label: string;
  kind: NatureDeReglage;
  value: number;
}

export interface TextesDeLoi {
  package: string;
  date: string;
  parameters: Record<string, unknown>;
  sources: Record<string, unknown>;
  manual: Record<string, unknown>;
}

export interface PensionDuRapport {
  monthly: number;
  claimAge: number;
  quarters: number;
  capital: number;
}

export interface StrategieClassee {
  rank: number;
  key: CleDeStrategie;
  name: string;
  description: string;
  deficit: boolean;
  risk: string;
  investedPerYear: number;
  pension: PensionDuRapport | null;
  retirementNeed: number;
  investedIsAverage: boolean;
  netAtStop: number;
  coversRetirement: boolean;
  finalNet: number;
  gapToLeader: number;
  details: LigneDeDetail[];
}

/** Les libellés peuvent changer : le code ne retrouve une ligne que par sa clé. */
export const LIBELLES = {
  monthlyNet: "Net par mois, après impôt",
  invested: "Investi par an",
  totalCost: "Coût total",
  pension: "Pension étatique estimée",
  placement: "Placé sur",
  exitTax: "Impôt de sortie",
  revenue: "Chiffre d'affaires",
  expenses: "Dépenses pro, assurances",
  proExpenses: "Dépenses pro et assurances",
  officeRent: "Loyer de ton bureau",
  fees: "Comptable et frais",
  accounting: "Comptable de la société",
  microFees: "Frais de la micro",
  umbrellaFees: "Frais de gestion du portage",
  contributions: "Charges sociales",
  revenueContributions: "Sur ton chiffre d'affaires",
  payContributions: "Sur ta rémunération",
  dividendContributions: "Sur tes dividendes",
  pumaTax: "Taxe PUMa, faute de revenus d'activité",
  taxes: "Impôts",
  incomeTax: "Impôt sur le revenu",
  corporateTax: "IS de la société",
  dividendTax: "Impôt sur tes dividendes",
  rentTax: "Impôt et prélèvements sur le loyer",
  donations: "Dons",
  living: "Pour vivre",
  holdingDividends: "Versé à la holding en dividendes",
  holdingFees: "Frais de la holding",
  holdingContributions: "Cotisations sur ces dividendes (contestable)",
  holdingTax: "IS de la holding, sur 5 % de ces dividendes",
  rentReceived: "Loyer de ton bureau, versé à toi",
  remainder: "Reste à investir",
} as const;

export type CleDeLigne = keyof typeof LIBELLES;
export type CleDeTotal = "expenses" | "fees" | "contributions" | "taxes";
export type CleDeSousLigne =
  | "proExpenses"
  | "officeRent"
  | "accounting"
  | "microFees"
  | "umbrellaFees"
  | "revenueContributions"
  | "payContributions"
  | "dividendContributions"
  | "pumaTax"
  | "incomeTax"
  | "corporateTax"
  | "dividendTax"
  | "rentTax";

type Texte = { kind: "text"; value: string };
/** La clé d'une ligne fixe la forme de sa valeur. */
type Contenu =
  | { key: "monthlyNet"; group: "key"; kind: "eurMonth"; value: number }
  | { key: "invested"; group: "key"; kind: "eur"; value: number }
  | { key: "totalCost"; group: "key"; kind: "costShare"; value: { cost: number; keep: number } }
  | ({ key: "pension"; group: "key" } & ({ kind: "pension"; value: PensionDuRapport } | Texte))
  | ({ key: "placement"; group: "key" } & Texte)
  | ({ key: "exitTax"; group: "key" } & (
      | { kind: "exitAll"; value: number }
      | { kind: "exitGains"; value: { pea: number; cto: number } }
    ))
  | { key: "revenue" | "rentReceived"; group: "flow"; kind: "eur"; value: number }
  | { key: CleDeTotal | "donations" | "living"; group: "flow"; kind: "eurOut"; value: number }
  | { key: "remainder"; group: "flow"; kind: "eurResult"; value: number }
  | {
      key: CleDeSousLigne;
      group: "sub";
      kind: "eurOut";
      value: number;
      parentKey: CleDeTotal;
      /** Le libellé du total, publié dans le JSON depuis la première version. */
      parent: string;
    }
  | { key: "holdingDividends"; group: "hold"; kind: "eur"; value: number }
  | {
      key: "holdingFees" | "holdingContributions" | "holdingTax";
      group: "hold";
      kind: "eurOut";
      value: number;
    };

export type LigneDeDetail = Contenu & {
  label: string;
  /** Meilleure ou pire valeur du classement ; nul entre les deux. */
  tone?: "best" | "worst" | null;
};
