"use client";

import React, { useEffect, useState } from "react";
import { ApexOptions } from "apexcharts";
import dynamic from "next/dynamic";
import { useFormatMoney } from "@/lib/use-currency";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface DeductibleStatusProps {
  series: number[]; // [Deductible, Personal, Review]
  savedAmount?: number; // New prop for savings amount
}

const DeductibleStatus: React.FC<DeductibleStatusProps> = ({ series, savedAmount }) => {
  const [isChartLoaded, setChartLoaded] = useState(false);
  const format = useFormatMoney();

  useEffect(() => {
    setChartLoaded(true);
  }, []);

  // Ensure we don't pass all zeros which makes chart look weird
  const hasData = series.some(val => val > 0);
  const chartSeries = hasData ? series : [0, 0, 100]; // Fallback if 0

  const options: ApexOptions = {
    theme: { mode: "dark" },
    labels: ["Deductible", "Personal", "Review"],
    colors: ["#c6f56f", "#8b95a7", "#fd5812"], // Lime, Gray, Orange
    legend: {
      show: true,
      position: "bottom",
      fontSize: "12px",
      horizontalAlign: "center",
      itemMargin: {
        horizontal: 8,
        vertical: 0,
      },
      markers: {
        size: 6,
        offsetX: -2,
        offsetY: -0.5,
        shape: "square",
      },
    },
    plotOptions: {
      radialBar: {
        hollow: {
          size: "50%",
        },
        dataLabels: {
          name: {
            show: false,
          },
          value: {
            show: true,
            fontSize: "18px",
            fontWeight: 700,
            offsetY: 5,
            color: "#fcfcfc",
            formatter: function (val) {
              return val + "%";
            },
          },
        },
      },
    },
    stroke: {
      lineCap: "round",
    },
  };

  return (
    <div className="bg-[#181d26] p-[20px] md:p-[25px] rounded-2xl border border-[#2a333e] h-full flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-[10px]">
          <div>
            <h5 className="text-lg font-bold text-black dark:text-white !mb-0">
              Deductibles Status
            </h5>
            <p className="text-xs text-gray-500 mt-1">Share of expenses flagged as tax-deductible</p>
          </div>
        </div>
        
        <div className="flex items-center justify-center">
          {isChartLoaded && hasData ? (
            <Chart
              options={options}
              series={chartSeries}
              type="radialBar"
              height={260}
              width={"100%"}
            />
          ) : (
              <div className="h-[260px] flex flex-col items-center justify-center text-gray-400">
                  <span className="material-symbols-outlined !text-4xl mb-2">savings</span>
                  <span className="text-sm">No deductible data yet</span>
              </div>
          )}
        </div>
      </div>

      <div className="text-center mt-[10px]">
        {hasData && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-gray-500">
              <span className="font-bold text-green-600">{series[0]}%</span> of your expenses are potentially tax-deductible.
            </p>
            
            {/* Savings Highlight Feature */}
            {savedAmount !== undefined && savedAmount > 0 && (
              <div className="bg-[#c6f56f]/10 py-3 px-4 rounded-xl border border-[#c6f56f]/25">
                <p className="text-xs text-[#c6f56f] font-semibold uppercase tracking-wide mb-1">
                  Est. Tax Savings
                </p>
                <p className="text-xl font-bold text-[#c6f56f]">
                  {format(savedAmount)}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default DeductibleStatus;
