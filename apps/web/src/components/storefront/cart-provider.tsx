"use client";

import * as React from "react";
import type { CartItem, Product } from "@/lib/types";

interface CartContextValue {
  items: CartItem[];
  count: number;
  total: number;
  addItem: (product: Product, qty?: number) => void;
  removeItem: (itemCode: string) => void;
  updateQty: (itemCode: string, qty: number) => void;
  clear: () => void;
}

const CartContext = React.createContext<CartContextValue | null>(null);

const STORAGE_KEY = "debenox_cart";

function loadCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<CartItem[]>([]);

  React.useEffect(() => {
    setItems(loadCart());
  }, []);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    }
  }, [items]);

  const addItem = React.useCallback((product: Product, qty = 1) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.item_code === product.item_code);
      if (existing) {
        return prev.map((i) =>
          i.item_code === product.item_code ? { ...i, qty: i.qty + qty } : i,
        );
      }
      return [
        ...prev,
        {
          item_code: product.item_code,
          name: product.name,
          qty,
          rate: product.price.rate ?? 0,
          currency: product.price.currency,
          image: product.image,
        },
      ];
    });
  }, []);

  const removeItem = React.useCallback((itemCode: string) => {
    setItems((prev) => prev.filter((i) => i.item_code !== itemCode));
  }, []);

  const updateQty = React.useCallback((itemCode: string, qty: number) => {
    setItems((prev) =>
      qty <= 0
        ? prev.filter((i) => i.item_code !== itemCode)
        : prev.map((i) => (i.item_code === itemCode ? { ...i, qty } : i)),
    );
  }, []);

  const clear = React.useCallback(() => setItems([]), []);

  const count = items.reduce((sum, i) => sum + i.qty, 0);
  const total = items.reduce((sum, i) => sum + i.qty * i.rate, 0);

  const value = React.useMemo(
    () => ({ items, count, total, addItem, removeItem, updateQty, clear }),
    [items, count, total, addItem, removeItem, updateQty, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = React.useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
