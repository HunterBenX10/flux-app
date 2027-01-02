import Link from "next/link";

export default function Logo() {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5 font-display text-xl font-extrabold text-ink">
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <path d="M2 6h6c6 0 6-3 16-3v6c-9 0-9 3-15 3H2z" fill="var(--color-in)" />
        <path d="M2 14h7c6 0 7 9 15 9v-7c-6 0-7-4-13-4H2z" fill="var(--color-out)" />
      </svg>
      Flux
    </Link>
  );
}
