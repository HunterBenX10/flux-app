import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import Navbar from "../components/Navbar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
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
  description: "A simple and efficient way to send money",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${justSans.variable} antialiased`}
      >
        <Navbar />
        {children}
      </body>
    </html>
  );
}
