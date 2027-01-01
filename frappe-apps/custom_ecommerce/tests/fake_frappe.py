"""A minimal in-memory ``frappe`` shim so unit tests can import the app
without a running Frappe/ERPNext instance.

Only the surface area used by the app modules is implemented.
"""
from __future__ import annotations

import json
import sys
import types


class _Cache:
    def __init__(self):
        self._store = {}

    def get(self, key, default=None):
        return self._store.get(key, default)

    def set(self, key, value, ex=None, nx=False):
        if nx and key in self._store:
            return False
        self._store[key] = value
        return True

    def delete(self, key):
        self._store.pop(key, None)


class _Utils(types.SimpleNamespace):
    @staticmethod
    def get_url():
        return "https://erp.example.com"

    @staticmethod
    def now():
        return "2025-01-01 00:00:00"

    @staticmethod
    def today():
        return "2025-01-01"

    @staticmethod
    def formatdate(value):
        return str(value)


_cache = _Cache()


class _ValidationError(Exception):
    pass


def _throw(message, exc=None):
    raise (exc or Exception)(message)


def _as_json(obj):
    return json.dumps(obj, default=str)


def _get_traceback():
    return "traceback"


def _log_error(title=None, message=None):
    pass


def install() -> None:
    """Inject the fake ``frappe`` module into ``sys.modules``."""
    module = types.ModuleType("frappe")
    module.cache = lambda: _cache
    module.as_json = _as_json
    module.throw = _throw
    module.get_traceback = _get_traceback
    module.log_error = _log_error
    module.ValidationError = _ValidationError
    module.utils = _Utils()
    module._ = lambda s: s
    module.session = types.SimpleNamespace(user="integration@example.com")

    def _get_roles(user):
        return ["Ecommerce API"]

    module.get_roles = _get_roles
    sys.modules["frappe"] = module
    return module
