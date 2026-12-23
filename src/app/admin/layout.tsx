import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getSiteSettings } from "@/lib/services/settings";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session || !session.roles.some((r) => r.toLowerCase() === "admin")) {
    redirect("/login?returnUrl=/admin");
  }

  const settings = await getSiteSettings();
  return <AdminShell brandName={settings.BrandName || "Agha Clothes"}>{children}</AdminShell>;
}
