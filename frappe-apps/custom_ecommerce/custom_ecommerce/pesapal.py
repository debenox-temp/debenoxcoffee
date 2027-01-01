"""Pesapal API 3.0 client.

Implements the subset of the Pesapal API 3.0 required for a checkout:

* OAuth2 client-credentials token request  (POST /api/Auth/RequestToken)
* IPN URL registration                      (POST /api/URLSetup/RegisterIPN)
* Submit order request                      (POST /api/Transactions/SubmitOrderRequest)
* Transaction status verification           (GET  /api/Transactions/GetTransactionStatus)

All network I/O goes through ``requests`` with explicit timeouts. Tokens are
cached in ``frappe.cache`` keyed by consumer key and honoured until expiry.
"""
from __future__ import annotations

import datetime
from typing import Any

import frappe
import requests

from custom_ecommerce.constants import (
    PESAPAL_BASE_URLS,
    PESAPAL_LIVE,
    PESAPAL_SANDBOX,
)
from custom_ecommerce.utils import EcommerceError

TIMEOUT = (10, 30)  # (connect, read) in seconds
_TOKEN_CACHE_KEY = "custom_ecommerce:pesapal:token:{consumer_key}"


class PesapalError(EcommerceError):
    pass


class PesapalClient:
    """Thin, testable wrapper around the Pesapal API 3.0."""

    def __init__(self, mode: str, consumer_key: str, consumer_secret: str,
                 session: requests.Session | None = None):
        if mode not in PESAPAL_BASE_URLS:
            raise PesapalError(f"Unknown Pesapal mode: {mode}")
        self.mode = mode
        self.base_url = PESAPAL_BASE_URLS[mode]
        self.consumer_key = consumer_key
        self.consumer_secret = consumer_secret
        self.session = session or requests.Session()

    # -- token --------------------------------------------------------------
    def _cache_key(self) -> str:
        return _TOKEN_CACHE_KEY.format(consumer_key=self.consumer_key)

    def get_access_token(self, force: bool = False) -> str:
        if not force:
            cached = frappe.cache().get(self._cache_key())
            if cached:
                return cached
        token = self._request_token()
        frappe.cache().set(self._cache_key(), token, ex=300)  # 5 minutes, safe margin
        return token

    def _request_token(self) -> str:
        url = f"{self.base_url}/api/Auth/RequestToken"
        try:
            resp = self.session.post(
                url,
                params={
                    "consumer_key": self.consumer_key,
                    "consumer_secret": self.consumer_secret,
                },
                timeout=TIMEOUT,
            )
        except requests.RequestException as exc:
            raise PesapalError(f"Pesapal token request failed: {exc}") from exc

        data = self._parse_json(resp)
        token = data.get("token")
        if not token:
            raise PesapalError("Pesapal token request returned no token.")
        return token

    # -- IPN ----------------------------------------------------------------
    def register_ipn(self, url: str, notification_type: str = "GET") -> str:
        """Register an IPN URL and return its ``ipn_id``."""
        token = self.get_access_token()
        endpoint = f"{self.base_url}/api/URLSetup/RegisterIPN"
        try:
            resp = self.session.post(
                endpoint,
                json={"url": url, "ipn_notification_type": notification_type},
                headers=self._auth_headers(token),
                timeout=TIMEOUT,
            )
        except requests.RequestException as exc:
            raise PesapalError(f"Pesapal IPN registration failed: {exc}") from exc

        data = self._parse_json(resp)
        ipn_id = data.get("ipn_id")
        if not ipn_id:
            raise PesapalError("Pesapal IPN registration returned no ipn_id.")
        return ipn_id

    # -- order submission ---------------------------------------------------
    def submit_order(self, order: dict[str, Any]) -> dict[str, Any]:
        token = self.get_access_token()
        endpoint = f"{self.base_url}/api/Transactions/SubmitOrderRequest"
        try:
            resp = self.session.post(
                endpoint,
                json=order,
                headers=self._auth_headers(token),
                timeout=TIMEOUT,
            )
        except requests.RequestException as exc:
            raise PesapalError(f"Pesapal submit order failed: {exc}") from exc

        data = self._parse_json(resp)
        if data.get("error"):
            error = data["error"]
            if isinstance(error, dict):
                error = error.get("message") or frappe.as_json(error)
            raise PesapalError(f"Pesapal submit order rejected: {error}")
        tracking_id = data.get("order_tracking_id")
        redirect_url = data.get("redirect_url")
        if not tracking_id or not redirect_url:
            raise PesapalError("Pesapal submit order returned no tracking id or redirect URL.")
        return data

    # -- status verification -------------------------------------------------
    def get_transaction_status(self, order_tracking_id: str) -> dict[str, Any]:
        token = self.get_access_token()
        endpoint = f"{self.base_url}/api/Transactions/GetTransactionStatus"
        try:
            resp = self.session.get(
                endpoint,
                params={"orderTrackingId": order_tracking_id},
                headers=self._auth_headers(token),
                timeout=TIMEOUT,
            )
        except requests.RequestException as exc:
            raise PesapalError(f"Pesapal status request failed: {exc}") from exc

        data = self._parse_json(resp)
        if data.get("error"):
            error = data["error"]
            if isinstance(error, dict):
                error = error.get("message") or frappe.as_json(error)
            raise PesapalError(f"Pesapal status request rejected: {error}")
        return data

    # -- helpers -------------------------------------------------------------
    def _auth_headers(self, token: str) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

    @staticmethod
    def _parse_json(resp: requests.Response) -> dict[str, Any]:
        if resp.status_code >= 400:
            raise PesapalError(
                f"Pesapal HTTP {resp.status_code}: {resp.text[:500]}"
            )
        try:
            return resp.json()
        except ValueError as exc:
            raise PesapalError(f"Pesapal returned non-JSON response: {resp.text[:500]}") from exc


def get_client(settings: "frappe.Document") -> PesapalClient:
    """Build a PesapalClient from Ecommerce Settings."""
    mode = settings.pesapal_mode or PESAPAL_SANDBOX
    consumer_key = settings.get_password("pesapal_consumer_key")
    consumer_secret = settings.get_password("pesapal_consumer_secret")
    if not consumer_key or not consumer_secret:
        raise PesapalError("Pesapal credentials are not configured.")
    return PesapalClient(mode, consumer_key, consumer_secret)


def build_callback_urls(settings: "frappe.Document", merchant_reference: str) -> dict[str, str]:
    """Return the callback and cancellation URLs for a checkout."""
    site_url = frappe.utils.get_url()
    callback = settings.pesapal_callback_url or f"{site_url}/api/method/custom_ecommerce.api.payment_callback"
    cancellation = settings.pesapal_cancellation_url or f"{site_url}/checkout/cancelled"
    return {
        "callback_url": f"{callback}?reference={merchant_reference}",
        "cancellation_url": cancellation,
    }


def is_sandbox_mode(settings: "frappe.Document") -> bool:
    return (settings.pesapal_mode or PESAPAL_SANDBOX) == PESAPAL_SANDBOX


def now_iso() -> str:
    return datetime.datetime.utcnow().replace(microsecond=0).isoformat() + "Z"


__all__ = ["PesapalClient", "PesapalError", "get_client", "build_callback_urls",
           "is_sandbox_mode", "PESAPAL_LIVE", "PESAPAL_SANDBOX"]
