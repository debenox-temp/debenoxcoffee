"""Unit tests for the Pesapal client (Pesapal API 3.0 sandbox shapes)."""
from __future__ import annotations

import unittest

from tests import fake_frappe

fake_frappe.install()

from custom_ecommerce.constants import PESAPAL_SANDBOX  # noqa: E402
from custom_ecommerce.pesapal import PesapalClient, PesapalError  # noqa: E402


class _FakeResponse:
    def __init__(self, status_code=200, json_body=None, text=""):
        self.status_code = status_code
        self._json = json_body
        self.text = text

    def json(self):
        if self._json is None:
            raise ValueError("no json")
        return self._json


class _FakeSession:
    def __init__(self, routes):
        self.routes = routes
        self.calls = []

    def post(self, url, **kwargs):
        self.calls.append(("post", url, kwargs))
        for suffix, response in self.routes.get("post", {}).items():
            if url.endswith(suffix):
                return response() if callable(response) else response
        raise AssertionError(f"Unexpected POST {url}")

    def get(self, url, **kwargs):
        self.calls.append(("get", url, kwargs))
        for suffix, response in self.routes.get("get", {}).items():
            if url.endswith(suffix):
                return response() if callable(response) else response
        raise AssertionError(f"Unexpected GET {url}")


class TestPesapalClient(unittest.TestCase):
    def setUp(self):
        # Clear the shared fake cache so token caching does not leak across tests.
        fake_frappe._cache._store.clear()

    def _client(self, routes):
        session = _FakeSession(routes)
        client = PesapalClient(PESAPAL_SANDBOX, "ck", "cs", session=session)
        return client, session

    def test_token_request_and_caching(self):
        client, session = self._client(
            {"post": {"/api/Auth/RequestToken": _FakeResponse(
                json_body={"token": "tok-1", "expiryDate": "2025-01-01T01:00:00",
                           "status": "200"})}}
        )
        token = client.get_access_token()
        self.assertEqual(token, "tok-1")
        # Second call should be served from cache (no new HTTP request).
        self.assertEqual(client.get_access_token(), "tok-1")
        self.assertEqual(len([c for c in session.calls if c[0] == "post"]), 1)

    def test_submit_order_returns_tracking_and_redirect(self):
        client, session = self._client(
            {
                "post": {
                    "/api/Auth/RequestToken": _FakeResponse(
                        json_body={"token": "tok", "status": "200"}),
                    "/api/Transactions/SubmitOrderRequest": _FakeResponse(
                        json_body={"order_tracking_id": "ot-123", "merchant_reference": "SO-1",
                                   "redirect_url": "https://pay.pesapal.com/redirect",
                                   "status": "200"}),
                }
            }
        )
        result = client.submit_order({"id": "SO-1", "currency": "UGX", "amount": 100.0})
        self.assertEqual(result["order_tracking_id"], "ot-123")
        self.assertIn("redirect_url", result)

    def test_submit_order_rejects_error_payload(self):
        client, _ = self._client(
            {
                "post": {
                    "/api/Auth/RequestToken": _FakeResponse(
                        json_body={"token": "tok", "status": "200"}),
                    "/api/Transactions/SubmitOrderRequest": _FakeResponse(
                        json_body={"error": {"message": "Duplicate order"}, "status": "500"}),
                }
            }
        )
        with self.assertRaises(PesapalError):
            client.submit_order({"id": "SO-1"})

    def test_get_transaction_status_completed(self):
        client, _ = self._client(
            {
                "post": {"/api/Auth/RequestToken": _FakeResponse(
                    json_body={"token": "tok", "status": "200"})},
                "get": {"/api/Transactions/GetTransactionStatus": _FakeResponse(
                    json_body={"payment_status_description": "COMPLETED", "amount": 100.0,
                               "currency": "UGX", "payment_method": "MTN Mobile Money",
                               "confirmation_code": "CONF-1", "status": "200"})},
            }
        )
        data = client.get_transaction_status("ot-123")
        self.assertEqual(data["payment_status_description"], "COMPLETED")
        self.assertEqual(data["confirmation_code"], "CONF-1")

    def test_non_json_response_raises(self):
        client, _ = self._client(
            {
                "post": {"/api/Auth/RequestToken": _FakeResponse(
                    status_code=200, text="<html>not json</html>")},
            }
        )
        with self.assertRaises(PesapalError):
            client.get_access_token(force=True)

    def test_http_error_raises(self):
        client, _ = self._client(
            {"post": {"/api/Auth/RequestToken": _FakeResponse(status_code=401, text="unauthorized")}}
        )
        with self.assertRaises(PesapalError):
            client.get_access_token(force=True)

    def test_unknown_mode_rejected(self):
        with self.assertRaises(PesapalError):
            PesapalClient("Bogus", "ck", "cs")


if __name__ == "__main__":
    unittest.main()
