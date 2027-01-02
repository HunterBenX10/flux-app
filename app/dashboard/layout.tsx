import { headers } from "next/headers";
import type { ReactNode } from "react";
import DashboardProvider from "@/components/dashboard/DashboardProvider";
import DashboardSkeleton from "@/components/dashboard/DashboardSkeleton";
import Shell from "@/components/dashboard/Shell";
import { ApolloWrapper } from "@/lib/apollo";
import { auth, canSignIn } from "@/lib/auth";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const signedIn = !!(await auth?.api.getSession({ headers: await headers() }));
  return (
    <ApolloWrapper signedIn={signedIn} fallback={<DashboardSkeleton />}>
      <DashboardProvider>
        <Shell canSignIn={canSignIn}>{children}</Shell>
      </DashboardProvider>
    </ApolloWrapper>
  );
}
