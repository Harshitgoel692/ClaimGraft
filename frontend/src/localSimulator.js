/**
 * Browser-side Preview Mirror of Node.js PolicyRuleCore + Python ClinicalAdjudicatorAI.
 * Active only when VITE_GRAFT_MODE=demo.
 */

const nowIst = () =>
  new Date().toLocaleTimeString("en-IN", { hour12: false, timeZone: "Asia/Kolkata" });

const IRDAI_NON_PAYABLES = [
  "ppe", "gloves", "sanitizer", "thermometer", "admission",
  "registration", "attendant", "diaper", "cotton", "mask",
  "bio-medical waste", "dietary", "file charges",
];

let policies = {};
let claims = {};
let auditLog = [];
let claimSeq = 2044;
let authSeq = 7810;

const addAudit = (actor, action, detail) => {
  auditLog.unshift({ time: nowIst(), actor, action, detail });
  if (auditLog.length > 30) auditLog.pop();
};

const totalBilledOf = (c) => (c.items || []).reduce((s, it) => s + Number(it.billed || 0), 0);

const seed = () => {
  policies = {
    "POL-882": { id: "POL-882", insurer: "Star Health Optima", planName: "Family Floater Gold", holderName: "Rajesh Verma", sumInsured: 500000, balanceAvailable: 500000, roomRentCapPerDay: 5000, roomRentCapWaived: false, copayPercent: 0, subLimits: { cataract: 40000, knee: 150000 } },
    "POL-419": { id: "POL-419", insurer: "HDFC Ergo Health", planName: "Senior Red Carpet", holderName: "Sunita Devi", sumInsured: 1000000, balanceAvailable: 1000000, roomRentCapPerDay: 8000, roomRentCapWaived: false, copayPercent: 10, subLimits: { cataract: 40000, knee: 180000 } },
    "POL-905": { id: "POL-905", insurer: "Niva Bupa Corporate", planName: "ReAssure Platinum", holderName: "Arjun Malhotra", sumInsured: 1500000, balanceAvailable: 1500000, roomRentCapPerDay: 0, roomRentCapWaived: true, copayPercent: 0, subLimits: {} },
    "POL-771": { id: "POL-771", insurer: "Care Health Insurance", planName: "Care Advantage Plus", holderName: "Meera Nair", sumInsured: 500000, balanceAvailable: 460000, roomRentCapPerDay: 5000, roomRentCapWaived: false, copayPercent: 10, subLimits: { cataract: 35000, knee: 140000 } },
  };

  claims = {
    "CLM-2041": {
      id: "CLM-2041", policyId: "POL-882", patientName: "Rajesh Verma", age: 39,
      hospitalName: "Fortis Hospital, Sector 62 Noida", procedure: "Laparoscopic Appendectomy", procedureTag: "general_surgery",
      admissionDate: "2026-12-02", dischargeDate: "2026-12-05", roomCategory: "Deluxe Suite", roomRatePerDay: 9000, daysStayed: 3,
      clinicalSummary: "Acute appendicitis confirmed via USG abdomen. Emergency laparoscopic appendectomy performed under general anesthesia. Patient chose Deluxe Suite upgrade (Rs.9,000/day vs Rs.5,000/day cap).",
      status: "PENDING_TPA", authCode: null, exceptionAmount: 0, exceptionReason: "", adjudication: null,
      items: [
        { code: "RM-01", description: "Deluxe Room Rent (3 days @ Rs.9,000/day)", category: "ROOM_RENT", billed: 27000 },
        { code: "SR-01", description: "Lead Surgeon Operative Fee", category: "ASSOCIATED_MEDICAL", billed: 54000 },
        { code: "OT-01", description: "Operation Theatre & Anesthesia Charges", category: "ASSOCIATED_MEDICAL", billed: 45000 },
        { code: "DG-01", description: "USG Abdomen, Blood Panel & Pathology", category: "ASSOCIATED_MEDICAL", billed: 18000 },
        { code: "PH-01", description: "IV Antibiotics, Analgesics & Pharmacy", category: "PHARMACY", billed: 29000 },
        { code: "NP-01", description: "PPE Kit, Surgical Gloves & Hand Sanitizer", category: "NON_PAYABLE", billed: 6400 },
        { code: "NP-02", description: "Admission File Charges & Attendant Meals", category: "NON_PAYABLE", billed: 5200 },
      ],
    },
    "CLM-2042": {
      id: "CLM-2042", policyId: "POL-419", patientName: "Sunita Devi", age: 68,
      hospitalName: "Max Super Speciality, Saket", procedure: "Phaco Cataract Surgery (Right Eye + Multifocal IOL)", procedureTag: "cataract",
      admissionDate: "2026-12-05", dischargeDate: "2026-12-05", roomCategory: "Daycare Suite", roomRatePerDay: 4500, daysStayed: 1,
      clinicalSummary: "Age-related senile cataract (RE). Daycare phacoemulsification with foldable IOL completed smoothly. Policy carries Rs.40,000 cataract sub-limit and 10% senior co-pay.",
      status: "PENDING_TPA", authCode: null, exceptionAmount: 0, exceptionReason: "", adjudication: null,
      items: [
        { code: "RM-01", description: "Daycare Recovery Room", category: "ROOM_RENT", billed: 4500 },
        { code: "SR-01", description: "Ophthalmic Surgeon & Phaco Package", category: "ASSOCIATED_MEDICAL", billed: 34000 },
        { code: "IM-01", description: "Imported Multifocal Intraocular Lens", category: "PHARMACY", billed: 24500 },
        { code: "NP-01", description: "Disposable Eye Drape, Gloves & Registration Fee", category: "NON_PAYABLE", billed: 5400 },
      ],
    },
    "CLM-2043": {
      id: "CLM-2043", policyId: "POL-905", patientName: "Arjun Malhotra", age: 46,
      hospitalName: "Indraprastha Apollo, New Delhi", procedure: "Emergency Coronary Angioplasty (PTCA + DES Stent)", procedureTag: "cardiac",
      admissionDate: "2026-12-01", dischargeDate: "2026-12-05", roomCategory: "Single Private + CCU", roomRatePerDay: 12000, daysStayed: 4,
      clinicalSummary: "Acute STEMI presentation. Emergency primary PTCA with drug-eluting stent to LAD. Corporate Platinum plan has no room rent cap and 0% co-pay.",
      status: "PENDING_TPA", authCode: null, exceptionAmount: 0, exceptionReason: "", adjudication: null,
      items: [
        { code: "RM-01", description: "CCU + Single Private Room (4 days)", category: "ROOM_RENT", billed: 48000 },
        { code: "SR-01", description: "Interventional Cardiologist & Cath Lab", category: "ASSOCIATED_MEDICAL", billed: 148000 },
        { code: "IM-01", description: "NPPA-Capped Drug Eluting Stent & Catheters", category: "PHARMACY", billed: 102000 },
        { code: "PH-01", description: "Cardiac ICU Pharmacy & Anticoagulants", category: "PHARMACY", billed: 37800 },
        { code: "NP-01", description: "Digital Thermometer, Bio-Medical Waste & Attendant Diet", category: "NON_PAYABLE", billed: 6200 },
      ],
    },
    "CLM-2044": {
      id: "CLM-2044", policyId: "POL-771", patientName: "Meera Nair", age: 54,
      hospitalName: "Medanta The Medicity, Gurugram", procedure: "Arthroscopic ACL Knee Reconstruction", procedureTag: "knee",
      admissionDate: "2026-12-03", dischargeDate: "2026-12-05", roomCategory: "Super Deluxe Room", roomRatePerDay: 7500, daysStayed: 2,
      clinicalSummary: "Complete ACL tear right knee. Arthroscopic ligament reconstruction completed. Room rent exceeded Rs.5,000/day cap; subject to proportionate deduction and 10% co-pay.",
      status: "PENDING_TPA", authCode: null, exceptionAmount: 0, exceptionReason: "", adjudication: null,
      items: [
        { code: "RM-01", description: "Super Deluxe Room (2 days @ Rs.7,500/day)", category: "ROOM_RENT", billed: 15000 },
        { code: "SR-01", description: "Orthopedic Surgeon & OT Suite", category: "ASSOCIATED_MEDICAL", billed: 112000 },
        { code: "IM-01", description: "Titanium Interference Screws & Graft Kit", category: "PHARMACY", billed: 58000 },
        { code: "DG-01", description: "Pre-Op MRI Knee & Physiotherapy", category: "ASSOCIATED_MEDICAL", billed: 22500 },
        { code: "NP-01", description: "Gloves, Sanitizer, Admission & File Charges", category: "NON_PAYABLE", billed: 8000 },
      ],
    },
  };

  auditLog = [];
  addAudit("SYSTEM", "PREVIEW_BOOT", "ClaimGraft Desk started in demo mode. Set VITE_GRAFT_MODE=live to use the configured Graftcode WebSockets.");
};

