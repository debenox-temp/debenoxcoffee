"""Administrator dashboard endpoints.

All methods require the ERPNext ``System Manager`` role on the calling
integration account. The Next.js server additionally verifies the caller's
``administrator`` role before forwarding these calls.
"""
from __future__ import annotations

import frappe

from custom_ecommerce import audit, fulfilment, payments
from custom_ecommerce.api.products import _default_price_list
from custom_ecommerce.constants import PAYMENT_STATUS
from custom_ecommerce.settings import get_ecommerce_settings
from custom_ecommerce.stock import get_default_warehouse, get_stock_details
from custom_ecommerce.utils import (
    bad_request,
    get_page_args,
    rate_limit,
    request_identifier,
    require_admin,
)

PAYMENT_TRANSACTION_DOCTYPE = "Payment Transaction"


@frappe.whitelist(allow_guest=False)
def admin_get_analytics(from_date: str | None = None, to_date: str | None = None) -> dict:
    require_admin()
    rate_limit(request_identifier(), limit=60)
    from_date = from_date or frappe.form_dict.get("from_date")
    to_date = to_date or frappe.form_dict.get("to_date")

    date_filters = _date_filters(from_date, to_date)

    revenue = frappe.db.sql(
        """
        SELECT COALESCE(SUM(grand_total), 0)
        FROM `tabSales Invoice`
        WHERE docstatus = 1 {date_clause}
        """.format(date_clause=_date_clause("posting_date", from_date, to_date)),
        as_list=True,
    )[0][0]

    total_customers = frappe.db.count("Customer")
    total_products = frappe.db.count("Item", {"disabled": 0})
    total_orders = frappe.db.count("Sales Order", {"ecommerce_order": 1, **date_filters})

    payment_counts = {"successful": 0, "pending": 0, "failed": 0}
    for status, key in [("Successful", "successful"), ("Pending", "pending"),
                        ("Processing", "pending"), ("Failed", "failed")]:
        payment_counts[key] += frappe.db.count(
            PAYMENT_TRANSACTION_DOCTYPE, {"status": status, **date_filters}
        )

    recent_orders = frappe.get_all(
        "Sales Order",
        filters={"ecommerce_order": 1},
        fields=["name", "customer", "grand_total", "currency", "payment_status",
                "fulfilment_status", "transaction_date", "creation"],
        order_by="creation desc",
        limit_page_length=10,
    )
    recent_transactions = frappe.get_all(
        PAYMENT_TRANSACTION_DOCTYPE,
        fields=["name", "customer", "sales_order", "amount", "currency", "status",
                "payment_method", "pesapal_confirmation_code", "creation"],
        order_by="creation desc",
        limit_page_length=10,
    )
    low_stock = _low_stock_items()

    return {
        "revenue": float(revenue),
        "total_customers": total_customers,
        "total_products": total_products,
        "total_orders": total_orders,
        "payments": payment_counts,
        "low_stock": low_stock,
        "recent_orders": recent_orders,
        "recent_transactions": recent_transactions,
    }


@frappe.whitelist(allow_guest=False)
def admin_get_customers() -> dict:
    require_admin()
    rate_limit(request_identifier(), limit=60)
    start, page_length = get_page_args()
    search = (frappe.form_dict.get("search") or "").strip()

    filters = {}
    if search:
        filters = {"customer_name": ("like", f"%{search}%")}
    customers = frappe.get_all(
        "Customer",
        filters=filters,
        fields=["name", "customer_name", "customer_group", "territory", "mobile_no",
                "creation", "identity_subject"],
        order_by="creation desc",
        start=start,
        limit_page_length=page_length,
    )
    for c in customers:
        c["email"] = _customer_email(c["name"])
        c["order_count"] = frappe.db.count("Sales Order",
                                           {"customer": c["name"], "ecommerce_order": 1})
    total = frappe.db.count("Customer", filters)
    return {"data": customers, "start": start, "page_length": page_length, "total": total}


