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
    <div className="text-white min-h-[calc(100vh-220px)]">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-black dark:text-white">Manage Deductibles</h1>
          <p className="text-sm text-gray-500 mt-1">
            Review expenses and mark which ones are tax-deductible.
          </p>
          <TaxDisclaimerLine className="mt-2" />
        </div>
        <button
          onClick={() => setShowAll(!showAll)}
          className={`shrink-0 px-4 py-2 border rounded-full text-sm font-medium transition-colors ${
            showAll
              ? 'bg-[#864ffe]/15 border-[#864ffe]/50 text-[#a585ff]'
              : 'bg-[#1f252f] border-[#2a333e] text-[#eaeceb] hover:bg-[#252d3a]'
          }`}
        >
          {showAll ? 'Show review items only' : 'Show all expenses'}
        </button>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-[#181d26] border border-[#2a333e] rounded-2xl p-5">
          <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">Expenses shown</p>
          <p className="text-2xl font-bold text-white mt-1">{totals.count}</p>
        </div>
        <div className="bg-[#181d26] border border-[#2a333e] rounded-2xl p-5">
          <p className="text-xs text-[#c6f56f] uppercase tracking-wide font-medium">Marked deductible</p>
          <p className="text-2xl font-bold text-[#c6f56f] mt-1">{format(totals.deductible)}</p>
        </div>
      </div>

      {visibleTransactions.length === 0 ? (
        <div className="bg-[#181d26] border border-dashed border-[#2a333e] rounded-2xl p-10 md:p-14 text-center">
          <div className="w-16 h-16 bg-[#c6f56f]/15 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <span className="material-symbols-outlined !text-4xl text-[#c6f56f]">savings</span>
          </div>
          <h3 className="text-lg font-bold text-white mb-1">
            {transactions.length === 0 ? 'No expenses found' : 'Nothing to review'}
          </h3>
          <p className="text-sm text-gray-500 mb-5 max-w-sm mx-auto">
            {transactions.length === 0
              ? 'Upload a bank statement and we will surface deductible expenses for you.'
              : 'All expenses have been categorized. Toggle "Show all expenses" to review non-deductible items.'}
          </p>
          {transactions.length === 0 && (
            <Link
              href="/dashboard/uploads/create"
              className="inline-flex items-center gap-2 bg-[#864ffe] hover:bg-[#7c31f6] text-white text-sm font-semibold px-6 py-2.5 rounded-full transition-all"
            >
              <span className="material-symbols-outlined !text-lg">upload_file</span>
              Upload a statement
            </Link>
          )}
        </div>
      ) : (
        <div className="bg-[#181d26] border border-[#2a333e] rounded-2xl overflow-hidden">
          <div className="max-h-[65vh] overflow-auto">
          <table className="w-full text-sm min-w-[760px]">
            <thead className="sticky top-0 z-10 bg-[#1f252f]">
              <tr className="border-b border-[#2a333e]">
                <th className="px-5 py-3.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Date</th>
                <th className="px-5 py-3.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Description</th>
                <th className="px-5 py-3.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Amount</th>
                <th className="px-5 py-3.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Category</th>
                <th className="px-5 py-3.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Deductible</th>
              </tr>
            </thead>
            <tbody>
              {visibleTransactions.map(tx => (
                <tr key={tx.id} className="border-b border-[#2a333e]/60 last:border-0 hover:bg-[#1f252f]/50 transition-colors">
                  <td className="px-5 py-3.5 whitespace-nowrap text-gray-400">{new Date(tx.date).toLocaleDateString()}</td>
                  <td className="px-5 py-3.5 max-w-md truncate text-white">{tx.description}</td>
                  <td className={`px-5 py-3.5 whitespace-nowrap font-semibold ${tx.type === 'income' ? 'text-[#c6f56f]' : 'text-white'}`}>
                    {format(Number(tx.amount))}
                  </td>
                  <td className="px-5 py-3.5">
                    <select
                      value={tx.category_id || ''}
                      onChange={(e) => handleCategoryChange(tx.id, e.target.value)}
                      className="bg-[#0f1217] text-white px-3 py-1.5 rounded-lg border border-[#2a333e] text-sm focus:outline-none focus:border-[#a585ff] max-w-[180px]"
                    >
                      <option value="">Uncategorized</option>
                      {categories.map(cat => (
                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-5 py-3.5">
                    <button
                      onClick={() => toggleDeductible(tx.id, tx.is_deductible)}
                      className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                        tx.is_deductible ? 'bg-[#c6f56f]' : 'bg-[#2a333e]'
                      }`}
                      role="switch"
                      aria-checked={tx.is_deductible}
                      title={tx.is_deductible ? 'Marked deductible — click to undo' : 'Mark as deductible'}
                    >
                      <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                        tx.is_deductible ? 'translate-x-6' : 'translate-x-1'
                      }`} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default DeductiblesPage;
