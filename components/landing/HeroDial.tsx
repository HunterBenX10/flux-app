"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { CategoryTotal } from "@/lib/queries";

const MoneyDial = dynamic(() => import("../three/MoneyDial"), { ssr: false });

export default function HeroDial(props: { income: number; breakdown: CategoryTotal[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  return <MoneyDial {...props} coins selected={selected} onSelect={setSelected} />;
}