@frappe.whitelist(allow_guest=False)
def admin_get_customer(customer: str | None = None) -> dict:
    require_admin()
    rate_limit(request_identifier(), limit=60)
    customer = customer or frappe.form_dict.get("customer")
    if not frappe.db.exists("Customer", customer):
        frappe.throw("Customer not found.", frappe.DoesNotExistError)
    doc = frappe.get_doc("Customer", customer)

    orders = frappe.get_all(
        "Sales Order",
        filters={"customer": customer, "ecommerce_order": 1},
        fields=["name", "grand_total", "currency", "payment_status", "status",
                "fulfilment_status", "transaction_date"],
        order_by="creation desc",
        limit_page_length=50,
    )
    transactions = frappe.get_all(
        PAYMENT_TRANSACTION_DOCTYPE,
        filters={"customer": customer},
        fields=["name", "sales_order", "amount", "currency", "status", "payment_method",
                "pesapal_confirmation_code", "creation"],
        order_by="creation desc",
        limit_page_length=50,
    )
    return {
        "customer": doc.name,
        "customer_name": doc.customer_name,
        "customer_group": doc.customer_group,
        "territory": doc.territory,
        "mobile_no": doc.mobile_no,
        "email": _customer_email(customer),
        "identity_subject": doc.get("identity_subject"),
        "creation": doc.creation,
        "orders": orders,
        "transactions": transactions,
    }


@frappe.whitelist(allow_guest=False)
def admin_get_products() -> dict:
    require_admin()
    rate_limit(request_identifier(), limit=60)
    start, page_length = get_page_args()
    search = (frappe.form_dict.get("search") or "").strip()
    filters = {}
    if search:
        filters = {"item_name": ("like", f"%{search}%")}
    items = frappe.get_all(
        "Item",
        filters=filters,
        fields=["name", "item_name", "item_group", "disabled", "is_stock_item",
                "standard_rate", "stock_uom", "image", "creation"],
        order_by="creation desc",
        start=start,
        limit_page_length=page_length,
    )
    codes = [i["name"] for i in items]
    prices = _admin_price_map(codes)
    stock = get_stock_details(codes, get_default_warehouse())
    for i in items:
        i["price"] = prices.get(i["name"])
        i["stock"] = stock.get(i["name"])
        i["published"] = frappe.db.get_value("Website Item", {"item_code": i["name"]}, "published") or 0
    total = frappe.db.count("Item", filters)
    return {"data": items, "start": start, "page_length": page_length, "total": total}


@frappe.whitelist(allow_guest=False)
def admin_create_product(**data) -> dict:
    require_admin()
    rate_limit(request_identifier(), limit=30)
    data = data or frappe.form_dict
    item_code = (data.get("item_code") or "").strip()
    if not item_code:
        bad_request("item_code is required.")
    if frappe.db.exists("Item", item_code):
        bad_request("Item already exists.")

    item = frappe.get_doc(
        {
            "doctype": "Item",
            "item_code": item_code,
            "item_name": data.get("item_name") or item_code,
            "item_group": data.get("item_group") or _default_item_group(),
            "stock_uom": data.get("stock_uom") or "Nos",
            "is_stock_item": int(data.get("is_stock_item", 1)),
            "standard_rate": float(data.get("standard_rate") or 0),
            "description": data.get("description") or "",
            "image": data.get("image") or "",
            "show_in_website": 1,
            "disabled": int(data.get("disabled", 0)),
        }
    )
    item.insert(ignore_permissions=True)

    if data.get("rate"):
        _set_price(item_code, float(data["rate"]), data.get("currency"))

    _ensure_website_item(item_code, published=int(data.get("published", 1)))
    audit.log("admin_product_created", "Item", item_code)
    return {"item_code": item_code}


