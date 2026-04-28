import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { SidebarNav } from "@/components/layout/SidebarNav";
import { TopBar } from "@/components/layout/TopBar";
import { BrandingProvider } from "@/components/shared/BrandingProvider";
import { mergeBranding } from "@/lib/branding";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  const { role, name, branding } = session.user;
  const mergedBranding = mergeBranding(branding);

  return (
    <BrandingProvider branding={mergedBranding}>
      <div className="flex h-screen p-3 gap-3" style={{ background: "#0A0F1E" }}>
        <SidebarNav
          role={role}
          companyLogo={mergedBranding.logoUrl}
          companyName={mergedBranding.companyName}
        />
        <div className="flex flex-col flex-1 min-w-0 rounded-2xl overflow-hidden bg-card shadow-[0_4px_32px_rgba(0,0,0,0.10),_0_1px_4px_rgba(0,0,0,0.06)] dark:shadow-[0_4px_32px_rgba(0,0,0,0.50),_0_1px_4px_rgba(0,0,0,0.30)]">
          <TopBar userName={name} userRole={role} />
          <main className="flex-1 overflow-y-auto p-6">
            {children}
          </main>
        </div>
      </div>
    </BrandingProvider>
  );
}
