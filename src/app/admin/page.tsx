import { createAdminClient } from '@/lib/supabase/admin'
import { BILLING_PLANS } from '@/lib/billing/config'
import Link from 'next/link'

const ngn = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 0,
})

export default async function AdminOverview() {
  const admin = createAdminClient()

  const [usersRes, txRes, uploadsRes, subsRes, countriesRes] = await Promise.all([
    admin.from('profiles').select('*', { count: 'exact', head: true }),
    admin.from('transactions').select('*', { count: 'exact', head: true }),
    admin.from('uploads').select('*', { count: 'exact', head: true }),
    admin
      .from('subscriptions')
      .select('plan, status')
      .eq('status', 'active'),
    admin.from('profiles').select('country_code'),
  ])

  // MRR estimate: sum monthly plan prices (kobo -> NGN) for active subs.
  let mrr = 0
  const subsByPlan: Record<string, number> = {}
  for (const sub of subsRes.data ?? []) {
    const plan = Object.values(BILLING_PLANS).find(
      (p) => p.id === (sub as { plan: string }).plan
    )
    const priceNgn = plan ? plan.price / 100 : 0
    mrr += priceNgn
    const key = (sub as { plan: string }).plan || 'unknown'
    subsByPlan[key] = (subsByPlan[key] ?? 0) + 1
  }

  const countryCounts = new Map<string, number>()
  for (const row of countriesRes.data ?? []) {
    const code = (row as { country_code: string | null }).country_code || 'Unknown'
    countryCounts.set(code, (countryCounts.get(code) ?? 0) + 1)
  }
  const topCountries = [...countryCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
  const maxCountry = topCountries[0]?.[1] ?? 1

  const stats = [
    {
      title: 'Total Users',
      value: (usersRes.count ?? 0).toLocaleString(),
      sub: `${subsRes.data?.length ?? 0} active subscriptions`,
      icon: 'group',
      href: '/admin/users',
    },
    {
      title: 'Total Transactions',
      value: (txRes.count ?? 0).toLocaleString(),
      sub: 'Across all users',
      icon: 'receipt_long',
      href: '/admin/stats',
    },
    {
      title: 'Total Uploads',
      value: (uploadsRes.count ?? 0).toLocaleString(),
      sub: 'Statement files processed',
      icon: 'upload_file',
      href: '/admin/stats',
    },
    {
      title: 'Est. MRR',
      value: ngn.format(mrr),
      sub: 'Monthly recurring revenue',
      icon: 'payments',
      href: '/admin/stats',
    },
  ]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Admin Overview</h1>
        <p className="mt-1 text-sm text-gray-400">
          Platform-wide metrics for TaxWise.
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Link
            key={s.title}
            href={s.href}
            className="rounded-2xl border border-[#2a333e] bg-[#181d26] p-5 transition-colors hover:border-[#a585ff]/30"
          >
            <div className="mb-4 flex items-start justify-between">
              <span className="text-sm font-medium text-gray-500">{s.title}</span>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#864ffe]/15 text-[#a585ff]">
                <i className="material-symbols-outlined !text-[24px]">{s.icon}</i>
              </span>
            </div>
            <div className="text-2xl font-bold text-white md:text-3xl">{s.value}</div>
            <div className="mt-1 text-sm text-gray-500">{s.sub}</div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Users by country */}
        <section className="rounded-2xl border border-[#2a333e] bg-[#181d26] p-6">
          <h2 className="mb-4 text-lg font-semibold text-white">Users by Country</h2>
          {topCountries.length === 0 ? (
            <p className="text-sm text-gray-500">No users yet.</p>
          ) : (
            <ul className="space-y-3">
              {topCountries.map(([code, count]) => (
                <li key={code} className="flex items-center gap-3">
                  <span className="w-10 text-sm font-medium text-gray-300">{code}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#0f1217]">
                    <div
                      className="h-full rounded-full bg-[#864ffe]"
                      style={{ width: `${(count / maxCountry) * 100}%` }}
                    />
                  </div>
                  <span className="w-10 text-right text-sm text-gray-400">
                    {count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Subscriptions by plan */}
        <section className="rounded-2xl border border-[#2a333e] bg-[#181d26] p-6">
          <h2 className="mb-4 text-lg font-semibold text-white">Active Subscriptions</h2>
          {Object.keys(subsByPlan).length === 0 ? (
            <p className="text-sm text-gray-500">No active subscriptions.</p>
          ) : (
            <ul className="space-y-3">
              {Object.entries(subsByPlan)
                .sort((a, b) => b[1] - a[1])
                .map(([plan, count]) => {
                  const planInfo = Object.values(BILLING_PLANS).find(
                    (p) => p.id === plan
                  )
                  return (
                    <li
                      key={plan}
                      className="flex items-center justify-between rounded-xl border border-[#2a333e] bg-[#0f1217] px-4 py-3"
                    >
                      <div>
                        <div className="text-sm font-medium text-white">
                          {planInfo?.name ?? plan}
                        </div>
                        <div className="text-xs text-gray-500">
                          {planInfo ? ngn.format(planInfo.price / 100) + ' / mo' : 'Custom plan'}
                        </div>
                      </div>
                      <span className="rounded-full bg-[#864ffe]/15 px-3 py-1 text-sm font-medium text-[#a585ff]">
                        {count}
                      </span>
                    </li>
                  )
                })}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
