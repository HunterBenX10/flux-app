import {
  Banknote,
  Bus,
  Clapperboard,
  HeartPulse,
  House,
  Laptop,
  Plane,
  Plug,
  ShoppingBag,
  ShoppingBasket,
  Tag,
  Utensils,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  Housing: House,
  Groceries: ShoppingBasket,
  Dining: Utensils,
  Transport: Bus,
  Shopping: ShoppingBag,
  Entertainment: Clapperboard,
  Utilities: Plug,
  Health: HeartPulse,
  Travel: Plane,
  Salary: Banknote,
  Freelance: Laptop,
};

export default function CategoryIcon({ category, size = 18 }: { category: string; size?: number }) {
  const Icon = ICONS[category] ?? Tag;
  return <Icon size={size} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-soft" />;
}
