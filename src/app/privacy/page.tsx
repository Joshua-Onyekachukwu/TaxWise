import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy — TAXwise",
  description: "How TAXwise collects, uses, and protects your financial data.",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 text-gray-800 dark:text-gray-200">
      <h1 className="text-3xl font-bold mb-2">Privacy Policy</h1>
      <p className="text-sm text-gray-500 mb-8">Last updated: December 2026</p>

      <div className="space-y-6 text-sm leading-6">
        <section>
          <h2 className="text-lg font-semibold mb-2">1. What we collect</h2>
          <p>
            TAXwise processes the bank statements and transaction data you choose to upload,
            your account credentials (managed by Supabase Auth), and basic profile information
            such as your name and email address. We do not access your bank accounts directly.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold mb-2">2. How we use your data</h2>
          <p>
            Your data is used solely to provide the service: parsing statements, categorizing
            transactions, flagging potential tax deductibles, and generating reports you request.
            We do not sell your data or use it for advertising. TAXwise is a record-keeping and
            estimation tool only — it is not a tax adviser, accountant, or law firm, and nothing
            it produces constitutes tax, legal, or financial advice.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold mb-2">3. Storage and security</h2>
          <p>
            Data is stored in Supabase (Postgres + private file storage) with row-level security
            enforcing per-user isolation. Uploaded statements are stored in a private bucket
            accessible only to your account. We use encryption in transit (TLS) for all traffic.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold mb-2">4. Third-party processors</h2>
          <p>
            We rely on Supabase (database, auth, storage), Vercel (hosting), and, when enabled,
            Paystack (payments). Each processor handles data only as needed to deliver the service.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold mb-2">5. Your rights</h2>
          <p>
            You can access, correct, or delete your data at any time from the app or by contacting
            us. Deleting your account removes your profile and associated data.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold mb-2">6. Contact</h2>
          <p>
            Questions about this policy? Reach us via the contact details on our website or the
            support channel listed in the app.
          </p>
        </section>
      </div>
    </main>
  );
}
