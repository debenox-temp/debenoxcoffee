import type {
  Category,
  CustomerProfile,
  OrderDetail,
  OrderSummary,
  Product,
  Receipt,
  Transaction,
} from "@/lib/types";

/**
 * Seeded demo data for the Debenox Coffee storefront.
 *
 * Used only when the app runs without an ERPNext backend (preview / local
 * development). Mirrors the records produced by `custom_ecommerce.seed`.
 */

export const DEMO_BRAND = {
  name: "Debenox Coffee",
  tagline: "Premium Ugandan coffee & produce, delivered.",
  email: "sales@debenoxcoffee.com",
  phone: "+256 700 000 000",
};

const WAREHOUSE = "Stores - DC";

export const DEMO_PRODUCTS: Product[] = [
  {
    item_code: "GREEN-COFFEE-BEANS",
    name: "Green Coffee Beans",
    item_group: "Coffee",
    description:
      "Premium Ugandan green coffee beans, freshly harvested and graded. Sold per kilogram. Ideal for roasters and home roasting enthusiasts.",
    image: null,
    thumbnail: null,
    route: "/products/GREEN-COFFEE-BEANS",
    price: { rate: 15000, currency: "UGX", price_list: "Standard Selling" },
    stock: { actual_qty: 240, projected_qty: 240, reserved_qty: 0, available_qty: 240, warehouse: WAREHOUSE },
    stock_uom: "Kg",
    is_stock_item: true,
    images: [],
  },
  {
    item_code: "PLANTAIN",
    name: "Plantain",
    item_group: "Produce",
    description:
      "Fresh, sweet plantain sold per bunch. Sourced directly from Ugandan farmers and delivered at peak ripeness.",
    image: null,
    thumbnail: null,
    route: "/products/PLANTAIN",
    price: { rate: 5000, currency: "UGX", price_list: "Standard Selling" },
    stock: { actual_qty: 180, projected_qty: 180, reserved_qty: 0, available_qty: 180, warehouse: WAREHOUSE },
    stock_uom: "Nos",
    is_stock_item: true,
    images: [],
  },
];

export const DEMO_CATEGORIES: Category[] = [
  { name: "Coffee", product_count: 1 },
  { name: "Produce", product_count: 1 },
];

export const DEMO_CUSTOMERS = {
  customer: {
    customer: "CUST-DEMO-001",
    customer_name: "Amina Namuli",
    customer_group: "Individual",
    mobile_no: "+256 712 345 678",
    email: "amina@example.com",
    address: {
      address_line1: "12 Kampala Road",
      city: "Kampala",
      district: "Kampala",
      country: "Uganda",
      phone: "+256 712 345 678",
    },
  } as CustomerProfile,
  admin: {
    customer: "CUST-ADMIN",
    customer_name: "Debenox Coffee Admin",
    customer_group: "Individual",
    mobile_no: "+256 700 000 000",
    email: "admin@debenoxcoffee.com",
    address: null,
  } as CustomerProfile,
};

export const DEMO_ORDERS: OrderSummary[] = [
  {
    name: "SO-00001",
    transaction_date: "2025-01-01",
    delivery_date: "2025-01-02",
    grand_total: 20000,
    currency: "UGX",
    status: "Completed",
    payment_status: "Successful",
    fulfilment_method: "Delivery",
    fulfilment_status: "Delivered",
    creation: "2025-01-01T08:00:00Z",
  },
  {
    name: "SO-00002",
    transaction_date: "2025-01-01",
    delivery_date: "2025-01-03",
    grand_total: 5000,
    currency: "UGX",
    status: "Completed",
    payment_status: "Successful",
    fulfilment_method: "Collection",
    fulfilment_status: "Collected",
    creation: "2025-01-01T09:30:00Z",
  },
];

export function demoOrderDetail(name: string): OrderDetail {
  const base = DEMO_ORDERS.find((o) => o.name === name) ?? DEMO_ORDERS[0];
  const items =
    name === "SO-00002"
      ? [
          {
            item_code: "PLANTAIN",
            item_name: "Plantain",
            qty: 1,
            rate: 5000,
            amount: 5000,
          },
        ]
      : [
          {
            item_code: "GREEN-COFFEE-BEANS",
            item_name: "Green Coffee Beans",
            qty: 1,
            rate: 15000,
            amount: 15000,
          },
          {
            item_code: "PLANTAIN",
            item_name: "Plantain",
            qty: 1,
            rate: 5000,
            amount: 5000,
          },
        ];
  return {
    ...base,
    contact_phone: "+256 712 345 678",
    delivery_address_line: "12 Kampala Road",
    district: "Kampala",
    city_town: "Kampala",
    items,
    payment: {
      status: "Successful",
      order_tracking_id: `track-${name}`,
      payment_method: "MTN Mobile Money",
      pesapal_reference: `CONF-${name}`,
    },
  };
}

export const DEMO_TRANSACTIONS: Transaction[] = [
  {
    name: "PT-00001",
    merchant_reference: "SO-00001",
    sales_order: "SO-00001",
    amount: 20000,
    currency: "UGX",
    status: "Successful",
    payment_method: "MTN Mobile Money",
    pesapal_confirmation_code: "CONF-SO-00001",
    order_tracking_id: "track-SO-00001",
    creation: "2025-01-01T08:05:00Z",
  },
  {
    name: "PT-00002",
    merchant_reference: "SO-00002",
    sales_order: "SO-00002",
    amount: 5000,
    currency: "UGX",
    status: "Successful",
    payment_method: "Airtel Money",
    pesapal_confirmation_code: "CONF-SO-00002",
    order_tracking_id: "track-SO-00002",
    creation: "2025-01-01T09:35:00Z",
  },
];

export const DEMO_RECEIPTS: Receipt[] = [
  {
    name: "RCP-2025-00001",
    sales_order: "SO-00001",
    amount: 20000,
    currency: "UGX",
    payment_method: "MTN Mobile Money",
    pesapal_reference: "CONF-SO-00001",
    payment_date: "2025-01-01T08:06:00Z",
    pdf_file: null,
  },
  {
    name: "RCP-2025-00002",
    sales_order: "SO-00002",
    amount: 5000,
    currency: "UGX",
    payment_method: "Airtel Money",
    pesapal_reference: "CONF-SO-00002",
    payment_date: "2025-01-01T09:36:00Z",
    pdf_file: null,
  },
];
