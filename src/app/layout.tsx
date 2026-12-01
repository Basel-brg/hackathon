import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AuthProvider } from "@/modules/auth/AuthProvider";
import { NavAuthLinks } from "@/modules/auth/NavAuthLinks";
import { CartProvider } from "@/modules/cart/CartProvider";
import { CartDrawer, CartToggleButton } from "@/modules/cart/CartDrawer";
import "./globals.css";

export const metadata: Metadata = {
  title: "SLAYY — Try the Look",
  description: "Interactive lookbook fashion store",
};

interface NavItem {
  href: string;
  label: string;
}

const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Try the Look" },
  { href: "/shop", label: "Shop" },
];

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-canvas text-ink antialiased min-h-screen overflow-x-hidden">
        <AuthProvider>
          <CartProvider>
            <header className="sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur-md">
              <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
                <Link
                  href="/"
                  className="shrink-0 text-base font-semibold tracking-[0.26em] text-ink transition-opacity hover:opacity-75 sm:text-lg"
                >
                  SLAYY
                </Link>
                <nav
                  aria-label="Primary navigation"
                  className="no-scrollbar flex items-center gap-3 overflow-x-auto sm:gap-6"
                >
                  {NAV_ITEMS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="whitespace-nowrap text-xs font-medium tracking-wide text-muted transition-colors hover:text-ink sm:text-sm"
                    >
                      {item.label}
                    </Link>
                  ))}
                  <NavAuthLinks />
                  <CartToggleButton className="whitespace-nowrap text-xs sm:text-sm" />
                </nav>
              </div>
            </header>
            {children}
            <CartDrawer />
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
