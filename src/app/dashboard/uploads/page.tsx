import { UploadsList } from '@/components/Dashboard/UploadsList';
import Link from 'next/link';

export default function UploadsPage() {
  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-black dark:text-white">Upload History</h1>
          <p className="text-sm text-gray-500 mt-1">Every statement you&apos;ve uploaded and its processing status.</p>
        </div>
        <Link
          href="/dashboard/uploads/create"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#864ffe] rounded-full hover:bg-[#7c31f6] transition-all shadow-[0_8px_24px_rgba(134,79,254,0.3)]"
        >
          <span className="material-symbols-outlined !text-[18px]">upload_file</span>
          New Upload
        </Link>
      </div>
      <UploadsList />
    </>
  );
}
