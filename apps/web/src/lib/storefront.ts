import { query, queryOne, withTransaction } from "@/lib/db";
import type {
  Category,
  CheckoutConfig,
  CheckoutInput,
  CheckoutResult,
  CustomerProfile,
  OrderDetail,
  OrderSummary,
  PaymentDestination,
  Product,
  ProductInput,
  Receipt,
  Transaction,
} from "@/lib/types";

/**
 * Server-side data access for the Debenox Coffee storefront.
 *
 * All business data lives in PostgreSQL (see db/init.sql). Never import this
 * module from a client component.
 */

type Row = Record<string, unknown>;

function num(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    const n = Number(v);
    return Number.isNaN(n) ? 0 : n;
  }
  return 0;
}

function txt(v: unknown): string | undefined {
  if (v === null || v === undefined) return undefined;
  if (v instanceof Date) return v.toISOString();
  return String(v);
}

function mapProduct(r: Row): Product {
  const stockQty = num(r.stock_qty);
  const reserved = num(r.reserved_qty);
  return {
    item_code: String(r.item_code),
    name: String(r.name),
    item_group: String(r.item_group),
    description: r.description ? String(r.description) : null,
    image: r.image ? String(r.image) : null,
    thumbnail: r.thumbnail ? String(r.thumbnail) : null,
    route: r.route ? String(r.route) : null,
    price: {
      rate: num(r.price_rate),
      currency: String(r.currency),
      price_list: r.price_list ? String(r.price_list) : undefined,
    },
    stock: {
      actual_qty: stockQty,
      projected_qty: stockQty,
      reserved_qty: reserved,
      available_qty: stockQty - reserved,
      warehouse: String(r.warehouse),
    },
    stock_uom: r.stock_uom ? String(r.stock_uom) : undefined,
    is_stock_item: Boolean(r.is_stock_item),
    reorder_level: num(r.reorder_level),
    images: Array.isArray(r.images) ? (r.images as string[]) : [],
  };
}

function mapOrderSummary(r: Row): OrderSummary {
  return {
    name: String(r.name),
    transaction_date: txt(r.transaction_date),
    delivery_date: txt(r.delivery_date),
    subtotal: num(r.subtotal),
    vat_rate: num(r.vat_rate),
    vat_amount: num(r.vat_amount),
    charges: num(r.charges),
    grand_total: num(r.grand_total),
    currency: String(r.currency),
    status: txt(r.status),
    payment_status: txt(r.payment_status),
    payment_method: txt(r.payment_method),
    fulfilment_method: txt(r.fulfilment_method),
    fulfilment_status: txt(r.fulfilment_status),
    creation: txt(r.created_at),
  };
}

function mapTransaction(r: Row): Transaction {
  return {
    name: String(r.name),
    merchant_reference: txt(r.merchant_reference),
    sales_order: txt(r.sales_order),
    amount: num(r.amount),
    currency: String(r.currency),
    status: String(r.status),
    payment_method: txt(r.payment_method),
    pesapal_confirmation_code: txt(r.pesapal_confirmation_code),
    order_tracking_id: txt(r.order_tracking_id),
    creation: txt(r.created_at),
  };
}

function mapReceipt(r: Row): Receipt {
  return {
    name: String(r.name),
    sales_order: txt(r.sales_order),
    customer: txt(r.customer),
    amount: num(r.amount),
    currency: String(r.currency),
    payment_method: txt(r.payment_method),
    pesapal_reference: txt(r.pesapal_reference),
    payment_date: txt(r.payment_date),
    pdf_file: r.pdf_file ? String(r.pdf_file) : null,
  };
}

function mapProfile(r: Row): CustomerProfile {
  return {
    customer: String(r.customer),
    customer_name: String(r.customer_name),
    customer_group: txt(r.customer_group),
    mobile_no: txt(r.mobile_no),
    email: txt(r.email),
    address: (r.address as CustomerProfile["address"]) ?? null,
  };
}

// ---------------------------------------------------------------------------
// Public storefront
// ---------------------------------------------------------------------------

export interface ProductsResult {
  data: Product[];
  total: number;
}

