/** Les paramètres extraits du paquet officiel. Ces clés font partie du JSON exporté. */
export interface LoiOfficielle {
  date: string;
  irBrackets: [plafond: number | null, taux: number][];
  decoteSingle: number;
  decoteRate: number;
  salaryAllowance: { rate: number; max: number; min: number };
  pass: number;
  isReduced: number;
  isNormal: number;
  isReducedCeiling: number;
  microCeiling: number;
  pfuIr: number;
  socialLevies: number;
  csgDeductible: number;
  dividendAllowance: number;
  microTaxableShare: number;
  package: string;
  sources: Record<string, { rule: string; package: string }>;
}
