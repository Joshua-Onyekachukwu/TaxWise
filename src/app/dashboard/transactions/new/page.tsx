'use client';

import React, { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { useCurrency } from '@/lib/use-currency';

interface Category {
  id: string;
  name: string;
}

const inputCls = "block w-full px-3.5 py-2.5 mt-1.5 bg-[#0f1217] border border-[#2a333e] rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-[#a585ff] transition-colors";

const NewTransactionPage = () => {
  const supabase = createClient();
  const router = useRouter();
  const { currency } = useCurrency();
  const [user, setUser] = useState<any>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [type, setType] = useState('expense');
  const [categoryId, setCategoryId] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
      if (!user) {
        router.push('/auth/sign-in');
        return;
      }
      setUser(user);

      const { data: cats } = await supabase
        .from('categories')
        .select('id, name, type')
        .or(`user_id.is.null,user_id.eq.${user.id}`)
        .order('name');
      
      if (cats) setCategories(cats);
    };
    fetchData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setIsSubmitting(true);
    setError(null);

    const { error: insertError } = await supabase.from('transactions').insert([
      {
        user_id: user.id,
        description,
        amount: parseFloat(amount),
        date,
        type,
        category_id: categoryId || null,
        status: 'approved', // Manually added transactions are pre-approved
        source: 'manual',
      },
    ]);

    if (insertError) {
      console.error('Error inserting transaction:', insertError);
      setError('Could not save transaction. Please try again.');
      setIsSubmitting(false);
    } else {
      router.push('/dashboard/transactions');
    }
  };

  return (
    <div className="p-4 md:p-8 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-black dark:text-white">Add New Transaction</h1>
        <p className="text-sm text-gray-500 mt-1">Manually log income or an expense.</p>
      </div>
      <form onSubmit={handleSubmit} className="p-6 md:p-8 space-y-6 bg-[#181d26] border border-[#2a333e] rounded-2xl">
        <div>
          <label htmlFor="description" className="block text-sm font-medium text-[#b5b5b9]">Description</label>
          <input type="text" id="description" value={description} onChange={(e) => setDescription(e.target.value)} required placeholder="e.g. Uber ride to client meeting" className={inputCls} />
        </div>

        {/* Type segmented control */}
        <div>
          <label className="block text-sm font-medium text-[#b5b5b9] mb-1.5">Type</label>
          <div className="grid grid-cols-2 gap-2 p-1 bg-[#0f1217] border border-[#2a333e] rounded-xl">
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`py-2.5 text-sm font-semibold rounded-lg capitalize transition-all ${
                  type === t
                    ? t === 'income'
                      ? 'bg-[#c6f56f]/15 text-[#c6f56f]'
                      : 'bg-[#864ffe] text-white shadow-[0_4px_16px_rgba(134,79,254,0.35)]'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <label htmlFor="amount" className="block text-sm font-medium text-[#b5b5b9]">Amount ({currency})</label>
            <input type="number" id="amount" value={amount} onChange={(e) => setAmount(e.target.value)} required step="0.01" min="0" placeholder="0.00" className={inputCls} />
          </div>
          <div>
            <label htmlFor="date" className="block text-sm font-medium text-[#b5b5b9]">Date</label>
            <input type="date" id="date" value={date} onChange={(e) => setDate(e.target.value)} required className={`${inputCls} [color-scheme:dark]`} />
          </div>
        </div>

        <div>
          <label htmlFor="category" className="block text-sm font-medium text-[#b5b5b9]">Category</label>
          <select id="category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputCls}>
            <option value="">Uncategorized</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        
        {error && <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">{error}</p>}

        <div className="flex justify-end gap-3 pt-4 border-t border-[#2a333e]">
            <button type="button" onClick={() => router.back()} className="px-5 py-2.5 text-sm font-medium text-[#b5b5b9] bg-[#1f252f] border border-[#2a333e] rounded-full hover:bg-[#252d3a] transition-colors">
                Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="px-6 py-2.5 text-sm font-semibold text-white bg-[#864ffe] rounded-full hover:bg-[#7c31f6] disabled:bg-[#4a1599] disabled:cursor-not-allowed transition-colors shadow-[0_8px_24px_rgba(134,79,254,0.3)]">
                {isSubmitting ? 'Saving...' : 'Save Transaction'}
            </button>
        </div>
      </form>
    </div>
  );
};

export default NewTransactionPage;
