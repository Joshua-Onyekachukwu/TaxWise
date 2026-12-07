"use client";

import React from "react";
import Image from "next/image";
import { Check } from "lucide-react";
import Link from "next/link";

// TypeScript interface for data structure
interface BenefitItem {
  icon: string;
  alt: string;
  text: string;
}

interface BenefitsData {
  tag: string;
  title: string;
  description: string;
  features: BenefitItem[];
  buttonText: string;
  buttonSubtext: string;
  buttonHref: string;
  image: {
    src: string;
    alt: string;
    width: number;
    height: number;
  };
}

// Dynamic data configuration
const benefitsData: BenefitsData = {
  tag: "Why Taxwise?",
  title: "Focus on Your Business, Not on Taxes",
  description: "Taxwise automatically finds and categorizes your tax-deductible expenses, so you can be confident you're maximizing your savings at tax time.",
  features: [
    {
      icon: "/images/icons/check-purple.svg",
      alt: "check",
      text: "Connect your bank, upload a CSV or PDF"
    },
    {
      icon: "/images/icons/check-purple.svg",
      alt: "check",
      text: "Instantly see a breakdown of your spending"
    },
    {
      icon: "/images/icons/check-purple.svg",
      alt: "check",
      text: "Identify and track all potential tax deductions"
    },
    {
      icon: "/images/icons/check-purple.svg",
      alt: "check",
      text: "Generate reports for easy tax filing"
    }
  ],
  buttonText: "Get Started for Free",
  buttonSubtext: "",
  buttonHref: "/auth/sign-up",
  image: {
    src: "/images/happy-girl.png",
    alt: "happy-girl-image",
    width: 884,
    height: 1100
  }
};

const Benefits: React.FC = () => {
  return (
    <div className="border-t border-[#2a333e]/60 py-24 md:py-32">
      <div className="mx-auto max-w-[1290px] px-5">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-[25px] items-center">
          {/* Image Section */}
          <div className="text-center xl:max-w-[589px]">
            <Image
              src={benefitsData.image.src}
              className="inline-block rounded-2xl border border-[#2a333e] shadow-[0_30px_80px_rgba(0,0,0,0.5)]"
              alt={benefitsData.image.alt}
              width={benefitsData.image.width}
              height={benefitsData.image.height}
            />
          </div>

          {/* Content Section */}
          <div className="ltr:xl:pl-[50px] rtl:xl:pr-[50px]">
            <span className="mb-5 inline-flex items-center rounded-full border border-[#2a333e] bg-[#1f252f] px-4 py-1.5 text-xs font-medium text-[#c3b1ff]">
              {benefitsData.tag}
            </span>
            
            <h2 className="!text-3xl md:!text-5xl !font-semibold !leading-[1.1] !tracking-tight !text-white !mb-[16px] md:max-w-[560px]">
              {benefitsData.title}
            </h2>
            
            <p className="text-base leading-relaxed text-[#b5b5b9] md:max-w-[520px]">
              {benefitsData.description}
            </p>

            {/* Features List */}
            <div className="mt-[20px] md:mt-[30px] xl:mt-[40px] mb-[25px] md:mb-[35px] xl:mb-[45px]">
              {benefitsData.features.map((feature, index) => (
                <div 
                  key={index}
                  className="mb-4 flex items-center gap-4 text-[15px] font-medium text-white last:mb-0 md:mb-5 md:text-base"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#864ffe]/15 text-[#a585ff]"><Check size={14} strokeWidth={3} /></span>
                  {feature.text}
                </div>
              ))}
            </div>

            {/* CTA Button */}
            <Link
              href={benefitsData.buttonHref}
              className="inline-flex items-center rounded-full bg-[#864ffe] px-7 py-3.5 text-sm font-semibold text-white shadow-[0_8px_30px_rgba(134,79,254,0.3)] transition-all duration-300 hover:bg-[#7c31f6]"
            >
              {benefitsData.buttonText} <span className="font-normal">{benefitsData.buttonSubtext}</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Benefits;
