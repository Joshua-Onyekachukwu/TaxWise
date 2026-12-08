import Link from 'next/link';
import { StatementUploader } from '@/components/Dashboard/StatementUploader';

export default function CreateUploadPage() {
  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-6">
        <Link href="/dashboard/uploads" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-[#a585ff] transition-colors mb-3">
          <span className="material-symbols-outlined !text-[18px]">arrow_back</span>
          Back to uploads
        </Link>
        <h1 className="text-2xl font-bold text-black dark:text-white">Upload New Statement</h1>
        <p className="text-sm text-gray-500 mt-1">
          Drop a bank statement export and we&apos;ll parse, categorize and analyze every transaction automatically.
        </p>
      </div>
      <StatementUploader />
    </div>
  );
}
