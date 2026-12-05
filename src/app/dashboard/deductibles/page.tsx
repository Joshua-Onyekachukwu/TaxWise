"use client";

import React, { useEffect, useState, useMemo } from 'react';
import { createClient } from '@/lib/supabase/client';

interface Transaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  is_deductible: boolean;
  category_id: string | null;
  status: string;
}

interface Category {
  id: string;
  name: string;
  type: string;
}

const DeductiblesPage: React.FC = () => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

  const supabase = createClient();

  const fetchData = async () => {
    setLoading(true);
    const { data: transactionsData, error: transactionsError } = await supabase
      .from('transactions')
      .select('id, date, description, amount, type, is_deductible, category_id, status')
      .order('date', { ascending: false })
      .limit(500);
    const { data: categoriesData, error: categoriesError } = await supabase
      .from('categories')
      .select('id, name, type');

    if (transactionsError) console.error('Error fetching transactions:', transactionsError);
    else setTransactions(transactionsData as Transaction[]);

    if (categoriesError) console.error('Error fetching categories:', categoriesError);
    else setCategories((categoriesData || []).filter((c: Category) => c.type === 'expense') as Category[]);

    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const visibleTransactions = useMemo(() => {
    const expenses = transactions.filter(t => t.type === 'expense');
    return showAll ? expenses : expenses.filter(t => t.is_deductible || !t.category_id);
  }, [transactions, showAll]);

  const totals = useMemo(() => {
    const deductible = visibleTransactions.filter(t => t.is_deductible)
      .reduce((sum, t) => sum + Number(t.amount), 0);
    return { count: visibleTransactions.length, deductible };
  }, [visibleTransactions]);

  const handleCategoryChange = async (transactionId: string, newCategoryId: string) => {
    const { error } = await supabase
      .from('transactions')
      .update({ category_id: newCategoryId || null })
      .eq('id', transactionId);

    if (error) console.error('Error updating category:', error);
    else fetchData();
  };

  const toggleDeductible = async (transactionId: string, currentStatus: boolean) => {
    const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
    const { error } = await supabase
      .from('transactions')
      .update({ is_deductible: !currentStatus })
      .eq('id', transactionId);

    if (!error && user) {
      // Record the review decision for audit trail
      await supabase.from('deduction_reviews').upsert({
        transaction_id: transactionId,
        user_id: user.id,
        user_decision: !currentStatus ? 'business' : 'personal',
      }, { onConflict: 'transaction_id' });
      fetchData();
    } else if (error) {
      console.error('Error updating deductible status:', error);
    }
  };

  if (loading) return <div className="p-6 text-gray-900 dark:text-white">Loading...</div>;

  return (
    <div className="p-6 bg-white dark:bg-[#0a0e19] text-gray-900 dark:text-white min-h-screen">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Manage Deductibles</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            {totals.count} expense{totals.count === 1 ? '' : 's'} shown · ₦{totals.deductible.toLocaleString()} marked deductible
          </p>
        </div>
        <button
          onClick={() => setShowAll(!showAll)}
          className="px-4 py-2 bg-gray-700 rounded-md hover:bg-gray-500 dark:hover:bg-gray-600 text-sm"
        >
          {showAll ? 'Show review items only' : 'Show all expenses'}
        </button>
      </div>

      {visibleTransactions.length === 0 ? (
        <div className="bg-white dark:bg-[#15203c] rounded-lg shadow p-8 text-center text-gray-500 dark:text-gray-400">
          No expenses to review. Upload a bank statement to get started.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full bg-white dark:bg-[#15203c] rounded-lg shadow">
            <thead>
              <tr className="bg-gray-100 dark:bg-[#1a2540]">
                <th className="p-4 text-left">Date</th>
                <th className="p-4 text-left">Description</th>
                <th className="p-4 text-left">Amount</th>
                <th className="p-4 text-left">Category</th>
                <th className="p-4 text-left">Deductible</th>
              </tr>
            </thead>
            <tbody>
              {visibleTransactions.map(tx => (
                <tr key={tx.id} className="border-b border-gray-200 dark:border-gray-700">
                  <td className="p-4 whitespace-nowrap">{new Date(tx.date).toLocaleDateString()}</td>
                  <td className="p-4 max-w-md truncate">{tx.description}</td>
                  <td className={`p-4 whitespace-nowrap ${tx.type === 'income' ? 'text-green-500' : 'text-red-500'}`}>
                    ₦{Number(tx.amount).toLocaleString()}
                  </td>
                  <td className="p-4">
                    <select
                      value={tx.category_id || ''}
                      onChange={(e) => handleCategoryChange(tx.id, e.target.value)}
                      className="bg-gray-100 dark:bg-[#1a2540] dark:text-white p-2 rounded border dark:border-gray-200 dark:border-gray-700"
                    >
                      <option value="">Uncategorized</option>
                      {categories.map(cat => (
                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                      ))}
                    </select>
                  </td>
                  <td className="p-4">
                    <button
                      onClick={() => toggleDeductible(tx.id, tx.is_deductible)}
                      className={`px-4 py-2 rounded ${tx.is_deductible ? 'bg-green-600 hover:bg-green-700' : 'bg-gray-300 hover:bg-gray-400 dark:bg-gray-600 dark:hover:bg-gray-500'}`}
                    >
                      {tx.is_deductible ? 'Yes' : 'No'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default DeductiblesPage;
