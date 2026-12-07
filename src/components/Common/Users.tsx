"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Check } from "lucide-react";

// TypeScript interfaces for data structure
interface UserType {
  icon: string;
  alt: string;
  title: string;
  description: string;
}

interface UsersData {
  tag: string;
  title: string;
  description: string;
  userTypes: UserType[];
  cta: {
    text: string;
    subtext: string;
    href: string;
  };
  image: {
    src: string;
    alt: string;
    className?: string;
  };
}

// Dynamic data configuration
const usersData: UsersData = {
  tag: "Who is it for?",
  title: "Perfect for the Self-Employed",
  description:
    "Taxwise is designed for anyone with multiple income streams or messy bank statements.",
  userTypes: [
    {
      icon: "/images/icons/check-purple.svg",
      alt: "check",
      title: "Freelancers & Creators",
      description: "Track gig income and separate business expenses.",
    },
    {
      icon: "/images/icons/check-purple.svg",
      alt: "check",
      title: "Small Business Owners",
      description: "Get bookkeeping done without hiring an accountant.",
    },
    {
      icon: "/images/icons/check-purple.svg",
      alt: "check",
      title: "Side Hustlers",
      description: "Keep your side income tax-compliant easily.",
    },
    {
      icon: "/images/icons/check-purple.svg",
      alt: "check",
      title: "Consultants",
      description: "Track billable expenses and maximize write-offs.",
    },
  ],
  cta: {
    text: "Get Started -",
    subtext: "It's Free",
    href: "/auth/sign-up",
  },
  image: {
    src: "/images/users.jpg",
    alt: "users-image",
  },
};

const Users: React.FC = () => {
  return (
    <div className="border-t border-[#2a333e]/60 pb-24 md:pb-32">
      <div className="mx-auto max-w-[1290px] px-5">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-[25px] items-center">
          {/* Image Section */}
          <div className="text-center">
            <Image
              src={usersData.image.src}
              alt={usersData.image.alt}
              className="inline-block rounded-2xl border border-[#2a333e] shadow-[0_30px_80px_rgba(0,0,0,0.5)]"
              width={945} // Set appropriate width
              height={970} // Set appropriate height
            />
          </div>

          {/* Content Section */}
          <div className="max-w-[520px] ltr:xl:ml-auto rtl:xl:ml-auto">
            <span className="mb-5 inline-flex items-center rounded-full border border-[#2a333e] bg-[#1f252f] px-4 py-1.5 text-xs font-medium text-[#c3b1ff]">
              {usersData.tag}
            </span>
            <h2 className="!text-3xl md:!text-5xl !font-semibold !leading-[1.1] !tracking-tight !text-white !mb-[16px]">
              {usersData.title}
            </h2>
            <p className="text-base leading-relaxed text-[#b5b5b9]">{usersData.description}</p>

            {/* User Types List */}
            <div className="mt-[20px] md:mt-[30px] xl:mt-[40px] mb-[25px] md:mb-[35px] xl:mb-[45px]">
              {usersData.userTypes.map((userType, index) => (
                <div
                  key={index}
                  className="mb-5 flex items-center gap-4 last:mb-0"
                > <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#864ffe]/15 text-[#a585ff]"><Check size={15} strokeWidth={3} /></span>
                  <div>
                    <h3 className="!font-medium !text-base md:!text-lg !mb-1 !text-white">
                      {userType.title}
                    </h3>
                    <p className="text-base leading-relaxed text-[#b5b5b9]">
                      {userType.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* CTA Button */}
            <Link
              href={usersData.cta.href}
              className="inline-flex items-center rounded-full bg-[#864ffe] px-7 py-3.5 text-sm font-semibold text-white shadow-[0_8px_30px_rgba(134,79,254,0.3)] transition-all duration-300 hover:bg-[#7c31f6]"
            >
              {usersData.cta.text}{" "}
              <span className="font-normal">{usersData.cta.subtext}</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Users;
