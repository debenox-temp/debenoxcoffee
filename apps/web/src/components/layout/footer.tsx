import Link from "next/link";
import { Coffee } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-20 border-t bg-brand-950 text-brand-100">
      <div className="container grid gap-8 py-12 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-2 font-semibold text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 text-white">
              <Coffee className="h-4 w-4" />
            </span>
            Debenox Coffee
          </div>
          <p className="mt-3 text-sm text-brand-300">
            Premium Ugandan coffee and produce, delivered to your door.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white">Shop</h3>
          <ul className="mt-3 space-y-2 text-sm text-brand-300">
            <li><Link href="/products" className="hover:text-white">All products</Link></li>
            <li><Link href="/products?category=Coffee" className="hover:text-white">Green Coffee Beans</Link></li>
            <li><Link href="/products?category=Produce" className="hover:text-white">Plantain</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white">Account</h3>
          <ul className="mt-3 space-y-2 text-sm text-brand-300">
            <li><Link href="/account" className="hover:text-white">My account</Link></li>
            <li><Link href="/account/orders" className="hover:text-white">Orders</Link></li>
            <li><Link href="/account/login" className="hover:text-white">Sign in</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-brand-800 py-6 text-center text-xs text-brand-400">
        © {new Date().getFullYear()} Debenox Coffee. All prices in Ugandan Shillings (UGX).
      </div>
    </footer>
  );
}
