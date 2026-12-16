import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import Navbar from "../components/Navbar";

const geistSans = localFont({
  variable: "--font-geist-sans",
  src: "../public/fonts/Inter.ttf",
  display: "swap",
});

const justSans = localFont({
  variable: "--font-just-sans",
  src: [
    {
      path: "../public/fonts/JUST Sans Regular.otf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../public/fonts/JUST Sans ExBold.otf",
      weight: "800",
      style: "normal",
    },
  ],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Flux | Money Made Simple",
  description: "Personal finance dashboard with 3D spending insights: transactions, budgets and category breakdowns.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${justSans.variable} antialiased`}
      >
        <Navbar />
        {children}
      </body>
    </html>
  );
}
