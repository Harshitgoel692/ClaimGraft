"""
Cross-Language Python <-> Node.js Graft Bridge.
Dynamically imports the generated Python Graft package for PolicyRuleCore
and configures GraftConfig.host over WebSocket with ZERO REST APIs.
"""

import importlib
import os
import pkgutil
from typing import Any, Optional, Tuple
from urllib.parse import urlsplit, urlunsplit


def _normalize_node_graft_host(host: str) -> str:
    value = host.strip() or "ws://node-policy-core:80/ws"
    if "://" in value:
        parsed = urlsplit(value)
        if parsed.scheme not in ("ws", "wss") or not parsed.netloc:
            raise ValueError("NODE_GRAFT_HOST must be a WebSocket URL or hostname.")
        scheme = parsed.scheme
    else:
        parsed = urlsplit(f"//{value}")
        if not parsed.netloc:
            raise ValueError("NODE_GRAFT_HOST must be a WebSocket URL or hostname.")
        scheme = "wss"

    path = parsed.path if parsed.path and parsed.path != "/" else "/ws"
    return urlunsplit((scheme, parsed.netloc, path, parsed.query, parsed.fragment))


class NodeGraftBridge:
    _cached_core: Optional[Any] = None
    _package_name: Optional[str] = None

    @classmethod
    def _discover_graft_package(cls) -> Optional[str]:
        explicit = os.getenv("GRAFT_NODE_PACKAGE", "").strip()
        if explicit:
            return explicit
        for module_info in pkgutil.iter_modules():
            name = module_info.name
            if name.startswith("graft_") and ("policy" in name or "claim" in name or "npm" in name or "node" in name):
                return name
        return None

    @classmethod
    def get_core(cls) -> Tuple[Optional[Any], str]:
        token = os.getenv("NODE_CALL_TOKEN", "")
        if not token:
            raise RuntimeError("NODE_CALL_TOKEN is required for Python-to-Node calls.")

        if cls._cached_core is not None:
            return cls._cached_core, cls._package_name or "installed_graft"

        pkg_name = cls._discover_graft_package()
        if not pkg_name:
            return None, "NOT_INSTALLED"

        host = _normalize_node_graft_host(os.getenv("NODE_GRAFT_HOST", ""))
        cfg_mod = importlib.import_module(f"{pkg_name}.graft_config")
        graft_config = getattr(cfg_mod, "GraftConfig", None)
        if graft_config is None:
            root_mod = importlib.import_module(pkg_name)
            graft_config = getattr(root_mod, "GraftConfig", None)
        if graft_config is None or not callable(getattr(graft_config, "set_headers", None)):
            raise RuntimeError("The installed Node Graft does not support request headers.")
        graft_config.host = host
        graft_config.set_headers({"x-node-call-token": token})

        candidates = [
            f"{pkg_name}.policy_rule_core",
            f"{pkg_name}.index",
            pkg_name,
        ]
        for mod_path in candidates:
            try:
                mod = importlib.import_module(mod_path)
                if hasattr(mod, "PolicyRuleCore"):
                    cls._cached_core = getattr(mod, "PolicyRuleCore")
                    cls._package_name = pkg_name
                    return cls._cached_core, pkg_name
            except Exception:
                continue

        return None, f"CLASS_NOT_FOUND_IN_{pkg_name}"

    @classmethod
    def call_node(cls, method_camel: str, method_snake: str, *args: Any) -> str:
        core, status = cls.get_core()
        if core is None:
            raise RuntimeError(
                f"Node.js PolicyRuleCore Graft not wired yet ({status}). "
                "Check that the Node PolicyRuleCore Python Graft is installed in the Python service."
            )
        fn = getattr(core, method_snake, None) or getattr(core, method_camel, None)
        if fn is None:
            raise AttributeError(f"Method {method_snake}/{method_camel} not found on Node.js Graft {core}")
        result = fn(*args)
        return str(result)
