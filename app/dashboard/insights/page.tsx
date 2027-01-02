import type { Metadata } from "next";
import InsightsView from "@/components/dashboard/InsightsView";

export const metadata: Metadata = { title: "Insights | Flux" };

export default function Page() {
  return <InsightsView />;
}
