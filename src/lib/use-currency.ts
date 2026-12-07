"use client";

import { createContext, useContext } from "react";
import { formatMoney } from "./format";

export interface CurrencyContextValue {
  /** ISO currency code, e.g. "NGN", "GHS", "KES". */
  currency: string;
  /** ISO country code from the user's profile, e.g. "NG", "GH". */
  countryCode: string | null;
  /** formatMoney bound to the user's selected currency. */
  format: (amount: number) => string;
  /** Re-fetch the profile currency (e.g. after the user changes country in Settings). */
  refresh: () => Promise<void>;
}

// Safe default so components rendered outside <CurrencyProvider>
// (e.g. the public landing page) still format correctly.
const defaultFormat = (amount: number) => formatMoney(amount, "NGN");

const noopRefresh = async () => {};

export const CurrencyContext = createContext<CurrencyContextValue>({
  currency: "NGN",
  countryCode: null,
  format: defaultFormat,
  refresh: noopRefresh,
});

/** Read the user's selected currency + a bound money formatter. */
export function useCurrency(): CurrencyContextValue {
  return useContext(CurrencyContext);
}

/** Convenience hook: returns (amount) => formatted string for the user's currency. */
export function useFormatMoney(): (amount: number) => string {
  return useContext(CurrencyContext).format;
}
