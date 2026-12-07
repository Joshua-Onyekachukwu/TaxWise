'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Paperclip, Download, Trash2, X, FileText, Image as ImageIcon } from 'lucide-react';

interface Receipt {
  id: string;
  transaction_id: string;
  storage_path: string;
  filename: string;
  mime_type: string | null;
  size_bytes: number | null;
  created_at: string;
  signedUrl?: string | null;
}

interface ReceiptManagerProps {
  transactionId: string;
  transactionLabel: string;
  open: boolean;
  onClose: () => void;
  onCountChange?: (count: number) => void;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_TYPES = ['image/', 'application/pdf'];
const BUCKET = 'receipts';

const isAllowedFile = (file: File): boolean =>
  ALLOWED_TYPES.some((t) => file.type.startsWith(t)) || file.type === 'application/pdf';

const formatBytes = (bytes: number | null): string => {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const ReceiptManager: React.FC<ReceiptManagerProps> = ({
  transactionId,
  transactionLabel,
  open,
  onClose,
  onCountChange,
}) => {
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchReceipts = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user) {
      setError('You must be logged in.');
      setLoading(false);
      return;
    }

    const { data, error: fetchError } = await supabase
      .from('transaction_receipts')
      .select('id, transaction_id, storage_path, filename, mime_type, size_bytes, created_at')
      .eq('transaction_id', transactionId)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (fetchError) {
      console.error('Error fetching receipts:', fetchError);
      setError('Failed to load receipts.');
      setReceipts([]);
    } else {
      const withUrls = await Promise.all(
        (data ?? []).map(async (r) => {
          const { data: signed } = await supabase.storage
            .from(BUCKET)
            .createSignedUrl(r.storage_path, 3600);
          return { ...r, signedUrl: signed?.signedUrl ?? null } as Receipt;
        })
      );
      setReceipts(withUrls);
      onCountChange?.(withUrls.length);
    }
    setLoading(false);
  }, [supabase, transactionId, onCountChange]);

  useEffect(() => {
    if (open) fetchReceipts();
  }, [open, fetchReceipts]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!isAllowedFile(file)) {
      setError('Only images (JPEG, PNG, WebP, GIF, HEIC) and PDF files are allowed.');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError('File is too large. Maximum size is 10 MB.');
      return;
    }

    setUploading(true);
    setError(null);
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user) {
      setError('You must be logged in.');
      setUploading(false);
      return;
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${user.id}/receipts/${transactionId}/${crypto.randomUUID()}_${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, file, { contentType: file.type || undefined });

    if (uploadError) {
      console.error('Receipt upload failed:', uploadError);
      setError(`Upload failed: ${uploadError.message}`);
      setUploading(false);
      return;
    }

    const { error: insertError } = await supabase
      .from('transaction_receipts')
      .insert({
        transaction_id: transactionId,
        user_id: user.id,
        storage_path: storagePath,
        filename: file.name,
        mime_type: file.type || null,
        size_bytes: file.size,
      });

    if (insertError) {
      // Roll back the orphaned storage object.
      await supabase.storage.from(BUCKET).remove([storagePath]);
      console.error('Receipt insert failed:', insertError);
      setError(`Failed to save receipt record: ${insertError.message}`);
    } else {
      await fetchReceipts();
    }
    setUploading(false);
  };

  const handleDelete = async (receipt: Receipt) => {
    if (!window.confirm(`Delete receipt "${receipt.filename}"?`)) return;
    const { error: deleteError } = await supabase
      .from('transaction_receipts')
      .delete()
      .eq('id', receipt.id);

    if (deleteError) {
      setError(`Failed to delete receipt: ${deleteError.message}`);
      return;
    }
    await supabase.storage.from(BUCKET).remove([receipt.storage_path]);
    await fetchReceipts();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
      <div className="bg-[#181d26] border border-[#2a333e] rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#2a333e]">
          <div>
            <h2 className="text-lg font-semibold text-white">Receipts</h2>
            <p className="text-sm text-gray-500 truncate max-w-xs">{transactionLabel}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 py-4 overflow-y-auto flex-1">
          {error && <div className="mb-4 text-sm text-red-600 bg-red-50 rounded-md p-3">{error}</div>}
          {loading && <div className="text-sm text-gray-500">Loading receipts...</div>}
          {!loading && receipts.length === 0 && (
            <div className="text-sm text-gray-500 text-center py-6">
              No receipts attached yet. Upload an image or PDF as proof for this transaction.
            </div>
          )}
          {!loading && receipts.length > 0 && (
            <ul className="divide-y divide-gray-200">
              {receipts.map((r) => (
                <li key={r.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {r.mime_type?.startsWith('image/') ? (
                      <ImageIcon className="h-5 w-5 text-gray-400 flex-shrink-0" />
                    ) : (
                      <FileText className="h-5 w-5 text-gray-400 flex-shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{r.filename}</p>
                      <p className="text-xs text-gray-500">
                        {formatBytes(r.size_bytes)} · {new Date(r.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {r.signedUrl && (
                      <a
                        href={r.signedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 text-gray-500 hover:text-purple-600"
                        title="View / download"
                      >
                        <Download className="h-4 w-4" />
                      </a>
                    )}
                    <button
                      onClick={() => handleDelete(r)}
                      className="p-2 text-gray-500 hover:text-red-600"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#2a333e] flex items-center justify-between">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,application/pdf"
            className="hidden"
            onChange={handleUpload}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-purple-600 rounded-md hover:bg-purple-700 disabled:opacity-50"
          >
            <Paperclip className="h-4 w-4" />
            {uploading ? 'Uploading...' : 'Attach Receipt'}
          </button>
          <span className="text-xs text-gray-400">Images or PDF, max 10 MB</span>
        </div>
      </div>
    </div>
  );
};

export default ReceiptManager;
