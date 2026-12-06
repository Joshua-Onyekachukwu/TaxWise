'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';
import ReceiptManager from '@/components/Dashboard/ReceiptManager';
import { Paperclip } from 'lucide-react';

interface Transaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: string;
  status: string;
  is_deductible: boolean;
  category: string;
}

interface SelectedTransaction {
  id: string;
  label: string;
}

const TransactionsPage = () => {
  const supabase = createClient();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [receiptCounts, setReceiptCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<SelectedTransaction | null>(null);

  const fetchReceiptCounts = useCallback(async (txIds: string[]) => {
    if (txIds.length === 0) {
      setReceiptCounts({});
      return;
    }
    const { data, error: receiptsError } = await supabase
      .from('transaction_receipts')
      .select('transaction_id')
      .in('transaction_id', txIds);

    if (receiptsError) {
      console.error('Error fetching receipt counts:', receiptsError);
      return;
    }
    const counts: Record<string, number> = {};
    for (const r of data ?? []) {
      counts[r.transaction_id] = (counts[r.transaction_id] ?? 0) + 1;
    }
    setReceiptCounts(counts);
  }, [supabase]);

  useEffect(() => {
    const fetchTransactions = async () => {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
      if (!user) {
        setError('You must be logged in to view transactions.');
        setLoading(false);
        return;
      }

      const { data, error: txError } = await supabase
        .from('transactions')
        .select(`
          id,
          date,
          description,
          amount,
          type,
          status,
          is_deductible,
          categories (name)
        `)
        .eq('user_id', user.id)
        .order('date', { ascending: false });

      if (txError) {
        console.error('Error fetching transactions:', txError);
        setError('Failed to fetch transactions.');
      } else {
        const mappedData: Transaction[] = data.map((tx: any) => ({
          id: tx.id,
          date: tx.date,
          description: tx.description,
          amount: tx.amount,
          type: tx.type,
          status: tx.status,
          is_deductible: tx.is_deductible,
          category: tx.categories?.name || 'Uncategorized',
        }));
        setTransactions(mappedData);
        await fetchReceiptCounts(mappedData.map((tx) => tx.id));
      }
      setLoading(false);
    };

    fetchTransactions();
  }, [supabase, fetchReceiptCounts]);

  const handleCountChange = useCallback((transactionId: string, count: number) => {
    setReceiptCounts((prev) => ({ ...prev, [transactionId]: count }));
  }, []);

  return (
    <div className="p-4 md:p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Transactions</h1>
        <Link href="/dashboard/transactions/new" className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700">
          Add Transaction
        </Link>
      </div>

      {loading && <div>Loading transactions...</div>}
      {error && <div className="text-red-500">{error}</div>}

      {!loading && !error && (
        <div className="overflow-x-auto bg-white rounded-lg shadow">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">Date</th>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">Description</th>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">Category</th>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-right text-gray-500 uppercase">Amount</th>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-center text-gray-500 uppercase">Receipts</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {transactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 text-sm text-gray-900 whitespace-nowrap">{new Date(tx.date).toLocaleDateString()}</td>
                  <td className="px-6 py-4 text-sm text-gray-900 whitespace-nowrap">{tx.description}</td>
                  <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${tx.category !== 'Uncategorized' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'}`}>
                      {tx.category}
                    </span>
                  </td>
                  <td className={`px-6 py-4 text-sm font-medium text-right whitespace-nowrap ${tx.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>
                    {tx.type === 'income' ? '+' : '-'}{new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(tx.amount)}
                  </td>
                  <td className="px-6 py-4 text-sm text-center whitespace-nowrap">
                    <button
                      onClick={() => setSelected({ id: tx.id, label: `${tx.description} — ${new Date(tx.date).toLocaleDateString()}` })}
                      className="inline-flex items-center gap-1 text-sm text-indigo-600 hover:text-indigo-800"
                      title="Manage receipts"
                    >
                      <Paperclip className="h-4 w-4" />
                      {receiptCounts[tx.id] ?? 0}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && transactions.length === 0 && !error && (
        <div className="mt-6 text-center text-gray-500">
            You haven\'t added or uploaded any transactions yet.
        </div>
      )}

      {selected && (
        <ReceiptManager
          transactionId={selected.id}
          transactionLabel={selected.label}
          open={!!selected}
          onClose={() => setSelected(null)}
          onCountChange={(count) => handleCountChange(selected.id, count)}
        />
      )}
    </div>
  );
};

export default TransactionsPage;