@frappe.whitelist(allow_guest=False)
def admin_update_product(item_code: str | None = None, **data) -> dict:
    require_admin()
    rate_limit(request_identifier(), limit=30)
    data = data or frappe.form_dict
    item_code = item_code or data.get("item_code")
    if not frappe.db.exists("Item", item_code):
        frappe.throw("Item not found.", frappe.DoesNotExistError)

    item = frappe.get_doc("Item", item_code)
    for field in ("item_name", "item_group", "description", "image", "stock_uom"):
        if data.get(field) is not None:
            item.set(field, data[field])
    if data.get("disabled") is not None:
        item.disabled = int(data["disabled"])
    if data.get("standard_rate") is not None:
        item.standard_rate = float(data["standard_rate"])
    item.save(ignore_permissions=True)

    if data.get("rate") is not None:
        _set_price(item_code, float(data["rate"]), data.get("currency"))
    if data.get("published") is not None:
        _ensure_website_item(item_code, published=int(data["published"]))

    audit.log("admin_product_updated", "Item", item_code)
    return {"item_code": item_code}


@frappe.whitelist(allow_guest=False)
def admin_set_price(item_code: str | None = None, rate: float | None = None,
                    currency: str | None = None) -> dict:
    require_admin()
    rate_limit(request_identifier(), limit=30)
    item_code = item_code or frappe.form_dict.get("item_code")
    rate = rate or frappe.form_dict.get("rate")
    currency = currency or frappe.form_dict.get("currency")
    if not item_code or rate is None:
        bad_request("item_code and rate are required.")
    _set_price(item_code, float(rate), currency)
    audit.log("admin_price_updated", "Item", item_code, {"rate": rate, "currency": currency})
    return {"item_code": item_code}


@frappe.whitelist(allow_guest=False)
def admin_set_stock(item_code: str | None = None, qty: float | None = None,
                    warehouse: str | None = None) -> dict:
    require_admin()
    rate_limit(request_identifier(), limit=30)
    item_code = item_code or frappe.form_dict.get("item_code")
    qty = qty if qty is not None else frappe.form_dict.get("qty")
    warehouse = warehouse or frappe.form_dict.get("warehouse") or get_default_warehouse()
    if not item_code or qty is None:
        bad_request("item_code and qty are required.")

    sr = frappe.get_doc(
        {
            "doctype": "Stock Reconciliation",
            "company": frappe.defaults.get_user_default("Company"),
            "purpose": "Stock Reconciliation",
            "items": [{"item_code": item_code, "warehouse": warehouse, "qty": float(qty)}],
        }
    )
    sr.insert(ignore_permissions=True)
    sr.submit()
    audit.log("admin_stock_updated", "Item", item_code, {"qty": qty, "warehouse": warehouse})
    return {"item_code": item_code, "qty": float(qty)}


@frappe.whitelist(allow_guest=False)
def admin_get_orders() -> dict:
    require_admin()
    rate_limit(request_identifier(), limit=60)
    start, page_length = get_page_args()
    orders = frappe.get_all(
        "Sales Order",
        filters={"ecommerce_order": 1},
        fields=["name", "customer", "grand_total", "currency", "status", "payment_status",
                "fulfilment_method", "fulfilment_status", "transaction_date", "creation"],
        order_by="creation desc",
        start=start,
        limit_page_length=page_length,
    )
    total = frappe.db.count("Sales Order", {"ecommerce_order": 1})
    return {"data": orders, "start": start, "page_length": page_length, "total": total}


