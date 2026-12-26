
import UserMenu from "@/components/UserMenu";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import MobileNavigation from "@/components/MobileNavigation";
import {
  LayoutDashboard,
  Users,
  Handshake,
  Plane,
  FileText,
  FolderOpen,
  Activity,
  BarChart3,
  Settings,
  Search,
  Bell,
  Plus,
  Ship,
  Wallet,
  Anchor,
  ArrowUpRight,
  Truck,
  ClipboardCheck,
  ClipboardList,
} from "lucide-react";
import CRMDashboard from "@/components/CRMDashboard";

const navigation = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    active: true,
    href: "/",
  },
  {
    label: "RFQs",
    icon: ClipboardList,
    href: "/rfqs",
    roles: ["SUPER_ADMIN", "SALES_EXECUTIVE", "OPERATIONS_SPECIALIST"],
  },
  {
    label: "Operations",
    icon: Ship,
    href: "/operations",
    roles: ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"],
  },
  {
    label: "Customers",
    icon: Users,
    href: "/customers",
  },
  {
    label: "Agents",
    icon: Handshake,
    href: "/company-directory/agents",
    roles: ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"],
  },
  {
    label: "Shipping Lines",
    icon: Ship,
    href: "/company-directory/shipping-lines",
    roles: ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"],
  },
  {
    label: "Inland Contractors",
    icon: Truck,
    href: "/company-directory/inland-contractors",
    roles: ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"],
  },
  {
    label: "Customs Clearance Agents",
    icon: ClipboardCheck,
    href: "/company-directory/customs-clearance-agents",
    roles: ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"],
  },
  {
    label: "Carriers",
    icon: Plane,
    href: "/company-directory/carriers",
    roles: ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"],
  },
  {
    label: "Quotations",
    icon: FileText,
    href: "/quotations",
    roles: ["SUPER_ADMIN", "SALES_EXECUTIVE", "OPERATIONS_SPECIALIST", "FINANCE"],
  },
  {
  label: "Financial Tracking",
  icon: Wallet,
  href: "/financial-tracking",
  roles: ["SUPER_ADMIN", "OPERATIONS_SPECIALIST", "FINANCE"],
},
  {
    label: "Documents",
    icon: FolderOpen,
    href: "/documents",
    roles: [
      "SUPER_ADMIN",
      "OPERATIONS_SPECIALIST",
      "OPERATIONS_MANAGER",
      "SALES_EXECUTIVE",
      "FINANCE",
    ],
  },
  {
    label: "CRM Activities",
    href: "/activities",
    icon: Activity,
    roles: ["SUPER_ADMIN", "SALES_EXECUTIVE"],
  },
  {
  label: "Reports",
  icon: BarChart3,
  href: "/reports",
  roles: ["SUPER_ADMIN", "SALES_EXECUTIVE", "OPERATIONS_SPECIALIST", "FINANCE"],
},
];

