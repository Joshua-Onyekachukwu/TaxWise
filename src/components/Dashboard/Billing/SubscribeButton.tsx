"use client";

import React, { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { PlanId } from "@/lib/plans";

interface SubscribeButtonProps {
  planId: PlanId;
  /** Button label, e.g. "Subscribe" */
  label?: string;
  className?: string;
  disabled?: boolean;
}

type CheckoutState = "idle" | "loading" | "unavailable" | "error";

/**
 * Starts a Paystack checkout for the given plan.
 * - On success redirects to Paystack's authorization_url.
 * - On 503 (Paystack keys not configured) swaps to a "join the waitlist" state.
 */
const SubscribeButton: React.FC<SubscribeButtonProps> = ({
  planId,
  label = "Subscribe",
  className,
  disabled = false,
}) => {
  const [state, setState] = useState<CheckoutState>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const supabase = createClient();

  const handleSubscribe = async () => {
    if (disabled || state === "loading") return;
    setState("loading");
    setErrorMsg(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setErrorMsg("You must be signed in to subscribe.");
        setState("error");
        return;
      }

      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ planId }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 503 || data?.code === "PAYSTACK_NOT_CONFIGURED") {
        setState("unavailable");
        return;
      }
      if (!res.ok || !data?.authorization_url) {
        setErrorMsg(data?.error || "Could not start checkout. Please try again later.");
        setState("error");
        return;
      }

      window.location.href = data.authorization_url;
    } catch {
      setErrorMsg("Could not start checkout. Please try again later.");
      setState("error");
    }
  };

  if (state === "unavailable") {
    return (
      <a
        href="mailto:hello@taxwise.app?subject=Billing%20waitlist"
        className={className}
      >
        Join the waitlist
      </a>
    );
  }

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={handleSubscribe}
        disabled={disabled || state === "loading"}
        className={className}
      >
        {state === "loading" ? "Redirecting…" : label}
      </button>
      {state === "error" && errorMsg && (
        <p className="mt-2 text-xs text-red-500">{errorMsg}</p>
      )}
    </div>
  );
};

export default SubscribeButton;
