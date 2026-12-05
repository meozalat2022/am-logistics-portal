import UserMenu from "@/components/UserMenu";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import {
  LayoutDashboard,
  Ship,
  Users,
  Handshake,
  Plane,
  FileText,
  FolderOpen,
  ClipboardList,
  BarChart3,
  Settings,
  Search,
  Bell,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  MoreHorizontal,
  Menu,
  Package,
  Clock3,
  CircleCheck,
  Anchor,
} from "lucide-react";

const navigation = [
  { label: "Dashboard", icon: LayoutDashboard, active: true },
  { label: "Shipments", icon: Ship },
  { label: "Customers", icon: Users },
  { label: "Agents", icon: Handshake },
  { label: "Carriers", icon: Plane },
  { label: "Quotations", icon: FileText },
  { label: "Documents", icon: FolderOpen },
  { label: "Tasks & Follow-ups", icon: ClipboardList },
  { label: "Reports", icon: BarChart3 },
];

const shipments = [
  {
    ref: "AML-2026-001",
    customer: "Global Trading Co.",
    route: "Shanghai, China → Alexandria, Egypt",
    mode: "Ocean Freight",
    status: "In Transit",
    date: "Nov 24, 2026",
  },
  {
    ref: "AML-2026-002",
    customer: "Modern Industries",
    route: "Hamburg, Germany → Alexandria, Egypt",
    mode: "Ocean Freight",
    status: "Booking Confirmed",
    date: "Nov 23, 2026",
  },
  {
    ref: "AML-2026-003",
    customer: "Delta Supplies",
    route: "Dubai, UAE → Cairo, Egypt",
    mode: "Air Freight",
    status: "Customs Clearance",
    date: "Nov 22, 2026",
  },
  {
    ref: "AML-2026-004",
    customer: "Prime Manufacturing",
    route: "Istanbul, Türkiye → Cairo, Egypt",
    mode: "Inland Transport",
    status: "Delivered",
    date: "Nov 21, 2026",
  },
  {
    ref: "AML-2026-005",
    customer: "Eastern Commercial",
    route: "Ningbo, China → Alexandria, Egypt",
    mode: "Ocean Freight",
    status: "Pending Booking",
    date: "Nov 20, 2026",
  },
];

const statusStyles = {
  "In Transit": "bg-blue-50 text-blue-700",
  "Booking Confirmed": "bg-violet-50 text-violet-700",
  "Customs Clearance": "bg-amber-50 text-amber-700",
  Delivered: "bg-emerald-50 text-emerald-700",
  "Pending Booking": "bg-slate-100 text-slate-600",
};

function Sidebar() {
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
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <a
                key={item.label}
                href="#"
                className={`flex items-center gap-3 rounded-lg px-3 py-3 text-[13px] transition ${
                  item.active
                    ? "bg-white text-[#062F5B] font-semibold shadow-sm"
                    : "text-blue-100 hover:bg-white/10"
                }`}
              >
                <Icon size={18} />
                {item.label}
                {item.label === "Tasks & Follow-ups" && (
                  <span className="ml-auto rounded-full bg-[#F97808] px-2 py-0.5 text-[10px] font-bold text-white">
                    5
                  </span>
                )}
              </a>
            );
          })}
        </nav>
      </div>

      <div className="mt-auto border-t border-white/10 p-4">
        <a
          href="#"
          className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-blue-100 hover:bg-white/10"
        >
          <Settings size={18} />
          Settings
        </a>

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

function StatCard({ title, value, change, icon: Icon, trend, description }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-[#062F5B]">
          <Icon size={20} />
        </div>
      </div>

      <div className="mt-4 flex items-end justify-between">
        <div>
          <h3 className="text-3xl font-bold tracking-tight text-slate-800">
            {value}
          </h3>
          <p className="mt-2 text-xs text-slate-400">{description}</p>
        </div>

        <span
          className={`mb-1 flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold ${
            trend === "up"
              ? "bg-emerald-50 text-emerald-600"
              : "bg-rose-50 text-rose-600"
          }`}
        >
          {trend === "up" ? (
            <ArrowUpRight size={14} />
          ) : (
            <ArrowDownRight size={14} />
          )}
          {change}
        </span>
      </div>
    </div>
  );
}