@frappe.whitelist(allow_guest=False)
def admin_get_order(order_name: str | None = None) -> dict:
    require_admin()
    rate_limit(request_identifier(), limit=60)
    order_name = order_name or frappe.form_dict.get("order_name")
    if not frappe.db.exists("Sales Order", order_name):
        frappe.throw("Order not found.", frappe.DoesNotExistError)
    so = frappe.get_doc("Sales Order", order_name)
    pt = payments.get_payment_transaction_for_order(order_name)
    return {
        "name": so.name,
        "customer": so.customer,
        "customer_name": frappe.db.get_value("Customer", so.customer, "customer_name"),
        "customer_email": _customer_email(so.customer),
        "grand_total": so.grand_total,
        "currency": so.currency,
        "status": so.status,
        "payment_status": so.payment_status,
        "fulfilment_method": so.fulfilment_method,
        "fulfilment_status": so.fulfilment_status,
        "contact_phone": so.get("contact_phone"),
        "delivery_address_line": so.get("delivery_address_line"),
        "district": so.get("district"),
        "city_town": so.get("city_town"),
        "delivery_instructions": so.get("delivery_instructions"),
        "collection_location": so.get("collection_location"),
        "collection_instructions": so.get("collection_instructions"),
        "items": [{"item_code": r.item_code, "item_name": r.item_name, "qty": r.qty,
                   "rate": r.rate, "amount": r.amount} for r in so.items],
        "payment": {
            "status": pt.status if pt else None,
            "order_tracking_id": pt.order_tracking_id if pt else None,
            "payment_method": pt.payment_method if pt else None,
            "pesapal_reference": pt.pesapal_confirmation_code if pt else None,
            "sales_invoice": pt.sales_invoice if pt else None,
            "payment_entry": pt.payment_entry if pt else None,
        },
    }


@frappe.whitelist(allow_guest=False)
def admin_update_fulfilment(order_name: str | None = None, status: str | None = None) -> dict:
    require_admin()
    rate_limit(request_identifier(), limit=30)
    order_name = order_name or frappe.form_dict.get("order_name")
    status = status or frappe.form_dict.get("status")
    if not order_name or not status:
        bad_request("order_name and status are required.")
    fulfilment.set_fulfilment_status(order_name, status, notify=True)
    return {"order_name": order_name, "status": status}


@frappe.whitelist(allow_guest=False)
def admin_get_transactions() -> dict:
    require_admin()
    rate_limit(request_identifier(), limit=60)
    start, page_length = get_page_args()
    status = frappe.form_dict.get("status")
    filters = {}
    if status:
        filters["status"] = status
    txs = frappe.get_all(
        PAYMENT_TRANSACTION_DOCTYPE,
        filters=filters,
        fields=["name", "merchant_reference", "customer", "sales_order", "amount",
                "currency", "status", "payment_method", "pesapal_confirmation_code",
                "order_tracking_id", "sales_invoice", "payment_entry", "creation"],
        order_by="creation desc",
        start=start,
        limit_page_length=page_length,
    )
    total = frappe.db.count(PAYMENT_TRANSACTION_DOCTYPE, filters)
    return {"data": txs, "start": start, "page_length": page_length, "total": total}


@frappe.whitelist(allow_guest=False)
def admin_get_payment_settings() -> dict:
    require_admin()
    rate_limit(request_identifier(), limit=60)
    settings = get_ecommerce_settings()
    return {
        "bank_name": settings.bank_name,
        "bank_account_holder": settings.bank_account_holder,
        "bank_account_number": settings.bank_account_number,
        "mobile_money_provider": settings.mobile_money_provider,
        "mobile_money_account_name": settings.mobile_money_account_name,
        "mobile_money_phone": settings.mobile_money_phone,
        "payment_destination_notes": settings.payment_destination_notes,
        "pesapal_mode": settings.pesapal_mode,
        "pesapal_configured": bool(settings.get_password("pesapal_consumer_key")),
    }


@frappe.whitelist(allow_guest=False)
def admin_update_payment_settings(**data) -> dict:
    require_admin()
    rate_limit(request_identifier(), limit=30)
    data = data or frappe.form_dict
    settings = get_ecommerce_settings()

    for field in ("bank_name", "bank_account_holder", "bank_account_number",
                  "mobile_money_provider", "mobile_money_account_name",
                  "mobile_money_phone", "payment_destination_notes"):
        if data.get(field) is not None:
            settings.set(field, data[field])

    settings.save(ignore_permissions=True)
    audit.log(
        "admin_payment_settings_updated", "Ecommerce Settings", settings.name,
        {"fields": [f for f in data if f in (
            "bank_name", "bank_account_holder", "bank_account_number",
            "mobile_money_provider", "mobile_money_account_name",
            "mobile_money_phone", "payment_destination_notes")]},
    )
    return admin_get_payment_settings()


