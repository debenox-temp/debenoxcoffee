import Link from "next/link";
import { ArrowRight, Coffee, Leaf, ShieldCheck, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/storefront/product-card";
import { getCategories, getProducts } from "@/lib/storefront";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [products, categories] = await Promise.all([getProducts({}), getCategories()]);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-brand-950 text-brand-50">
        <div className="container grid gap-10 py-20 md:grid-cols-2 md:items-center md:py-28">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-brand-700 bg-brand-900/60 px-3 py-1 text-xs font-medium">
              <Coffee className="h-3.5 w-3.5" /> Premium Ugandan produce
            </p>
            <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
              Fresh coffee &amp; produce, delivered to your door
            </h1>
            <p className="mt-4 max-w-xl text-brand-200">
              Debenox Coffee brings you premium green coffee beans and farm-fresh plantain,
              sourced directly from Ugandan farmers. Order online and pay securely with
              Pesapal — Mobile Money or bank.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/products">
                  Shop now <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-brand-700 text-brand-100 hover:bg-brand-900">
                <Link href="/products?category=Coffee">Browse coffee</Link>
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {products.data.slice(0, 2).map((p) => (
              <ProductCard key={p.item_code} product={p} />
            ))}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="container py-16">
        <h2 className="text-2xl font-bold">Shop by category</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <Link
              key={c.name}
              href={`/products?category=${encodeURIComponent(c.name)}`}
              className="flex items-center gap-4 rounded-xl border bg-card p-5 transition-colors hover:border-brand-400 hover:bg-accent"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-brand-700 text-white">
                {c.name.toLowerCase().includes("coffee") ? (
                  <Coffee className="h-6 w-6" />
                ) : (
                  <Leaf className="h-6 w-6" />
                )}
              </span>
              <div>
                <p className="font-semibold">{c.name}</p>
                <p className="text-sm text-muted-foreground">{c.product_count} product{c.product_count === 1 ? "" : "s"}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* All products */}
      <section className="container pb-16">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">Our products</h2>
          <Button asChild variant="ghost">
            <Link href="/products">View all</Link>
          </Button>
        </div>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {products.data.map((p) => (
            <ProductCard key={p.item_code} product={p} />
          ))}
        </div>
      </section>

      {/* Value props */}
      <section className="border-t bg-muted/40">
        <div className="container grid gap-8 py-14 sm:grid-cols-3">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-6 w-6 text-brand-700" />
            <div>
              <h3 className="font-semibold">Secure payments</h3>
              <p className="text-sm text-muted-foreground">
                Pay via Pesapal — Mobile Money and bank. Verified end-to-end.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Truck className="mt-0.5 h-6 w-6 text-brand-700" />
            <div>
              <h3 className="font-semibold">Delivery or collection</h3>
              <p className="text-sm text-muted-foreground">
                Choose doorstep delivery or pick up your order.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Coffee className="mt-0.5 h-6 w-6 text-brand-700" />
            <div>
              <h3 className="font-semibold">Farm to you</h3>
              <p className="text-sm text-muted-foreground">
                Sourced directly from Ugandan farmers for peak freshness.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
