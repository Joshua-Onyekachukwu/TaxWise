import React from "react";
import Link from "next/link";

const actions = [
  {
    href: "/dashboard/uploads/create",
    icon: "upload_file",
    title: "Upload Statement",
    description: "Add a bank statement (PDF or CSV) for auto-analysis.",
    accent: "text-[#a585ff] bg-[#864ffe]/15",
  },
  {
    href: "/dashboard/transactions/new",
    icon: "add_circle",
    title: "Add Transaction",
    description: "Manually log income or an expense.",
    accent: "text-[#83e7ee] bg-[#83e7ee]/15",
  },
  {
    href: "/dashboard/deductibles",
    icon: "savings",
    title: "Review Deductibles",
    description: "Approve or reject suggested tax deductions.",
    accent: "text-[#c6f56f] bg-[#c6f56f]/15",
  },
  {
    href: "/dashboard/reports",
    icon: "summarize",
    title: "Tax Reports",
    description: "Generate estimates, CSVs and share links.",
    accent: "text-[#f9eb57] bg-[#f9eb57]/15",
  },
];

const QuickActions: React.FC = () => {
  return (
    <div className="bg-[#181d26] border border-[#2a333e] rounded-2xl p-[20px] md:p-[25px] h-full">
      <div className="flex items-center justify-between mb-[20px]">
        <h5 className="text-lg font-bold text-black dark:text-white !mb-0">
          Quick Actions
        </h5>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-[15px]">
        {actions.map((action) => (
          <Link
            key={action.href}
            href={action.href}
            className="group flex items-start gap-[14px] p-[15px] rounded-xl border border-[#2a333e] bg-[#0f1217]/50 hover:border-[#a585ff]/40 hover:bg-[#1f252f] transition-all"
          >
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${action.accent}`}
            >
              <i className="material-symbols-outlined !text-[22px]">
                {action.icon}
              </i>
            </div>
            <div className="min-w-0">
              <h6 className="text-sm font-semibold text-black dark:text-white group-hover:text-[#a585ff] transition-colors">
                {action.title}
              </h6>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-[2px] leading-relaxed">
                {action.description}
              </p>
            </div>
            <i className="material-symbols-outlined !text-[18px] text-gray-600 ml-auto mt-1 group-hover:text-[#a585ff] transition-colors">
              arrow_forward
            </i>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default QuickActions;
