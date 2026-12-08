"use client";

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'react-hot-toast';
import { AccountSelector } from './AccountSelector';

type Stage = 'idle' | 'uploading' | 'parsing' | 'analyzing' | 'done';

const STAGE_ORDER: Exclude<Stage, 'idle' | 'done'>[] = ['uploading', 'parsing', 'analyzing'];

const STAGE_LABELS: Record<Exclude<Stage, 'idle' | 'done'>, string> = {
  uploading: 'Uploading',
  parsing: 'Parsing statement',
  analyzing: 'Analyzing transactions',
};

export const StatementUploader: React.FC = () => {
  const [files, setFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [stage, setStage] = useState<Stage>('idle');
  const [currentFileIndex, setCurrentFileIndex] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);

  // The upload endpoint parses, inserts, and analyzes server-side within a
  // single request, so we advance the visible stage on timers while the
  // request is in flight to reflect what the server is doing.
  useEffect(() => {
    if (!isUploading || stage === 'done' || stage === 'idle') return;
    const idx = STAGE_ORDER.indexOf(stage as Exclude<Stage, 'idle' | 'done'>);
    if (idx < 0 || idx >= STAGE_ORDER.length - 1) return;
    const delay = stage === 'uploading' ? 2500 : 3500;
    const timer = setTimeout(() => setStage(STAGE_ORDER[idx + 1]), delay);
    return () => clearTimeout(timer);
  }, [isUploading, stage, currentFileIndex]);

  const formatBytes = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFiles = Array.from(e.dataTransfer.files);
    setFiles(prevFiles => [...prevFiles, ...droppedFiles]);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length > 0) {
      setFiles(prevFiles => [...prevFiles, ...selected]);
    }
    e.target.value = '';
  };

  const handleRemoveFile = (index: number) => {
    setFiles(prevFiles => prevFiles.filter((_, i) => i !== index));
  };

  const handleUpload = async () => {
    if (files.length === 0) return;
    if (!selectedAccountId) {
      toast.error('Please select a bank account first.');
      return;
    }

    setIsUploading(true);
    setStage('uploading');
    setCurrentFileIndex(0);
    setCompletedCount(0);

    try {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('Your session has expired. Please sign in again.');
      }

      // Upload files one at a time so progress is clear per file.
      for (let i = 0; i < files.length; i++) {
        setCurrentFileIndex(i);
        setStage('uploading');

        const file = files[i];
        const formData = new FormData();
        formData.append('file', file);
        formData.append('accountId', selectedAccountId);

        const response = await fetch('/api/upload-statement', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: formData,
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data?.error || `Upload failed for ${file.name}`);
        }

        setCompletedCount(i + 1);
      }

      setStage('done');
      // Brief pause so the "Done" state is visible before the panel closes.
      await new Promise(resolve => setTimeout(resolve, 1200));
      toast.success(
        files.length === 1
          ? 'Statement uploaded and analyzed!'
          : `${files.length} statements uploaded and analyzed!`
      );
    } catch (error) {
      console.error('Upload failed:', error);
      toast.error(error instanceof Error ? error.message : 'Upload failed. Please try again.');
    } finally {
      setIsUploading(false);
      setStage('idle');
      setFiles([]);
      setCurrentFileIndex(0);
      setCompletedCount(0);
    }
  };

  const currentStageIndex = stage === 'done' ? STAGE_ORDER.length : STAGE_ORDER.indexOf(stage as Exclude<Stage, 'idle' | 'done'>);
  const activeFile = isUploading ? files[currentFileIndex] : null;

  return (
    <div className="p-6 md:p-8 bg-[#181d26] border border-[#2a333e] rounded-2xl">
      {/* Dropzone */}
      <div
        className={`border-2 border-dashed rounded-2xl p-10 md:p-12 text-center cursor-pointer transition-all ${
          isDragging
            ? 'border-[#864ffe] bg-[#864ffe]/10 scale-[1.01]'
            : 'border-[#2a333e] hover:border-[#a585ff]/60 hover:bg-[#1f252f]/50'
        }`}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleFileDrop}
        onClick={() => { if (!isUploading) document.getElementById('statement-file-input')?.click(); }}
      >
        <div className={`w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center transition-colors ${isDragging ? 'bg-[#864ffe]/20' : 'bg-[#864ffe]/10'}`}>
          <span className="material-symbols-outlined !text-4xl text-[#a585ff]">upload_file</span>
        </div>
        <p className="text-white font-semibold">
          {isDragging ? 'Drop files here' : 'Drag & drop your statements here'}
        </p>
        <p className="text-sm text-gray-500 mt-1">
          or <span className="text-[#a585ff] font-medium">click to browse</span> — PDF or CSV, multiple files supported
        </p>
        <input
          id="statement-file-input"
          type="file"
          accept=".csv,.pdf"
          multiple
          className="hidden"
          onChange={handleFileSelect}
        />
      </div>
      <p className="text-xs text-gray-500 mt-3 flex items-start gap-1.5">
        <span className="material-symbols-outlined !text-[14px] mt-px">info</span>
        Works with PDF and CSV exports from GTBank, Access Bank, Zenith, UBA, Kuda and most other banks. Transactions are parsed and categorized automatically after upload.
      </p>

      {/* Selected files */}
      {files.length > 0 && (
        <div className="mt-5 space-y-2">
          {files.map((file, i) => (
            <div key={`${file.name}-${i}`} className="flex items-center gap-3 bg-[#0f1217] border border-[#2a333e] rounded-xl px-4 py-2.5">
              <span className={`material-symbols-outlined !text-[20px] ${file.name.toLowerCase().endsWith('.pdf') ? 'text-[#fd5812]' : 'text-[#83e7ee]'}`}>
                {file.name.toLowerCase().endsWith('.pdf') ? 'picture_as_pdf' : 'csv'}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-white truncate">{file.name}</p>
                <p className="text-xs text-gray-500">{formatBytes(file.size)}</p>
              </div>
              {!isUploading && (
                <button
                  type="button"
                  onClick={() => handleRemoveFile(i)}
                  className="text-gray-500 hover:text-red-400 p-1"
                  aria-label={`Remove ${file.name}`}
                >
                  <span className="material-symbols-outlined !text-lg">close</span>
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Account selector */}
      <div className="mt-5">
        <label className="block text-sm font-medium text-[#b5b5b9] mb-1.5">Bank account</label>
        <AccountSelector selectedAccountId={selectedAccountId} setSelectedAccountId={setSelectedAccountId} />
        <p className="text-xs text-gray-500 mt-1.5">Transactions from this upload will be linked to the selected account.</p>
      </div>

      <button
        onClick={handleUpload}
        disabled={isUploading || files.length === 0 || !selectedAccountId}
        className="mt-5 w-full bg-[#864ffe] text-white py-3 rounded-full hover:bg-[#7c31f6] transition-all font-semibold disabled:bg-[#4a1599] disabled:cursor-not-allowed disabled:opacity-60 shadow-[0_8px_24px_rgba(134,79,254,0.3)]"
      >
        {isUploading
          ? (stage === 'done' ? 'Finishing…' : `${STAGE_LABELS[stage as Exclude<Stage, 'idle' | 'done'>]}…`)
          : files.length === 0
            ? 'Upload'
            : `Upload ${files.length} file${files.length === 1 ? '' : 's'}`}
      </button>

      {isUploading && (
        <div className="mt-4 rounded-lg border border-[#2a333e] bg-[#0f1217]/60 p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-medium text-white">
              {stage === 'done'
                ? 'All done!'
                : `File ${currentFileIndex + 1} of ${files.length}`}
            </p>
            {activeFile && stage !== 'done' && (
              <span className="text-xs text-gray-400 truncate max-w-[50%]">{activeFile.name}</span>
            )}
          </div>

          {/* Staged progress */}
          <div className="space-y-2">
            {STAGE_ORDER.map((s, idx) => {
              const isComplete = stage === 'done' || idx < currentStageIndex;
              const isActive = stage !== 'done' && idx === currentStageIndex;
              return (
                <div key={s} className="flex items-center gap-2 text-sm">
                  {isComplete ? (
                    <span className="material-symbols-outlined !text-lg text-green-400">check_circle</span>
                  ) : isActive ? (
                    <span className="inline-block w-4 h-4 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <span className="material-symbols-outlined !text-lg text-gray-600">radio_button_unchecked</span>
                  )}
                  <span className={isComplete ? 'text-gray-400 line-through' : isActive ? 'text-white font-medium' : 'text-gray-500'}>
                    {STAGE_LABELS[s]}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Per-file status */}
          <div className="mt-3 pt-3 border-t border-[#2a333e] space-y-1">
            {files.map((file, i) => (
              <div key={`${file.name}-${i}`} className="flex items-center gap-2 text-xs">
                {i < completedCount ? (
                  <span className="material-symbols-outlined !text-base text-green-400">check_circle</span>
                ) : i === currentFileIndex && stage !== 'done' ? (
                  <span className="inline-block w-3 h-3 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <span className="material-symbols-outlined !text-base text-gray-600">schedule</span>
                )}
                <span className={i < completedCount ? 'text-gray-500 truncate' : 'text-gray-300 truncate'}>
                  {file.name}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
