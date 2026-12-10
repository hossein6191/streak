import { notFound } from "next/navigation";

import { StreakView } from "@/components/streak-view";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = String((await params).id || "").trim().toUpperCase();
  if (!/^K[1-9]\d{0,8}$/.test(id)) notFound();
  return <StreakView id={id} />;
}
