import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { adminGetProducts } from "@/lib/storefront";
import { formatUGX } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const products = await adminGetProducts();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Products</h1>
        <p className="text-sm text-muted-foreground">Products are stored in PostgreSQL and managed here</p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead>Status</TableHead>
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
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
