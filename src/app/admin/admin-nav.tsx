'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const LINKS = [
  { href: '/admin', label: 'Dashboard', icon: 'dashboard' },
  { href: '/admin/users', label: 'Users', icon: 'group' },
  { href: '/admin/stats', label: 'Stats', icon: 'bar_chart' },
]

export default function AdminNav() {
  const pathname = usePathname()

  return (
    <nav className="flex items-center gap-1">
      {LINKS.map((link) => {
        const active =
          link.href === '/admin'
            ? pathname === '/admin'
            : pathname.startsWith(link.href)
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
              active
                ? 'bg-[#864ffe]/15 text-[#a585ff]'
                : 'text-gray-400 hover:text-white hover:bg-[#181d26]'
            }`}
          >
            <i className="material-symbols-outlined !text-[18px]">{link.icon}</i>
            {link.label}
          </Link>
        )
      })}
    </nav>
  )
}