def _set_price(item_code: str, rate: float, currency: str | None = None) -> None:
    price_list = _default_price_list()
    currency = currency or "UGX"
    existing = frappe.db.get_value(
        "Item Price",
        {"item_code": item_code, "price_list": price_list, "selling": 1},
        "name",
    )
    if existing:
        doc = frappe.get_doc("Item Price", existing)
        doc.price_list_rate = rate
        doc.currency = currency
        doc.save(ignore_permissions=True)
    else:
        frappe.get_doc(
            {
                "doctype": "Item Price",
                "item_code": item_code,
                "price_list": price_list,
                "selling": 1,
                "price_list_rate": rate,
                "currency": currency,
            }
        ).insert(ignore_permissions=True)


def _ensure_website_item(item_code: str, published: int = 1) -> None:
    if frappe.db.exists("Website Item", {"item_code": item_code}):
        doc = frappe.get_doc("Website Item", {"item_code": item_code})
        doc.published = published
        doc.save(ignore_permissions=True)
    else:
        item = frappe.get_doc("Item", item_code)
        frappe.get_doc(
            {
                "doctype": "Website Item",
                "item_code": item_code,
                "item_name": item.item_name,
                "item_group": item.item_group,
                "published": published,
                "website_image": item.image,
            }
        ).insert(ignore_permissions=True)


def _admin_price_map(item_codes: list[str]) -> dict[str, dict]:
    price_list = _default_price_list()
    if not price_list:
        return {}
    rows = frappe.get_all(
        "Item Price",
        filters={"item_code": ("in", item_codes), "price_list": price_list, "selling": 1},
        fields=["item_code", "price_list_rate", "currency"],
    )
    return {r["item_code"]: {"rate": float(r["price_list_rate"]), "currency": r["currency"],
                             "price_list": price_list} for r in rows}


def _low_stock_items() -> list[dict]:
    warehouse = get_default_warehouse()
    return frappe.db.sql(
        """
        SELECT i.name AS item_code, i.item_name, i.reorder_level,
               COALESCE(b.actual_qty, 0) AS actual_qty
        FROM `tabItem` i
        LEFT JOIN `tabBin` b ON b.item_code = i.name AND b.warehouse = %s
        WHERE i.disabled = 0 AND i.is_stock_item = 1 AND i.reorder_level > 0
          AND COALESCE(b.actual_qty, 0) <= i.reorder_level
        LIMIT 20
        """,
        (warehouse,),
        as_dict=True,
    )


def _customer_email(customer: str) -> str:
    primary = frappe.db.get_value("Customer", customer, "customer_primary_contact")
    if primary:
        email = frappe.db.get_value("Contact", primary, "email_id")
        if email:
            return email
    contact = frappe.db.get_value(
        "Dynamic Link", {"link_doctype": "Customer", "link_name": customer, "parenttype": "Contact"},
        "parent",
    )
    return frappe.db.get_value("Contact", contact, "email_id") if contact else ""


def _default_item_group() -> str:
    group = frappe.db.get_value("Item Group", {"show_in_website": 1, "is_group": 0}, "name")
    return group or "All Item Groups"


def _date_filters(from_date, to_date) -> dict:
    filters = {}
    if from_date:
        filters["transaction_date"] = (">=", from_date)
    if to_date:
        filters["transaction_date"] = ("<=", to_date)
    return filters


def _date_clause(field: str, from_date, to_date) -> str:
    clauses = []
    if from_date:
        clauses.append(f"{field} >= '{from_date}'")
    if to_date:
        clauses.append(f"{field} <= '{to_date}'")
    if not clauses:
        return ""
    return "AND " + " AND ".join(clauses)
