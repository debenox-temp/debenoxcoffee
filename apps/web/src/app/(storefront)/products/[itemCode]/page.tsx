import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ProductImage } from "@/components/storefront/product-image";
import { ProductActions } from "@/components/storefront/product-actions";
import { getProduct } from "@/lib/storefront";
import { formatUGX } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ itemCode: string }>;
}) {
  const { itemCode } = await params;
  const product = await getProduct(itemCode);
  if (!product) notFound();

  const inStock = product.stock ? product.stock.available_qty > 0 : true;

  return (
    <div className="container py-10">
      <nav className="flex items-center gap-1 text-sm text-muted-foreground">
        <Link href="/products" className="hover:text-foreground">Shop</Link>
        <ChevronRight className="h-3 w-3" />
        <Link href={`/products?category=${encodeURIComponent(product.item_group)}`} className="hover:text-foreground">
          {product.item_group}
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-foreground">{product.name}</span>
      </nav>

      <div className="mt-8 grid gap-10 lg:grid-cols-2">
        <div className="aspect-square overflow-hidden rounded-2xl border">
          <ProductImage
            src={product.images?.[0] ?? product.image}
            alt={product.name}
            itemGroup={product.item_group}
            className="h-full w-full"
          />
        </div>

        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm uppercase tracking-wide text-muted-foreground">{product.item_group}</span>
            {!inStock && <Badge variant="destructive">Out of stock</Badge>}
            {inStock && <Badge variant="success">In stock</Badge>}
          </div>
          <h1 className="mt-2 text-3xl font-bold">{product.name}</h1>
          <p className="mt-3 text-3xl font-semibold text-brand-700">
            {formatUGX(product.price.rate)}
            {product.stock_uom ? (
              <span className="text-base font-normal text-muted-foreground"> / {product.stock_uom}</span>
            ) : null}
          </p>

          <Separator className="my-6" />

          <ProductActions product={product} />

          {product.description && (
            <>
              <Separator className="my-6" />
              <div>
                <h2 className="font-semibold">Description</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                  {product.description}
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
