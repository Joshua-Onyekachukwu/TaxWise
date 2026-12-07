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

  return (
    <div className="bg-white dark:bg-[#0c1427] p-[25px] rounded-md min-h-[calc(100vh-140px)]">
      <h2 className="text-xl font-bold text-black dark:text-white mb-[25px]">Account Settings</h2>

      <div className="max-w-[800px] space-y-[40px]">
        
        {/* Rules Section */}
        <section>
             <div className="flex items-center justify-between mb-[15px] border-b border-gray-100 dark:border-gray-800 pb-[10px]">
                <div>
                    <h3 className="text-lg font-semibold text-black dark:text-white">Auto-Categorization Rules</h3>
                    <p className="text-sm text-gray-500">Create rules to automatically categorize transactions and skip AI processing.</p>
                </div>
                <button 
                    onClick={() => setIsModalOpen(true)}
                    className="bg-primary-500 text-white text-sm py-[8px] px-[15px] rounded-md font-medium hover:bg-primary-400 transition-all flex items-center gap-2"
                >
                    <span className="material-symbols-outlined !text-sm">add</span>
                    New Rule
                </button>
             </div>
             
             {loading ? (
                 <div className="text-center py-10">Loading...</div>
             ) : (
                 <RulesTable rules={rules} onDelete={handleDeleteRule} />
             )}
        </section>

        {/* Billing Section (Beta) */}
        <section>
             <div className="flex items-center justify-between mb-[15px] border-b border-gray-100 dark:border-gray-800 pb-[10px]">
                <div>
                    <h3 className="text-lg font-semibold text-black dark:text-white flex items-center gap-2">
                        Billing & Subscription 
                        <span className="bg-yellow-100 text-yellow-800 text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider font-bold">Beta</span>
                    </h3>
                    <p className="text-sm text-gray-500">Manage your subscription plan and payment methods.</p>
                </div>
             </div>
             
             <div className="bg-gray-50 dark:bg-gray-800/50 border border-dashed border-gray-300 dark:border-gray-700 rounded-lg p-6">
                 <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                     <div className="flex items-start gap-3">
                         <div className="w-12 h-12 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center shrink-0">
                             <i className="material-symbols-outlined text-gray-400">credit_card</i>
                         </div>
                         <div>
                             <h4 className="text-md font-medium text-gray-900 dark:text-white">
                                 {subscription ? subscription.plan.toUpperCase() : "Free"} Plan
                                 {subscription?.status && subscription.status !== "active" && (
                                     <span className="ml-2 text-xs font-semibold text-yellow-600 uppercase">{subscription.status}</span>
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
                             className="bg-primary-500 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-primary-400 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                         >
                             {checkoutLoading ? "Redirecting…" : "Upgrade to Pro"}
                         </button>
                     )}
                 </div>
             </div>
        </section>

        {/* Profile & Tax Details Section */}
        <section>
            <div className="flex items-center justify-between mb-[15px] border-b border-gray-100 dark:border-gray-800 pb-[10px]">
                <div>
                    <h3 className="text-lg font-semibold text-black dark:text-white">Profile & Tax Details</h3>
                    <p className="text-sm text-gray-500">Used on your tax reports and accountant pack. TIN and tax office appear on official Nigerian returns.</p>
                </div>
                {profileSaved && <span className="text-sm text-green-600 font-medium">Saved ✓</span>}
            </div>
            {loading || !profile ? (
                <div className="text-center py-6 text-gray-500">Loading profile…</div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-[15px]">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-[5px]">Full Name</label>
                        <input type="text" value={profile.full_name || ""} onChange={e => handleProfileChange("full_name", e.target.value)}
                            className="w-full bg-white dark:bg-[#0a0e19] border border-gray-200 dark:border-gray-700 rounded p-2 text-sm" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-[5px]">Email</label>
                        <input type="email" disabled value={userEmail} className="w-full bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded p-2 text-sm text-gray-500 cursor-not-allowed" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-[5px]">Country</label>
                        <select value={profile.country_code || "NG"} onChange={e => handleProfileChange("country_code", e.target.value)}
                            className="w-full bg-white dark:bg-[#0a0e19] border border-gray-200 dark:border-gray-700 rounded p-2 text-sm">
                            {supportedCountries().map(c => (
                                <option key={c.code} value={c.code}>{c.name} ({c.currency})</option>
                            ))}
                        </select>
                        {(() => {
                            const cur = supportedCountries().find(c => c.code === (profile.country_code || "NG"))?.currency;
                            return cur ? (
                                <p className="text-xs text-gray-500 mt-[5px]">
                                    Currency will be set to {cur} — e.g. {formatMoney(1500, cur)}
                                </p>
                            ) : null;
                        })()}
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-[5px]">Taxpayer Type</label>
                        <select value={profile.user_type || ""} onChange={e => handleProfileChange("user_type", e.target.value)}
                            className="w-full bg-white dark:bg-[#0a0e19] border border-gray-200 dark:border-gray-700 rounded p-2 text-sm">
                            <option value="">Select…</option>
                            <option value="individual">Individual</option>
                            <option value="freelancer">Freelancer</option>
                            <option value="business">Business</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-[5px]">Phone</label>
                        <input type="tel" value={profile.phone || ""} onChange={e => handleProfileChange("phone", e.target.value)} placeholder="+234…"
                            className="w-full bg-white dark:bg-[#0a0e19] border border-gray-200 dark:border-gray-700 rounded p-2 text-sm" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-[5px]">Business Name</label>
                        <input type="text" value={profile.business_name || ""} onChange={e => handleProfileChange("business_name", e.target.value)}
                            className="w-full bg-white dark:bg-[#0a0e19] border border-gray-200 dark:border-gray-700 rounded p-2 text-sm" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-[5px]">TIN</label>
                        <input type="text" value={profile.tin || ""} onChange={e => handleProfileChange("tin", e.target.value)} placeholder="Tax Identification Number"
                            className="w-full bg-white dark:bg-[#0a0e19] border border-gray-200 dark:border-gray-700 rounded p-2 text-sm" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-[5px]">Tax Office (LGA)</label>
                        <input type="text" value={profile.tax_office || ""} onChange={e => handleProfileChange("tax_office", e.target.value)} placeholder="e.g. Lagos Mainland"
                            className="w-full bg-white dark:bg-[#0a0e19] border border-gray-200 dark:border-gray-700 rounded p-2 text-sm" />
                    </div>
                    <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-[5px]">Business Address</label>
                        <input type="text" value={profile.business_address || ""} onChange={e => handleProfileChange("business_address", e.target.value)}
                            className="w-full bg-white dark:bg-[#0a0e19] border border-gray-200 dark:border-gray-700 rounded p-2 text-sm" />
                    </div>
                    <div className="md:col-span-2">
                        <button onClick={handleSaveProfile} disabled={profileSaving}
                            className="bg-primary-500 text-white px-5 py-2 rounded-md text-sm font-medium hover:bg-primary-400 transition-all disabled:opacity-50">
                            {profileSaving ? "Saving…" : "Save Profile"}
                        </button>
                    </div>
                </div>
            )}
        </section>

        {/* Data & Privacy Section */}
        <section>
            <div className="flex items-center justify-between mb-[15px] border-b border-gray-100 dark:border-gray-800 pb-[10px]">
                <div>
                    <h3 className="text-lg font-semibold text-black dark:text-white">Data &amp; Privacy</h3>
                    <p className="text-sm text-gray-500">Download a copy of your data or permanently delete your account.</p>
                </div>
            </div>

            <div className="bg-gray-50 dark:bg-gray-800/50 border border-dashed border-gray-300 dark:border-gray-700 rounded-lg p-6 space-y-6">
                {/* Export */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <div className="w-12 h-12 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center shrink-0">
                            <i className="material-symbols-outlined text-gray-400">download</i>
                        </div>
                        <div>
                            <h4 className="text-md font-medium text-gray-900 dark:text-white">Download my data</h4>
                            <p className="text-sm text-gray-500">
                                Get a JSON file with your profile, transactions, rules, uploads, reports and subscription.
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={handleExportData}
                        disabled={exportLoading}
                        className="bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 px-4 py-2 rounded-md text-sm font-medium hover:bg-gray-100 dark:hover:bg-gray-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {exportLoading ? "Preparing…" : "Download"}
                    </button>
                </div>

                {/* Delete */}
                <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
                    <div className="flex items-start gap-3 mb-4">
                        <div className="w-12 h-12 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center shrink-0">
                            <i className="material-symbols-outlined text-red-500">delete_forever</i>
                        </div>
                        <div>
                            <h4 className="text-md font-medium text-gray-900 dark:text-white">Delete account</h4>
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
                            className="flex-1 bg-white dark:bg-[#0a0e19] border border-gray-200 dark:border-gray-700 rounded p-2 text-sm"
                        />
                        <button
                            onClick={handleDeleteAccount}
                            disabled={deleteLoading || deleteConfirmText !== "DELETE"}
                            className="bg-red-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-red-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {deleteLoading ? "Deleting…" : "Delete my account"}
                        </button>
                    </div>
                </div>
            </div>
        </section>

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
