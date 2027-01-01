import { getVehicles } from "@/lib/server/db";
import { notFound, redirect } from "next/navigation";
import { Site } from "@/components/Site";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  const { path = [] } = await params;
  const [page = "home", slug = ""] = path;
  if (
    !["home", "models", "compare", "configure", "finance", "contact"].includes(
      page,
    ) ||
    path.length > 2 ||
    (slug && page !== "models")
  )
    notFound();
  const vehicles = await getVehicles();
  if (slug && !vehicles.some((v) => v.slug === slug)) notFound();
  if (
    ["home", "configure"].includes(page) &&
    !vehicles.some((v) => v.slug === "thar-roxx")
  )
    redirect("/models");
  return <Site page={page} vehicles={vehicles} slug={slug} />;
}
