
"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Menu,
  X,
  LayoutDashboard,
  Users,
  Handshake,
  Plane,
  FileText,
  FolderOpen,
  Activity,
  BarChart3,
  Ship,
  Truck,
  ClipboardCheck,
  ClipboardList,
  Anchor,
} from "lucide-react";

const iconMap = {
  Dashboard: LayoutDashboard,
  RFQs: ClipboardList,
  Operations: Ship,
  Customers: Users,
  Agents: Handshake,
  "Shipping Lines": Ship,
  "Inland Contractors": Truck,
  "Customs Clearance Agents": ClipboardCheck,
  Carriers: Plane,
  Quotations: FileText,
  Documents: FolderOpen,
  "CRM Activities": Activity,
  Reports: BarChart3,
};

export default function MobileNavigation({ userRole, navigation }) {
  const [isOpen, setIsOpen] = useState(false);

  const visibleNavigation = navigation.filter(
    (item) => !item.roles || item.roles.includes(userRole)
  );

  function closeMenu() {
    setIsOpen(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Open navigation menu"
        aria-expanded={isOpen}
        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
      >
        <Menu size={22} />
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={closeMenu}
            className="absolute inset-0 bg-slate-950/50"
          />

          <aside className="relative flex h-full w-[280px] max-w-[85vw] flex-col bg-[#062F5B] text-white shadow-xl">
            <div className="flex h-[82px] items-center justify-between border-b border-white/10 px-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#062F5B]">
                  <Anchor size={23} strokeWidth={2.5} />
                </div>

                <div>
                  <h2 className="text-base font-bold tracking-wide">
                    AM LOGISTICS
                  </h2>
                  <p className="text-[9px] tracking-[2px] text-blue-200">
                    OPERATIONS PORTAL
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeMenu}
                aria-label="Close navigation menu"
                className="rounded-lg p-2 text-blue-100 hover:bg-white/10"
              >
                <X size={21} />
              </button>
            </div>

            <div className="px-4 pt-7">
              <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[2px] text-blue-300">
                Workspace
              </p>

              <nav className="space-y-1">
                {visibleNavigation.map((item, index) => {
                  const Icon = iconMap[item.label] || FileText;

                  return (
                    <Link
                      key={`${item.label}-${index}`}
                      href={item.href}
                      onClick={closeMenu}
                      className={`flex items-center gap-3 rounded-lg px-3 py-3 text-[13px] transition ${
                        item.active
                          ? "bg-white font-semibold text-[#062F5B]"
                          : "text-blue-100 hover:bg-white/10"
                      }`}
                    >
                      <Icon size={18} />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="mt-auto border-t border-white/10 p-4">
              <div className="rounded-xl bg-white/10 p-3">
                <p className="text-xs font-semibold">AM Logistics</p>
                <p className="mt-1 text-[10px] leading-relaxed text-blue-200">
                  Global Freight Solutions You Can Rely On
                </p>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
