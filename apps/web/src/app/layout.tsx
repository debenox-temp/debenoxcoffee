import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/components/storefront/cart-provider";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: {
    default: "Debenox Coffee",
    template: "%s · Debenox Coffee",
  },
  description:
    "Debenox Coffee — premium Ugandan coffee and produce, delivered.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-background font-sans">
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
