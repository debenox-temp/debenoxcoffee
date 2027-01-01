import { erpnextCall } from "@/lib/erpnext/client";
import { isDemoMode } from "@/lib/env";
import type {
  Category,
  CheckoutInput,
  CheckoutResult,
  CustomerProfile,
  OrderDetail,
  OrderSummary,
  PaymentDestination,
  Product,
  Receipt,
  Transaction,
} from "@/lib/types";
import {
  DEMO_CATEGORIES,
  DEMO_CUSTOMERS,
  DEMO_ORDERS,
  DEMO_PRODUCTS,
  DEMO_RECEIPTS,
  DEMO_TRANSACTIONS,
  demoOrderDetail,
} from "@/lib/demo-data";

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
  if (isDemoMode()) {
    let items = DEMO_PRODUCTS;
    if (params.category) items = items.filter((p) => p.item_group === params.category);
    if (params.search) {
      const q = params.search.toLowerCase();
      items = items.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.item_code.toLowerCase().includes(q) ||
          (p.description ?? "").toLowerCase().includes(q),
      );
    }
    return { data: items, total: items.length };
  }

  const res = await erpnextCall<{ data: Product[]; total: number }>("custom_ecommerce.api.get_products", {
    params: {
      search: params.search,
      item_group: params.category,
      start: params.start,
      page_length: params.pageLength,
    },
  });
  return { data: res.data ?? [], total: res.total ?? (res.data?.length ?? 0) };
}

export async function getProduct(itemCode: string): Promise<Product | null> {
  if (isDemoMode()) {
    return DEMO_PRODUCTS.find((p) => p.item_code === itemCode) ?? null;
  }
  return erpnextCall<Product>("custom_ecommerce.api.get_product", {
    params: { item_code: itemCode },
  });
}

export async function getCategories(): Promise<Category[]> {
  if (isDemoMode()) return DEMO_CATEGORIES;
  const res = await erpnextCall<{ data: Category[] }>("custom_ecommerce.api.get_categories");
  return res.data ?? [];
}

export async function searchProducts(query: string): Promise<Product[]> {
  if (isDemoMode()) {
    const q = query.toLowerCase();
    return DEMO_PRODUCTS.filter(
      (p) => p.name.toLowerCase().includes(q) || p.item_code.toLowerCase().includes(q),
    );
  }
  const res = await erpnextCall<{ data: Product[] }>("custom_ecommerce.api.search_products", {
    params: { query },
  });
  return res.data ?? [];
}

export async function getPaymentDestination(): Promise<PaymentDestination> {
  if (isDemoMode()) {
    return {
      bank_name: "Stanbic Bank Uganda",
      bank_account_holder: "Debenox Coffee Ltd",
      bank_account_number: "9030001234567",
      mobile_money_provider: "MTN Mobile Money",
      mobile_money_account_name: "Debenox Coffee",
      mobile_money_phone: "+256 700 000 000",
      payment_destination_notes:
        "Manual payment details are provided for reference. Online payments are settled via Pesapal.",
    };
  }
  return erpnextCall<PaymentDestination>("custom_ecommerce.api.get_payment_destination");
}

// ---------------------------------------------------------------------------
// Customer (authenticated)
// ---------------------------------------------------------------------------

export async function getCustomerProfile(sub: string): Promise<CustomerProfile> {
  if (isDemoMode()) {
    return sub.includes("admin") ? DEMO_CUSTOMERS.admin : DEMO_CUSTOMERS.customer;
  }
  return erpnextCall<CustomerProfile>("custom_ecommerce.api.get_my_profile", {
    params: { keycloak_sub: sub },
  });
}

export async function updateCustomerProfile(
  sub: string,
  data: Partial<CustomerProfile> & { mobile_no?: string },
): Promise<CustomerProfile> {
  if (isDemoMode()) {
    return { ...DEMO_CUSTOMERS.customer, ...data };
  }
  return erpnextCall<CustomerProfile>("custom_ecommerce.api.update_my_profile", {
    body: { keycloak_sub: sub, ...data },
  });
}

export async function getMyOrders(sub: string): Promise<OrderSummary[]> {
  if (isDemoMode()) return DEMO_ORDERS;
  const res = await erpnextCall<{ data: OrderSummary[] }>("custom_ecommerce.api.get_my_orders", {
    params: { keycloak_sub: sub },
  });
  return res.data ?? [];
}

export async function getMyOrder(sub: string, orderName: string): Promise<OrderDetail | null> {
  if (isDemoMode()) return demoOrderDetail(orderName);
  return erpnextCall<OrderDetail>("custom_ecommerce.api.get_my_order", {
    params: { keycloak_sub: sub, order_name: orderName },
  });
}

export async function getMyTransactions(sub: string): Promise<Transaction[]> {
  if (isDemoMode()) return DEMO_TRANSACTIONS;
  const res = await erpnextCall<{ data: Transaction[] }>("custom_ecommerce.api.get_my_transactions", {
    params: { keycloak_sub: sub },
  });
  return res.data ?? [];
}

