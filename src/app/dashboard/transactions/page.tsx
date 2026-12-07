'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';
import ReceiptManager from '@/components/Dashboard/ReceiptManager';
import { Paperclip, Search, ChevronLeft, ChevronRight, Pencil, Trash2, X } from 'lucide-react';
import { useCurrency, useFormatMoney } from '@/lib/use-currency';

interface Transaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: string;
  status: string;
  is_deductible: boolean;
  category_id: string | null;
  category: string;
}

interface Category {
  id: string;
  name: string;
  is_deductible: boolean;
}

interface SelectedTransaction {
  id: string;
  label: string;
}

const PAGE_SIZE = 50;

const TransactionsPage = () => {
  const supabase = createClient();
  const { currency } = useCurrency();
  const format = useFormatMoney();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [receiptCounts, setReceiptCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<SelectedTransaction | null>(null);

  // Filters & pagination
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [deductibleFilter, setDeductibleFilter] = useState<'all' | 'yes' | 'no'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  // Edit modal
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [editForm, setEditForm] = useState({ description: '', amount: '', date: '', type: 'expense', category_id: '', is_deductible: false });
  const [saving, setSaving] = useState(false);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  // Reset to first page when filters change
  useEffect(() => { setPage(0); }, [debouncedSearch, typeFilter, deductibleFilter, categoryFilter]);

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

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user) {
      setError('You must be logged in to view transactions.');
      setLoading(false);
      return;
    }

    let query = supabase
      .from('transactions')
      .select(`
        id, date, description, amount, type, status, is_deductible, category_id,
        categories (name)
      `, { count: 'exact' })
      .eq('user_id', user.id)
      .order('date', { ascending: false })
      .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);

    if (debouncedSearch) query = query.ilike('description', `%${debouncedSearch}%`);
    if (typeFilter !== 'all') query = query.eq('type', typeFilter);
    if (deductibleFilter === 'yes') query = query.eq('is_deductible', true);
    if (deductibleFilter === 'no') query = query.eq('is_deductible', false);
    if (categoryFilter !== 'all') query = query.eq('category_id', categoryFilter);

    const { data, error: txError, count } = await query;

    if (txError) {
      console.error('Error fetching transactions:', txError);
      setError('Failed to fetch transactions.');
    } else {
      const mappedData: Transaction[] = (data || []).map((tx: any) => ({
        id: tx.id,
        date: tx.date,
        description: tx.description,
        amount: tx.amount,
        type: tx.type,
        status: tx.status,
        is_deductible: tx.is_deductible,
        category_id: tx.category_id,
        category: tx.categories?.name || 'Uncategorized',
      }));
      setTransactions(mappedData);
      setTotal(count ?? 0);
      await fetchReceiptCounts(mappedData.map((tx) => tx.id));
    }
    setLoading(false);
  }, [supabase, page, debouncedSearch, typeFilter, deductibleFilter, categoryFilter, fetchReceiptCounts]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  // Categories for filter dropdown + edit modal (system + user's own)
  useEffect(() => {
    const loadCategories = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) return;
      const { data } = await supabase
        .from('categories')
        .select('id, name, is_deductible')
        .or(`user_id.is.null,user_id.eq.${user.id}`)
        .order('name');
      if (data) setCategories(data as Category[]);
    };
    loadCategories();
  }, [supabase]);

  const handleCountChange = useCallback((transactionId: string, count: number) => {
    setReceiptCounts((prev) => ({ ...prev, [transactionId]: count }));
  }, []);

  const openEdit = (tx: Transaction) => {
    setEditing(tx);
    setEditForm({
      description: tx.description,
      amount: String(tx.amount),
      date: tx.date,
      type: tx.type,
      category_id: tx.category_id || '',
      is_deductible: tx.is_deductible,
    });
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    setSaving(true);
    const amount = parseFloat(editForm.amount);
    if (isNaN(amount) || amount <= 0) {
      alert('Enter a valid amount.');
      setSaving(false);
      return;
    }
    const { error: updateError } = await supabase
      .from('transactions')
      .update({
        description: editForm.description.trim() || editing.description,
        amount,
        date: editForm.date,
        type: editForm.type,
        category_id: editForm.category_id || null,
        is_deductible: editForm.type === 'income' ? false : editForm.is_deductible,
      })
      .eq('id', editing.id);
    setSaving(false);
    if (updateError) {
      alert('Could not save: ' + updateError.message);
      return;
    }
    setEditing(null);
    fetchTransactions();
  };

  const handleDelete = async (tx: Transaction) => {
    if (!confirm(`Delete this transaction?\n\n${tx.description} — ${format(tx.amount)}`)) return;
    const { error: delError } = await supabase.from('transactions').delete().eq('id', tx.id);
    if (delError) {
      alert('Could not delete: ' + delError.message);
      return;
    }
    setTransactions(prev => prev.filter(t => t.id !== tx.id));
    setTotal(prev => prev - 1);
  };

  const totalPages = Math.ceil(total / PAGE_SIZE);
  const hasFilters = debouncedSearch || typeFilter !== 'all' || deductibleFilter !== 'all' || categoryFilter !== 'all';

  const categoryNames = useMemo(() => {
    const m = new Map(categories.map(c => [c.id, c]));
    return m;
  }, [categories]);

  return (
    <div className="p-4 md:p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Transactions</h1>
        <Link href="/dashboard/transactions/new" className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700">
          Add Transaction
        </Link>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search descriptions…"
            className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-md bg-white dark:bg-[#0a0e19] dark:text-white"
          />
        </div>
        <select value={typeFilter} onChange={e => setTypeFilter(e.target.value as any)}
          className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-md bg-white dark:bg-[#0a0e19] dark:text-white">
          <option value="all">All types</option>
          <option value="income">Income</option>
          <option value="expense">Expense</option>
        </select>
        <select value={deductibleFilter} onChange={e => setDeductibleFilter(e.target.value as any)}
          className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-md bg-white dark:bg-[#0a0e19] dark:text-white">
          <option value="all">All deductibility</option>
          <option value="yes">Deductible only</option>
          <option value="no">Non-deductible</option>
        </select>
        <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-md bg-white dark:bg-[#0a0e19] dark:text-white max-w-[200px]">
          <option value="all">All categories</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {hasFilters && (
          <button onClick={() => { setSearch(''); setTypeFilter('all'); setDeductibleFilter('all'); setCategoryFilter('all'); }}
            className="text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 underline">
            Clear
          </button>
        )}
      </div>

      {loading && <div className="py-10 text-center text-gray-500">Loading transactions…</div>}
      {error && <div className="text-red-500">{error}</div>}

      {!loading && !error && (
        <>
          <div className="overflow-x-auto bg-white dark:bg-[#15203c] rounded-lg shadow">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-800">
              <thead className="bg-gray-50 dark:bg-[#1a2540]">
                <tr>
                  <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">Date</th>
                  <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">Description</th>
                  <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">Category</th>
                  <th className="px-6 py-3 text-xs font-medium tracking-wider text-right text-gray-500 uppercase">Amount</th>
                  <th className="px-6 py-3 text-xs font-medium tracking-wider text-center text-gray-500 uppercase">Receipts</th>
                  <th className="px-6 py-3 text-xs font-medium tracking-wider text-center text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-gray-50 dark:hover:bg-[#1a2540]">
                    <td className="px-6 py-4 text-sm text-gray-900 dark:text-gray-200 whitespace-nowrap">{new Date(tx.date).toLocaleDateString()}</td>
                    <td className="px-6 py-4 text-sm text-gray-900 dark:text-gray-200 max-w-xs truncate" title={tx.description}>{tx.description}</td>
                    <td className="px-6 py-4 text-sm whitespace-nowrap">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${tx.category !== 'Uncategorized' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300' : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'}`}>
                        {tx.category}
                      </span>
                      {tx.is_deductible && tx.type === 'expense' && (
                        <span className="ml-1 px-1.5 inline-flex text-[10px] font-semibold rounded bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300">ded.</span>
                      )}
                    </td>
                    <td className={`px-6 py-4 text-sm font-medium text-right whitespace-nowrap ${tx.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>
                      {tx.type === 'income' ? '+' : '-'}{format(Number(tx.amount))}
                    </td>
                    <td className="px-6 py-4 text-sm text-center whitespace-nowrap">
                      <button
                        onClick={() => setSelected({ id: tx.id, label: `${tx.description} — ${new Date(tx.date).toLocaleDateString()}` })}
                        className="inline-flex items-center gap-1 text-sm text-indigo-600 hover:text-indigo-800 dark:text-indigo-400"
                        title="Manage receipts"
                      >
                        <Paperclip className="h-4 w-4" />
                        {receiptCounts[tx.id] ?? 0}
                      </button>
                    </td>
                    <td className="px-6 py-4 text-sm text-center whitespace-nowrap">
                      <button onClick={() => openEdit(tx)} className="p-1 text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400" title="Edit">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => handleDelete(tx)} className="p-1 text-gray-400 hover:text-red-600 dark:hover:text-red-400 ml-1" title="Delete">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="mt-4 flex items-center justify-between text-sm text-gray-600 dark:text-gray-400">
            <span>{total.toLocaleString()} transaction{total === 1 ? '' : 's'}</span>
            {totalPages > 1 && (
              <div className="flex items-center gap-2">
                <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}
                  className="p-1.5 border border-gray-300 dark:border-gray-700 rounded disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-[#1a2540]">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span>Page {page + 1} of {totalPages}</span>
                <button onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1}
                  className="p-1.5 border border-gray-300 dark:border-gray-700 rounded disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-[#1a2540]">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {!loading && transactions.length === 0 && !error && (
        <div className="mt-6 text-center text-gray-500">
          {hasFilters ? 'No transactions match your filters.' : "You haven't added or uploaded any transactions yet."}
        </div>
      )}

      {/* Edit modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-[#15203c] rounded-lg shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Edit Transaction</h3>
              <button onClick={() => setEditing(null)} className="text-gray-400 hover:text-gray-600"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Description</label>
                <input type="text" value={editForm.description} onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-md bg-white dark:bg-[#0a0e19] dark:text-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Amount ({currency})</label>
                  <input type="number" step="0.01" min="0" value={editForm.amount} onChange={e => setEditForm(f => ({ ...f, amount: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-md bg-white dark:bg-[#0a0e19] dark:text-white" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Date</label>
                  <input type="date" value={editForm.date} onChange={e => setEditForm(f => ({ ...f, date: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-md bg-white dark:bg-[#0a0e19] dark:text-white" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Type</label>
                  <select value={editForm.type} onChange={e => setEditForm(f => ({ ...f, type: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-md bg-white dark:bg-[#0a0e19] dark:text-white">
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Category</label>
                  <select value={editForm.category_id} onChange={e => {
                    const cat = categoryNames.get(e.target.value);
                    setEditForm(f => ({ ...f, category_id: e.target.value, is_deductible: cat ? cat.is_deductible : f.is_deductible }));
                  }}
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-md bg-white dark:bg-[#0a0e19] dark:text-white">
                    <option value="">Uncategorized</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              </div>
              {editForm.type === 'expense' && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={editForm.is_deductible} onChange={e => setEditForm(f => ({ ...f, is_deductible: e.target.checked }))}
                    className="rounded border-gray-300" />
                  Mark as tax-deductible
                </label>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => setEditing(null)} className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-700 rounded-md">Cancel</button>
                <button onClick={handleSaveEdit} disabled={saving}
                  className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-50">
                  {saving ? 'Saving…' : 'Save'}
                </button>
              </div>
            </div>
          </div>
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
