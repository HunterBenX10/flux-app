"use client";
import { useState } from "react";

export default function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="w-full bg-black border-b border-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center">
            <a href="#" className="flex items-center gap-2">
              <span className="font-just font-semibold">Flux</span>
            </a>
          </div>

          <nav className="hidden md:flex space-x-8">
            <a
              href="#"
              className="text-sm font-medium text-white hover:text-hsl-[0%, 0%, 100%]"
            >
              Products
            </a>
            <a
              href="#"
              className="text-sm font-medium text-white hover:text-hsl-[0%, 0%, 100%]"
            >
              Business
            </a>
            <a
              href="#"
              className="text-sm font-medium text-white hover:text-hsl-[0%, 0%, 100%]"
            >
              Pricing
            </a>
            <a href="#" className="text-sm font-medium text-white">
              Learn
            </a>
          </nav>

          <div className="hidden md:flex items-center space-x-4">
            <button className="text-sm text-white px-3 py-1">EN</button>
            <a href="#" className="text-sm font-medium text-white">
              Log in
            </a>
            <a
              href="#"
              className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700"
            >
              Get the app
            </a>
          </div>

          <div className="md:hidden flex items-center">
            <button
              onClick={() => setOpen(!open)}
              aria-label="Toggle menu"
              className="p-2 rounded-md"
            >
              <svg
                className="h-6 w-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d={open ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"}
                ></path>
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {open && (
        <div className="md:hidden">
          <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
            <a
              href="#"
              className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-gray-50"
            >
              Products
            </a>
            <a
              href="#"
              className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-gray-50"
            >
              Business
            </a>
            <a
              href="#"
              className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-gray-50"
            >
              Pricing
            </a>
            <a
              href="#"
              className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-gray-50"
            >
              Learn
            </a>
            <a
              href="#"
              className="block px-3 py-2 rounded-md text-base font-medium text-gray-700"
            >
              Log in
            </a>
            <a
              href="#"
              className="block px-3 py-2 rounded-md text-base font-medium text-white bg-blue-600"
            >
              Get the app
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
