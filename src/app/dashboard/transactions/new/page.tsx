'use client';

import React, { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

interface Category {
  id: string;
  name: string;
}

const NewTransactionPage = () => {
  const supabase = createClient();
  const router = useRouter();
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
      <h1 className="text-2xl font-bold mb-6">Add New Transaction</h1>
      <form onSubmit={handleSubmit} className="p-6 space-y-6 bg-[#181d26] border border-[#2a333e] rounded-2xl">
        <div>
          <label htmlFor="description" className="block text-sm font-medium text-[#b5b5b9]">Description</label>
          <input type="text" id="description" value={description} onChange={(e) => setDescription(e.target.value)} required className="block w-full px-3 py-2 mt-1 bg-[#1f252f] border border-[#2a333e] rounded-lg text-white focus:outline-none focus:border-[#a585ff] transition-colors" />
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <label htmlFor="amount" className="block text-sm font-medium text-[#b5b5b9]">Amount</label>
            <input type="number" id="amount" value={amount} onChange={(e) => setAmount(e.target.value)} required step="0.01" className="block w-full px-3 py-2 mt-1 bg-[#1f252f] border border-[#2a333e] rounded-lg text-white focus:outline-none focus:border-[#a585ff] transition-colors" />
          </div>
          <div>
            <label htmlFor="date" className="block text-sm font-medium text-[#b5b5b9]">Date</label>
            <input type="date" id="date" value={date} onChange={(e) => setDate(e.target.value)} required className="block w-full px-3 py-2 mt-1 bg-[#1f252f] border border-[#2a333e] rounded-lg text-white focus:outline-none focus:border-[#a585ff] transition-colors" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
           <div>
            <label htmlFor="type" className="block text-sm font-medium text-[#b5b5b9]">Type</label>
            <select id="type" value={type} onChange={(e) => setType(e.target.value)} className="block w-full px-3 py-2 mt-1 bg-[#1f252f] border border-[#2a333e] rounded-lg">
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </div>
          <div>
            <label htmlFor="category" className="block text-sm font-medium text-[#b5b5b9]">Category</label>
            <select id="category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="block w-full px-3 py-2 mt-1 bg-[#1f252f] border border-[#2a333e] rounded-lg">
              <option value="">Uncategorized</option>
              {categories.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>
        
        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end pt-4 space-x-4">
            <button type="button" onClick={() => router.back()} className="px-4 py-2 text-sm font-medium text-[#b5b5b9] bg-[#1f252f] border border-[#2a333e] rounded-lg hover:bg-[#252d3a]">
                Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="px-4 py-2 text-sm font-medium text-white bg-purple-600 rounded-md hover:bg-purple-700 disabled:bg-purple-300">
                {isSubmitting ? 'Saving...' : 'Save Transaction'}
            </button>
        </div>
      </form>
    </div>
  );
};

export default NewTransactionPage;
