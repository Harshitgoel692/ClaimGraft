import {
  GraftConfig as NodeGraftConfig,
  PolicyRuleCore,
} from "@graft/npm-policy-rule-core";
import {
  ClinicalAdjudicatorAI,
  GraftConfig as PythonGraftConfig,
} from "@graft/pypi-claimgraft-clinical-adjudicator";

NodeGraftConfig.host =
  import.meta.env.VITE_NODE_GRAFT_HOST || "ws://localhost:8080/ws";
NodeGraftConfig.stateless = true;
PythonGraftConfig.host =
  import.meta.env.VITE_PYTHON_GRAFT_HOST || "ws://localhost:8081/ws";
PythonGraftConfig.stateless = true;

export const LIVE_GRAFTS_WIRED = true;

function parseGraftJson(methodName, response) {
  if (typeof response !== "string") {
    throw new Error(`${methodName} returned a non-string response.`);
  }

  try {
    return JSON.parse(response);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`${methodName} returned invalid JSON: ${detail}`);
  }
}

export const liveGraftClient = {
  async getDeskSnapshot() {
    return parseGraftJson(
      "PolicyRuleCore.getDeskSnapshot",
      await PolicyRuleCore.getDeskSnapshot(),
    );
  },

  async adjudicateClaim(claimId) {
    return parseGraftJson(
      "ClinicalAdjudicatorAI.adjudicateClaim",
      await ClinicalAdjudicatorAI.adjudicateClaim(claimId),
    );
  },

  async adjudicateAllPending() {
    throw new Error("Batch adjudication is not enabled in live mode.");
  },

  async submitHospitalBill(payload) {
    return parseGraftJson(
      "PolicyRuleCore.submitHospitalBill",
      await PolicyRuleCore.submitHospitalBill(
        payload.policyId,
        payload.hospitalName,
        payload.patientName,
        payload.procedure,
        payload.roomRatePerDay,
        payload.daysStayed,
        JSON.stringify(payload.items),
      ),
    );
  },

  async approveException(claimId, amount, reason) {
    return parseGraftJson(
      "PolicyRuleCore.approveException",
      await PolicyRuleCore.approveException(claimId, amount, reason),
    );
  },

  async waiveRoomRentCap(policyId) {
    return parseGraftJson(
      "PolicyRuleCore.waiveRoomRentCap",
      await PolicyRuleCore.waiveRoomRentCap(policyId),
    );
  },

  async executeCopilotCommand() {
    throw new Error("Copilot commands are not enabled in live mode.");
  },

  async resetDemoData() {
    return parseGraftJson(
      "PolicyRuleCore.resetDemoData",
      await PolicyRuleCore.resetDemoData(),
    );
  },
};
