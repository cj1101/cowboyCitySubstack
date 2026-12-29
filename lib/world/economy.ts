import economyJson from "./economy.json";
import historyJson from "./history.json";
import backtestJson from "./backtest.json";

export interface Institution { id: string; name: string; city: string; sector: string;
  revenueRubarsPerYearMid: number; touristRevenuePct: number; touristRevenueRubars: number;
  localRevenueRubars: number; surplusRubars: number; employment: number; confidence: string }
export interface Residual { cityId: string; city: string; gdpRubarsSY395: number;
  registeredInstitutionRevenueMid: number; registeredSharePct: number }
export interface Workflow { id: string; name: string; inputs: string[]; outputs: string[]; institutionCount: number }
export interface TradeRoute { id: string; origin: string; destination: string; goods: string; annualValueRubarsModeled: number }

export interface CityEconomy { cityId: string; city: string; gdpRubars: number | null;
  labor: { registeredJobs: number; avgWageRubars: number | null; confidence: string };
  housing: { registeredHomes: number; registeredCapacity: number; confidence: string };
  publicFinance: { annualRevenueMidRubars: number | null; debtToGdpPct: number | null; creditRating: string | null; confidence: string };
  externalTrade: { exportsModeledRubars: number; importsModeledRubars: number; balanceModeledRubars: number; confidence: string } }
export const economy = economyJson as unknown as {
  note: string; syNow: number; gdpAsOfSY: number;
  institutions: Institution[]; residuals: Residual[]; workflows: Workflow[];
  tradeRoutes: TradeRoute[]; materialFlows: unknown[]; cities: CityEconomy[];
};
export const history = historyJson as unknown as {
  schema: { observation: string; rules: string[] }; observations: unknown[];
};
export const backtest = backtestJson as unknown as {
  feedReplayed: number; eventsReplayed: number; predictedSuccessRateOverall: number;
};
export const fmtR = (n: number) =>
  n >= 1e9 ? `${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : `${n}`;