export async function getProducts(params: {
  search?: string;
  category?: string;
  start?: number;
  pageLength?: number;
}): Promise<ProductsResult> {
  const where: string[] = ["is_active = TRUE"];
  const values: unknown[] = [];

  if (params.category) {
    values.push(params.category);
    where.push(`item_group = $${values.length}`);
  }
  if (params.search) {
    values.push(`%${params.search}%`);
    where.push(
      `(name ILIKE $${values.length} OR item_code ILIKE $${values.length} OR COALESCE(description, '') ILIKE $${values.length})`,
    );
  }

  const whereSql = `WHERE ${where.join(" AND ")}`;
  const limit = params.pageLength && params.pageLength > 0 ? params.pageLength : 100;
  const offset = params.start && params.start > 0 ? params.start : 0;

  const [rows, countRow] = await Promise.all([
    query<Row>(
      `SELECT * FROM products ${whereSql} ORDER BY name LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, limit, offset],
    ),
    queryOne<{ count: number }>(`SELECT count(*)::int AS count FROM products ${whereSql}`, values),
  ]);

  return { data: rows.map(mapProduct), total: countRow?.count ?? rows.length };
}

export async function getProduct(itemCode: string): Promise<Product | null> {
  const row = await queryOne<Row>("SELECT * FROM products WHERE item_code = $1 AND is_active = TRUE", [
    itemCode,
  ]);
  return row ? mapProduct(row) : null;
}

export async function getCategories(): Promise<Category[]> {
  const rows = await query<Row>(
    `SELECT item_group AS name, count(*)::int AS product_count
       FROM products WHERE is_active = TRUE
      GROUP BY item_group ORDER BY item_group`,
  );
  return rows.map((r) => ({
    name: String(r.name),
    product_count: num(r.product_count),
  }));
}

export async function searchProducts(search: string): Promise<Product[]> {
  const rows = await query<Row>(
    `SELECT * FROM products
      WHERE is_active = TRUE AND (name ILIKE $1 OR item_code ILIKE $1)
      ORDER BY name LIMIT 20`,
    [`%${search}%`],
  );
  return rows.map(mapProduct);
}

export async function getPaymentDestination(): Promise<PaymentDestination> {
  const row = await queryOne<Row>("SELECT value FROM settings WHERE key = 'payment_destination'");
  return (row?.value as PaymentDestination) ?? {};
}

async function getNumberSetting(key: string, fallback: number): Promise<number> {
  const row = await queryOne<Row>("SELECT value FROM settings WHERE key = $1", [key]);
  const v = row?.value;
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

export async function getCheckoutConfig(): Promise<CheckoutConfig> {
  const [vatRate, deliveryFee] = await Promise.all([
    getNumberSetting("vat_rate", 18),
    getNumberSetting("delivery_fee", 5000),
  ]);
  return { vat_rate: vatRate, delivery_fee: deliveryFee };
}

// ---------------------------------------------------------------------------
// Customer (authenticated)
// ---------------------------------------------------------------------------

export async function getCustomerProfile(sub: string): Promise<CustomerProfile> {
  const row = await queryOne<Row>("SELECT * FROM customers WHERE id = $1", [sub]);
  if (!row) {
    throw new Error("Customer not found");
  }
  return mapProfile(row);
}

export async function updateCustomerProfile(
  sub: string,
  data: Partial<CustomerProfile> & { mobile_no?: string },
): Promise<CustomerProfile> {
  const row = await queryOne<Row>(
    `UPDATE customers
        SET customer_name = $2,
            mobile_no = $3,
            email = $4,
            address = $5::jsonb,
            updated_at = now()
      WHERE id = $1
      RETURNING *`,
    [sub, data.customer_name ?? "", data.mobile_no ?? null, data.email ?? null, data.address ? JSON.stringify(data.address) : null],
  );
  if (!row) {
    throw new Error("Customer not found");
  }
  return mapProfile(row);
}

export async function getMyOrders(sub: string): Promise<OrderSummary[]> {
  const rows = await query<Row>(
    `SELECT * FROM orders WHERE customer = $1 ORDER BY created_at DESC`,
    [sub],
  );
  return rows.map(mapOrderSummary);
}

export async function getMyOrder(sub: string, orderName: string): Promise<OrderDetail | null> {
  const order = await queryOne<Row>("SELECT * FROM orders WHERE name = $1 AND customer = $2", [
    orderName,
    sub,
  ]);
  if (!order) return null;

  const items = await query<Row>(
    "SELECT * FROM order_items WHERE order_name = $1 ORDER BY id",
    [orderName],
  );
  const payment = await queryOne<Row>(
    "SELECT * FROM transactions WHERE sales_order = $1 ORDER BY created_at DESC LIMIT 1",
    [orderName],
  );

  return {
    ...mapOrderSummary(order),
    contact_phone: txt(order.contact_phone),
    delivery_address_line: txt(order.delivery_address_line),
    district: txt(order.district),
    city_town: txt(order.city_town),
    collection_location: txt(order.collection_location),
    items: items.map((i) => ({
      item_code: String(i.item_code),
      item_name: String(i.item_name),
      qty: num(i.qty),
      rate: num(i.rate),
      amount: num(i.amount),
    })),
    payment: payment
      ? {
          status: txt(payment.status),
          order_tracking_id: txt(payment.order_tracking_id),
          payment_method: txt(payment.payment_method),
          pesapal_reference: txt(payment.pesapal_confirmation_code),
        }
      : null,
  };
}

export async function getMyTransactions(sub: string): Promise<Transaction[]> {
  const rows = await query<Row>(
    `SELECT * FROM transactions WHERE customer = $1 ORDER BY created_at DESC`,
    [sub],
  );
  return rows.map(mapTransaction);
}

export async function getMyReceipts(sub: string): Promise<Receipt[]> {
  const rows = await query<Row>(
    `SELECT * FROM receipts WHERE customer = $1 ORDER BY created_at DESC`,
    [sub],
  );
  return rows.map(mapReceipt);
}

export async function getPaymentStatus(
  sub: string,
  orderName: string,
): Promise<{ payment_status: string; transaction_status?: string }> {
  const order = await queryOne<Row>(
    "SELECT payment_status FROM orders WHERE name = $1 AND customer = $2",
    [orderName, sub],
  );
  const txn = await queryOne<Row>(
    "SELECT status FROM transactions WHERE sales_order = $1 ORDER BY created_at DESC LIMIT 1",
    [orderName],
  );
  return {
    payment_status: order ? String(order.payment_status) : "Pending",
    transaction_status: txn ? String(txn.status) : undefined,
  };
}

// ---------------------------------------------------------------------------
// Checkout
// ---------------------------------------------------------------------------

export async function checkout(sub: string, input: CheckoutInput): Promise<CheckoutResult> {
  const codes = input.cart.map((i) => i.item_code);
  if (codes.length === 0) {
    throw new Error("Cart is empty");
  }

  const [products, config] = await Promise.all([
    query<Row>("SELECT * FROM products WHERE item_code = ANY($1::text[])", [codes]),
    getCheckoutConfig(),
  ]);
  const byCode = new Map(products.map((p) => [String(p.item_code), p]));

  const items = input.cart.map((line) => {
    const p = byCode.get(line.item_code);
    if (!p) throw new Error(`Product not found: ${line.item_code}`);
    const rate = num(p.price_rate);
    const qty = line.qty;
    const available = num(p.stock_qty) - num(p.reserved_qty);
    if (qty > available) {
      throw new Error(`Insufficient stock for ${String(p.name)}`);
    }
    return { code: line.item_code, name: String(p.name), qty, rate, amount: rate * qty };
  });

  // Totals are computed server-side only — never trust client-submitted prices.
  const subtotal = items.reduce((sum, i) => sum + i.amount, 0);
  const vatRate = config.vat_rate;
  const vatAmount = Math.round(subtotal * vatRate) / 100;
  const charges = input.fulfilment_method === "Delivery" ? config.delivery_fee : 0;
  const grandTotal = Math.round((subtotal + vatAmount + charges) * 100) / 100;

  return withTransaction(async (client) => {
    const orderSeq = await client.query<{ n: string }>("SELECT nextval('order_seq') AS n");
    const txnSeq = await client.query<{ n: string }>("SELECT nextval('transaction_seq') AS n");
    const orderName = `SO-${String(orderSeq.rows[0].n).padStart(5, "0")}`;
    const txnName = `PT-${String(txnSeq.rows[0].n).padStart(5, "0")}`;

    await client.query(
      `INSERT INTO orders
         (name, customer, transaction_date, delivery_date, subtotal, vat_rate, vat_amount,
          charges, grand_total, currency, status, payment_status, payment_method,
          fulfilment_method, fulfilment_status, contact_phone, delivery_address_line,
          district, city_town, delivery_instructions, collection_location,
          collection_instructions)
       VALUES
         ($1, $2, CURRENT_DATE, NULL, $3, $4, $5, $6, $7, 'UGX', 'Draft', 'Pending', $8,
          $9, 'Awaiting payment', $10, $11, $12, $13, $14, $15, $16)`,
      [
        orderName,
        sub,
        subtotal,
        vatRate,
        vatAmount,
        charges,
        grandTotal,
        input.payment_method,
        input.fulfilment_method,
        input.contact_phone,
        input.delivery_address_line ?? null,
        input.district ?? null,
        input.city_town ?? null,
        input.delivery_instructions ?? null,
        input.collection_location ?? null,
        input.collection_instructions ?? null,
      ],
    );

    for (const it of items) {
      await client.query(
        "INSERT INTO order_items (order_name, item_code, item_name, qty, rate, amount) VALUES ($1, $2, $3, $4, $5, $6)",
        [orderName, it.code, it.name, it.qty, it.rate, it.amount],
      );
      await client.query("UPDATE products SET reserved_qty = reserved_qty + $1 WHERE item_code = $2", [
        it.qty,
        it.code,
      ]);
    }

    await client.query(
      `INSERT INTO transactions
         (name, merchant_reference, sales_order, customer, amount, currency, status, payment_method, order_tracking_id)
       VALUES ($1, $2, $3, $4, $5, 'UGX', 'Pending', $6, $7)`,
      [txnName, orderName, orderName, sub, grandTotal, input.payment_method, `track-${orderName}`],
    );

    return {
      sales_order: orderName,
      subtotal,
      vat_rate: vatRate,
      vat_amount: vatAmount,
      charges,
      grand_total: grandTotal,
      currency: "UGX",
      payment_method: input.payment_method,
      order_tracking_id: `track-${orderName}`,
      redirect_url: `/checkout/success?reference=${orderName}`,
      payment_transaction: txnName,
    };
  });
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export async function getAnalytics(params: { fromDate?: string; toDate?: string } = {}) {
  const [revenue, customers, products, orders, payments, lowStock, recentOrders, recentTxns] =
    await Promise.all([
      queryOne<{ revenue: number }>(
        `SELECT COALESCE(sum(grand_total), 0)::numeric AS revenue FROM orders WHERE payment_status = 'Successful'`,
      ),
      queryOne<{ count: number }>(`SELECT count(*)::int AS count FROM customers`),
      queryOne<{ count: number }>(`SELECT count(*)::int AS count FROM products WHERE is_active = TRUE`),
      queryOne<{ count: number }>(`SELECT count(*)::int AS count FROM orders`),
      query<Row>(`SELECT status, count(*)::int AS c FROM transactions GROUP BY status`),
      query<Row>(
        `SELECT item_code, name AS item_name, (stock_qty - reserved_qty) AS actual_qty, reorder_level
           FROM products WHERE (stock_qty - reserved_qty) < reorder_level ORDER BY name`,
      ),
      query<Row>(`SELECT * FROM orders ORDER BY created_at DESC LIMIT 10`),
      query<Row>(`SELECT * FROM transactions ORDER BY created_at DESC LIMIT 10`),
    ]);

  const paymentCounts: Record<string, number> = {};
  for (const p of payments) paymentCounts[String(p.status)] = num(p.c);

  return {
    revenue: revenue?.revenue ?? 0,
    total_customers: customers?.count ?? 0,
    total_products: products?.count ?? 0,
    total_orders: orders?.count ?? 0,
    payments: {
      successful: paymentCounts["Successful"] ?? 0,
      pending: (paymentCounts["Pending"] ?? 0) + (paymentCounts["Processing"] ?? 0),
      failed: (paymentCounts["Failed"] ?? 0) + (paymentCounts["Cancelled"] ?? 0),
    },
    low_stock: lowStock.map((r) => ({
      item_code: String(r.item_code),
      item_name: String(r.item_name),
      actual_qty: num(r.actual_qty),
      reorder_level: num(r.reorder_level),
    })),
    recent_orders: recentOrders.map(mapOrderSummary),
    recent_transactions: recentTxns.map(mapTransaction),
  };
}

export async function adminGetProducts(): Promise<Product[]> {
  const rows = await query<Row>("SELECT * FROM products ORDER BY name");
  return rows.map(mapProduct);
}

export async function adminGetProduct(itemCode: string): Promise<Product | null> {
  const row = await queryOne<Row>("SELECT * FROM products WHERE item_code = $1", [itemCode]);
  return row ? mapProduct(row) : null;
}

export async function adminGetOrders(): Promise<OrderSummary[]> {
  const rows = await query<Row>("SELECT * FROM orders ORDER BY created_at DESC");
  return rows.map(mapOrderSummary);
}

export async function adminGetOrder(orderName: string): Promise<OrderDetail | null> {
  const order = await queryOne<Row>("SELECT * FROM orders WHERE name = $1", [orderName]);
  if (!order) return null;

  const items = await query<Row>(
    "SELECT * FROM order_items WHERE order_name = $1 ORDER BY id",
    [orderName],
  );
  const payment = await queryOne<Row>(
    "SELECT * FROM transactions WHERE sales_order = $1 ORDER BY created_at DESC LIMIT 1",
    [orderName],
  );

  return {
    ...mapOrderSummary(order),
    contact_phone: txt(order.contact_phone),
    delivery_address_line: txt(order.delivery_address_line),
    district: txt(order.district),
    city_town: txt(order.city_town),
    collection_location: txt(order.collection_location),
    items: items.map((i) => ({
      item_code: String(i.item_code),
      item_name: String(i.item_name),
      qty: num(i.qty),
      rate: num(i.rate),
      amount: num(i.amount),
    })),
    payment: payment
      ? {
          status: txt(payment.status),
          order_tracking_id: txt(payment.order_tracking_id),
          payment_method: txt(payment.payment_method),
          pesapal_reference: txt(payment.pesapal_confirmation_code),
        }
      : null,
  };
}

export async function adminGetTransactions(): Promise<Transaction[]> {
  const rows = await query<Row>("SELECT * FROM transactions ORDER BY created_at DESC");
  return rows.map(mapTransaction);
}

export async function adminGetCustomers(): Promise<(CustomerProfile & { name: string; order_count: number })[]> {
  const rows = await query<Row>(
    `SELECT c.*, (SELECT count(*)::int FROM orders o WHERE o.customer = c.id) AS order_count
       FROM customers c ORDER BY c.customer_name`,
  );
  return rows.map((r) => ({ ...mapProfile(r), name: String(r.customer), order_count: num(r.order_count) }));
}

export async function adminGetPaymentSettings(): Promise<PaymentDestination & { pesapal_mode?: string }> {
  const dest = await queryOne<Row>("SELECT value FROM settings WHERE key = 'payment_destination'");
  const mode = await queryOne<Row>("SELECT value FROM settings WHERE key = 'pesapal_mode'");
  return {
    ...((dest?.value as PaymentDestination) ?? {}),
    pesapal_mode: typeof mode?.value === "string" ? mode.value : undefined,
  };
}

export async function adminUpdatePaymentSettings(data: PaymentDestination) {
  await query(
    `INSERT INTO settings (key, value, updated_at) VALUES ('payment_destination', $1::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [JSON.stringify(data)],
  );
  return data;
}

// ---------------------------------------------------------------------------
// Admin — product management
// ---------------------------------------------------------------------------

function normalizeItemCode(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, "-");
}

export async function adminCreateProduct(input: ProductInput): Promise<Product> {
  const code = normalizeItemCode(input.item_code);
  if (!code) throw new Error("Item code is required");
  if (!input.name.trim()) throw new Error("Name is required");
  if (!(input.price_rate >= 0)) throw new Error("Price must be zero or more");

  await query(
    `INSERT INTO products
       (item_code, name, item_group, description, route, price_rate, currency, price_list,
        stock_qty, reserved_qty, reorder_level, warehouse, stock_uom, is_stock_item, is_active, images)
     VALUES
       ($1, $2, $3, $4, $5, $6, 'UGX', 'Standard Selling', $7, 0, $8, $9, $10, $11, $12, '[]'::jsonb)`,
    [
      code,
      input.name.trim(),
      input.item_group.trim() || "General",
      input.description ?? null,
      `/products/${code}`,
      input.price_rate,
      input.stock_qty ?? 0,
      input.reorder_level ?? 0,
      input.warehouse ?? "Stores - DC",
      input.stock_uom ?? "Nos",
      input.is_stock_item ?? true,
      input.is_active ?? true,
    ],
  );

  const row = await queryOne<Row>("SELECT * FROM products WHERE item_code = $1", [code]);
  if (!row) throw new Error("Failed to create product");
  return mapProduct(row);
}

export async function adminUpdateProduct(itemCode: string, input: ProductInput): Promise<Product> {
  if (!input.name.trim()) throw new Error("Name is required");
  if (!(input.price_rate >= 0)) throw new Error("Price must be zero or more");

  const row = await queryOne<Row>(
    `UPDATE products
        SET name = $2, item_group = $3, description = $4, price_rate = $5,
            stock_qty = $6, reorder_level = $7, warehouse = $8, stock_uom = $9,
            is_active = $10, is_stock_item = $11, updated_at = now()
      WHERE item_code = $1
      RETURNING *`,
    [
      itemCode,
      input.name.trim(),
      input.item_group.trim() || "General",
      input.description ?? null,
      input.price_rate,
      input.stock_qty ?? 0,
      input.reorder_level ?? 0,
      input.warehouse ?? "Stores - DC",
      input.stock_uom ?? "Nos",
      input.is_active ?? true,
      input.is_stock_item ?? true,
    ],
  );
  if (!row) throw new Error("Product not found");
  return mapProduct(row);
}

export async function adminDeleteProduct(itemCode: string): Promise<void> {
  await query("DELETE FROM products WHERE item_code = $1", [itemCode]);
}

// ---------------------------------------------------------------------------
// Admin — payment recording + receipts
// ---------------------------------------------------------------------------

export async function adminRecordPayment(orderName: string): Promise<Receipt> {
  return withTransaction(async (client) => {
    const order = await client.query<Row>("SELECT * FROM orders WHERE name = $1 FOR UPDATE", [orderName]);
    if (!order.rows[0]) throw new Error("Order not found");

    const txn = await client.query<Row>(
      `SELECT * FROM transactions WHERE sales_order = $1 ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
      [orderName],
    );

    if (order.rows[0].payment_status === "Successful") {
      // Idempotent: return the existing receipt if already recorded.
      const existing = await client.query<Row>("SELECT * FROM receipts WHERE sales_order = $1", [orderName]);
      if (existing.rows[0]) {
        return mapReceipt(existing.rows[0]);
      }
    }

    const seq = await client.query<{ n: string }>("SELECT nextval('receipt_seq') AS n");
    const year = new Date().getFullYear();
    const receiptName = `RCP-${year}-${String(seq.rows[0].n).padStart(5, "0")}`;

    await client.query(
      `UPDATE orders SET payment_status = 'Successful', status = 'Completed' WHERE name = $1`,
      [orderName],
    );

    if (txn.rows[0]) {
      await client.query(
        `UPDATE transactions SET status = 'Successful', pesapal_confirmation_code = COALESCE(pesapal_confirmation_code, $2)
          WHERE name = $1`,
        [txn.rows[0].name as string, `CONF-${orderName}`],
      );
    }

    await client.query(
      `INSERT INTO receipts
         (name, sales_order, customer, amount, currency, payment_method, pesapal_reference, payment_date)
       VALUES ($1, $2, $3, $4, 'UGX', $5, $6, now())`,
      [
        receiptName,
        orderName,
        order.rows[0].customer as string,
        order.rows[0].grand_total as number,
        (order.rows[0].payment_method as string) ?? (txn.rows[0]?.payment_method as string) ?? "Bank",
        `CONF-${orderName}`,
      ],
    );

    const row = await client.query<Row>("SELECT * FROM receipts WHERE name = $1", [receiptName]);
    return mapReceipt(row.rows[0]);
  });
}

export interface ReceiptPdfData {
  receipt: Receipt;
  order: OrderDetail;
  customer: CustomerProfile;
}

export async function getReceiptForPdf(name: string): Promise<ReceiptPdfData | null> {
  const receipt = await queryOne<Row>("SELECT * FROM receipts WHERE name = $1", [name]);
  if (!receipt) return null;

  const order = await queryOne<Row>("SELECT * FROM orders WHERE name = $1", [receipt.sales_order]);
  const customer = await queryOne<Row>("SELECT * FROM customers WHERE id = $1", [receipt.customer]);
  const items = order
    ? await query<Row>("SELECT * FROM order_items WHERE order_name = $1 ORDER BY id", [order.name])
    : [];

  const orderDetail: OrderDetail = order
    ? {
        ...mapOrderSummary(order),
        contact_phone: txt(order.contact_phone),
        delivery_address_line: txt(order.delivery_address_line),
        district: txt(order.district),
        city_town: txt(order.city_town),
        collection_location: txt(order.collection_location),
        items: items.map((i) => ({
          item_code: String(i.item_code),
          item_name: String(i.item_name),
          qty: num(i.qty),
          rate: num(i.rate),
          amount: num(i.amount),
        })),
      }
    : {
        name: String(receipt.sales_order ?? ""),
        grand_total: num(receipt.amount),
        currency: "UGX",
        items: [],
      };

  return {
    receipt: mapReceipt(receipt),
    order: orderDetail,
    customer: customer
      ? mapProfile(customer)
      : { customer: String(receipt.customer ?? ""), customer_name: "Customer" },
  };
}
