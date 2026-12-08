"use client";

import React, { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

interface CreateAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAccountCreated: () => void;
}

export const CreateAccountModal: React.FC<CreateAccountModalProps> = ({ isOpen, onClose, onAccountCreated }) => {
  const [accountName, setAccountName] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [currency, setCurrency] = useState('NGN');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    const supabase = createClient();
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;

    if (!user) {
      setError('You must be logged in to create an account.');
      setIsSubmitting(false);
      return;
    }

    const { error: insertError } = await supabase.from('bank_accounts').insert({
      bank_name: bankName,
      account_name: accountName,
      account_number: accountNumber || null,
      currency,
      user_id: user.id,
    });

    if (insertError) {
      setError(insertError.message);
      setIsSubmitting(false);
    } else {
      onAccountCreated();
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[#181d26] border border-[#2a333e] p-8 rounded-2xl shadow-2xl w-full max-w-md">
        <div className="flex justify-between items-center mb-5">
          <h2 className="text-xl font-bold text-white">Create New Account</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl leading-none">&times;</button>
        </div>
        <form onSubmit={handleSubmit}>
          {error && <p className="text-red-500 mb-4">{error}</p>}
          <div className="mb-4">
            <label className="block text-white mb-2">Account Name</label>
            <input type="text" value={accountName} onChange={(e) => setAccountName(e.target.value)} className="w-full p-2 rounded bg-[#1f252f] border border-[#2a333e] text-white" required />
          </div>
          <div className="mb-4">
            <label className="block text-white mb-2">Bank Name</label>
            <input type="text" value={bankName} onChange={(e) => setBankName(e.target.value)} className="w-full p-2 rounded bg-[#1f252f] border border-[#2a333e] text-white" required />
          </div>
          <div className="mb-4">
            <label className="block text-white mb-2">Account Number</label>
            <input type="text" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} className="w-full p-2 rounded bg-[#1f252f] border border-[#2a333e] text-white" />
          </div>
          <div className="mb-4">
            <label className="block text-white mb-2">Currency</label>
            <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-full p-2 rounded bg-[#1f252f] border border-[#2a333e] text-white">
              <option value="NGN">NGN — Nigerian Naira</option>
              <option value="USD">USD — US Dollar</option>
              <option value="GBP">GBP — British Pound</option>
              <option value="EUR">EUR — Euro</option>
            </select>
          </div>
          <button type="submit" disabled={isSubmitting} className="w-full bg-[#864ffe] text-white py-3 rounded-full hover:bg-[#7c31f6] font-semibold transition-all disabled:bg-[#4a1599] disabled:cursor-not-allowed shadow-[0_8px_24px_rgba(134,79,254,0.3)]">
            {isSubmitting ? 'Creating...' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
};
