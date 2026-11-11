import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentPanelUser } from "@/lib/auth/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "ورود — بارنامه‌پی" };

export default async function LoginPage() {
  const user = await getCurrentPanelUser();
  if (user) redirect("/dashboard");

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm">
        <h1 className="mb-1 text-center text-2xl font-bold">بارنامه‌پی</h1>
        <p className="mb-6 text-center text-sm text-neutral-500">
          سامانه مدیریت بارنامه و پرداخت راننده
        </p>
        <LoginForm />
      </div>
    </main>
  );
}