export async function getMyReceipts(sub: string): Promise<Receipt[]> {
  if (isDemoMode()) return DEMO_RECEIPTS;
  const res = await erpnextCall<{ data: Receipt[] }>("custom_ecommerce.api.get_my_receipts", {
    params: { keycloak_sub: sub },
  });
  return res.data ?? [];
}

export async function getPaymentStatus(
  sub: string,
  orderName: string,
): Promise<{ payment_status: string; transaction_status?: string }> {
  if (isDemoMode()) {
    return { payment_status: "Successful", transaction_status: "Successful" };
  }
  return erpnextCall<{ payment_status: string; transaction_status?: string }>(
    "custom_ecommerce.api.get_payment_status",
    { params: { keycloak_sub: sub, order_name: orderName } },
  );
}

// ---------------------------------------------------------------------------
// Checkout
// ---------------------------------------------------------------------------

export async function checkout(sub: string, input: CheckoutInput): Promise<CheckoutResult> {
  if (isDemoMode()) {
    const total = input.cart.reduce((sum, item) => {
      const product = DEMO_PRODUCTS.find((p) => p.item_code === item.item_code);
      return sum + (product?.price.rate ?? 0) * item.qty;
    }, 0);
    const orderName = `SO-DEMO-${Date.now()}`;
    return {
      sales_order: orderName,
      grand_total: total,
      currency: "UGX",
      order_tracking_id: `track-${orderName}`,
      redirect_url: `/checkout/success?reference=${orderName}`,
      payment_transaction: `PT-${orderName}`,
    };
  }

  return erpnextCall<CheckoutResult>("custom_ecommerce.api.checkout", {
    body: { keycloak_sub: sub, ...input },
  });
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export async function getAnalytics(params: { fromDate?: string; toDate?: string } = {}) {
  if (isDemoMode()) {
    return {
      revenue: 25000,
      total_customers: 128,
      total_products: 2,
      total_orders: 64,
      payments: { successful: 58, pending: 3, failed: 3 },
      low_stock: [{ item_code: "PLANTAIN", item_name: "Plantain", actual_qty: 12, reorder_level: 20 }],
      recent_orders: DEMO_ORDERS,
      recent_transactions: DEMO_TRANSACTIONS,
    };
  }
  return erpnextCall("custom_ecommerce.api.admin_get_analytics", {
    admin: true,
    params,
  });
}

export async function adminGetProducts(): Promise<Product[]> {
  if (isDemoMode()) return DEMO_PRODUCTS;
  const res = await erpnextCall<{ data: Product[] }>("custom_ecommerce.api.admin_get_products", {
    admin: true,
  });
  return res.data ?? [];
}

export async function adminGetOrders(): Promise<OrderSummary[]> {
  if (isDemoMode()) return DEMO_ORDERS;
  const res = await erpnextCall<{ data: OrderSummary[] }>("custom_ecommerce.api.admin_get_orders", {
    admin: true,
  });
  return res.data ?? [];
}

export async function adminGetOrder(orderName: string): Promise<OrderDetail | null> {
  if (isDemoMode()) return demoOrderDetail(orderName);
  return erpnextCall<OrderDetail>("custom_ecommerce.api.admin_get_order", {
    admin: true,
    params: { order_name: orderName },
  });
}

export async function adminGetTransactions(): Promise<Transaction[]> {
  if (isDemoMode()) return DEMO_TRANSACTIONS;
  const res = await erpnextCall<{ data: Transaction[] }>(
    "custom_ecommerce.api.admin_get_transactions",
    { admin: true },
  );
  return res.data ?? [];
}

export async function adminGetCustomers(): Promise<(CustomerProfile & { name: string; order_count: number })[]> {
  if (isDemoMode()) {
    return [
      { name: DEMO_CUSTOMERS.customer.customer, ...DEMO_CUSTOMERS.customer, order_count: 2 },
      { name: DEMO_CUSTOMERS.admin.customer, ...DEMO_CUSTOMERS.admin, order_count: 0 },
    ];
  }
  const res = await erpnextCall<{ data: (CustomerProfile & { name: string; order_count: number })[] }>(
    "custom_ecommerce.api.admin_get_customers",
    { admin: true },
  );
  return res.data ?? [];
}

export async function adminGetPaymentSettings(): Promise<PaymentDestination & { pesapal_mode?: string }> {
  if (isDemoMode()) return { ...(await getPaymentDestination()), pesapal_mode: "Sandbox" };
  return erpnextCall("custom_ecommerce.api.admin_get_payment_settings", { admin: true });
}

export async function adminUpdatePaymentSettings(data: PaymentDestination) {
  if (isDemoMode()) return { ...data };
  return erpnextCall("custom_ecommerce.api.admin_update_payment_settings", {
    admin: true,
    body: data,
  });
}
