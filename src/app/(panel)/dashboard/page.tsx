import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentPanelUser } from "@/lib/auth/session";
import { LogoutButton } from "./logout-button";

export const metadata: Metadata = { title: "داشبورد — بارنامه‌پی" };

// Phase 2 placeholder: real derived-phase cards arrive in phase 6 (ui-ux-rtl-guidelines).
// The server-side session guard here is navigation UX only — every sensitive
// endpoint checks permissions server-side (root AGENTS.md).
export default async function DashboardPage() {
  const user = await getCurrentPanelUser();
  if (!user) redirect("/login");

  return (
    <main className="mx-auto max-w-3xl p-6">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">داشبورد</h1>
          <p className="mt-1 text-sm text-neutral-500">
            {user.user.fullName} — نقش: {roleLabel(user.user.role)}
          </p>
        </div>
        <LogoutButton />
      </header>
      <p className="rounded-xl border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">
        کارت‌های «کارهای در انتظار» (از فاز مشتق) در فاز گزارش و کنترل به این صفحه اضافه می‌شود.
      </p>
    </main>
  );
}

function roleLabel(role: string): string {
  const labels: Record<string, string> = {
    OWNER: "مالک سازمان",
    MANAGER: "مدیر",
    SUPERVISOR: "سرپرست عملیات",
    OPERATOR: "متصدی بارنامه",
    TECH_ADMIN: "پشتیبان فنی",
  };
  return labels[role] ?? role;
}
