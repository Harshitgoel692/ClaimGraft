"""
ClaimGraft ClinicalAdjudicatorAI (Python 3.11 — Hosted on Graftcode Gateway)

Demonstrates:
  - Cross-Language Backend-to-Backend Graft calls (Python -> Node.js PolicyRuleCore)
  - Real Indian IRDAI Cashless Bill Adjudication:
      * IRDAI Non-Payable Consumables exclusion
      * Room-Rent Cap & Proportionate Deduction on Associated Medical Fees (Pharmacy exempt!)
      * Disease Sub-Limit enforcement (e.g., Cataract cap)
      * Senior Citizen / Policy Co-Pay calculation
  - Gemini 2.5 Flash clinical justification + Natural-Language TPA Co-Pilot
  - Zero REST APIs, zero FastAPI/Flask routes, zero OpenAPI specs
"""

import json
import os
import re
import time
from typing import Any, Dict, List

from .node_graft_bridge import NodeGraftBridge

_RENDER_SEEDED_CLAIM_IDS = {"CLM-2041", "CLM-2042", "CLM-2043", "CLM-2044"}

try:
    from google import genai
except Exception:
    genai = None


class ClinicalAdjudicatorAI:

    @staticmethod
    def _ask_gemini(prompt: str) -> str:
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        if not api_key or api_key.startswith("paste_") or genai is None:
            return ""
        try:
            client = genai.Client(api_key=api_key)
            model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
            resp = client.models.generate_content(model=model, contents=prompt)
            return (resp.text or "").strip()
        except Exception:
            return ""

    @staticmethod
    def _compute_irdai_breakdown(claim: Dict[str, Any], policy: Dict[str, Any], non_payables: List[str]) -> Dict[str, Any]:
        room_cap = float(policy.get("roomRentCapPerDay") or 0)
        cap_waived = bool(policy.get("roomRentCapWaived", False))
        actual_room = float(claim.get("roomRatePerDay") or 0)
        copay_pct = float(policy.get("copayPercent") or 0)
        sub_limits = policy.get("subLimits") or {}
        proc_tag = str(claim.get("procedureTag") or "").lower()

        # Proportionate deduction ratio per IRDAI guidelines
        prop_ratio = 1.0
        if not cap_waived and room_cap > 0 and actual_room > room_cap:
            prop_ratio = room_cap / actual_room

        breakdown: List[Dict[str, Any]] = []
        total_billed = 0
        subtotal_payable = 0
        leakage_saved = 0

        for item in claim.get("items", []):
            billed = int(round(float(item.get("billed", 0))))
            desc = str(item.get("description", ""))
            cat = str(item.get("category", "ASSOCIATED_MEDICAL")).upper()
            total_billed += billed

            desc_low = desc.lower()
            is_non_payable = cat == "NON_PAYABLE" or any(kw in desc_low for kw in non_payables)

            if is_non_payable:
                deduction = billed
                payable = 0
                rule = "IRDAI Non-Payable Consumable / Admin Exclusion"
                leakage_saved += deduction
            elif cat == "ROOM_RENT" and prop_ratio < 1.0:
                payable = int(round(billed * prop_ratio))
                deduction = billed - payable
                rule = f"Room Rent Cap Rs.{int(room_cap):,}/day vs Rs.{int(actual_room):,}/day ({prop_ratio*100:.1f}%)"
                leakage_saved += deduction
            elif cat == "ASSOCIATED_MEDICAL" and prop_ratio < 1.0:
                payable = int(round(billed * prop_ratio))
                deduction = billed - payable
                rule = f"Proportionate Deduction ({prop_ratio*100:.1f}%) due to Room Upgrade"
                leakage_saved += deduction
            elif cat == "PHARMACY":
                payable = billed
                deduction = 0
                rule = "Approved 100% (Medicines/Implants exempt from proportionate deduction)"
            else:
                payable = billed
                deduction = 0
                rule = "Approved 100% under policy coverage"

            subtotal_payable += payable
            breakdown.append({
                "code": item.get("code", "ITEM"),
                "description": desc,
                "category": cat,
                "billed": billed,
                "deduction": deduction,
                "payable": payable,
                "rule": rule,
            })

        # Disease Sub-limit check (e.g., Cataract Rs.40,000 cap)
        sub_limit_cap = sub_limits.get(proc_tag)
        if sub_limit_cap and subtotal_payable > int(sub_limit_cap):
            sub_deduction = subtotal_payable - int(sub_limit_cap)
            subtotal_payable = int(sub_limit_cap)
            leakage_saved += sub_deduction
            breakdown.append({
                "code": "SUB-CAP",
                "description": f"Policy Disease Sub-Limit ({proc_tag.title()} max Rs.{int(sub_limit_cap):,})",
                "category": "POLICY_RULE",
                "billed": 0,
                "deduction": sub_deduction,
                "payable": 0,
                "rule": f"Sub-limit cap applied per {policy.get('planName', 'Policy Terms')}",
            })

        # Policy Co-Pay %
        copay_deduction = 0
        if copay_pct > 0 and subtotal_payable > 0:
            copay_deduction = int(round(subtotal_payable * (copay_pct / 100.0)))
            subtotal_payable -= copay_deduction
            breakdown.append({
                "code": "COPAY",
                "description": f"Mandatory Policy Co-Pay ({int(copay_pct)}%)",
                "category": "POLICY_RULE",
                "billed": 0,
                "deduction": copay_deduction,
                "payable": 0,
                "rule": f"{int(copay_pct)}% co-payment borne by insured per plan terms",
            })

        # Sum insured balance cap
        balance = int(policy.get("balanceAvailable", 500000))
        approved_amount = min(subtotal_payable, balance)
        patient_copay = max(0, total_billed - approved_amount)

        return {
            "totalBilled": total_billed,
            "approvedAmount": approved_amount,
            "patientCopay": patient_copay,
            "leakageSaved": leakage_saved,
            "propRatio": prop_ratio,
            "copayPercent": copay_pct,
            "breakdown": breakdown,
        }

    @staticmethod
    def adjudicate_claim(claim_id: str) -> str:
        """
        End-to-end Zero-API Adjudication:
        1. Reads claim + policy directly from Node.js PolicyRuleCore via Graftcode.
        2. Computes IRDAI line-by-line deductions + Gemini clinical summary.
        3. Writes Pre-Auth approval directly back into Node.js via Graftcode.
        """
        started = time.time()
        if os.getenv("CLAIMGRAFT_RENDER_MODE", "").strip().lower() == "live":
            claim_id = str(claim_id or "").strip().upper()
            if claim_id not in _RENDER_SEEDED_CLAIM_IDS:
                return json.dumps({
                    "ok": False,
                    "error": "Only seeded demo claim IDs can be adjudicated in Render live mode.",
                })
        try:
            raw = NodeGraftBridge.call_node("getClaimForAudit", "get_claim_for_audit", claim_id)
            data = json.loads(raw)
        except Exception as exc:
            return json.dumps({"ok": False, "error": str(exc)})

        if not data.get("ok"):
            return json.dumps({"ok": False, "error": data.get("error", "Claim lookup failed")})

        claim = data["claim"]
        policy = data["policy"]
        non_payables = data.get("irdaiNonPayables", [])

        existing = claim.get("adjudication")
        if claim.get("status") == "PREAUTH_APPROVED" and existing:
            return json.dumps({
                "ok": True,
                "claimId": claim["id"],
                "authCode": claim.get("authCode"),
                "approvedAmount": existing.get("approvedAmount"),
                "patientCopay": existing.get("patientCopay"),
                "leakageSaved": existing.get("leakageSaved"),
                "summary": existing.get("summary", ""),
                "elapsedMs": int((time.time() - started) * 1000),
            })

        calc = ClinicalAdjudicatorAI._compute_irdai_breakdown(claim, policy, non_payables)

        gemini_note = ClinicalAdjudicatorAI._ask_gemini(
            "You are a senior Indian Cashless Health Insurance TPA Medical Adjudicator. "
            "Write a crisp 2-sentence professional Pre-Authorization decision note citing exact Rs. numbers and IRDAI rules.\n"
            f"Patient: {claim['patientName']} | Hospital: {claim['hospitalName']} | Procedure: {claim['procedure']}\n"
            f"Policy: {policy['insurer']} {policy['planName']} | Billed: Rs.{calc['totalBilled']:,} | "
            f"Approved Cashless: Rs.{calc['approvedAmount']:,} | Patient Co-Pay: Rs.{calc['patientCopay']:,} | "
            f"Billing Leakage Prevented: Rs.{calc['leakageSaved']:,} | Proportionate Ratio: {calc['propRatio']:.2f}"
        )

        summary = gemini_note or (
            f"Cashless pre-auth approved for Rs.{calc['approvedAmount']:,} out of Rs.{calc['totalBilled']:,} billed "
            f"under {policy['insurer']} ({policy['planName']}). Prevented Rs.{calc['leakageSaved']:,} in IRDAI non-payables"
            + (f" and room-rent proportionate deductions ({calc['propRatio']*100:.1f}%)." if calc["propRatio"] < 1.0 else ".")
        )

        try:
            save_raw = NodeGraftBridge.call_node(
                "recordAdjudication",
                "record_adjudication",
                claim["id"],
                calc["approvedAmount"],
                calc["patientCopay"],
                calc["leakageSaved"],
                summary,
                json.dumps(calc["breakdown"]),
            )
            saved = json.loads(save_raw)
        except Exception as exc:
            return json.dumps({"ok": False, "error": f"Failed saving adjudication to Node.js Graft: {exc}"})

        return json.dumps({
            "ok": True,
            "claimId": claim["id"],
            "authCode": saved.get("authCode"),
            "approvedAmount": saved.get("approvedAmount"),
            "patientCopay": saved.get("patientCopay"),
            "leakageSaved": saved.get("leakageSaved"),
            "summary": summary,
            "elapsedMs": int((time.time() - started) * 1000),
        })

    @staticmethod
    def adjudicate_all_pending() -> str:
        """
        Batch-adjudicates every pending hospital bill in Node.js PolicyRuleCore in seconds.
        """
        if os.getenv("CLAIMGRAFT_RENDER_MODE", "").strip().lower() == "live":
            return json.dumps({
                "ok": False,
                "error": "Batch adjudication is disabled in Render live mode.",
            })

        started = time.time()
        try:
            pending_raw = NodeGraftBridge.call_node("getPendingClaimIds", "get_pending_claim_ids")
            pending = json.loads(pending_raw).get("pendingIds", [])
        except Exception as exc:
            return json.dumps({"ok": False, "error": str(exc)})

        if not pending:
            return json.dumps({
                "ok": True,
                "processed": 0,
                "reply": "All cashless hospital claims are already adjudicated and issued Pre-Auth letters.",
            })

        results = []
        total_saved = 0
        for cid in pending:
            r = json.loads(ClinicalAdjudicatorAI.adjudicate_claim(cid))
            results.append(r)
            total_saved += int(r.get("leakageSaved", 0))

        return json.dumps({
            "ok": True,
            "processed": len(results),
            "totalLeakageSaved": total_saved,
            "elapsedMs": int((time.time() - started) * 1000),
            "reply": f"Batch-adjudicated {len(results)} hospital bills via Python -> Node.js Graft in {int((time.time() - started)*1000)}ms. Total billing leakage prevented: Rs.{total_saved:,}.",
            "results": results,
        })

    @staticmethod
    def execute_copilot_command(user_prompt: str) -> str:
        """
        Natural-Language TPA Claims Officer Co-Pilot for live judge Q&A.
        Maps English commands to native Python -> Node.js PolicyRuleCore Graft calls.
        """
        if os.getenv("CLAIMGRAFT_RENDER_MODE", "").strip().lower() == "live":
            return json.dumps({
                "ok": False,
                "reply": "Co-Pilot commands are disabled in Render live mode.",
            })

        prompt = (user_prompt or "").strip()
        if not prompt:
            return json.dumps({"ok": False, "reply": "Enter a TPA command to execute."})

        plan_json = ClinicalAdjudicatorAI._ask_gemini(
            "Map this Indian health insurance TPA command to a JSON array of actions. Allowed tools ONLY:\n"
            '1. {"tool":"adjudicate_all"}\n'
            '2. {"tool":"adjudicate_one","claimId":"CLM-2041"}\n'
            '3. {"tool":"approve_exception","claimId":"CLM-2041","amount":4500,"reason":"..."}\n'
            '4. {"tool":"waive_room_cap","policyId":"POL-882"}\n'
            '5. {"tool":"reset"}\n'
            "Return ONLY a valid JSON array with no markdown fences.\n"
            f"Command: {prompt}"
        )

        actions: List[Dict[str, Any]] = []
        if plan_json:
            try:
                cleaned = re.sub(r"^```(?:json)?|```$", "", plan_json.strip(), flags=re.MULTILINE).strip()
                parsed = json.loads(cleaned)
                if isinstance(parsed, list):
                    actions = parsed
            except Exception:
                actions = []

        if not actions:
            low = prompt.lower()
            clm_match = re.search(r"clm-\d{4}", low)
            pol_match = re.search(r"pol-\d{3}", low)
            amt_match = re.search(r"(?:rs\.?|₹|\b)(\d{3,6})", low.replace(",", ""))

            if "reset" in low or "restore" in low:
                actions.append({"tool": "reset"})
            if "waive" in low or "remove cap" in low or "room cap" in low:
                pol_id = pol_match.group(0).upper() if pol_match else "POL-882"
                actions.append({"tool": "waive_room_cap", "policyId": pol_id})
                if "re-adjudicate" in low or "recalculate" in low or "audit" in low:
                    actions.append({"tool": "adjudicate_all"})
            if "exception" in low or "extra" in low or "grant" in low:
                cid = clm_match.group(0).upper() if clm_match else "CLM-2041"
                amt = int(amt_match.group(1)) if amt_match else 4500
                actions.append({"tool": "approve_exception", "claimId": cid, "amount": amt, "reason": "Medical Officer Exception"})
            if not actions:
                if clm_match:
                    actions.append({"tool": "adjudicate_one", "claimId": clm_match.group(0).upper()})
                else:
                    actions.append({"tool": "adjudicate_all"})

        outputs = []
        try:
            for act in actions:
                t = act.get("tool")
                if t == "adjudicate_all":
                    outputs.append(json.loads(ClinicalAdjudicatorAI.adjudicate_all_pending()))
                elif t == "adjudicate_one":
                    outputs.append(json.loads(ClinicalAdjudicatorAI.adjudicate_claim(act.get("claimId", "CLM-2041"))))
                elif t == "approve_exception":
                    res = NodeGraftBridge.call_node(
                        "approveException",
                        "approve_exception",
                        act.get("claimId", "CLM-2041"),
                        int(act.get("amount", 4500)),
                        act.get("reason", "TPA Co-Pilot Exception"),
                    )
                    outputs.append(json.loads(res))
                elif t == "waive_room_cap":
                    res = NodeGraftBridge.call_node("waiveRoomRentCap", "waive_room_cap", act.get("policyId", "POL-882"))
                    outputs.append(json.loads(res))
                elif t == "reset":
                    res = NodeGraftBridge.call_node("resetDemoData", "reset_demo_data")
                    outputs.append(json.loads(res))
        except Exception as exc:
            return json.dumps({"ok": False, "reply": str(exc)})

        reply_parts = []
        for o in outputs:
            if o.get("reply"):
                reply_parts.append(o["reply"])
            elif o.get("summary"):
                reply_parts.append(o["summary"])
            elif o.get("message"):
                reply_parts.append(o["message"])
            elif o.get("exceptionAmount"):
                reply_parts.append(f"Granted Rs.{o['exceptionAmount']:,} exception on {o.get('claimId')}.")
        return json.dumps({
            "ok": True,
            "reply": " ".join(reply_parts) or f"Executed {len(outputs)} zero-API Node.js Graft action(s).",
            "outputs": outputs,
        })
