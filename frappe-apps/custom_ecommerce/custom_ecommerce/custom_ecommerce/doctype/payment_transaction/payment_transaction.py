from frappe.model.document import Document


class PaymentTransaction(Document):
    """Idempotent, audited bridge between a Pesapal order and ERPNext accounting."""
    pass
