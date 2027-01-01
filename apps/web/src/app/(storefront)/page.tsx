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
      <section className="relative overflow-hidden bg-brand-950 text-white">
        <div className="container py-24 text-center md:py-32">
          <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight text-white sm:text-5xl">
            From the Heart of the Okoro Highlands
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-brand-200">
            Discover the rich taste of Ugandan coffee, grown with care in the fertile highlands
            of Zombo District. At Debenox Coffee, we bring you premium, farm-fresh Arabica coffee
            from our roots in Okoro.
          </p>
          <p className="mt-6 text-lg font-semibold text-brand-100">
            Experience the taste of our land.
          </p>
          <div className="mt-8 flex justify-center">
            <Button asChild size="lg">
              <Link href="/products">
                Shop now <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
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
