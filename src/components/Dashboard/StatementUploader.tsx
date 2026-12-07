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

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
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
    <div className="p-6 bg-[#181d26] border border-[#2a333e] rounded-xl">
      <h2 className="text-xl font-semibold text-white mb-4">Upload Bank Statements</h2>
      <div
        className="border-2 border-dashed border-[#2a333e] rounded-xl p-10 text-center cursor-pointer hover:border-[#a585ff]/60 transition-colors transition-colors"
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleFileDrop}
        onClick={() => document.getElementById('statement-file-input')?.click()}
      >
        <span className="material-symbols-outlined !text-4xl text-gray-500 mb-2">upload_file</span>
        <p className="text-gray-400">Drag and drop your PDF or CSV files here, or click to browse</p>
        <input
          id="statement-file-input"
          type="file"
          accept=".csv,.pdf"
          multiple
          className="hidden"
          onChange={handleFileSelect}
        />
      </div>
      <div className="mt-4">
        {files.map((file, i) => (
          <div key={`${file.name}-${i}`} className="flex items-center justify-between text-white py-1">
            <span className="truncate text-sm">{file.name}</span>
            {!isUploading && (
              <button
                type="button"
                onClick={() => handleRemoveFile(i)}
                className="text-gray-500 hover:text-red-400 ml-3"
                aria-label={`Remove ${file.name}`}
              >
                <span className="material-symbols-outlined !text-lg">close</span>
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="mt-4">
        <AccountSelector selectedAccountId={selectedAccountId} setSelectedAccountId={setSelectedAccountId} />
      </div>
      <button
        onClick={handleUpload}
        disabled={isUploading || files.length === 0}
        className="mt-4 w-full bg-[#864ffe] text-white py-2.5 rounded-lg hover:bg-[#7c31f6] transition-colors font-medium disabled:bg-gray-500 disabled:cursor-not-allowed transition-colors"
      >
        {isUploading
          ? (stage === 'done' ? 'Finishing…' : `${STAGE_LABELS[stage as Exclude<Stage, 'idle' | 'done'>]}…`)
          : 'Upload'}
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
