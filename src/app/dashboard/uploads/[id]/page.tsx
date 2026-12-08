"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "react-hot-toast";
import { createClient } from "@/lib/supabase/client";
import { useFormatMoney } from "@/lib/use-currency";

interface Transaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: string;
  status: string;
  is_deductible: boolean;
}

const UploadDetailsPage: React.FC = () => {
  const params = useParams();
  const id = params?.id as string;
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const supabase = createClient();
  const format = useFormatMoney();

  const handleRunAnalysis = async () => {
    setIsAnalyzing(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Not authenticated');

      const response = await fetch("/api/queue-analysis", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ uploadId: id }),
      });

      const data = await response.json();
      if (!response.ok || !data?.success) throw new Error(data?.error || 'Analysis failed');

      // Refresh transaction list
      const { data: txs } = await supabase
        .from("transactions")
        .select("*")
        .eq("upload_id", id)
        .order("date", { ascending: false });
      if (txs) setTransactions(txs);
      toast.success("Analysis complete — transactions updated.");
    } catch (error) {
      console.error("Analysis Failed:", error);
      toast.error(error instanceof Error ? error.message : "Analysis failed. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const [loading, setLoading] = useState(true);
  const [uploadDetails, setUploadDetails] = useState<any>(null);

  useEffect(() => {
    const fetchData = async () => {
      if (!id) return;

      // Fetch Upload Details
      const { data: upload } = await supabase
        .from("uploads")
        .select("*")
        .eq("id", id)
        .single();
      
      setUploadDetails(upload);

      // Fetch Transactions
      const { data: txs } = await supabase
        .from("transactions")
        .select("*")
        .eq("upload_id", id)
        .order("date", { ascending: false });

      if (txs) {
        setTransactions(txs);
      }
      setLoading(false);
    };

    fetchData();
  }, [id, supabase]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#2a333e] bg-[#181d26] p-6 md:p-8 min-h-[calc(100vh-140px)]">
      <div className="mb-[25px] flex items-center justify-between">
        <div>
           <div className="flex items-center gap-[10px] mb-[5px]">
             <Link 
               href="/dashboard/uploads"
               className="text-gray-500 hover:text-primary-500 transition-colors"
             >
               <i className="material-symbols-outlined !text-lg">arrow_back</i>
             </Link>
             <h2 className="text-xl font-bold text-black dark:text-white">
               {uploadDetails?.filename || "Upload Details"}
             </h2>
             <span className="px-[10px] py-[2px] rounded-full text-xs font-medium bg-[#83e7ee]/15 text-[#83e7ee]">
               {transactions.length} Transactions
             </span>
           </div>
           <p className="text-xs text-gray-400 pl-[34px]">
             Uploaded on {new Date(uploadDetails?.created_at).toLocaleDateString()}
           </p>
        </div>
        
        <div className="flex gap-[10px]">
          <button 
            onClick={handleRunAnalysis}
            disabled={isAnalyzing}
            className="bg-[#864ffe] text-white py-[9px] px-[18px] rounded-full text-sm font-semibold hover:bg-[#7c31f6] transition-all disabled:opacity-50 flex items-center gap-2 shadow-[0_6px_18px_rgba(134,79,254,0.3)]"
          >
            {isAnalyzing ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                Analyzing...
              </>
            ) : (
              <>
                <i className="material-symbols-outlined !text-lg">analytics</i>
                Run Analysis
              </>
            )}
          </button>
        </div>
      </div>

      <div className="border border-[#2a333e] rounded-xl overflow-hidden bg-[#0f1217]/40">
        <div className="max-h-[60vh] overflow-auto">
        <table className="w-full text-left border-collapse min-w-[720px]">
          <thead className="sticky top-0 z-10">
            <tr className="bg-[#1f252f] text-xs uppercase text-gray-500 dark:text-gray-400 font-semibold border-b border-[#2a333e]">
              <th className="p-[15px]">Date</th>
              <th className="p-[15px]">Description</th>
              <th className="p-[15px]">Type</th>
              <th className="p-[15px]">Amount</th>
              <th className="p-[15px]">Status</th>
              <th className="p-[15px] text-right">Deductible?</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((tx) => (
              <tr key={tx.id} className="border-b border-[#2a333e] last:border-0 hover:bg-[#1f252f]/60 transition-colors">
                <td className="p-[15px] text-gray-500 text-sm whitespace-nowrap">
                  {tx.date}
                </td>
                <td className="p-[15px] font-medium text-black dark:text-white max-w-[300px] truncate">
                  {tx.description}
                </td>
                <td className="p-[15px]">
                   <span className={`inline-block px-[8px] py-[2px] rounded-md text-xs font-medium ${
                     tx.type === 'income' ? 'bg-[#c6f56f]/15 text-[#c6f56f]' : 'bg-[#f9eb57]/15 text-[#f9eb57]'
                   }`}>
                     {tx.type}
                   </span>
                </td>
                <td className="p-[15px] font-semibold text-black dark:text-white">
                  {tx.type === 'expense' ? '-' : '+'}{format(Number(tx.amount))}
                </td>
                <td className="p-[15px]">
                  <span className="text-xs text-[#8b95a7] bg-[#1f252f] px-2 py-1 rounded">
                    {tx.status}
                  </span>
                </td>
                <td className="p-[15px] text-right">
                   {tx.is_deductible ? (
                     <span className="text-green-600 font-bold text-xs flex items-center justify-end gap-[2px]">
                       <i className="material-symbols-outlined !text-sm">check_circle</i> Yes
                     </span>
                   ) : (
                     <span className="text-gray-400 text-xs">-</span>
                   )}
                </td>
              </tr>
            ))}
            {transactions.length === 0 && (
              <tr>
                <td colSpan={6} className="p-[40px] text-center">
                  <span className="material-symbols-outlined !text-4xl text-gray-400 dark:text-gray-500 mb-2">receipt_long</span>
                  <p className="text-gray-500 dark:text-gray-400">No transactions found for this upload.</p>
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Try running the analysis again, or upload a different statement.</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
};

export default UploadDetailsPage;
