"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";

interface CtaData {
  title: string;
  description: string;
  buttonText: string;
  buttonHref: string;
  image: {
    src: string;
    alt: string;
  };
}

const ctaData: CtaData = {
  title: "Ready to Tame Your Taxes?",
  description:
    "Join thousands of Nigerian freelancers and business owners who have switched to stress-free tax filing.",
  buttonText: "Get Started Now",
  buttonHref: "/auth/sign-up",
  image: {
    src: "/images/cta-shape.png",
    alt: "cta-shape",
  },
};

const Cta: React.FC = () => {
  return (
    <div className="pb-24 md:pb-32">
      <div className="mx-auto max-w-[1290px] px-5">
        <div className="relative overflow-hidden rounded-3xl border border-[#2a333e] bg-[#181d26] px-6 py-16 text-center md:px-16 md:py-24">
          {/* Ambient glows */}
          <div className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[560px] -translate-x-1/2 rounded-full bg-[#864ffe]/30 blur-[100px]" />
          <div className="pointer-events-none absolute -bottom-24 right-0 h-56 w-56 rounded-full bg-[#83e7ee]/15 blur-[100px]" />
          <div className="pointer-events-none absolute -bottom-24 left-0 h-56 w-56 rounded-full bg-[#c6f56f]/10 blur-[100px]" />

          {/* Background Shape */}
          <div className="absolute top-0 right-0 -z-[1] opacity-40">
            <Image
              src={ctaData.image.src}
              alt={ctaData.image.alt}
              width={262}
              height={276}
            />
          </div>

          {/* Content */}
          <div className="relative z-[1] mx-auto max-w-[640px]">
            <h2 className="!text-3xl md:!text-5xl !font-semibold !leading-[1.1] !tracking-tight !text-white !mb-5">
              {ctaData.title}
            </h2>
            
            <p className="mb-10 text-base leading-relaxed text-[#b5b5b9] md:text-lg">
              {ctaData.description}
            </p>

            <Link
              href={ctaData.buttonHref}
              className="inline-flex items-center rounded-full bg-[#864ffe] px-8 py-4 text-sm font-semibold text-white shadow-[0_8px_40px_rgba(134,79,254,0.45)] transition-all duration-300 hover:bg-[#7c31f6] hover:shadow-[0_8px_50px_rgba(134,79,254,0.6)]"
            >
              {ctaData.buttonText}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Cta;