function StatusBar({ label, value, total, color }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="text-slate-600">{label}</span>
        <span className="font-semibold text-slate-800">{value}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full ${color}`}
          style={{ width: `${(value / total) * 100}%` }}
        />
      </div>
    </div>
  );
}

export const instant = false;


export default async function Home() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen bg-[#F5F7FA]">
      <Sidebar />

      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex h-[82px] items-center justify-between border-b border-slate-200 bg-white px-5 md:px-8">
          <div className="flex items-center gap-3">
            <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden">
              <Menu size={22} />
            </button>
            <div>
              <h2 className="text-lg font-bold text-[#062F5B]">
                Dashboard
              </h2>
              <p className="hidden text-xs text-slate-400 sm:block">
                Overview of your logistics operations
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
                Here&apos;s what&apos;s happening with your business today.
              </p>
            </div>

            <button className="flex items-center justify-center gap-2 rounded-lg bg-[#F97808] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600">
              <Plus size={17} />
              New Shipment
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Active Shipments"
              value="24"
              change="+12.5%"
              trend="up"
              icon={Package}
              description="Compared to last month"
            />
            <StatCard
              title="In Transit"
              value="12"
              change="+8.2%"
              trend="up"
              icon={Ship}
              description="Currently moving"
            />
            <StatCard
              title="Pending Quotations"
              value="08"
              change="-4.5%"
              trend="down"
              icon={FileText}
              description="Awaiting customer response"
            />
            <StatCard
              title="Pending Tasks"
              value="05"
              change="+2"
              trend="up"
              icon={Clock3}
              description="Require your attention"
            />
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-800">
                    Recent Shipments
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Latest shipment activities
                  </p>
                </div>
                <button className="text-xs font-semibold text-[#F97808] hover:underline">
                  View All
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left">
                  <thead>
                    <tr className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-400">
                      <th className="pb-3 font-semibold">Shipment</th>
                      <th className="pb-3 font-semibold">Customer / Route</th>
                      <th className="pb-3 font-semibold">Mode</th>
                      <th className="pb-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shipments.map((shipment) => (
                      <tr
                        key={shipment.ref}
                        className="border-b border-slate-50 last:border-0"
                      >
                        <td className="py-4 pr-3">
                          <p className="text-xs font-bold text-[#062F5B]">
                            {shipment.ref}
                          </p>
                          <p className="mt-1 text-[10px] text-slate-400">
                            {shipment.date}
                          </p>
                        </td>
                        <td className="py-4 pr-3">
                          <p className="text-xs font-semibold text-slate-700">
                            {shipment.customer}
                          </p>
                          <p className="mt-1 text-[10px] text-slate-400">
                            {shipment.route}
                          </p>
                        </td>
                        <td className="py-4 pr-3 text-xs text-slate-600">
                          {shipment.mode}
                        </td>
                        <td className="py-4">
                          <span
                            className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusStyles[shipment.status]}`}
                          >
                            {shipment.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-6">
                <h3 className="font-bold text-slate-800">
                  Shipment Overview
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Current shipment distribution
                </p>
              </div>

              <div className="space-y-6">
                <StatusBar
                  label="In Transit"
                  value={12}
                  total={24}
                  color="bg-blue-500"
                />
                <StatusBar
                  label="Booking Confirmed"
                  value={5}
                  total={24}
                  color="bg-violet-500"
                />
                <StatusBar
                  label="Customs Clearance"
                  value={4}
                  total={24}
                  color="bg-amber-500"
                />
                <StatusBar
                  label="Delivered"
                  value={3}
                  total={24}
                  color="bg-emerald-500"
                />
              </div>

              <div className="mt-7 rounded-lg bg-blue-50 p-4">
                <div className="flex items-center gap-2 text-[#062F5B]">
                  <CircleCheck size={18} />
                  <p className="text-xs font-bold">Operations Summary</p>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  You currently have 24 active shipments across all transport
                  modes.
                </p>
              </div>
            </section>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <p className="text-xs text-slate-500">Upcoming Arrivals</p>
                <h3 className="mt-2 text-2xl font-bold text-slate-800">03</h3>
                <p className="mt-1 text-xs text-slate-400">
                  Expected within 7 days
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-orange-50 text-[#F97808]">
                <Anchor size={22} />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <p className="text-xs text-slate-500">Completed Shipments</p>
                <h3 className="mt-2 text-2xl font-bold text-slate-800">18</h3>
                <p className="mt-1 text-xs text-slate-400">
                  This month
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <CircleCheck size={22} />
              </div>
            </div>
          </div>

          <footer className="mt-8 flex flex-col justify-between gap-2 border-t border-slate-200 pt-5 text-[11px] text-slate-400 sm:flex-row">
            <p>© 2026 AM Logistics. All rights reserved.</p>
            <p>Global Freight Solutions You Can Rely On</p>
          </footer>
        </div>
      </main>
    </div>
  );
}
