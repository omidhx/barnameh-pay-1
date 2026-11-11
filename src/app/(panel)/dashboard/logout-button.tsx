"use client";

export function LogoutButton() {
  async function onLogout(): Promise<void> {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign("/login");
  }
  return (
    <button
      type="button"
      onClick={onLogout}
      className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium hover:bg-neutral-100"
    >
      خروج
    </button>
  );
}
