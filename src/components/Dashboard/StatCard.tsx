import React from "react";

interface StatCardProps {
  title: string;
  value: string;
  subValue?: string;
  trend?: "up" | "down" | "neutral";
  trendValue?: string;
  iconName?: string;
  iconColor?: string;
  iconBg?: string;
}

const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subValue,
  trend,
  trendValue,
  iconName,
  iconColor = "text-[#a585ff]",
  iconBg = "bg-[#864ffe]/15",
}) => {
  return (
    <div className="bg-[#181d26] border border-[#2a333e] rounded-xl p-5 transition-colors hover:border-[#a585ff]/30">
      <div className="flex justify-between items-start mb-[15px]">
        <div>
          <span className="block text-gray-500 dark:text-gray-400 text-sm font-medium mb-[5px]">
            {title}
          </span>
          <h3 className="text-2xl md:text-3xl font-bold text-black dark:text-white">
            {value}
          </h3>
        </div>
        {iconName && (
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconBg} ${iconColor}`}
          >
            <i className={`material-symbols-outlined !text-[24px]`}>
              {iconName}
            </i>
          </div>
        )}
      </div>
      
      {(subValue || trendValue) && (
        <div className="flex items-center gap-[10px] text-sm">
          {trendValue && (
            <span
              className={`flex items-center gap-[2px] font-medium ${
                trend === "up"
                  ? "text-green-500"
                  : trend === "down"
                  ? "text-red-500"
                  : "text-gray-500"
              }`}
            >
              {trend === "up" && (
                <i className="material-symbols-outlined !text-[16px]">trending_up</i>
              )}
              {trend === "down" && (
                <i className="material-symbols-outlined !text-[16px]">trending_down</i>
              )}
              {trendValue}
            </span>
          )}
          {subValue && (
            <span className="text-gray-400 dark:text-gray-500">{subValue}</span>
          )}
        </div>
      )}
    </div>
  );
};

export default StatCard;
