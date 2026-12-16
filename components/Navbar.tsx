"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "https://github.com/HunterBenX10/flux-app", label: "Source", external: true },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 w-full border-b border-white/10 bg-black/80 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-sm font-extrabold text-white">
              F
            </span>
            <span className="font-just text-lg font-extrabold text-white">Flux</span>
          </Link>

          <nav className="hidden space-x-8 md:flex">
            {LINKS.map((l) =>
              l.external ? (
                <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className="text-sm font-medium text-slate-300 hover:text-white">
                  {l.label} ↗
                </a>
              ) : (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`text-sm font-medium ${pathname === l.href ? "text-white" : "text-slate-300 hover:text-white"}`}
                >
                  {l.label}
                </Link>
              ),
            )}
          </nav>

          <div className="hidden items-center md:flex">
            <Link
              href="/dashboard"
              className="inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Open the app
            </Link>
          </div>

          <div className="flex items-center md:hidden">
            <button onClick={() => setOpen(!open)} aria-label="Toggle menu" className="rounded-md p-2 text-white">
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d={open ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"}
                />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {open && (
        <div className="border-t border-white/10 md:hidden">
          <div className="space-y-1 px-2 pb-3 pt-2 sm:px-3">
            {LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                target={l.external ? "_blank" : undefined}
                rel={l.external ? "noreferrer" : undefined}
                className="block rounded-md px-3 py-2 text-base font-medium text-slate-200 hover:bg-white/5"
              >
                {l.label}
              </a>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
