export default function DashboardLoading() {
  return (
    <div className="animate-pulse">
      <div className="h-8 w-48 bg-gray-200 dark:bg-[#1a2540] rounded mb-6" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-24 bg-white dark:bg-[#15203c] rounded-lg" />
        ))}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-[30px]">
        <div className="xl:col-span-2 h-72 bg-white dark:bg-[#15203c] rounded-lg" />
        <div className="h-72 bg-white dark:bg-[#15203c] rounded-lg" />
      </div>
    </div>
  );
}
