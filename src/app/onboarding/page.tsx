"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getTaxEngine, supportedCountries } from "@/lib/tax/registry";
import { toast } from "react-hot-toast";
import {
  FileUp,
  Sparkles,
  Landmark,
  ArrowRight,
  ArrowLeft,
  Check,
  Building2,
  User,
  Briefcase,
  Loader2,
} from "lucide-react";

type UserType = "individual" | "freelancer" | "business";

const USER_TYPES: { value: UserType; label: string; icon: React.ReactNode; hint: string }[] = [
  {
    value: "individual",
    label: "Individual",
    icon: <User className="w-5 h-5" />,
    hint: "Employee or salary earner",
  },
  {
    value: "freelancer",
    label: "Freelancer",
    icon: <Briefcase className="w-5 h-5" />,
    hint: "Self-employed professional",
  },
  {
    value: "business",
    label: "Business",
    icon: <Building2 className="w-5 h-5" />,
    hint: "Registered company or SME",
  },
];

const STEPS = ["Welcome", "About you", "Confirm"];

export default function OnboardingPage() {
  const router = useRouter();
  const supabase = createClient();

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const [countryCode, setCountryCode] = useState("NG");
  const [fullName, setFullName] = useState("");
  const [userType, setUserType] = useState<UserType>("freelancer");
  const [phone, setPhone] = useState("");
  const [businessName, setBusinessName] = useState("");

  const countries = useMemo(() => supportedCountries(), []);
  const country = useMemo(
    () => getTaxEngine(countryCode).config,
    [countryCode]
  );

  const canContinueStep1 = !!countryCode;
  const canContinueStep2 = fullName.trim().length > 0;

  const goToDashboard = () => {
    router.push("/dashboard");
    router.refresh();
  };

  const handleSkip = () => {
    // Mark onboarding as dismissed (session cookie) so the dashboard layout
    // doesn't bounce the user straight back here.
    document.cookie = "taxwise_onboarding_dismissed=1; path=/; samesite=lax";
    goToDashboard();
  };

  const handleFinish = async () => {
    setSaving(true);
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user) {
      router.push("/auth/sign-in");
      return;
    }

    // currency_code MUST follow the selected country — never trust a stale value.
    const { error } = await supabase
      .from("profiles")
      .upsert(
        {
          user_id: user.id,
          full_name: fullName.trim() || null,
          user_type: userType,
          business_name: userType === "business" ? businessName.trim() || null : null,
          phone: phone.trim() || null,
          country_code: country.code,
          currency_code: country.currency,
        },
        { onConflict: "user_id" }
      );

    setSaving(false);

    if (error) {
      toast.error("Could not save your profile: " + error.message);
      return;
    }

    toast.success("You're all set — welcome to TAXwise!");
    goToDashboard();
  };

  return (
    <div className="min-h-screen bg-[#0f1217] text-white flex items-center justify-center p-4">
      <div className="w-full max-w-xl">
        {/* Logo / brand */}
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="w-9 h-9 rounded-lg bg-purple-600 flex items-center justify-center">
            <Landmark className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight">TAXwise</span>
        </div>

        {/* Stepper */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {STEPS.map((label, i) => (
            <React.Fragment key={label}>
              <div className="flex items-center gap-2">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold border ${
                    i < step
                      ? "bg-purple-600 border-purple-600 text-white"
                      : i === step
                      ? "border-purple-600 text-purple-400 bg-purple-600/10"
                      : "border-gray-700 text-gray-500"
                  }`}
                >
                  {i < step ? <Check className="w-4 h-4" /> : i + 1}
                </div>
                <span
                  className={`text-xs hidden sm:block ${
                    i === step ? "text-white font-medium" : "text-gray-500"
                  }`}
                >
                  {label}
                </span>
              </div>
              {i < STEPS.length - 1 && (
                <div className="w-8 h-px bg-[#2a333e] mx-1" />
              )}
            </React.Fragment>
          ))}
        </div>

        {/* Card */}
        <div className="bg-[#181d26] border border-[#2a333e] rounded-2xl p-6 md:p-8 shadow-xl">
          {/* STEP 1 — Welcome */}
          {step === 0 && (
            <div className="space-y-6">
              <div className="text-center space-y-3">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-600/10 border border-purple-600/30 text-purple-400 text-xs font-medium">
                  <Sparkles className="w-3.5 h-3.5" />
                  First-time setup
                </div>
                <h1 className="text-2xl md:text-3xl font-bold">
                  Know your tax in minutes
                </h1>
                <p className="text-gray-400 text-sm md:text-base leading-relaxed">
                  Upload your bank statements and TAXwise auto-categorizes every
                  transaction, estimates your tax liability, and shows exactly
                  what you can deduct — for{" "}
                  <span className="text-white font-medium">{country.name}</span>.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {[
                  { icon: <FileUp className="w-5 h-5 text-purple-400" />, label: "Upload statements" },
                  { icon: <Sparkles className="w-5 h-5 text-purple-400" />, label: "Auto-categorize" },
                  { icon: <Landmark className="w-5 h-5 text-purple-400" />, label: "Know your tax" },
                ].map((f) => (
                  <div
                    key={f.label}
                    className="flex flex-col items-center gap-2 p-3 rounded-xl bg-[#0f1217] border border-[#2a333e] text-center"
                  >
                    {f.icon}
                    <span className="text-xs text-gray-300">{f.label}</span>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Which country are you filing in?
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {countries.map((c) => {
                    const cfg = getTaxEngine(c.code).config;
                    const selected = countryCode === c.code;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => setCountryCode(c.code)}
                        className={`p-4 rounded-xl border text-left transition-all ${
                          selected
                            ? "border-purple-600 bg-purple-600/10 ring-1 ring-purple-600"
                            : "border-gray-800 bg-[#0f1217] hover:border-gray-700"
                        }`}
                      >
                        <div className="text-sm font-semibold">{c.name}</div>
                        <div className="text-xs text-gray-400 mt-1">
                          {cfg.currency} · {cfg.taxAuthority}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-gray-500 mt-3">
                  Tax rules, currency ({country.currencySymbol}
                  {country.currency}) and remittance deadlines are powered by
                  the {country.taxAuthority} engine for {country.name}.
                </p>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={handleSkip}
                  className="text-sm text-gray-500 hover:text-gray-300 transition-colors"
                >
                  I'll do this later
                </button>
                <button
                  type="button"
                  disabled={!canContinueStep1}
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-semibold transition-colors"
                >
                  Continue
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2 — About you */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold">About you</h1>
                <p className="text-gray-400 text-sm mt-1">
                  This personalizes your tax estimates and reports.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">
                    Full name <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Adaeze Okonkwo"
                    className="w-full px-3 py-2.5 rounded-lg bg-[#0f1217] border border-[#2a333e] text-white placeholder-gray-600 text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">
                    I am a… <span className="text-red-400">*</span>
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {USER_TYPES.map((t) => (
                      <button
                        key={t.value}
                        type="button"
                        onClick={() => setUserType(t.value)}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          userType === t.value
                            ? "border-purple-600 bg-purple-600/10 ring-1 ring-purple-600"
                            : "border-gray-800 bg-[#0f1217] hover:border-gray-700"
                        }`}
                      >
                        <div className="text-purple-400 mb-1.5">{t.icon}</div>
                        <div className="text-sm font-medium">{t.label}</div>
                        <div className="text-[11px] text-gray-500 mt-0.5">
                          {t.hint}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {userType === "business" && (
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1.5">
                      Business name
                    </label>
                    <input
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g. Okonkwo Ventures Ltd"
                      className="w-full px-3 py-2.5 rounded-lg bg-[#0f1217] border border-[#2a333e] text-white placeholder-gray-600 text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">
                    Phone <span className="text-gray-500 font-normal">(optional)</span>
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+234…"
                    className="w-full px-3 py-2.5 rounded-lg bg-[#0f1217] border border-[#2a333e] text-white placeholder-gray-600 text-sm focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-transparent"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(0)}
                  className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>
                <button
                  type="button"
                  disabled={!canContinueStep2}
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-semibold transition-colors"
                >
                  Continue
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3 — Confirm */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold">Confirm your setup</h1>
                <p className="text-gray-400 text-sm mt-1">
                  Double-check everything looks right.
                </p>
              </div>

              <div className="rounded-xl border border-[#2a333e] bg-[#0f1217] divide-y divide-[#2a333e]">
                {[
                  { label: "Country", value: `${country.name} (${country.code})` },
                  { label: "Currency", value: `${country.currencySymbol} ${country.currency}` },
                  { label: "Tax authority", value: country.taxAuthority },
                  { label: "Taxpayer type", value: USER_TYPES.find((t) => t.value === userType)?.label },
                  { label: "Full name", value: fullName.trim() || "—" },
                  ...(userType === "business"
                    ? [{ label: "Business", value: businessName.trim() || "—" }]
                    : []),
                  ...(phone.trim()
                    ? [{ label: "Phone", value: phone.trim() }]
                    : []),
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between px-4 py-3"
                  >
                    <span className="text-sm text-gray-500">{row.label}</span>
                    <span className="text-sm font-medium text-white">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleFinish}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-sm font-semibold transition-colors"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    <>
                      Start using TAXwise
                      <Check className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="text-center text-xs text-gray-600 mt-6">
          You can change all of this later in Settings.
        </p>
      </div>
    </div>
  );
}
