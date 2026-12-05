import { LIVE_GRAFTS_WIRED, liveGraftClient } from "./graftLiveAdapter.js";
import { localSimulator } from "./localSimulator.js";

const requestedMode = (import.meta.env.VITE_GRAFT_MODE || "demo").toLowerCase();
export const IS_LIVE_GRAFT_MODE = requestedMode === "live" && LIVE_GRAFTS_WIRED;

export const NODE_HOST = import.meta.env.VITE_NODE_GRAFT_HOST || "ws://localhost:8080/ws";
export const PYTHON_HOST = import.meta.env.VITE_PYTHON_GRAFT_HOST || "ws://localhost:8081/ws";

const active = IS_LIVE_GRAFT_MODE ? liveGraftClient : localSimulator;

export const graftClient = {
  getDeskSnapshot: () => active.getDeskSnapshot(),
  adjudicateClaim: (claimId) => active.adjudicateClaim(claimId),
  adjudicateAllPending: () => active.adjudicateAllPending(),
  submitHospitalBill: (payload) => active.submitHospitalBill(payload),
  approveException: (claimId, amount, reason) => active.approveException(claimId, amount, reason),
  waiveRoomRentCap: (policyId) => active.waiveRoomRentCap(policyId),
  executeCopilotCommand: (prompt) => active.executeCopilotCommand(prompt),
  resetDemoData: () => active.resetDemoData(),
};
