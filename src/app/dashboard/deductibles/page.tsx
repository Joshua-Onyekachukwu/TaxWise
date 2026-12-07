"use client";

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { createClient } from '@/lib/supabase/client';
import { TaxDisclaimerLine } from '@/components/Common/TaxDisclaimer';
import { useFormatMoney } from '@/lib/use-currency';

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
  const format = useFormatMoney();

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

    if (transactionsError) {
      console.error('Error fetching transactions:', transactionsError);
      toast.error('Could not load transactions. Please try again.');
    } else {
      setTransactions(transactionsData as Transaction[]);
    }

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

    if (error) {
      console.error('Error updating category:', error);
      toast.error('Could not update category. Please try again.');
    } else {
      fetchData();
    }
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
      toast.error('Could not update deductible status. Please try again.');
    }
  };

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center gap-3 text-gray-500 dark:text-gray-400 min-h-[300px]">
        <span className="inline-block w-5 h-5 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
        Loading deductibles…
      </div>
    );
  }

  return (
    <div className="p-6 bg-white dark:bg-[#0a0e19] text-gray-900 dark:text-white min-h-screen">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Manage Deductibles</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            {totals.count} expense{totals.count === 1 ? '' : 's'} shown · {format(totals.deductible)} marked deductible
          </p>
          <TaxDisclaimerLine className="mt-1" />
        </div>
        <button
          onClick={() => setShowAll(!showAll)}
          className="px-4 py-2 bg-gray-700 rounded-md hover:bg-gray-500 dark:hover:bg-gray-600 text-sm"
        >
          {showAll ? 'Show review items only' : 'Show all expenses'}
        </button>
      </div>

      {visibleTransactions.length === 0 ? (
        <div className="bg-white dark:bg-[#15203c] rounded-lg shadow p-10 text-center">
          <span className="material-symbols-outlined !text-5xl text-gray-400 dark:text-gray-500 mb-3">savings</span>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
            {transactions.length === 0 ? 'No expenses found' : 'Nothing to review'}
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
            {transactions.length === 0
              ? 'Upload a bank statement and we will surface deductible expenses for you.'
              : 'All expenses have been categorized. Toggle "Show all expenses" to review non-deductible items.'}
          </p>
          {transactions.length === 0 && (
            <Link
              href="/dashboard/uploads/create"
              className="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium px-5 py-2.5 rounded-md transition-colors"
            >
              <span className="material-symbols-outlined !text-lg">upload_file</span>
              Upload a statement
            </Link>
          )}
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
                    {format(Number(tx.amount))}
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
