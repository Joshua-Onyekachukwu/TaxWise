import Link from 'next/link'
import { createAdminClient } from '@/lib/supabase/admin'

const PAGE_SIZE = 50

function formatDate(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export default async function AdminUsers({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>
}) {
  const params = await searchParams
  const q = (params.q ?? '').trim().replace(/[%_,()]/g, '')
  const page = Math.max(1, parseInt(params.page ?? '1', 10) || 1)

  const admin = createAdminClient()

  let query = admin
    .from('profiles')
    .select('user_id, email, full_name, country_code, plan_id, subscription_status, created_at', {
      count: 'exact',
    })
    .order('created_at', { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)

  if (q) {
    query = query.or(`email.ilike.%${q}%,full_name.ilike.%${q}%`)
  }

  const { data: users, count, error } = await query

  // Transaction counts for the users on this page.
  const userIds = (users ?? []).map((u) => (u as { user_id: string }).user_id)
  const txCounts = new Map<string, number>()
  if (userIds.length > 0) {
    const { data: txRows } = await admin
      .from('transactions')
      .select('user_id')
      .in('user_id', userIds)
    for (const row of txRows ?? []) {
      const id = (row as { user_id: string }).user_id
      txCounts.set(id, (txCounts.get(id) ?? 0) + 1)
    }
  }

  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE))
  const buildHref = (p: number) =>
    `/admin/users?page=${p}${q ? `&q=${encodeURIComponent(q)}` : ''}`

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Users</h1>
        <p className="mt-1 text-sm text-gray-400">
          {count ?? 0} total users
        </p>
      </div>

      {/* Search */}
      <form method="GET" action="/admin/users" className="flex gap-3">
        <input
          type="text"
          name="q"
          defaultValue={q}
          placeholder="Search by email or name…"
          className="w-full max-w-md rounded-xl border border-[#2a333e] bg-[#181d26] px-4 py-2.5 text-sm text-white placeholder-gray-500 outline-none transition-colors focus:border-[#864ffe]/50"
        />
        <button
          type="submit"
          className="rounded-xl bg-[#864ffe] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#a585ff]"
        >
          Search
        </button>
        {q && (
          <Link
            href="/admin/users"
            className="rounded-xl border border-[#2a333e] px-5 py-2.5 text-sm font-medium text-gray-400 transition-colors hover:text-white"
          >
            Clear
          </Link>
        )}
      </form>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#2a333e] bg-[#181d26]">
        <table className="w-full min-w-[800px] text-left text-sm">
          <thead>
            <tr className="border-b border-[#2a333e] text-xs uppercase tracking-wide text-gray-500">
              <th className="px-5 py-3 font-medium">User</th>
              <th className="px-5 py-3 font-medium">Country</th>
              <th className="px-5 py-3 font-medium">Plan</th>
              <th className="px-5 py-3 font-medium">Transactions</th>
              <th className="px-5 py-3 font-medium">Joined</th>
            </tr>
          </thead>
          <tbody>
            {error ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-red-400">
                  Failed to load users: {error.message}
                </td>
              </tr>
            ) : !users || users.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-gray-500">
                  {q ? 'No users match your search.' : 'No users found.'}
                </td>
              </tr>
            ) : (
              users.map((u) => {
                const user = u as {
                  user_id: string
                  email: string | null
                  full_name: string | null
                  country_code: string | null
                  plan_id: string | null
                  subscription_status: string | null
                  created_at: string | null
                }
                return (
                  <tr
                    key={user.user_id}
                    className="border-b border-[#2a333e]/60 last:border-0 hover:bg-[#0f1217]"
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-white">
                        {user.full_name || '—'}
                      </div>
                      <div className="text-xs text-gray-500">{user.email}</div>
                    </td>
                    <td className="px-5 py-3.5 text-gray-300">
                      {user.country_code || '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="rounded-full bg-[#864ffe]/15 px-2.5 py-1 text-xs font-medium capitalize text-[#a585ff]">
                        {user.plan_id || 'free'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-gray-300">
                      {(txCounts.get(user.user_id) ?? 0).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 text-gray-400">
                      {formatDate(user.created_at)}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-gray-400">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={buildHref(page - 1)}
                className="rounded-lg border border-[#2a333e] px-4 py-2 transition-colors hover:border-[#a585ff]/40 hover:text-white"
              >
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={buildHref(page + 1)}
                className="rounded-lg border border-[#2a333e] px-4 py-2 transition-colors hover:border-[#a585ff]/40 hover:text-white"
              >
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
