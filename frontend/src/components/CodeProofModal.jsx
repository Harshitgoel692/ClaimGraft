import React from "react";
import { X, CheckCircle2 } from "lucide-react";

export function CodeProofModal({ open, onClose }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl rounded-2xl border border-slate-700/80 bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-teal-400" />
              Graftcode Call Flow (Node.js 24 ↔ Python 3.11 ↔ React)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Single-claim live frontend flow • Graft WebSockets • No handwritten REST client
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-6 text-xs font-mono">
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <div className="text-amber-400 font-semibold mb-2">1. Node.js 24 Policy Core (8080)</div>
            <pre className="text-slate-300 whitespace-pre-wrap leading-relaxed">{`import { PolicyRuleCore } from "@graft/npm-policy-rule-core";

const snapshot = JSON.parse(
  await PolicyRuleCore.getDeskSnapshot()
);`}</pre>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <div className="text-sky-400 font-semibold mb-2">2. Python Clinical AI (8081)</div>
            <pre className="text-slate-300 whitespace-pre-wrap leading-relaxed">{`import json
from .node_graft_bridge import NodeGraftBridge

raw = NodeGraftBridge.call_node(
  "getClaimForAudit",
  "get_claim_for_audit",
  claim_id
)
data = json.loads(raw)
claim = data["claim"]

# After deterministic adjudication:
save_raw = NodeGraftBridge.call_node(
  "recordAdjudication",
  "record_adjudication",
  claim["id"],
  calc["approvedAmount"],
  calc["patientCopay"],
  calc["leakageSaved"],
  summary,
  json.dumps(calc["breakdown"])
)`}</pre>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <div className="text-teal-400 font-semibold mb-2">3. React Claims Desk (5173)</div>
            <pre className="text-slate-300 whitespace-pre-wrap leading-relaxed">{`import {
  ClinicalAdjudicatorAI,
  GraftConfig
} from "@graft/pypi-claimgraft-clinical-adjudicator";

GraftConfig.host = "ws://localhost:8081/ws";
const result = JSON.parse(
  await ClinicalAdjudicatorAI.adjudicateClaim(claimId)
);`}</pre>
          </div>
        </div>
        <p className="px-6 pb-6 text-xs text-slate-400">
          Batch adjudication and Gemini/MCP Co-Pilot commands are not wired into the live frontend.
        </p>
      </div>
    </div>
  );
}
