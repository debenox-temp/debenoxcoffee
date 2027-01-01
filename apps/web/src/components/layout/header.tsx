"use client";

import Link from "next/link";
import { Menu, ShoppingCart, User, X, Coffee } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/components/storefront/cart-provider";
import type { Session } from "@/lib/auth/session";

interface HeaderProps {
  session: Session | null;
}

export function Header({ session }: HeaderProps) {
  const { count } = useCart();
  const [open, setOpen] = React.useState(false);

  const isAdmin = session?.roles.includes("administrator");

  const nav = [
    { href: "/products", label: "Shop" },
    { href: "/products?category=Coffee", label: "Coffee" },
    { href: "/products?category=Produce", label: "Produce" },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur">
      <div className="container flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 text-white">
            <Coffee className="h-4 w-4" />
          </span>
          <span className="text-lg tracking-tight">Debenox Coffee</span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} className="text-sm font-medium text-muted-foreground hover:text-foreground">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {session ? (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href={isAdmin ? "/admin" : "/account"}>
                  <User className="mr-2 h-4 w-4" />
                  {isAdmin ? "Dashboard" : "My Account"}
                </Link>
              </Button>
            </>
          ) : (
            <Button asChild variant="ghost" size="sm">
              <Link href="/account/login">
                <User className="mr-2 h-4 w-4" />
                Sign in
              </Link>
            </Button>
          )}

          <Button asChild variant="outline" size="sm" className="relative">
            <Link href="/cart">
              <ShoppingCart className="h-4 w-4" />
              <span className="sr-only">Cart</span>
              {count > 0 && (
                <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-700 px-1 text-[11px] font-semibold text-white">
                  {count}
                </span>
              )}
            </Link>
          </Button>

          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpen((v) => !v)}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {open && (
        <nav className="border-t bg-background md:hidden">
          <div className="container flex flex-col gap-1 py-3">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-md px-3 py-2 text-sm font-medium hover:bg-muted"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
