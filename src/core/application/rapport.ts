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

type Valeur =
  | { kind: "eur" | "eurOut" | "eurResult" | "eurMonth" | "exitAll"; value: number }
  | { kind: "text"; value: string }
  | { kind: "exitGains"; value: { pea: number; cto: number } }
  | { kind: "costShare"; value: { cost: number; keep: number } }
  | { kind: "pension"; value: PensionDuRapport };

export type LigneDeDetail = Valeur & {
  label: string;
  /** Chiffres clés, répartition du chiffre d'affaires, sous-ligne d'un total, ou passage par la holding. */
  group: "key" | "flow" | "sub" | "hold";
  parent?: string;
  /** Meilleure ou pire valeur du classement ; nul entre les deux. */
  tone?: "best" | "worst" | null;
};

export const LIBELLES = {
  netMensuel: "Net par mois, après impôt",
  investi: "Investi par an",
  coutTotal: "Coût total",
  pension: "Pension étatique estimée",
  support: "Placé sur",
  impotDeSortie: "Impôt de sortie",
  chiffreDAffaires: "Chiffre d'affaires",
  depenses: "Dépenses pro, assurances",
  frais: "Comptable et frais",
  cotisations: "Charges sociales",
  impots: "Impôts",
  dons: "Dons",
  vie: "Pour vivre",
  dividendesALaHolding: "Versé à la holding en dividendes",
  loyer: "Loyer de ton bureau, versé à toi",
  reste: "Reste à investir",
} as const;
