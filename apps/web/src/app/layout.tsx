import type { Metadata } from "next";
import "./globals.css";
import { CartProvider } from "@/components/storefront/cart-provider";

export const metadata: Metadata = {
  title: {
    default: "Debenox Coffee",
    template: "%s · Debenox Coffee",
  },
  description:
    "Debenox Coffee — premium Ugandan coffee and produce, delivered. Powered by ERPNext.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background font-sans">
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
