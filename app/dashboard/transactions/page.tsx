import type { Metadata } from "next";
import TransactionsView from "@/components/dashboard/TransactionsView";

export const metadata: Metadata = { title: "Transactions | Flux" };

export default function Page() {
  return <TransactionsView />;
}
