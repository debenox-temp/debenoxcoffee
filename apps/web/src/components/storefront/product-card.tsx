import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { ProductImage } from "@/components/storefront/product-image";
import { AddToCartButton } from "@/components/storefront/add-to-cart-button";
import { formatUGX } from "@/lib/format";
import type { Product } from "@/lib/types";

export function ProductCard({ product }: { product: Product }) {
  const inStock = product.stock ? product.stock.available_qty > 0 : true;
  return (
    <Card className="group overflow-hidden">
      <Link href={`/products/${product.item_code}`} className="block">
        <div className="relative aspect-square overflow-hidden">
          <ProductImage
            src={product.image}
            alt={product.name}
            itemGroup={product.item_group}
            className="transition-transform duration-300 group-hover:scale-105"
          />
        </div>
      </Link>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs uppercase tracking-wide text-muted-foreground">
            {product.item_group}
          </span>
          {!inStock && <Badge variant="destructive">Out of stock</Badge>}
        </div>
        <Link href={`/products/${product.item_code}`}>
          <h3 className="mt-1 line-clamp-1 font-semibold hover:underline">{product.name}</h3>
        </Link>
        <p className="mt-1 text-lg font-semibold text-brand-700">
          {formatUGX(product.price.rate)}
          {product.stock_uom ? (
            <span className="text-xs font-normal text-muted-foreground"> / {product.stock_uom}</span>
          ) : null}
        </p>
      </CardContent>
      <CardFooter className="p-4 pt-0">
        <AddToCartButton product={product} />
      </CardFooter>
    </Card>
  );
}
