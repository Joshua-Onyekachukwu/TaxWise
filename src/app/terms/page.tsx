import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service — TAXwise",
  description: "Terms governing use of the TAXwise application.",
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 text-gray-800 dark:text-gray-200">
      <h1 className="text-3xl font-bold mb-2">Terms of Service</h1>
      <p className="text-sm text-gray-500 mb-8">Last updated: December 2026</p>

      <div className="space-y-6 text-sm leading-6">
        <section>
          <h2 className="text-lg font-semibold mb-2">1. The service</h2>
          <p>
            TAXwise helps Nigerian freelancers and small businesses organize bank statement
            data, estimate tax-deductible expenses, and generate tax reports. TAXwise provides
            software tools for record-keeping and estimation only and is not a tax adviser,
            tax authority, licensed tax practitioner, accountant, or law firm. All estimates
            are for planning purposes only; nothing on the platform constitutes tax, legal,
            or financial advice, and you must have a qualified tax professional review your
            records and filings before relying on them.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold mb-2">2. Your responsibilities</h2>
          <p>
            You are responsible for the accuracy of the statements you upload and for reviewing
            categorizations before relying on reports. Tax estimates produced by the app are
            approximations and should be verified with a qualified tax professional.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold mb-2">3. Acceptable use</h2>
          <p>
            You must not upload statements or data you are not authorized to use, attempt to
            access other users&apos; data, or misuse the service. We may suspend accounts that
            violate these terms.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold mb-2">4. Availability and liability</h2>
          <p>
            We aim for high availability but do not guarantee uninterrupted service. To the
            maximum extent permitted by law, TAXwise is provided &quot;as is&quot; without
            warranties of any kind, and our liability is limited to the amount you paid us, if any.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold mb-2">5. Changes</h2>
          <p>
            We may update these terms from time to time. Continued use after changes constitutes
            acceptance of the revised terms.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold mb-2">6. Contact</h2>
          <p>
            Questions about these terms? Reach us via the contact details on our website or the
            support channel listed in the app.
          </p>
        </section>
      </div>
    </main>
  );
}