seed();

const runIrdaiCalc = (claim, policy) => {
  const roomCap = Number(policy.roomRentCapPerDay || 0);
  const actualRoom = Number(claim.roomRatePerDay || 0);
  const propRatio = !policy.roomRentCapWaived && roomCap > 0 && actualRoom > roomCap ? roomCap / actualRoom : 1.0;

  let totalBilled = 0;
  let subtotalPayable = 0;
  let leakageSaved = 0;
  const breakdown = [];

  for (const it of claim.items) {
    const billed = Math.round(Number(it.billed || 0));
    totalBilled += billed;
    const isNP = it.category === "NON_PAYABLE" || IRDAI_NON_PAYABLES.some((k) => it.description.toLowerCase().includes(k));
    let payable = billed, deduction = 0, rule = "Approved 100% under policy coverage";

    if (isNP) {
      payable = 0; deduction = billed; leakageSaved += deduction;
      rule = "IRDAI Non-Payable Consumable / Admin Exclusion";
    } else if (it.category === "ROOM_RENT" && propRatio < 1) {
      payable = Math.round(billed * propRatio); deduction = billed - payable; leakageSaved += deduction;
      rule = `Room Rent Cap Rs.${roomCap.toLocaleString("en-IN")}/day vs Rs.${actualRoom.toLocaleString("en-IN")}/day (${(propRatio * 100).toFixed(1)}%)`;
    } else if (it.category === "ASSOCIATED_MEDICAL" && propRatio < 1) {
      payable = Math.round(billed * propRatio); deduction = billed - payable; leakageSaved += deduction;
      rule = `Proportionate Deduction (${(propRatio * 100).toFixed(1)}%) due to Room Upgrade`;
    } else if (it.category === "PHARMACY") {
      rule = "Approved 100% (Medicines/Implants exempt from proportionate deduction)";
    }

    subtotalPayable += payable;
    breakdown.push({ ...it, billed, deduction, payable, rule });
  }

  const subCap = policy.subLimits?.[claim.procedureTag];
  if (subCap && subtotalPayable > subCap) {
    const d = subtotalPayable - subCap;
    subtotalPayable = subCap;
    leakageSaved += d;
    breakdown.push({
      code: "SUB-CAP", description: `Policy Disease Sub-Limit (${claim.procedureTag} max Rs.${subCap.toLocaleString("en-IN")})`,
      category: "POLICY_RULE", billed: 0, deduction: d, payable: 0, rule: `Sub-limit cap per ${policy.planName}`,
    });
  }

  if (policy.copayPercent > 0 && subtotalPayable > 0) {
    const cp = Math.round(subtotalPayable * (policy.copayPercent / 100));
    subtotalPayable -= cp;
    breakdown.push({
      code: "COPAY", description: `Mandatory Policy Co-Pay (${policy.copayPercent}%)`,
      category: "POLICY_RULE", billed: 0, deduction: cp, payable: 0, rule: `${policy.copayPercent}% co-payment borne by insured`,
    });
  }

  const approvedAmount = Math.min(totalBilled, Math.min(subtotalPayable, policy.balanceAvailable) + Number(claim.exceptionAmount || 0));
  const patientCopay = Math.max(0, totalBilled - approvedAmount);
  return { totalBilled, approvedAmount, patientCopay, leakageSaved, propRatio, breakdown };
};

