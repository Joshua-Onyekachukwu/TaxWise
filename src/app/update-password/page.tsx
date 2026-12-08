'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import AuthCardLayout from '@/components/Auth/AuthCardLayout';

export default function UpdatePasswordPage() {
  const supabase = createClient();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [session, setSession] = useState<any>(null);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        setSession(session);
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!session) {
        setError('You must be logged in to update your password.');
        return;
    }

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setError(error.message);
    } else {
      setMessage('Password updated successfully!');
      router.push('/dashboard');
    }
  };

  return (
    <AuthCardLayout>
      <div className="mb-6 text-center">
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#864ffe]/15">
          <i className="material-symbols-outlined text-[#a585ff] !text-[24px]">lock</i>
        </span>
        <h1 className="text-2xl font-bold text-white">Update Password</h1>
        <p className="mt-1 text-sm text-[#8b95a7]">Enter your new password below.</p>
      </div>

      <form onSubmit={handleUpdatePassword} className="space-y-4">
        <div>
          <label htmlFor="password" className="mb-2 text-sm font-medium text-white block">
            New Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full h-[52px] rounded-xl bg-[#1f252f] border border-[#2a333e] px-4 text-sm text-white placeholder-[#8b95a7] outline-none transition-all focus:border-[#a585ff] focus:ring-2 focus:ring-[#864ffe]/30"
          />
        </div>

        <button
          type="submit"
          className="w-full rounded-full py-[13px] px-6 text-sm font-semibold text-white bg-primary-600 hover:bg-primary-700 transition-all shadow-[0_8px_24px_rgba(134,79,254,0.35)] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#864ffe] focus:ring-offset-[#181d26]"
        >
          Update Password
        </button>
      </form>

      {message && <p className="mt-4 text-center text-sm text-green-500">{message}</p>}
      {error && <p className="mt-4 text-center text-sm text-[#ff6d57]">{error}</p>}
    </AuthCardLayout>
  );
}
