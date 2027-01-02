import type { ReactNode } from "react";
import DashboardProvider from "@/components/dashboard/DashboardProvider";
import DashboardSkeleton from "@/components/dashboard/DashboardSkeleton";
import Shell from "@/components/dashboard/Shell";
import { ApolloWrapper } from "@/lib/apollo";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <ApolloWrapper fallback={<DashboardSkeleton />}>
      <DashboardProvider>
        <Shell>{children}</Shell>
      </DashboardProvider>
    </ApolloWrapper>
  );
}