function Sidebar({ userRole }) {
  const visibleNavigation = navigation.filter(
    (item) => !item.roles || item.roles.includes(userRole)
  );

  return (
    <aside className="hidden lg:flex w-[250px] shrink-0 flex-col bg-[#062F5B] text-white">
      <div className="flex h-[82px] items-center gap-3 border-b border-white/10 px-6">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#062F5B]">
          <Anchor size={25} strokeWidth={2.5} />
        </div>

        <div>
          <h1 className="text-lg font-bold tracking-wide">AM LOGISTICS</h1>
          <p className="text-[10px] tracking-[2px] text-blue-200">
            OPERATIONS PORTAL
          </p>
        </div>
      </div>

      <div className="px-4 pt-7">
        <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[2px] text-blue-300">
          Workspace
        </p>

        <nav className="space-y-1">
          {visibleNavigation.map((item, index) => {
            const Icon = item.icon;

            return (
              <Link
                key={`${item.label}-${index}`}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-3 text-[13px] transition ${item.active
                    ? "bg-white text-[#062F5B] font-semibold shadow-sm"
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
        <Link
          href="#"
          className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-blue-100 hover:bg-white/10"
        >
          <Settings size={18} />
          Settings
        </Link>

        <div className="mt-4 rounded-xl bg-white/10 p-3">
          <p className="text-xs font-semibold">AM Logistics</p>
          <p className="mt-1 text-[10px] leading-relaxed text-blue-200">
            Global Freight Solutions You Can Rely On
          </p>
        </div>
      </div>
    </aside>
  );
}

export const instant = false;

export default async function Home() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  const userRole = session.user.role;

  const isOperationsRole = [
    "SUPER_ADMIN",
    "OPERATIONS_SPECIALIST",
  ].includes(userRole);

  const isSalesExecutive = userRole === "SALES_EXECUTIVE";

  return (
    <div className="flex min-h-screen bg-[#F5F7FA]">
      <Sidebar userRole={userRole} />

      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex h-[82px] items-center justify-between border-b border-slate-200 bg-white px-5 md:px-8">
          <div className="flex items-center gap-3">
            <MobileNavigation
              userRole={userRole}
              navigation={navigation.map(({ label, href, roles, active }) => ({
                label,
                href,
                roles,
                active,
              }))}
            />

            <div>
              <h2 className="text-lg font-bold text-[#062F5B]">
                Dashboard
              </h2>
              <p className="hidden text-xs text-slate-400 sm:block">
                Overview of your logistics business
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 md:gap-5">
            <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 md:flex">
              <Search size={16} className="text-slate-400" />
              <input
                placeholder="Search anything..."
                className="w-40 bg-transparent text-xs outline-none"
              />
              <span className="rounded border bg-white px-1.5 py-0.5 text-[10px] text-slate-400">
                /
              </span>
            </div>

            <button className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100">
              <Bell size={20} />
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#F97808] ring-2 ring-white" />
            </button>

            <UserMenu />
          </div>
        </header>

        <div className="p-5 md:p-8">
          <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-bold text-slate-800">
                Welcome back!
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Here&apos;s your AM Logistics workspace.
              </p>
            </div>

            {isOperationsRole && (
              <Link
                href="/operations/new"
                className="flex items-center justify-center gap-2 rounded-lg bg-[#F97808] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600"
              >
                <Plus size={17} />
                New Operation
              </Link>
            )}
          </div>

          {isSalesExecutive && (
            <>
              <section className="mb-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="text-lg font-bold text-[#062F5B]">
                  Customer Workspace
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Manage customer relationships, maintain contact
                  information, and review customer operation history.
                </p>

                <Link
                  href="/customers"
                  className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#F97808] px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-600"
                >
                  <Users size={17} />
                  Manage Customers
                </Link>
              </section>

              <CRMDashboard userRole={userRole} />
            </>
          )}

          {userRole === "SUPER_ADMIN" && (
            <div className="mb-8">
              <CRMDashboard userRole={userRole} />
            </div>
          )}

          {isOperationsRole && (
            <section className="grid gap-6 md:grid-cols-2">
              <Link
                href="/operations"
                className="group rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-[#062F5B] hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-[#062F5B]">
                    <Ship size={24} />
                  </div>

                  <ArrowUpRight
                    size={20}
                    className="text-slate-400 transition group-hover:text-[#F97808]"
                  />
                </div>

                <h3 className="mt-5 text-lg font-bold text-slate-800">
                  Operations Management
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  Manage freight operations, services, assignments,
                  operational status, and financial information.
                </p>

                <span className="mt-5 inline-block text-sm font-semibold text-[#F97808]">
                  Open Operations →
                </span>
              </Link>

              <Link
                href="/customers"
                className="group rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-[#062F5B] hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 text-[#F97808]">
                    <Users size={24} />
                  </div>

                  <ArrowUpRight
                    size={20}
                    className="text-slate-400 transition group-hover:text-[#F97808]"
                  />
                </div>

                <h3 className="mt-5 text-lg font-bold text-slate-800">
                  Customer Management
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  Access company records, customer classifications,
                  and contact information.
                </p>

                <span className="mt-5 inline-block text-sm font-semibold text-[#F97808]">
                  Open Customers →
                </span>
              </Link>
            </section>
          )}

          <footer className="mt-8 flex flex-col justify-between gap-2 border-t border-slate-200 pt-5 text-[11px] text-slate-400 sm:flex-row">
            <p>© 2026 AM Logistics. All rights reserved.</p>
            <p>Global Freight Solutions You Can Rely On</p>
          </footer>
        </div>
      </main>
    </div>
  );
}
