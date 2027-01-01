import Link from "next/link";
import { PackageSearch } from "lucide-react";
import { SearchBar } from "@/components/storefront/search-bar";
import { ProductCard } from "@/components/storefront/product-card";
import { getCategories, getProducts } from "@/lib/storefront";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

interface Props {
  searchParams: Promise<{ search?: string; category?: string }>;
}

export default async function ProductsPage({ searchParams }: Props) {
  const params = await searchParams;
  const { search = "", category = "" } = params;
  const [result, categories] = await Promise.all([
    getProducts({ search, category }),
    getCategories(),
  ]);

  return (
    <div className="container py-10">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold">{category || "All products"}</h1>
          <p className="text-sm text-muted-foreground">{result.total} product{result.total === 1 ? "" : "s"}</p>
        </div>
        <SearchBar />
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link
          href="/products"
          className={cn(
            "rounded-full border px-3 py-1 text-sm",
            !category ? "border-brand-700 bg-brand-700 text-white" : "hover:bg-muted",
          )}
        >
          All
        </Link>
        {categories.map((c) => (
          <Link
            key={c.name}
            href={`/products?category=${encodeURIComponent(c.name)}`}
            className={cn(
              "rounded-full border px-3 py-1 text-sm",
              category === c.name ? "border-brand-700 bg-brand-700 text-white" : "hover:bg-muted",
            )}
          >
            {c.name}
          </Link>
        ))}
      </div>

      {result.data.length === 0 ? (
        <div className="mt-16 flex flex-col items-center justify-center rounded-xl border border-dashed py-20 text-center">
          <PackageSearch className="h-12 w-12 text-muted-foreground" />
          <h2 className="mt-4 font-semibold">No products found</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Try a different search term or category.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {result.data.map((p) => (
            <ProductCard key={p.item_code} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
