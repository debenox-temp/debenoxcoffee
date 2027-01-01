"use client";

import * as React from "react";
import { Check, Minus, Plus, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCart } from "@/components/storefront/cart-provider";
import type { Product } from "@/lib/types";

export function ProductActions({ product }: { product: Product }) {
  const { addItem } = useCart();
  const [qty, setQty] = React.useState(1);
  const [added, setAdded] = React.useState(false);

  const available = product.stock?.available_qty ?? Number.POSITIVE_INFINITY;
  const outOfStock = product.stock ? available <= 0 : false;

  function add() {
    addItem(product, qty);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1500);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div className="flex items-center rounded-md border">
          <Button
            variant="ghost"
            size="icon"
            disabled={qty <= 1}
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            aria-label="Decrease quantity"
          >
            <Minus className="h-4 w-4" />
          </Button>
          <Input
            type="number"
            min={1}
            value={qty}
            onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
            className="h-9 w-16 border-0 text-center"
          />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setQty((q) => Math.min(Math.floor(available), q + 1))}
            aria-label="Increase quantity"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <Button onClick={add} disabled={outOfStock} className="flex-1">
          {added ? <Check className="h-4 w-4" /> : <ShoppingCart className="h-4 w-4" />}
          {outOfStock ? "Out of stock" : added ? "Added to cart" : "Add to cart"}
        </Button>
      </div>
      {product.is_stock_item && (
        <p className="text-sm text-muted-foreground">
          {product.stock
            ? `${product.stock.available_qty} ${product.stock_uom ?? "units"} in stock`
            : "Availability on request"}
        </p>
      )}
    </div>
  );
}
