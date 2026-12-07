"use client";

import React from "react";
import Image from "next/image";

// TypeScript interfaces for data structure
interface FeatureCard {
  id: number;
  title: string;
  description: string;
  icon: {
    src: string;
    alt: string;
  };
  backgroundImage: {
    src: string;
    alt: string;
  };
  offset?: boolean; // For cards that need vertical offset
  gradient: string;
}

interface KeyFeaturesData {
  sectionTitle: {
    tag: string;
    title: string;
    description: string;
  };
  features: FeatureCard[];
}

// Dynamic data configuration
const keyFeaturesData: KeyFeaturesData = {
  sectionTitle: {
    tag: "Key Features",
    title: "Everything You Need for Tax Season",
    description:
      "Taxwise combines automated analysis with expert tax logic to make compliance simple, fast, and accurate.",
  },
  features: [
    {
      id: 1,
      title: "Upload & Analyze",
      description:
        "Simply upload your bank statements (CSV or PDF). We handle the messy formatting and cleaning automatically.",
      icon: {
        src: "/images/icons/card.svg",
        alt: "upload",
      },
      backgroundImage: {
        src: "/images/icons/cash-back.png",
        alt: "upload-bg",
      },
      offset: true,
      gradient: "linear-gradient(135deg, #a585ff 0%, #7c31f6 100%)",
    },
    {
      id: 2,
      title: "Smart Categorization",
      description:
        "Our system automatically categorizes transactions into income and expenses based on Nigerian tax contexts.",
      icon: {
        src: "/images/icons/travel-agency.svg",
        alt: "analysis",
      },
      backgroundImage: {
        src: "/images/icons/plane.png",
        alt: "analysis-bg",
      },
      gradient: "linear-gradient(135deg, #a585ff 0%, #7c31f6 100%)",
    },
    {
      id: 3,
      title: "Maximize Deductions",
      description:
        "Automatically flag potential tax-deductible expenses like internet, transport, and utilities to save you money.",
      icon: {
        src: "/images/icons/expensive.svg",
        alt: "deductibles",
      },
      backgroundImage: {
        src: "/images/icons/salary.png",
        alt: "deductibles-bg",
      },
      offset: true,
      gradient: "linear-gradient(135deg, #a585ff 0%, #7c31f6 100%)",
    },
    {
      id: 4,
      title: "Audit-Ready Reports",
      description:
        "Generate professional PDF and CSV reports summarizing your financial year for tax filing.",
      icon: {
        src: "/images/icons/fraud-alert.svg",
        alt: "reports",
      },
      backgroundImage: {
        src: "/images/icons/danger.png",
        alt: "reports-bg",
      },
      gradient: "linear-gradient(135deg, #a585ff 0%, #7c31f6 100%)",
    },
  ],
};

const KeyFeatures: React.FC = () => {
  return (
    <>
      <div className="border-t border-[#2a333e]/60 bg-[#0f1217] py-24 md:py-32">
        <div className="mx-auto max-w-[1290px] px-5">
          {/* Section Header */}
          <div className="mb-[30px] md:mb-[40px] lg:mb-[50px] xl:mb-[60px] 2xl:mb-[70px] text-center mx-auto md:max-w-[475px]">
            <span className="mb-5 inline-flex items-center rounded-full border border-[#2a333e] bg-[#1f252f] px-4 py-1.5 text-xs font-medium text-[#c3b1ff]">
              {keyFeaturesData.sectionTitle.tag}
            </span>
            <h2 className="!text-3xl md:!text-5xl !font-semibold !leading-[1.1] !tracking-tight !text-white !mb-[16px]">
              {keyFeaturesData.sectionTitle.title}
            </h2>
            <p className="text-base leading-relaxed text-[#b5b5b9]">
              {keyFeaturesData.sectionTitle.description}
            </p>
          </div>

          {/* Features Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-[25px]">
            {keyFeaturesData.features.map((feature) => (
              <div
                key={feature.id}
                className={feature.offset ? "lg:mt-[50px]" : ""}
              >
                <div className="relative z-[1] rounded-2xl border border-[#2a333e] bg-[#181d26] px-6 py-7 transition-colors duration-300 hover:border-[#a585ff]/40 md:px-8 md:py-9">
                  {/* Background Image */}
                  <div className="absolute top-0 ltr:right-0 rtl:left-0 -z-[1] rtl:-scale-x-110 dark:opacity-20">
                    <Image
                      src={feature.backgroundImage.src}
                      alt={feature.backgroundImage.alt}
                      width={196}
                      height={202}
                      style={{
                        width: "auto",
                        height: "auto",
                      }}
                    />
                  </div>

                  {/* Icon with Gradient Background */}
                  <div
                    className="rounded-xl w-[64px] h-[64px] shadow-[0_8px_24px_rgba(134,79,254,0.3)] flex items-center justify-center mb-8 md:mb-10"
                    style={{
                      background: feature.gradient,
                    }}
                  >
                    <Image
                      src={feature.icon.src}
                      alt={feature.icon.alt}
                      width={40}
                      height={40}
                    />
                  </div>

                  {/* Feature Content */}
                  <h3 className="!text-lg md:!text-xl !font-semibold !text-white !mb-3">
                    {feature.title}
                  </h3>
                  <p className="text-base leading-relaxed text-[#b5b5b9]">
                    {feature.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
};

export default KeyFeatures;
