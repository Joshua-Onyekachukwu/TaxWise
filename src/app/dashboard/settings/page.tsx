"use client";

import React, { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import RulesTable from "@/components/Dashboard/Settings/RulesTable";
import CreateRuleModal from "@/components/Dashboard/Settings/CreateRuleModal";
import { supportedCountries } from "@/lib/tax/registry";
import { formatMoney } from "@/lib/format";
import { useCurrency } from "@/lib/use-currency";

const SettingsPage: React.FC = () => {
  const [rules, setRules] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [subscription, setSubscription] = useState<any>(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [exportLoading, setExportLoading] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"profile" | "tax" | "rules" | "billing" | "privacy">("profile");

  const supabase = createClient();
  const { refresh: refreshCurrency } = useCurrency();

  const fetchData = async () => {
    setLoading(true);
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    if (!user) return;
    setUserEmail(user.email || "");

    // Fetch Rules
    const { data: rulesData } = await supabase
      .from("rules")
      .select(`
        *,
        categories (name)
      `)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (rulesData) setRules(rulesData);

    // Fetch Categories for Modal
    const { data: catData } = await supabase
      .from("categories")
      .select("id, name, is_deductible")
      .or(`user_id.is.null,user_id.eq.${user.id}`)
      .order("name");
      
    if (catData) setCategories(catData);

    // Fetch subscription (billing)
    const { data: subData } = await supabase
      .from("subscriptions")
      .select("plan, status, current_period_end")
      .eq("user_id", user.id)
      .maybeSingle();
    if (subData) setSubscription(subData);

    // Fetch profile (business/tax details)
    const { data: profileData } = await supabase
      .from("profiles")
      .select("full_name, user_type, business_name, tin, tax_office, business_address, phone, currency_code, country_code")
      .eq("user_id", user.id)
      .maybeSingle();
    if (profileData) setProfile(profileData);

    setLoading(false);
  };

  const handleProfileChange = (field: string, value: string) => {
    setProfileSaved(false);
    setProfile((p: any) => {
      const next = { ...(p || {}), [field]: value };
      // Keep currency in sync with the selected country.
      if (field === "country_code") {
        const country = supportedCountries().find(c => c.code === value);
        if (country) next.currency_code = country.currency;
      }
      return next;
    });
  };

  const handleSaveProfile = async () => {
    if (!profile) return;
    setProfileSaving(true);
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user) { setProfileSaving(false); return; }

    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: profile.full_name || null,
        user_type: profile.user_type || null,
        business_name: profile.business_name || null,
        tin: profile.tin || null,
        tax_office: profile.tax_office || null,
        business_address: profile.business_address || null,
        phone: profile.phone || null,
        country_code: profile.country_code || "NG",
        currency_code: profile.currency_code || null,
      })
      .eq("user_id", user.id);

    setProfileSaving(false);
    if (!error) {
      setProfileSaved(true);
      refreshCurrency(); // pick up the new currency_code immediately
      setTimeout(() => setProfileSaved(false), 3000);
    } else {
      alert("Could not save profile: " + error.message);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleDeleteRule = async (id: string) => {
    if (!confirm("Are you sure you want to delete this rule?")) return;

    const { error } = await supabase.from("rules").delete().eq("id", id);
    if (!error) {
        setRules(rules.filter(r => r.id !== id));
    }
  };

  const handleUpgrade = async () => {
    setCheckoutLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        alert("You must be signed in to upgrade.");
        return;
      }
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ planId: "pro" }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Could not start checkout. Please try again later.");
        return;
      }
      if (data.authorization_url) {
        window.location.href = data.authorization_url;
      }
    } catch {
      alert("Could not start checkout. Please try again later.");
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handleExportData = async () => {
    setExportLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        alert("You must be signed in to export your data.");
        return;
      }
      const res = await fetch("/api/account/export", {
        method: "GET",
        headers: { "Authorization": `Bearer ${session.access_token}` },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error || "Could not export your data. Please try again later.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `taxwise-data-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      alert("Could not export your data. Please try again later.");
    } finally {
      setExportLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== "DELETE") return;
    if (!confirm("This will permanently delete your account and ALL your data. This cannot be undone. Continue?")) return;

    setDeleteLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        alert("You must be signed in to delete your account.");
        setDeleteLoading(false);
        return;
      }
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Authorization": `Bearer ${session.access_token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        alert(data.error || "Could not delete your account. Please try again later.");
        setDeleteLoading(false);
        return;
      }
      await supabase.auth.signOut();
      window.location.href = "/";
    } catch {
      alert("Could not delete your account. Please try again later.");
      setDeleteLoading(false);
    }
  };

  const tabs = [
    { id: "profile", label: "Profile", icon: "person" },
    { id: "tax", label: "Tax & Country", icon: "account_balance" },
    { id: "rules", label: "Rules", icon: "rule" },
    { id: "billing", label: "Billing", icon: "credit_card" },
    { id: "privacy", label: "Data & Privacy", icon: "shield" },
  ] as const;

  const inputCls = "w-full bg-[#0f1217] border border-[#2a333e] rounded-xl p-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#a585ff] transition-colors";
  const labelCls = "block text-sm font-medium text-gray-400 mb-1.5";

  const profileFields = (fields: React.ReactNode) => (
    loading || !profile ? (
      <div className="text-center py-10 text-gray-500">Loading profile…</div>
    ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{fields}</div>
    )
  );

  const saveButton = (
    <div className="md:col-span-2 flex items-center gap-3 pt-2">
      <button onClick={handleSaveProfile} disabled={profileSaving}
        className="bg-[#864ffe] text-white px-6 py-2.5 rounded-full text-sm font-semibold hover:bg-[#7c31f6] transition-all disabled:opacity-50 shadow-[0_8px_24px_rgba(134,79,254,0.3)]">
        {profileSaving ? "Saving…" : "Save changes"}
      </button>
      {profileSaved && <span className="text-sm text-[#c6f56f] font-medium">Saved ✓</span>}
    </div>
  );

  return (
    <div className="rounded-2xl border border-[#2a333e] bg-[#181d26] p-5 md:p-8 min-h-[calc(100vh-140px)]">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-black dark:text-white">Settings</h2>
        <p className="text-sm text-gray-500 mt-1">Manage your profile, tax details, rules and data.</p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-6 -mx-1 px-1">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium border transition-colors ${
              activeTab === tab.id
                ? 'bg-[#864ffe]/15 border-[#864ffe]/60 text-[#a585ff]'
                : 'border-[#2a333e] text-gray-400 hover:border-[#a585ff]/40 hover:text-white'
            }`}
          >
            <span className="material-symbols-outlined !text-[16px]">{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      <div className="max-w-[800px]">

        {/* PROFILE TAB */}
        {activeTab === "profile" && (
          <section>
            <div className="mb-5">
              <h3 className="text-lg font-semibold text-white">Profile</h3>
              <p className="text-sm text-gray-500">Your personal details and sign-in email.</p>
            </div>
            {profileFields(
              <>
                <div>
                  <label className={labelCls}>Full Name</label>
                  <input type="text" value={profile?.full_name || ""} onChange={e => handleProfileChange("full_name", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Email</label>
                  <input type="email" disabled value={userEmail} className={`${inputCls} bg-[#1f252f] text-gray-500 cursor-not-allowed`} />
                </div>
                <div>
                  <label className={labelCls}>Phone</label>
                  <input type="tel" value={profile?.phone || ""} onChange={e => handleProfileChange("phone", e.target.value)} placeholder="+234…" className={inputCls} />
                </div>
                {saveButton}
              </>
            )}
          </section>
        )}

        {/* TAX & COUNTRY TAB */}
        {activeTab === "tax" && (
          <section>
            <div className="mb-5">
              <h3 className="text-lg font-semibold text-white">Tax &amp; Country</h3>
              <p className="text-sm text-gray-500">Used on your tax reports and accountant pack. TIN and tax office appear on official Nigerian returns.</p>
            </div>
            {profileFields(
              <>
                <div>
                  <label className={labelCls}>Country</label>
                  <select value={profile?.country_code || "NG"} onChange={e => handleProfileChange("country_code", e.target.value)} className={inputCls}>
                    {supportedCountries().map(c => (
                      <option key={c.code} value={c.code}>{c.name} ({c.currency})</option>
                    ))}
                  </select>
                  {(() => {
                      const cur = supportedCountries().find(c => c.code === (profile?.country_code || "NG"))?.currency;
                      return cur ? (
                          <p className="text-xs text-gray-500 mt-1.5">
                              Currency is set to {cur} automatically — e.g. {formatMoney(1500, cur)}
                          </p>
                      ) : null;
                  })()}
                </div>
                <div>
                  <label className={labelCls}>Taxpayer Type</label>
                  <select value={profile?.user_type || ""} onChange={e => handleProfileChange("user_type", e.target.value)} className={inputCls}>
                    <option value="">Select…</option>
                    <option value="individual">Individual</option>
                    <option value="freelancer">Freelancer</option>
                    <option value="business">Business</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Business Name</label>
                  <input type="text" value={profile?.business_name || ""} onChange={e => handleProfileChange("business_name", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>TIN</label>
                  <input type="text" value={profile?.tin || ""} onChange={e => handleProfileChange("tin", e.target.value)} placeholder="Tax Identification Number" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Tax Office (LGA)</label>
                  <input type="text" value={profile?.tax_office || ""} onChange={e => handleProfileChange("tax_office", e.target.value)} placeholder="e.g. Lagos Mainland" className={inputCls} />
                </div>
                <div className="md:col-span-2">
                  <label className={labelCls}>Business Address</label>
                  <input type="text" value={profile?.business_address || ""} onChange={e => handleProfileChange("business_address", e.target.value)} className={inputCls} />
                </div>
                {saveButton}
              </>
            )}
          </section>
        )}

        {/* RULES TAB */}
        {activeTab === "rules" && (
          <section>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
              <div>
                <h3 className="text-lg font-semibold text-white">Auto-Categorization Rules</h3>
                <p className="text-sm text-gray-500">Create rules to automatically categorize transactions and skip AI processing.</p>
              </div>
              <button 
                  onClick={() => setIsModalOpen(true)}
                  className="shrink-0 bg-[#864ffe] text-white text-sm font-semibold py-2.5 px-5 rounded-full hover:bg-[#7c31f6] transition-all flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(134,79,254,0.3)]"
              >
                  <span className="material-symbols-outlined !text-sm">add</span>
                  New Rule
              </button>
            </div>
            {loading ? (
                <div className="text-center py-10 text-gray-500">Loading…</div>
            ) : (
                <RulesTable rules={rules} onDelete={handleDeleteRule} />
            )}
          </section>
        )}

        {/* BILLING TAB */}
        {activeTab === "billing" && (
          <section>
            <div className="mb-5">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                Billing &amp; Subscription
                <span className="bg-[#f9eb57]/15 text-[#f9eb57] text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider font-bold">Beta</span>
              </h3>
              <p className="text-sm text-gray-500">Manage your subscription plan and payment methods.</p>
            </div>
            <div className="bg-[#0f1217]/60 border border-dashed border-[#2a333e] rounded-2xl p-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <div className="w-12 h-12 bg-[#864ffe]/15 rounded-2xl flex items-center justify-center shrink-0">
                            <i className="material-symbols-outlined text-[#a585ff]">credit_card</i>
                        </div>
                        <div>
                            <h4 className="text-md font-medium text-white">
                                {subscription ? subscription.plan.toUpperCase() : "Free"} Plan
                                {subscription?.status && subscription.status !== "active" && (
                                    <span className="ml-2 text-xs font-semibold text-[#f9eb57] uppercase">{subscription.status}</span>
                                )}
                            </h4>
                            <p className="text-sm text-gray-500">
                                {subscription?.current_period_end
                                    ? `Renews on ${new Date(subscription.current_period_end).toLocaleDateString()}`
                                    : "You are on the Free Tier. Upgrade for unlimited uploads and full tax reports."}
                            </p>
                        </div>
                    </div>
                    {(!subscription || subscription.plan === "free") && (
                        <button
                            onClick={handleUpgrade}
                            disabled={checkoutLoading}
                            className="bg-[#864ffe] text-white px-5 py-2.5 rounded-full text-sm font-semibold hover:bg-[#7c31f6] transition-all disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                        >
                            {checkoutLoading ? "Redirecting…" : "Upgrade to Pro"}
                        </button>
                    )}
                </div>
                <p className="text-xs text-gray-500 mt-4">
                    For full plan comparison and payment management, visit the{' '}
                    <a href="/dashboard/billing" className="text-[#a585ff] hover:underline font-medium">Billing page</a>.
                </p>
            </div>
          </section>
        )}

        {/* DATA & PRIVACY TAB */}
        {activeTab === "privacy" && (
          <section>
            <div className="mb-5">
              <h3 className="text-lg font-semibold text-white">Data &amp; Privacy</h3>
              <p className="text-sm text-gray-500">Download a copy of your data or permanently delete your account.</p>
            </div>
            <div className="bg-[#0f1217]/60 border border-dashed border-[#2a333e] rounded-2xl p-6 space-y-6">
                {/* Export */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <div className="w-12 h-12 bg-[#83e7ee]/15 rounded-2xl flex items-center justify-center shrink-0">
                            <i className="material-symbols-outlined text-[#83e7ee]">download</i>
                        </div>
                        <div>
                            <h4 className="text-md font-medium text-white">Download my data</h4>
                            <p className="text-sm text-gray-500">
                                Get a JSON file with your profile, transactions, rules, uploads, reports and subscription.
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={handleExportData}
                        disabled={exportLoading}
                        className="bg-[#1f252f] border border-[#2a333e] text-gray-200 px-5 py-2.5 rounded-full text-sm font-medium hover:bg-[#252d3a] transition-all disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                    >
                        {exportLoading ? "Preparing…" : "Download"}
                    </button>
                </div>

                {/* Delete */}
                <div className="border-t border-[#2a333e] pt-6">
                    <div className="flex items-start gap-3 mb-4">
                        <div className="w-12 h-12 bg-red-500/15 rounded-2xl flex items-center justify-center shrink-0">
                            <i className="material-symbols-outlined text-red-400">delete_forever</i>
                        </div>
                        <div>
                            <h4 className="text-md font-medium text-white">Delete account</h4>
                            <p className="text-sm text-gray-500">
                                Permanently delete your account and all associated data (transactions, uploads, reports, rules). This cannot be undone.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <input
                            type="text"
                            value={deleteConfirmText}
                            onChange={e => setDeleteConfirmText(e.target.value)}
                            placeholder='Type "DELETE" to confirm'
                            className={inputCls}
                        />
                        <button
                            onClick={handleDeleteAccount}
                            disabled={deleteLoading || deleteConfirmText !== "DELETE"}
                            className="bg-red-600 text-white px-5 py-2.5 rounded-full text-sm font-semibold hover:bg-red-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                        >
                            {deleteLoading ? "Deleting…" : "Delete my account"}
                        </button>
                    </div>
                </div>
            </div>
          </section>
        )}

      </div>

      <CreateRuleModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onSuccess={fetchData}
        categories={categories}
      />
    </div>
  );
};

export default SettingsPage;
