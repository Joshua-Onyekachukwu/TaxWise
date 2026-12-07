// Bank API connector abstraction — scaffolding for open-banking integrations
// (Mono, Okra, OnePipe). No provider is fully implemented yet; the registry
// returns configured:false until the corresponding env keys exist.

export type BankConnectorProvider = "mono" | "okra" | "onepipe";

export interface BankConnection {
  provider: BankConnectorProvider;
  /** Opaque reference returned by the provider for this connection attempt. */
  reference: string;
  /** URL the user should be redirected to in order to authorise linking. */
  connectUrl: string;
  status: "pending" | "connected" | "failed";
  createdAt: string; // ISO timestamp
}

export interface BankConnector {
  provider: BankConnectorProvider;
  name: string;
  /** ISO country codes this connector supports (e.g. ["NG"]). */
  supportedCountries: string[];
  /** Whether the provider has the env keys needed to operate. */
  configured(): boolean;
  /** Build the connect/authorisation URL for a new connection. */
  connectUrl(reference: string): string;
  /**
   * Sync transactions for an existing connection.
   * Stub: throws until a provider driver is implemented.
   */
  syncTransactions(connection: BankConnection): Promise<{ synced: number }>;
}
