import { ProductsManager } from "@/components/admin/products-manager";

export const dynamic = "force-dynamic";

export default function AdminProductsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Products</h1>
        <p className="text-sm text-muted-foreground">Add, edit and remove storefront products</p>
      </div>
      <ProductsManager />
    </div>
  );
}
