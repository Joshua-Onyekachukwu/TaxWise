"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

interface Upload {
  id: string;
  filename: string;
  file_type: string;
  status: string;
  created_at: string;
}

const statusStyles: Record<string, string> = {
  completed: 'bg-[#c6f56f]/15 text-[#c6f56f]',
  processing: 'bg-[#f9eb57]/15 text-[#f9eb57]',
  waiting_input: 'bg-[#83e7ee]/15 text-[#83e7ee]',
  failed: 'bg-red-500/15 text-red-400',
};

const statusLabels: Record<string, string> = {
  completed: 'Completed',
  processing: 'Processing',
  waiting_input: 'Needs input',
  failed: 'Failed',
};

const fileIcon = (type: string) => {
  if (type === 'pdf') return 'picture_as_pdf';
  if (type === 'csv') return 'csv';
  return 'description';
};

export const UploadsList: React.FC = () => {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUploads = async () => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('uploads')
        .select('id, filename, file_type, status, created_at')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching uploads:', error);
      } else {
        setUploads(data as Upload[]);
      }
      setLoading(false);
    };

    fetchUploads();
  }, []);

  if (loading) {
    return (
      <div className="bg-[#181d26] border border-[#2a333e] rounded-2xl p-8 space-y-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="flex items-center gap-4 animate-pulse">
            <div className="w-11 h-11 rounded-xl bg-[#1f252f]" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-1/3 bg-[#1f252f] rounded" />
              <div className="h-3 w-1/4 bg-[#1f252f] rounded" />
            </div>
            <div className="h-6 w-20 bg-[#1f252f] rounded-full" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="bg-[#181d26] border border-[#2a333e] rounded-2xl overflow-hidden">
      {uploads.length === 0 ? (
        <div className="p-10 md:p-14 text-center">
          <div className="w-16 h-16 bg-[#864ffe]/15 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <span className="material-symbols-outlined !text-4xl text-[#a585ff]">folder_open</span>
          </div>
          <h3 className="text-lg font-bold text-white mb-1">No uploads yet</h3>
          <p className="text-sm text-gray-500 mb-6 max-w-sm mx-auto">
            Upload a bank statement to start analyzing your transactions.
          </p>
          <Link
            href="/dashboard/uploads/create"
            className="inline-flex items-center gap-2 bg-[#864ffe] hover:bg-[#7c31f6] text-white text-sm font-semibold px-6 py-2.5 rounded-full transition-all shadow-[0_8px_24px_rgba(134,79,254,0.3)]"
          >
            <span className="material-symbols-outlined !text-lg">upload_file</span>
            Upload your first statement
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-[#2a333e]/60">
          {uploads.map(upload => (
            <li key={upload.id}>
              <Link
                href={`/dashboard/uploads/${upload.id}`}
                className="flex items-center gap-4 px-4 md:px-6 py-4 hover:bg-[#1f252f]/60 transition-colors group"
              >
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                  upload.file_type === 'pdf'
                    ? 'bg-[#fd5812]/15 text-[#fd5812]'
                    : 'bg-[#83e7ee]/15 text-[#83e7ee]'
                }`}>
                  <span className="material-symbols-outlined !text-[22px]">{fileIcon(upload.file_type)}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate group-hover:text-[#a585ff] transition-colors">
                    {upload.filename}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {upload.file_type?.toUpperCase() || 'FILE'} · {new Date(upload.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                </div>
                <span className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold ${statusStyles[upload.status] || 'bg-[#1f252f] text-gray-400'}`}>
                  {statusLabels[upload.status] || upload.status.replace('_', ' ')}
                </span>
                <span className="material-symbols-outlined !text-[20px] text-gray-600 group-hover:text-[#a585ff] transition-colors hidden sm:block">
                  chevron_right
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
