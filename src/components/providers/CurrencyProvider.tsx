"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { CurrencyContext } from "@/lib/use-currency";
import { formatMoney } from "@/lib/format";
import { getTaxEngine } from "@/lib/tax/registry";

/**
 * Fetches the signed-in user's `currency_code` (falling back to the
 * currency implied by `country_code`) once and exposes it to all
 * dashboard client components via CurrencyContext.
 */
const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currency, setCurrency] = useState("NGN");
  const [countryCode, setCountryCode] = useState<string | null>(null);

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user) return;

    const { data } = await supabase
      .from("profiles")
      .select("currency_code, country_code")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!data) return;

    const resolved =
      data.currency_code ||
      (data.country_code ? getTaxEngine(data.country_code).config.currency : null) ||
      "NGN";
    setCurrency(resolved);
    setCountryCode(data.country_code || null);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const value = useMemo(
    () => ({
      currency,
      countryCode,
      format: (amount: number) => formatMoney(amount, currency),
      refresh: load,
    }),
    [currency, countryCode, load]
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
};

export default CurrencyProvider;
