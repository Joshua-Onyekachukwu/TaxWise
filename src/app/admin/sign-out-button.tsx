'use client'

import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function SignOutButton() {
  const router = useRouter()

  const handleSignOut = async () => {
    await createClient().auth.signOut()
    router.push('/')
    router.refresh()
  }

  return (
    <button
      onClick={handleSignOut}
      className="flex items-center gap-1.5 rounded-full border border-[#2a333e] px-4 py-2 text-sm font-medium text-gray-400 transition-colors hover:border-[#864ffe]/40 hover:text-white"
    >
      <i className="material-symbols-outlined !text-[18px]">logout</i>
      Sign out
    </button>
  )
}
