export type PaymentStatus =
  | "Pending"
  | "Processing"
  | "Successful"
  | "Failed"
  | "Cancelled"
  | "Expired";

export type FulfilmentMethod = "Delivery" | "Collection";

export type PaymentMethod = "Mobile Money" | "Bank";

export interface Price {
  rate: number | null;
  currency: string;
  price_list?: string;
}

export interface StockInfo {
  actual_qty: number;
  projected_qty: number;
  reserved_qty: number;
  available_qty: number;
  warehouse: string;
}

export interface Product {
  item_code: string;
  name: string;
  item_group: string;
  description?: string | null;
  image?: string | null;
  thumbnail?: string | null;
  route?: string | null;
  price: Price;
  stock?: StockInfo | null;
  stock_uom?: string;
  is_stock_item?: boolean;
  reorder_level?: number;
  images?: string[];
}

export interface ProductInput {
  item_code: string;
  name: string;
  item_group: string;
  description?: string;
  price_rate: number;
  stock_qty?: number;
  reorder_level?: number;
  warehouse?: string;
  stock_uom?: string;
  is_active?: boolean;
  is_stock_item?: boolean;
}

export interface Category {
  name: string;
  parent_item_group?: string;
  image?: string | null;
  product_count: number;
}

export interface CartItem {
  item_code: string;
  name: string;
  qty: number;
  rate: number;
  currency: string;
  image?: string | null;
}

export interface OrderItem {
  item_code: string;
  item_name: string;
  qty: number;
  rate: number;
  amount: number;
}

export interface OrderSummary {
  name: string;
  transaction_date?: string;
  delivery_date?: string;
  subtotal?: number;
  vat_rate?: number;
  vat_amount?: number;
  charges?: number;
  grand_total: number;
  currency: string;
  status?: string;
  payment_status?: string;
  payment_method?: string;
  fulfilment_method?: string;
  fulfilment_status?: string;
  creation?: string;
}

export interface OrderDetail extends OrderSummary {
  contact_phone?: string;
  delivery_address_line?: string;
  district?: string;
  city_town?: string;
  collection_location?: string;
  items: OrderItem[];
  payment?: {
    status?: string;
    order_tracking_id?: string;
    payment_method?: string;
    pesapal_reference?: string;
  } | null;
}

export interface Transaction {
  name: string;
  merchant_reference?: string;
  sales_order?: string;
  amount: number;
  currency: string;
  status: string;
  payment_method?: string;
  pesapal_confirmation_code?: string;
  order_tracking_id?: string;
  creation?: string;
}

export interface Receipt {
  name: string;
  sales_order?: string;
  customer?: string;
  amount: number;
  currency: string;
  payment_method?: string;
  pesapal_reference?: string;
  payment_date?: string;
  pdf_file?: string | null;
}

export interface CustomerProfile {
  customer: string;
  customer_name: string;
  customer_group?: string;
  mobile_no?: string;
  email?: string;
  address?: {
    address_line1?: string;
    city?: string;
    district?: string;
    country?: string;
    phone?: string;
  } | null;
}

export interface CheckoutInput {
  cart: { item_code: string; qty: number }[];
  fulfilment_method: FulfilmentMethod;
  payment_method: PaymentMethod;
  contact_phone?: string;
  delivery_address_line?: string;
  district?: string;
  city_town?: string;
  delivery_instructions?: string;
  collection_location?: string;
  collection_instructions?: string;
}

export interface CheckoutResult {
  sales_order: string;
  subtotal: number;
  vat_rate: number;
  vat_amount: number;
  charges: number;
  grand_total: number;
  currency: string;
  payment_method: PaymentMethod;
  order_tracking_id?: string;
  redirect_url?: string;
  payment_transaction?: string;
}

export interface CheckoutConfig {
  vat_rate: number;
  delivery_fee: number;
}

export interface PaymentDestination {
  bank_name?: string;
  bank_account_holder?: string;
  bank_account_number?: string;
  mobile_money_provider?: string;
  mobile_money_account_name?: string;
  mobile_money_phone?: string;
  payment_destination_notes?: string;
}
