"use client";

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Skeleton } from '@/components/Layout/Skeleton';
import Link from "next/link";

interface Transaction {
  id: string;
  date: string;
  description: string;
  amount: number | string;
  type: string;
  status: string;
  is_deductible: boolean;
  categories?: { name: string } | null;
}

const RecentTransactions: React.FC = () => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTransactions = async () => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('transactions')
        .select('*, categories(name)')
        .order('date', { ascending: false })
        .limit(10);

      if (error) {
        console.error('Error fetching transactions:', error);
      } else {
        setTransactions(data as Transaction[]);
      }
      setLoading(false);
    };

    fetchTransactions();
  }, []);

  // Helper to format currency
  const formatCurrency = (amount: number | string) => {
    return "₦" + Number(amount).toLocaleString();
  };

  // Helper for safe date formatting
  const formatDate = (dateString: string) => {
    if (!dateString) return "-";
    return dateString;
  };

  // Helper for status styling
  const getStatusClass = (tx: Transaction) => {
    if (tx.status === 'pending_review') return "text-orange-700 bg-orange-100";
    if (tx.is_deductible) return "text-success-700 bg-success-100";
    return "text-gray-700 bg-gray-100";
  };

  const getStatusLabel = (tx: Transaction) => {
    if (tx.status === 'pending_review') return "Review";
    if (tx.is_deductible) return "Deductible";
    return "Personal";
  };

// ... (rest of the file)

  if (loading) {
    return (
      <div className="bg-white dark:bg-[#0c1427] p-[20px] md:p-[25px] rounded-md shadow-sm border border-gray-100 dark:border-[#172036] h-full">
        <Skeleton className="h-8 w-1/3 mb-6" />
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex items-center gap-4">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="flex-1">
                <Skeleton className="h-5 w-3/4 mb-2" />
                <Skeleton className="h-4 w-1/2" />
              </div>
              <Skeleton className="h-8 w-1/4" />
            </div>
          ))}
        </div>
      </div>
    );
  }

// ... (rest of the file)

  return (
    <div className="bg-white dark:bg-[#0c1427] p-[20px] md:p-[25px] rounded-md shadow-sm border border-gray-100 dark:border-[#172036] h-full">
      <div className="flex items-center justify-between mb-[20px]">
        <h5 className="text-lg font-bold text-black dark:text-white !mb-0">
          Recent Transactions
        </h5>
        <Link
          href="/dashboard/uploads"
          className="text-sm font-medium text-purple-600 hover:text-purple-700 transition-colors"
        >
          View All
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50 dark:bg-[#15203c]">
            <tr>
              <th className="text-left py-[10px] px-[15px] text-xs font-semibold text-gray-500 dark:text-gray-400 rounded-l-md">
                Date
              </th>
              <th className="text-left py-[10px] px-[15px] text-xs font-semibold text-gray-500 dark:text-gray-400">
                Description
              </th>
              <th className="text-left py-[10px] px-[15px] text-xs font-semibold text-gray-500 dark:text-gray-400">
                Amount
              </th>
              <th className="text-left py-[10px] px-[15px] text-xs font-semibold text-gray-500 dark:text-gray-400 rounded-r-md">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {transactions.length > 0 ? (
              transactions.map((txn, index) => (
                <tr key={txn.id || index} className="border-b border-gray-50 dark:border-[#172036] last:border-0 hover:bg-gray-50 dark:hover:bg-[#15203c] transition-colors">
                  <td className="py-[12px] px-[15px] text-gray-500 whitespace-nowrap">
                    {formatDate(txn.date)}
                  </td>
                  <td className="py-[12px] px-[15px] font-medium text-black dark:text-white whitespace-nowrap max-w-[200px] truncate">
                    {txn.description}
                    <span className="block text-xs text-gray-400 font-normal mt-1">
                      {txn.categories?.name || "Uncategorized"}
                    </span>
                  </td>
                  <td className={`py-[12px] px-[15px] font-bold whitespace-nowrap ${txn.type === 'income' ? 'text-green-600' : 'text-black dark:text-white'}`}>
                    {txn.type === 'income' ? '+' : ''}{formatCurrency(txn.amount)}
                  </td>
                  <td className="py-[12px] px-[15px] whitespace-nowrap">
                    <span className={`inline-block px-[8px] py-[2px] text-[10px] font-semibold rounded-full ${getStatusClass(txn)}`}>
                      {getStatusLabel(txn)}
                    </span>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="py-[30px] text-center">
                  <span className="material-symbols-outlined !text-3xl text-gray-400 dark:text-gray-500 mb-1">receipt_long</span>
                  <p className="text-sm text-gray-400 dark:text-gray-500">No recent transactions</p>
                  <p className="text-xs text-gray-400 dark:text-gray-600 mt-1">Upload a statement to see activity here.</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default RecentTransactions;
