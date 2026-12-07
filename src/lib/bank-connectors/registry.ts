import type { BankConnector, BankConnectorProvider } from "./types";

function envConfigured(...keys: string[]): boolean {
  return keys.every(k => Boolean(process.env[k]));
}

function notImplemented(provider: string): never {
  throw new Error(`Bank connector "${provider}" is not implemented yet`);
}

const mono: BankConnector = {
  provider: "mono",
  name: "Mono",
  supportedCountries: ["NG"],
  configured: () => envConfigured("MONO_SECRET_KEY", "MONO_PUBLIC_KEY"),
  connectUrl: (reference) =>
    `https://api.withmono.com/v2/connect?reference=${encodeURIComponent(reference)}`,
  syncTransactions: () => notImplemented("mono"),
};

const okra: BankConnector = {
  provider: "okra",
  name: "Okra",
  supportedCountries: ["NG"],
  configured: () => envConfigured("OKRA_SECRET_KEY"),
  connectUrl: (reference) =>
    `https://web.okra.ng/?reference=${encodeURIComponent(reference)}`,
  syncTransactions: () => notImplemented("okra"),
};

const onepipe: BankConnector = {
  provider: "onepipe",
  name: "OnePipe",
  supportedCountries: ["NG"],
  configured: () => envConfigured("ONEPIPE_CLIENT_ID", "ONEPIPE_CLIENT_SECRET"),
  connectUrl: (reference) =>
    `https://cp.onepipe.ai/link?reference=${encodeURIComponent(reference)}`,
  syncTransactions: () => notImplemented("onepipe"),
};

const CONNECTORS: Record<BankConnectorProvider, BankConnector> = {
  mono,
  okra,
  onepipe,
};

export function getConnector(provider: string): BankConnector | undefined {
  return CONNECTORS[provider as BankConnectorProvider];
}

export function listConnectors(): BankConnector[] {
  return Object.values(CONNECTORS);
}

/** Providers currently usable (env keys present). */
export function configuredConnectors(): BankConnector[] {
  return listConnectors().filter(c => c.configured());
}
