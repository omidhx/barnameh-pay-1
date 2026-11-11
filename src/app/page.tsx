import { redirect } from "next/navigation";
import { getCurrentPanelUser } from "@/lib/auth/session";

export default async function Home() {
  const user = await getCurrentPanelUser();
  redirect(user ? "/dashboard" : "/login");
}
