import type { Metadata } from "next";
import Overview from "@/components/dashboard/Overview";

export const metadata: Metadata = { title: "Overview | Flux" };

export default function Page() {
  return <Overview />;
}
