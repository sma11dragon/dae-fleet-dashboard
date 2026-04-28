import { auth } from "@/lib/auth";
import { getTranslations } from "next-intl/server";

export default async function DriverDashboardPage() {
  const session = await auth();
  const t = await getTranslations("driverDashboard");
  return (
    <div>
      <h1 className="text-2xl font-bold text-foreground mb-2">{t("title")}</h1>
      <p className="text-muted-foreground">{t("welcome", { name: session?.user?.name ?? "" })}</p>
    </div>
  );
}
