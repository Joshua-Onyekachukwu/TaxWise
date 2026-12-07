'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

export default function UpdatePasswordPage() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const router = useRouter();

  const handleUpdatePassword = async () => {
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setError(error.message);
      setMessage('');
    } else {
      setMessage('Password updated successfully! Redirecting to sign in...');
      setError('');
      setTimeout(() => router.push('/auth/sign-in'), 3000);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#0f1217]">
      <div className="w-full max-w-md p-8 space-y-6 bg-[#181d26] border border-[#2a333e] rounded-2xl shadow-xl">
        <h2 className="text-2xl font-bold text-center text-white">Update Password</h2>
        <p className="text-center text-[#8b95a7]">Enter your new password below.</p>
        <div className="space-y-4">
          <div>
            <label htmlFor="password" className="sr-only">New Password</label>
            <input
              id="password"
              name="password"
              type="password"
              required
              className="w-full px-3 py-2 border border-[#2a333e] rounded-lg bg-[#1f252f] text-white focus:outline-none focus:ring-2 focus:ring-[#864ffe]"
              placeholder="New Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button
            onClick={handleUpdatePassword}
            className="w-full px-4 py-2 font-semibold text-white bg-[#864ffe] rounded-lg hover:bg-[#7c31f6] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#864ffe]"
          >
            Update Password
          </button>
        </div>
        {message && <p className="text-green-500 text-center">{message}</p>}
        {error && <p className="text-red-500 text-center">{error}</p>}
      </div>
    </div>
  );
}
