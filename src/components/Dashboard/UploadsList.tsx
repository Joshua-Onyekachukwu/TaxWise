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
  completed: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  processing: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  waiting_input: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  failed: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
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
      <div className="bg-white dark:bg-[#15203c] rounded-lg shadow p-8 flex items-center justify-center gap-3 text-gray-500 dark:text-gray-400">
        <span className="inline-block w-5 h-5 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
        Loading uploads…
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#15203c] rounded-lg shadow overflow-hidden">
      {uploads.length === 0 ? (
        <div className="p-10 text-center">
          <span className="material-symbols-outlined !text-5xl text-gray-400 dark:text-gray-500 mb-3">folder_open</span>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">No uploads yet</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
            Upload a bank statement to start analyzing your transactions.
          </p>
          <Link
            href="/dashboard/uploads/create"
            className="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium px-5 py-2.5 rounded-md transition-colors"
          >
            <span className="material-symbols-outlined !text-lg">upload_file</span>
            Upload your first statement
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 dark:bg-[#1a2540]">
              <tr>
                <th className="py-3 px-4 text-left font-medium text-gray-600 dark:text-gray-300">File Name</th>
                <th className="py-3 px-4 text-left font-medium text-gray-600 dark:text-gray-300">Type</th>
                <th className="py-3 px-4 text-left font-medium text-gray-600 dark:text-gray-300">Status</th>
                <th className="py-3 px-4 text-left font-medium text-gray-600 dark:text-gray-300">Uploaded At</th>
              </tr>
            </thead>
            <tbody>
              {uploads.map(upload => (
                <tr key={upload.id} className="border-t border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-[#1a2540]/50">
                  <td className="py-3 px-4">
                    <Link href={`/dashboard/uploads/${upload.id}`} className="text-primary-500 hover:underline font-medium">
                      {upload.filename}
                    </Link>
                  </td>
                  <td className="py-3 px-4 uppercase text-gray-500 dark:text-gray-400">{upload.file_type}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusStyles[upload.status] || 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'}`}>
                      {upload.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-gray-500 dark:text-gray-400">{new Date(upload.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
