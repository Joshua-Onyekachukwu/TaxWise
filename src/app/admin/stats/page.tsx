import { createAdminClient } from '@/lib/supabase/admin'

type Bar = { label: string; value: number; display?: string }

function BarChart({
  title,
  bars,
  format = (n: number) => n.toLocaleString(),
}: {
  title: string
  bars: Bar[]
  format?: (n: number) => string
}) {
  const max = Math.max(...bars.map((b) => b.value), 1)
  return (
    <section className="rounded-2xl border border-[#2a333e] bg-[#181d26] p-6">
      <h2 className="mb-5 text-lg font-semibold text-white">{title}</h2>
      {bars.length === 0 ? (
        <p className="text-sm text-gray-500">No data yet.</p>
      ) : (
        <ul className="space-y-3">
          {bars.map((b) => (
            <li key={b.label} className="flex items-center gap-3">
              <span className="w-32 shrink-0 truncate text-sm text-gray-300">
                {b.label}
              </span>
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#0f1217]">
                <div
                  className="h-full rounded-full bg-[#864ffe]"
                  style={{ width: `${(b.value / max) * 100}%` }}
                />
              </div>
              <span className="w-20 shrink-0 text-right text-sm font-medium text-gray-300">
                {b.display ?? format(b.value)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

const ngn = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 0,
})

export default async function AdminStats() {
  const admin = createAdminClient()

  const [profilesRes, categoriesRes, transactionsRes, uploadsRes] =
    await Promise.all([
      admin.from('profiles').select('created_at, country_code'),
      admin.from('categories').select('id, name').eq('is_system_default', true),
      admin.from('transactions').select('category_id, amount, type'),
      admin.from('uploads').select('status'),
    ])

  // --- Signups over time (last 12 months, by month) ---
  const monthMap = new Map<string, number>()
  const countryMap = new Map<string, number>()
  for (const row of profilesRes.data ?? []) {
    const r = row as { created_at: string | null; country_code: string | null }
    if (r.created_at) {
      const key = r.created_at.slice(0, 7) // YYYY-MM
      monthMap.set(key, (monthMap.get(key) ?? 0) + 1)
    }
    const cc = r.country_code || 'Unknown'
    countryMap.set(cc, (countryMap.get(cc) ?? 0) + 1)
  }
  const signupBars: Bar[] = [...monthMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([month, count]) => ({ label: month, value: count }))

  // --- Transactions by category ---
  const catName = new Map<string, string>()
  for (const c of categoriesRes.data ?? []) {
    const cat = c as { id: string; name: string }
    catName.set(cat.id, cat.name)
  }
  const catMap = new Map<string, number>()
  for (const t of transactionsRes.data ?? []) {
    const tx = t as { category_id: string | null; amount: number }
    const name = tx.category_id ? catName.get(tx.category_id) ?? 'Uncategorized' : 'Uncategorized'
    catMap.set(name, (catMap.get(name) ?? 0) + Number(tx.amount || 0))
  }
  const categoryBars: Bar[] = [...catMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([name, amount]) => ({ label: name, value: amount, display: ngn.format(amount) }))

  // --- Uploads by status ---
  const statusMap = new Map<string, number>()
  for (const u of uploadsRes.data ?? []) {
    const s = (u as { status: string }).status || 'unknown'
    statusMap.set(s, (statusMap.get(s) ?? 0) + 1)
  }
  const uploadBars: Bar[] = [...statusMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([status, count]) => ({ label: status, value: count }))

  // --- Country breakdown ---
  const countryBars: Bar[] = [...countryMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([code, count]) => ({ label: code, value: count }))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Stats</h1>
        <p className="mt-1 text-sm text-gray-400">
          Growth and usage breakdowns across the platform.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <BarChart title="Signups by Month (last 12)" bars={signupBars} />
        <BarChart
          title="Transactions by Category (top 10)"
          bars={categoryBars}
          format={(n) => ngn.format(n)}
        />
        <BarChart title="Uploads by Status" bars={uploadBars} />
        <BarChart title="Users by Country (top 10)" bars={countryBars} />
      </div>
    </div>
  )
}
