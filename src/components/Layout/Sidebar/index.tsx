"use client";

import React from "react";
import LoadingLink from "@/components/Layout/LoadingLink";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileUp,
  BarChart3,
  PiggyBank,
  FileText,
  CreditCard,
  Settings,
  Sparkles,
  X,
} from "lucide-react";

interface SidebarProps {
  toggleActive: () => void;
}

const linkBase =
  "sidemenu-link group flex items-center gap-3 rounded-lg py-2.5 pl-3 pr-4 text-sm font-medium transition-all duration-200 w-full text-left";
const linkIdle =
  "text-[#8b95a7] hover:text-white hover:bg-[#1f252f]";
const linkActive = "text-white bg-[#1f252f]";

interface NavItemProps {
  href: string;
  icon: React.ElementType;
  label: string;
  active: boolean;
  exact?: boolean;
}

const NavLink: React.FC<NavItemProps> = ({ href, icon: Icon, label, active }) => {
  const cls = `${linkBase} ${active ? linkActive : linkIdle}`;
  const inner = (
    <>
      <Icon
        size={19}
        strokeWidth={active ? 2.2 : 1.8}
        className={`shrink-0 transition-colors ${active ? "text-[#a585ff]" : "text-[#8b95a7] group-hover:text-[#c3b1ff]"}`}
      />
      {label}
      {active && (
        <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#864ffe]" />
      )}
    </>
  );
  return (
    <li className="sidemenu-item mb-1 last:mb-0">
      <LoadingLink href={href} className={cls}>{inner}</LoadingLink>
    </li>
  );
};

const Sidebar: React.FC<SidebarProps> = ({ toggleActive }) => {
  const pathname = usePathname();

  const isActive = (href: string, exact = false) =>
    exact ? pathname === href : pathname?.startsWith(href);

  const item = (
    href: string,
    icon: React.ElementType,
    label: string,
    exact = false,
  ) => (
    <NavLink
      key={href}
      href={href}
      icon={icon}
      label={label}
      active={isActive(href, exact)}
    />
  );

  return (
    <aside className="sidebar-area fixed left-0 top-0 z-[7] h-screen w-[260px] rounded-r-2xl border-r border-[#2a333e] bg-[#0d1017] transition-all">
      {/* Logo Section */}
      <div className="absolute right-0 left-0 top-0 z-[2] border-b border-[#2a333e] bg-[#0d1017] px-6 pb-4 pt-5">
        <div className="flex items-center justify-between">
          <LoadingLink
            href="/dashboard"
            className="relative flex items-center outline-none transition-none"
          >
            <span className="relative top-px text-xl font-bold tracking-tight text-white">
              Taxwise<span className="text-[#a585ff]">.</span>
            </span>
          </LoadingLink>

          <button
            type="button"
            className="inline-block transition-all hover:text-[#a585ff]"
            onClick={toggleActive}
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* Menu Section */}
      <div className="sidebar-custom-scrollbar h-screen overflow-y-auto px-4 pb-6 pt-[76px]">
        <nav className="accordion">
          <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5d6a7d]">
            Overview
          </span>
          <ul className="sidebar-sub-menu">
            {item("/dashboard", LayoutDashboard, "Dashboard", true)}
          </ul>

          <span className="mb-2 mt-6 block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5d6a7d]">
            Tax Management
          </span>
          <ul className="sidebar-sub-menu">
            {item("/dashboard/uploads", FileUp, "Uploads")}
            {item("/dashboard/analysis", BarChart3, "Analysis")}
            {item("/dashboard/deductibles", PiggyBank, "Deductibles")}
            {item("/dashboard/reports", FileText, "Reports")}
          </ul>

          <span className="mb-2 mt-6 block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5d6a7d]">
            Account
          </span>
          <ul className="sidebar-sub-menu">
            {item("/dashboard/billing", CreditCard, "Billing")}
            {item("/dashboard/settings", Settings, "Settings", true)}
          </ul>

          {/* Upgrade card */}
          <div className="mt-8 rounded-xl border border-[#864ffe]/40 bg-gradient-to-br from-[#864ffe]/20 to-[#23eed6]/10 p-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-white">
              <Sparkles size={16} className="text-[#c3b1ff]" />
              Taxwise Pro
            </div>
            <p className="mb-3 text-xs leading-relaxed text-[#b5b5b9]">
              Unlimited analysis, priority reports &amp; audit-ready exports.
            </p>
            <LoadingLink
              href="/dashboard/billing"
              className="inline-flex w-full items-center justify-center rounded-full bg-[#864ffe] py-2 text-xs font-semibold text-white transition-colors hover:bg-[#7c31f6]"
            >
              Upgrade Plan
            </LoadingLink>
          </div>
        </nav>
      </div>
    </aside>
  );
};

export default Sidebar;
