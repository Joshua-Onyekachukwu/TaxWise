import { nigeriaEngine } from "./countries/ng";
import type { TaxEngine } from "./types";

// Country registry. Add new engines here as countries are implemented —
// everything else in the app resolves engines through getTaxEngine().
const ENGINES: Record<string, TaxEngine> = {
  NG: nigeriaEngine,
  // GH: ghanaEngine,  // Phase 1
  // KE: kenyaEngine,  // Phase 1
};

const DEFAULT_COUNTRY = "NG";

export function getTaxEngine(countryCode?: string | null): TaxEngine {
  const code = (countryCode || DEFAULT_COUNTRY).toUpperCase();
  return ENGINES[code] ?? ENGINES[DEFAULT_COUNTRY];
}

export function supportedCountries(): { code: string; name: string; currency: string }[] {
  return Object.values(ENGINES).map(e => ({
    code: e.config.code,
    name: e.config.name,
    currency: e.config.currency,
  }));
}