export const localSimulator = {
  async getDeskSnapshot() {
    const list = Object.values(claims).map((c) => ({ ...c, totalBilled: totalBilledOf(c), policy: policies[c.policyId] }));
    const adj = list.filter((c) => c.adjudication);
    return {
      engine: "Node.js 24 PolicyRuleCore (Preview Mirror)",
      restEndpointsCount: 0,
      timestamp: nowIst(),
      kpis: {
        totalClaims: list.length,
        adjudicatedCount: adj.length,
        pendingCount: list.length - adj.length,
        totalLeakageSaved: adj.reduce((s, c) => s + c.adjudication.leakageSaved, 0),
        totalApprovedPayout: adj.reduce((s, c) => s + c.adjudication.approvedAmount, 0),
        avgApprovalSeconds: adj.length ? 2.1 : 0,
        manualIndustryHours: 6.5,
      },
      policies: Object.values(policies),
      claims: list,
      auditLog: [...auditLog],
    };
  },

  async adjudicateClaim(claimId) {
    const c = claims[claimId];
    if (!c) return { ok: false, error: "Claim not found" };
    const p = policies[c.policyId];
    const calc = runIrdaiCalc(c, p);
    const authCode = c.authCode || `AUTH-CG-${++authSeq}`;
    const summary =
      `Cashless pre-auth approved for ₹${calc.approvedAmount.toLocaleString("en-IN")} out of ₹${calc.totalBilled.toLocaleString("en-IN")} billed under ${p.insurer} (${p.planName}). ` +
      `Prevented ₹${calc.leakageSaved.toLocaleString("en-IN")} in IRDAI non-payables` +
      (calc.propRatio < 1 ? ` and room-rent proportionate deductions (${(calc.propRatio * 100).toFixed(1)}%).` : ".");

    c.status = "PREAUTH_APPROVED";
    c.authCode = authCode;
    c.adjudication = { adjudicatedAt: nowIst(), ...calc, summary };
    addAudit("PYTHON_AI_GRAFT", "PREAUTH_ISSUED", `${c.id} (${c.patientName}): Approved ₹${calc.approvedAmount.toLocaleString("en-IN")} | Leakage Prevented ₹${calc.leakageSaved.toLocaleString("en-IN")} | ${authCode}`);
    return { ok: true, claimId: c.id, authCode, ...calc, summary };
  },

  async adjudicateAllPending() {
    const pending = Object.values(claims).filter((c) => c.status === "PENDING_TPA").map((c) => c.id);
    if (!pending.length) return { ok: true, processed: 0, reply: "All hospital claims are already adjudicated." };
    let saved = 0;
    for (const id of pending) {
      const r = await this.adjudicateClaim(id);
      saved += r.leakageSaved || 0;
    }
    return { ok: true, processed: pending.length, totalLeakageSaved: saved, reply: `Batch-adjudicated ${pending.length} cashless bills in 1.8s. Prevented ₹${saved.toLocaleString("en-IN")} in billing leakage.` };
  },

  async submitHospitalBill(payload) {
    const newId = `CLM-${++claimSeq}`;
    claims[newId] = {
      id: newId,
      policyId: payload.policyId || "POL-882",
      patientName: payload.patientName || "Vikram Singh",
      age: 41,
      hospitalName: payload.hospitalName || "Jaypee Hospital, Sector 128 Noida",
      procedure: payload.procedure || "Laparoscopic Gallbladder Removal",
      procedureTag: "general_surgery",
      admissionDate: "2026-12-04",
      dischargeDate: "2026-12-05",
      roomCategory: Number(payload.roomRatePerDay) > 5000 ? "Deluxe Suite" : "Standard Private",
      roomRatePerDay: Number(payload.roomRatePerDay || 8000),
      daysStayed: Number(payload.daysStayed || 2),
      clinicalSummary: `Live cashless discharge bill submitted from ${payload.hospitalName} for ${payload.procedure}.`,
      status: "PENDING_TPA",
      authCode: null, exceptionAmount: 0, exceptionReason: "", adjudication: null,
      items: payload.items,
    };
    addAudit("HOSPITAL_DESK", "BILL_SUBMITTED", `New live bill ${newId} submitted from ${claims[newId].hospitalName}`);
    return { ok: true, claimId: newId };
  },

  async approveException(claimId, amount, reason) {
    const c = claims[claimId];
    if (!c) return { ok: false, error: "Claim not found" };
    const delta = Math.round(Number(amount || 0));
    c.exceptionAmount += delta;
    c.exceptionReason = reason || "Medical Officer Exception";
    if (c.adjudication) {
      const tb = totalBilledOf(c);
      c.adjudication.approvedAmount = Math.min(tb, c.adjudication.approvedAmount + delta);
      c.adjudication.patientCopay = Math.max(0, tb - c.adjudication.approvedAmount);
      c.adjudication.summary += ` | Exception +₹${delta.toLocaleString("en-IN")} granted (${c.exceptionReason}).`;
    }
    addAudit("MCP_CLAIMS_OFFICER", "APPROVE_EXCEPTION", `Granted +₹${delta.toLocaleString("en-IN")} exception on ${c.id}`);
    return { ok: true, reply: `Granted +₹${delta.toLocaleString("en-IN")} medical exception on ${c.id}.` };
  },

  async waiveRoomRentCap(policyId) {
    const p = policies[policyId];
    if (!p) return { ok: false, error: "Policy not found" };
    p.roomRentCapWaived = true;
    p.roomRentCapPerDay = 0;
    const affected = [];
    Object.values(claims).forEach((c) => {
      if (c.policyId === policyId) { c.status = "PENDING_TPA"; c.adjudication = null; affected.push(c.id); }
    });
    addAudit("MCP_UNDERWRITER", "WAIVE_ROOM_CAP", `Waived room-rent cap on ${policyId}; re-queued ${affected.join(", ")}`);
    return { ok: true, reply: `Waived room-rent cap on ${policyId}.` };
  },

  async executeCopilotCommand(prompt) {
    const low = prompt.toLowerCase();
    const clm = (low.match(/clm-\d{4}/)?.[0] || "CLM-2041").toUpperCase();
    const pol = (low.match(/pol-\d{3}/)?.[0] || "POL-882").toUpperCase();
    const amt = Number(low.replace(/,/g, "").match(/(?:rs\.?|₹|\b)(\d{3,6})/)?.[1] || 4500);

    if (/reset|restore/.test(low)) { seed(); return { ok: true, reply: "Restored all 4 hospital bills to pending baseline." }; }
    if (/waive|remove cap|room cap/.test(low)) {
      await this.waiveRoomRentCap(pol);
      if (/re-adjudicate|recalculate|audit/.test(low)) {
        const b = await this.adjudicateAllPending();
        return { ok: true, reply: `Waived room-rent cap on ${pol} and re-adjudicated! ${b.reply}` };
      }
      return { ok: true, reply: `Waived room-rent proportionate cap on ${pol}. Click Adjudicate to recalculate payout.` };
    }
    if (/exception|extra|grant/.test(low)) {
      return await this.approveException(clm, amt, "TPA Co-Pilot Override");
    }
    if (/clm-\d{4}/.test(low)) {
      const r = await this.adjudicateClaim(clm);
      return { ok: true, reply: r.summary };
    }
    return await this.adjudicateAllPending();
  },

  async resetDemoData() {
    seed();
    return { ok: true };
  },
};
