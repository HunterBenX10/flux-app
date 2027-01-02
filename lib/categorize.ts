const RULES: [RegExp, string][] = [
  [/\b(rent|mortgage|landlord)\b/i, "Housing"],
  [/\b(aldi|kroger|safeway|trader joe|whole foods|jewel|costco|publix|grocer|supermarket|h-?e-?b)/i, "Groceries"],
  [/\b(uber\s*eats|doordash|grubhub|restaurant|cafe|coffee|starbucks|chipotle|mcdonald|pizza|burger|taco|ramen)/i, "Dining"],
  [/\b(uber|lyft|shell|chevron|exxon|bp|parking|transit|metro|cta|gas station)\b/i, "Transport"],
  [/\b(netflix|spotify|hulu|disney|steam|playstation|xbox|nintendo|cinema|theatre|amc|youtube)\b/i, "Entertainment"],
  [/\b(electric|energy|water|internet|xfinity|comcast|verizon|at&t|t-?mobile|mint mobile|utility)\b/i, "Utilities"],
  [/\b(pharmacy|cvs|walgreens|doctor|dental|clinic|hospital|gym|fitness)\b/i, "Health"],
  [/\b(airlines?|airbnb|hotel|marriott|hilton|amtrak|expedia|booking\.com)\b/i, "Travel"],
  [/\b(amazon|target|walmart|best buy|ebay|etsy|ikea|uniqlo)\b/i, "Shopping"],
];

export function guessCategory(description: string, type: "EXPENSE" | "INCOME") {
  if (type === "INCOME") return /payroll|salary|paycheck|direct dep/i.test(description) ? "Salary" : "Other income";
  return RULES.find(([pattern]) => pattern.test(description))?.[1] ?? "Other";
}
