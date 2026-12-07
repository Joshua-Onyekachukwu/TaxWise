"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Check } from "lucide-react";

// TypeScript interfaces for data structure
interface FeatureItem {
  icon: string;
  alt: string;
  text: string;
}

interface LiveDashboardData {
  tag: string;
  title: string;
  description: string;
  features: FeatureItem[];
  cta: {
    text: string;
    subtext: string;
    href: string;
  };
  image: {
    src: string;
    alt: string;
  };
}

// Dynamic data configuration
const liveDashboardData: LiveDashboardData = {
  tag: "Smart Analysis",
  title: "See Where Your Money Goes",
  description:
    "Upload your statement and get an instant visual breakdown of your income, expenses, and potential tax savings.",
  features: [
    {
      icon: "/images/icons/check-purple.svg",
      alt: "check",
      text: "Category-wise expense breakdown",
    },
    {
      icon: "/images/icons/check-purple.svg",
      alt: "check",
      text: "Monthly cashflow trends",
    },
    {
      icon: "/images/icons/check-purple.svg",
      alt: "check",
      text: "Top merchants and spending habits",
    },
    {
      icon: "/images/icons/check-purple.svg",
      alt: "check",
      text: "Deductible expense tracking",
    },
  ],
  cta: {
    text: "Try It Now -",
    subtext: "Upload a CSV or PDF",
    href: "/auth/sign-up",
  },
  image: {
    src: "/images/live-dashboard.jpg",
    alt: "live-dashboard-image",
  },
};

const LiveDashboard: React.FC = () => {
  return (
    <>
      <div className="border-t border-[#2a333e]/60 py-24 md:py-32">
        <div className="mx-auto max-w-[1290px] px-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-[25px] items-center">
            {/* Content Section */}
            <div className="md:max-w-[520px]">
              <span className="mb-5 inline-flex items-center rounded-full border border-[#2a333e] bg-[#1f252f] px-4 py-1.5 text-xs font-medium text-[#c3b1ff]">
                {liveDashboardData.tag}
              </span>

              <h2 className="!text-3xl md:!text-5xl !font-semibold !leading-[1.1] !tracking-tight !text-white !mb-[16px] md:max-w-[520px]">
                {liveDashboardData.title}
              </h2>

              <p className="text-base leading-relaxed text-[#b5b5b9]">
                {liveDashboardData.description}
              </p>

              {/* Features List */}
              <div className="mt-[20px] md:mt-[30px] xl:mt-[40px] mb-[25px] md:mb-[35px] xl:mb-[45px]">
                {liveDashboardData.features.map((feature, index) => (
                  <div
                    key={index}
                    className="mb-4 flex items-center gap-4 text-[15px] font-medium text-white last:mb-0 md:text-base"
                  > <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#864ffe]/15 text-[#a585ff]"><Check size={15} strokeWidth={3} /></span>
                    {feature.text}
                  </div>
                ))}
              </div>

              {/* CTA Button */}
              <Link
                href={liveDashboardData.cta.href}
                className="inline-flex items-center rounded-full bg-[#864ffe] px-7 py-3.5 text-sm font-semibold text-white shadow-[0_8px_30px_rgba(134,79,254,0.3)] transition-all duration-300 hover:bg-[#7c31f6]"
              >
                {liveDashboardData.cta.text}{" "}
                <span className="font-normal">
                  {liveDashboardData.cta.subtext}
                </span>
              </Link>
            </div>

            {/* Image Section */}
            <div className="text-center">
              <Image
                src={liveDashboardData.image.src}
                className="inline-block rounded-2xl border border-[#2a333e] shadow-[0_30px_80px_rgba(0,0,0,0.5)]"
                alt={liveDashboardData.image.alt}
                width={945}
                height={970}
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default LiveDashboard;
