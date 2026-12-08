import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { CreateAccountModal } from './CreateAccountModal';

interface Account {
  id: string;
  account_name: string;
  bank_name: string;
}

export const AccountSelector: React.FC<{ selectedAccountId: string; setSelectedAccountId: (id: string) => void; }> = ({ selectedAccountId, setSelectedAccountId }) => {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const fetchAccounts = async () => {
    const supabase = createClient();
    const { data, error } = await supabase.from('bank_accounts').select('id, account_name, bank_name');
    if (error) {
      console.error('Error fetching accounts:', error);
    } else {
      setAccounts(data as Account[]);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  const handleAccountCreated = () => {
    fetchAccounts(); // Refresh the list
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <select 
          value={selectedAccountId}
          onChange={(e) => setSelectedAccountId(e.target.value)}
          className="block w-full px-3 py-2 bg-[#1f252f] border border-[#2a333e] rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-[#864ffe] focus:border-transparent"
        >
          <option value="">Select a bank account…</option>
          {accounts.map(account => (
            <option key={account.id} value={account.id}>{account.bank_name} — {account.account_name}</option>
          ))}
        </select>
        <button onClick={() => setIsModalOpen(true)} className="shrink-0 px-4 py-2 bg-[#864ffe] text-white rounded-full hover:bg-[#7c31f6] transition-colors font-medium text-sm">New</button>
      </div>
      <CreateAccountModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onAccountCreated={handleAccountCreated} />
    </>
  );
};
