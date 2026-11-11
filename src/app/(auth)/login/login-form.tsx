"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { normalizeDigits } from "@/lib/normalize/digits";

// Shared Zod schema — same validation contract as the API (16.7).
const loginSchema = z.object({
  mobile: z
    .string()
    .transform((v) => normalizeDigits(v))
    .pipe(z.string().regex(/^09\d{9}$/, "شماره موبایل را به شکل ۰۹xxxxxxxxx وارد کنید")),
  password: z.string().min(1, "رمز عبور را وارد کنید"),
});

type LoginValues = z.input<typeof loginSchema>;

interface LoginEnvelopeError {
  ok: false;
  error: { code: string; humanMessage: string; retryable: boolean; correlationId: string };
}

export function LoginForm() {
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { mobile: "", password: "" },
  });

  async function onSubmit(values: LoginValues): Promise<void> {
    setSubmitting(true);
    setApiError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const body = (await res.json()) as { ok: boolean } | LoginEnvelopeError;
      if (!body.ok && "error" in body) {
        setApiError(body.error.humanMessage);
        return;
      }
      window.location.assign("/dashboard");
    } catch {
      setApiError("ارتباط با سامانه برقرار نشد؛ دوباره تلاش کنید.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div>
        <label htmlFor="mobile" className="mb-1 block text-sm font-medium">
          شماره موبایل
        </label>
        <input
          id="mobile"
          type="tel"
          inputMode="numeric"
          autoComplete="username"
          dir="ltr"
          className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-left text-sm focus:border-neutral-900 focus:outline-none"
          {...register("mobile")}
        />
        {errors.mobile && <p className="mt-1 text-xs text-red-600">{errors.mobile.message}</p>}
      </div>

      <div>
        <label htmlFor="password" className="mb-1 block text-sm font-medium">
          رمز عبور
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          dir="ltr"
          className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-left text-sm focus:border-neutral-900 focus:outline-none"
          {...register("password")}
        />
        {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
      </div>

      {apiError && (
        <p role="alert" className="rounded-lg bg-red-50 p-2 text-center text-xs text-red-700">
          {apiError}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-lg bg-neutral-900 py-3 text-sm font-bold text-white disabled:opacity-50"
      >
        {submitting ? "در حال ورود…" : "ورود"}
      </button>
    </form>
  );
}
