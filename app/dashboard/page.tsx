import type { Metadata } from "next";
import { ApolloWrapper } from "@/lib/apollo";
import Dashboard, { DashboardSkeleton } from "@/components/dashboard/Dashboard";

export const metadata: Metadata = {
  title: "Dashboard | Flux",
};

export default function DashboardPage() {
  return (
    <ApolloWrapper fallback={<DashboardSkeleton />}>
      <Dashboard />
    </ApolloWrapper>
  );
}
