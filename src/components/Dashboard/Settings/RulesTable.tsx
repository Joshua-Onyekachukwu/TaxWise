"use client";

import React from "react";

interface Rule {
  id: string;
  match_field: string;
  match_pattern: string;
  action_category_id: string;
  action_deductible: boolean;
  categories?: { name: string };
}

interface RulesTableProps {
  rules: Rule[];
  onDelete: (id: string) => void;
}

const RulesTable: React.FC<RulesTableProps> = ({ rules, onDelete }) => {
  return (
    <div className="overflow-x-auto border border-[#2a333e] rounded-xl">
      <table className="w-full text-left border-collapse bg-[#181d26]">
        <thead>
          <tr className="bg-[#1f252f] text-xs uppercase text-gray-500 dark:text-gray-400 font-semibold border-b border-[#2a333e]">
            <th className="p-[15px]">When Description Contains</th>
            <th className="p-[15px]">Set Category To</th>
            <th className="p-[15px]">Mark Deductible?</th>
            <th className="p-[15px] text-right">Action</th>
          </tr>
        </thead>
        <tbody>
          {rules.length > 0 ? (
            rules.map((rule) => (
              <tr key={rule.id} className="border-b border-[#2a333e] last:border-0 hover:bg-[#1f252f]/60 transition-colors">
                <td className="p-[15px] text-black dark:text-white font-medium">
                  "{rule.match_pattern}"
                </td>
                <td className="p-[15px] text-gray-700 dark:text-gray-300">
                  {rule.categories?.name || "Unknown"}
                </td>
                <td className="p-[15px]">
                  {rule.action_deductible ? (
                    <span className="text-[#c6f56f] text-xs font-bold bg-[#c6f56f]/15 px-2.5 py-1 rounded-full">Yes</span>
                  ) : (
                    <span className="text-[#8b95a7] text-xs bg-[#1f252f] px-2 py-1 rounded">No</span>
                  )}
                </td>
                <td className="p-[15px] text-right">
                  <button
                    onClick={() => onDelete(rule.id)}
                    className="text-red-500 hover:text-red-700 transition-colors text-sm font-medium"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={4} className="p-[30px] text-center">
                <span className="material-symbols-outlined !text-3xl text-gray-400 dark:text-gray-500 mb-1">rule</span>
                <p className="text-sm text-gray-400">No rules created yet.</p>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default RulesTable;
