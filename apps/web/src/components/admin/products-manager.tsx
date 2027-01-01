"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, PackagePlus, Pencil, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatUGX } from "@/lib/format";
import type { Product } from "@/lib/types";

const schema = z.object({
  item_code: z.string().min(1, "Item code is required"),
  name: z.string().min(1, "Name is required"),
  item_group: z.string().min(1, "Category is required"),
  description: z.string().optional(),
  price_rate: z.coerce.number().min(0, "Price must be zero or more"),
  stock_qty: z.coerce.number().min(0).optional(),
  reorder_level: z.coerce.number().min(0).optional(),
  stock_uom: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

const defaults: FormValues = {
  item_code: "",
  name: "",
  item_group: "",
  description: "",
  price_rate: 0,
  stock_qty: 0,
  reorder_level: 0,
  stock_uom: "Nos",
};

export function ProductsManager() {
  const [products, setProducts] = React.useState<Product[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [editingCode, setEditingCode] = React.useState<string | null>(null);

  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: defaults });

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/products");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to load products");
      setProducts(data.products);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load products");
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    void load();
  }, []);

  function startEdit(p: Product) {
    setEditingCode(p.item_code);
    setError(null);
    setNotice(null);
    form.reset({
      item_code: p.item_code,
      name: p.name,
      item_group: p.item_group,
      description: p.description ?? "",
      price_rate: p.price.rate ?? 0,
      stock_qty: p.stock?.actual_qty ?? 0,
      reorder_level: p.reorder_level ?? 0,
      stock_uom: p.stock_uom ?? "Nos",
    });
  }

  function cancelEdit() {
    setEditingCode(null);
    form.reset(defaults);
  }

  async function onSubmit(values: FormValues) {
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to save product");
        return;
      }
      setNotice(editingCode ? `Product "${values.name}" updated.` : `Product "${values.name}" added.`);
      cancelEdit();
      await load();
    } catch {
      setError("Something went wrong. Please try again.");
    }
  }

  async function onDelete(p: Product) {
    if (!window.confirm(`Remove "${p.name}" (${p.item_code})?`)) return;
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/products/${encodeURIComponent(p.item_code)}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to remove product");
        return;
      }
      setNotice(`Product "${p.name}" removed.`);
      await load();
    } catch {
      setError("Something went wrong. Please try again.");
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{editingCode ? "Edit product" : "Add product"}</CardTitle>
          <CardDescription>
            {editingCode
              ? `Editing ${editingCode}`
              : "Products are stored in PostgreSQL and shown on the storefront"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="item_code">Item code</Label>
              <Input
                id="item_code"
                placeholder="GREEN-COFFEE-BEANS"
                disabled={Boolean(editingCode)}
                {...form.register("item_code")}
              />
              {form.formState.errors.item_code && (
                <p className="text-sm text-destructive">{form.formState.errors.item_code.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" placeholder="Green Coffee Beans" {...form.register("name")} />
              {form.formState.errors.name && (
                <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="item_group">Category</Label>
              <Input id="item_group" placeholder="Coffee" {...form.register("item_group")} />
              {form.formState.errors.item_group && (
                <p className="text-sm text-destructive">{form.formState.errors.item_group.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="price_rate">Price (UGX)</Label>
              <Input id="price_rate" type="number" min={0} step="0.01" {...form.register("price_rate")} />
              {form.formState.errors.price_rate && (
                <p className="text-sm text-destructive">{form.formState.errors.price_rate.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="stock_qty">Stock quantity</Label>
              <Input id="stock_qty" type="number" min={0} step="1" {...form.register("stock_qty")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reorder_level">Reorder level</Label>
              <Input id="reorder_level" type="number" min={0} step="1" {...form.register("reorder_level")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="stock_uom">Unit</Label>
              <Input id="stock_uom" placeholder="Kg / Nos" {...form.register("stock_uom")} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="description">Description</Label>
              <Input id="description" placeholder="Short product description" {...form.register("description")} />
            </div>

            {error && <div className="rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive md:col-span-3">{error}</div>}
            {notice && <div className="rounded-md border border-emerald-600/30 bg-emerald-600/10 p-3 text-sm text-emerald-700 md:col-span-3">{notice}</div>}

            <div className="flex items-center gap-2 md:col-span-3">
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackagePlus className="h-4 w-4" />}
                {editingCode ? "Save changes" : "Add product"}
              </Button>
              {editingCode && (
                <Button type="button" variant="ghost" onClick={cancelEdit}>
                  <X className="h-4 w-4" /> Cancel
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <p className="p-6 text-sm text-muted-foreground">Loading products…</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Stock</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((p) => {
                  const available = p.stock?.available_qty ?? 0;
                  const inStock = p.stock ? available > 0 : true;
                  return (
                    <TableRow key={p.item_code}>
                      <TableCell className="font-mono text-xs">{p.item_code}</TableCell>
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell>{p.item_group}</TableCell>
                      <TableCell>{formatUGX(p.price.rate)}</TableCell>
                      <TableCell>{p.stock ? `${available} ${p.stock_uom ?? ""}` : "—"}</TableCell>
                      <TableCell>
                        {inStock ? <Badge variant="success">Active</Badge> : <Badge variant="destructive">Out of stock</Badge>}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => startEdit(p)}>
                            <Pencil className="h-4 w-4" />
                            <span className="sr-only">Edit</span>
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => onDelete(p)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                            <span className="sr-only">Remove</span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {products.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="p-6 text-center text-sm text-muted-foreground">
                      No products yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
