
"use client";

import { signOut, useSession } from "next-auth/react";
import { LogOut, Loader2 } from "lucide-react";

export default function UserMenu() {
  const { data: session, status } = useSession();

  if (status === "loading") {
    return (
      <div className="flex items-center gap-2 text-slate-400">
        <Loader2 size={16} className="animate-spin" />
      </div>
    );
  }

  if (!session?.user) return null;

  const name = session.user.name || "User";

  const roleLabels = {
    SUPER_ADMIN: "Super Admin",
    OPERATIONS_MANAGER: "Operations Manager",
    OPERATIONS_SPECIALIST: "Operations Specialist",
    SALES_EXECUTIVE: "Sales Executive",
    FINANCE: "Finance",
    VIEWER: "Viewer",
  };

  const role = roleLabels[session.user.role] || session.user.role;

  return (
    <div className="flex items-center gap-3 border-l border-slate-200 pl-3 md:pl-5">
      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#062F5B] text-xs font-bold text-white">
        {name.charAt(0).toUpperCase()}
      </div>

      <div className="hidden sm:block">
        <p className="text-xs font-semibold text-slate-800">
          {name}
        </p>
        <p className="text-[10px] text-slate-400">{role}</p>
      </div>

      <button
        type="button"
        onClick={() => signOut({ callbackUrl: "/login" })}
        title="Sign Out"
        aria-label="Sign Out"
        className="rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
      >
        <LogOut size={18} />
      </button>
    </div>
  );
}
