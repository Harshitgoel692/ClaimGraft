#!/usr/bin/env python3
"""
Standalone Graftcode Auto-MCP Verification CLI for ClaimGraft.
Discovers and invokes Node.js PolicyRuleCore methods directly over MCP JSON-RPC.
"""

import json
import os
import sys
import urllib.request

MCP_URL = os.getenv("GRAFTCODE_MCP_URL", "http://localhost:8080/mcp")


def mcp_rpc(method: str, params: dict | None = None, req_id: int = 1) -> dict:
    payload = {"jsonrpc": "2.0", "id": req_id, "method": method, "params": params or {}}
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        MCP_URL,
        data=data,
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json, text/event-stream",
            "MCP-Protocol-Version": "2025-03-26",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        body = resp.read().decode("utf-8")
        for line in body.splitlines():
            if line.startswith("data:"):
                return json.loads(line[5:].strip())
        return json.loads(body)


def main():
    print(f"\n[ClaimGraft MCP Client] Connecting to Graftcode Auto-MCP at: {MCP_URL}")
    try:
        tools_resp = mcp_rpc("tools/list", {}, req_id=1)
        tools = tools_resp.get("result", {}).get("tools", [])
        print(f"[OK] Discovered {len(tools)} auto-generated MCP tools from Node.js PolicyRuleCore:")
        for t in tools:
            print(f"  - {t.get('name')}")

        print("\n[MCP Call] Invoking getPendingClaimIds() via Graftcode MCP...")
        res = mcp_rpc("tools/call", {"name": "getPendingClaimIds", "arguments": {}}, req_id=2)
        print(json.dumps(res, indent=2))
    except Exception as exc:
        print(f"[!] Could not reach MCP endpoint ({exc}).")
        print("    Tip: Open http://localhost:8080/GV -> MCP tab to verify exact MCP URL,")
        print("    then run: GRAFTCODE_MCP_URL=<url_from_vision> python3 mcp-demo/gemini_mcp_cli.py")
        sys.exit(1)


if __name__ == "__main__":
    main()
