"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useRouter, usePathname } from "next/navigation";
import { Menu, Settings, LogOut } from "lucide-react";

interface HeaderProps {
  toggleActive: () => void;
}

const Header: React.FC<HeaderProps> = ({ toggleActive }) => {
  const [isProfileActive, setIsProfileActive] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const supabase = useMemo(() => createClient(), []);

  const getPageTitle = (path: string) => {
    if (path.startsWith("/dashboard/uploads")) return "Data Sources";
    if (path.startsWith("/dashboard/analysis")) return "Cash Flow Analysis";
    if (path.startsWith("/dashboard/deductibles")) return "Tax Deductions";
    if (path.startsWith("/dashboard/reports")) return "Tax Report 2024";
    if (path.startsWith("/dashboard/settings")) return "Settings";
    if (path.startsWith("/dashboard/billing")) return "Billing";
    if (path.startsWith("/dashboard/transactions")) return "Transactions";
    return "Dashboard Overview";
  };

  // Handle outside click to close dropdowns
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (isProfileActive && !(event.target as Element).closest(".profile-menu")) {
        setIsProfileActive(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isProfileActive]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/auth/sign-in");
    router.refresh();
  };

  return (
    <header
      id="header"
      className="header-area fixed top-0 z-[6] border-b border-[#2a333e] bg-[#0f1217]/85 py-3.5 pr-5 backdrop-blur-xl transition-all md:pr-6"
    >
      <div className="flex items-center justify-between">
        {/* Left Side: Toggle Button + Title */}
        <div className="flex items-center gap-4">
          <button
            type="button"
            className="inline-block transition-colors hover:text-[#a585ff]"
            onClick={toggleActive}
            aria-label="Toggle sidebar"
          >
            <Menu size={22} />
          </button>
          
          <h1 className="hidden text-base font-semibold tracking-tight text-white md:block">
            {getPageTitle(pathname)}
          </h1>
        </div>

        {/* Right Side: Profile Menu */}
        <div className="flex items-center">
          <div className="profile-menu relative">
            <button
              className="flex items-center gap-3"
              onClick={() => setIsProfileActive(!isProfileActive)}
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#a585ff] to-[#7c31f6] text-sm font-bold text-white">
                T
              </div>
              <div className="hidden text-left md:block">
                <span className="block text-sm font-medium text-white">
                  User
                </span>
                <span className="block text-xs text-[#8b95a7]">
                  Taxwise Free
                </span>
              </div>
            </button>

            {/* Dropdown */}
            <div
              className={`absolute right-0 top-full mt-3 w-[200px] overflow-hidden rounded-xl border border-[#2a333e] bg-[#181d26] shadow-[0_20px_50px_rgba(0,0,0,0.5)] transition-all duration-200 ${
                isProfileActive
                  ? "visible translate-y-0 opacity-100"
                  : "invisible -translate-y-2 opacity-0"
              }`}
            >
              <ul className="py-2">
                <li>
                  <Link
                    href="/dashboard/settings"
                    className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[#b5b5b9] transition-colors hover:bg-[#1f252f] hover:text-white"
                  >
                    <Settings size={16} className="text-[#8b95a7]" />
                    Settings
                  </Link>
                </li>
                <li className="mx-3 my-1.5 border-t border-[#2a333e]"></li>
                <li>
                  <button
                    onClick={handleSignOut}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-[#ff6d57] transition-colors hover:bg-[#1f252f]"
                  >
                    <LogOut size={16} />
                    Sign Out
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
