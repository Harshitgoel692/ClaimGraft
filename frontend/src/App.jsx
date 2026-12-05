import React, { useEffect, useState, useCallback } from "react";
import {
  Bot,
  Building2,
  CheckCircle2,
  Clock,
  Code2,
  FileCheck2,
  FilePlus2,
  IndianRupee,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react";
import { graftClient, IS_LIVE_GRAFT_MODE, PYTHON_HOST } from "./graftClient.js";
import { CodeProofModal } from "./components/CodeProofModal.jsx";

const inr = (n) => `₹${Math.round(Number(n || 0)).toLocaleString("en-IN")}`;

export default function App() {
  const [desk, setDesk] = useState(null);
  const [selectedId, setSelectedId] = useState("CLM-2041");
  const [loadingId, setLoadingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [commandInput, setCommandInput] = useState("");
  const [showProof, setShowProof] = useState(false);
  const [copilotFeed, setCopilotFeed] = useState(() =>
    IS_LIVE_GRAFT_MODE
      ? []
      : [
          {
            role: "agent",
            time: "DEMO",
            text: "Demo Co-Pilot simulator active. Select a sample claim or try a simulated underwriter command.",
          },
        ],
  );

  const refreshDesk = useCallback(async () => {
    try {
      const data = await graftClient.getDeskSnapshot();
      setDesk(data);
      setErrorMsg("");
    } catch (err) {
      setErrorMsg(err?.message || "Cannot reach Graftcode Gateway");
    }
  }, []);

  useEffect(() => {
    refreshDesk();
  }, [refreshDesk]);

  const pushLog = (role, text) => {
    const time = new Date().toLocaleTimeString("en-IN", { hour12: false, timeZone: "Asia/Kolkata" });
    setCopilotFeed((prev) => [{ role, time, text }, ...prev].slice(0, 14));
  };

  const handleAdjudicateOne = async (claimId) => {
    setLoadingId(claimId);
    try {
      const res = await graftClient.adjudicateClaim(claimId);
      if (res.ok) {
        pushLog("agent", `[${claimId}] ${res.summary}`);
      } else {
        pushLog("error", res.error || "Adjudication failed");
      }
      await refreshDesk();
    } catch (err) {
      pushLog("error", err?.message || "Adjudication call failed");
    } finally {
      setLoadingId(null);
    }
  };

  const handleAdjudicateAll = async () => {
    setLoadingId("ALL");
    try {
      const res = await graftClient.adjudicateAllPending();
      pushLog("agent", res.reply || JSON.stringify(res));
      await refreshDesk();
    } catch (err) {
      pushLog("error", err?.message || "Batch adjudication failed");
    } finally {
      setLoadingId(null);
    }
  };

  const handleInjectLiveBill = async () => {
    setLoadingId("NEW");
    try {
      const res = await graftClient.submitHospitalBill({
        policyId: "POL-882",
        hospitalName: "Jaypee Hospital, Sector 128 Noida",
        patientName: "Rajesh Verma",
        procedure: "Laparoscopic Gallbladder Surgery (Cholecystectomy)",
        roomRatePerDay: 8500,
        daysStayed: 2,
        items: [
          { code: "RM-01", description: "Deluxe Room (2 days @ Rs.8,500/day)", category: "ROOM_RENT", billed: 17000 },
          { code: "SR-01", description: "GI Surgeon & OT Package", category: "ASSOCIATED_MEDICAL", billed: 68000 },
          { code: "PH-01", description: "Post-Op Antibiotics & Consumable Meds", category: "PHARMACY", billed: 21000 },
          { code: "NP-01", description: "PPE Kit, Gloves, Thermometer & File Charges", category: "NON_PAYABLE", billed: 7400 },
        ],
      });
      if (res.ok && res.claimId) {
        setSelectedId(res.claimId);
        pushLog("system", `New live bill ${res.claimId} received from Jaypee Hospital, Noida (₹1,13,400 billed).`);
      } else {
        pushLog("error", res.error || "Could not submit bill");
      }
      await refreshDesk();
    } catch (err) {
      pushLog("error", err?.message || "Could not submit bill");
    } finally {
      setLoadingId(null);
    }
  };

  const handleReset = async () => {
    try {
      const res = await graftClient.resetDemoData();
      if (!res.ok) {
        pushLog("error", res.error || "Could not reset demo data");
        return;
      }
      setSelectedId("CLM-2041");
      pushLog("system", "PolicyRuleCore.resetDemoData() -> Reset to 4 pending hospital bills.");
      await refreshDesk();
    } catch (err) {
      pushLog("error", err?.message || "Could not reset demo data");
    }
  };

  const handleCommand = async (e) => {
    e.preventDefault();
    const prompt = commandInput.trim();
    if (!prompt) return;
    setCommandInput("");
    pushLog("user", prompt);
    setLoadingId("CMD");
    try {
      const res = await graftClient.executeCopilotCommand(prompt);
      pushLog("agent", res.reply || JSON.stringify(res));
      await refreshDesk();
    } catch (err) {
      pushLog("error", err?.message || "Co-pilot command failed");
    } finally {
      setLoadingId(null);
    }
  };

  const claims = desk?.claims || [];
  const selected = claims.find((c) => c.id === selectedId) || claims[0] || null;
  const adj = selected?.adjudication || null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* HEADER */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/90 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl border bg-teal-500/15 border-teal-500/40 text-teal-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-white">ClaimGraft</h1>
                <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-teal-300 border border-slate-700">
                  REST APIs: 0
                </span>
                <span className="hidden sm:inline-block text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-900 text-slate-400 border border-slate-800">
                  IRDAI Cashless TPA Engine
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Instant Cashless Pre-Auth & Hospital Bill Adjudicator • Node.js 24 ↔ Python 3.11 ↔ React via Graftcode
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {IS_LIVE_GRAFT_MODE ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded-full bg-teal-500/15 text-teal-300 border border-teal-500/30">
                <span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse" />
                LIVE MODE • Python Graft ({PYTHON_HOST.replace("ws://", "")})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                DEMO MODE (local simulator)
              </span>
            )}

            <button
              onClick={() => setShowProof(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
            >
              <Code2 className="w-3.5 h-3.5 text-sky-400" />
              Show Code: 0 REST APIs
            </button>

            {!IS_LIVE_GRAFT_MODE && (
              <button
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reset Queue
              </button>
            )}
          </div>
        </div>
      </header>

      {errorMsg && (
        <div className="max-w-[1440px] mx-auto w-full px-4 sm:px-6 pt-4">
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 font-mono">
            Gateway Connection Error: {errorMsg}
          </div>
        </div>
      )}

      {/* KPI STRIP */}
      <section className="max-w-[1440px] mx-auto w-full px-4 sm:px-6 pt-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard
            label="Billing Leakage Prevented"
            value={inr(desk?.kpis.totalLeakageSaved || 0)}
            sub="Non-payables + room-cap overages caught"
            accent="teal"
            icon={IndianRupee}
          />
          <KpiCard
            label="Cashless Payout Approved"
            value={inr(desk?.kpis.totalApprovedPayout || 0)}
            sub={`${desk?.kpis.adjudicatedCount || 0} of ${desk?.kpis.totalClaims || 0} bills cleared`}
            accent="sky"
            icon={FileCheck2}
          />
          <KpiCard
            label="Discharge Approval Time"
            value={desk?.kpis.adjudicatedCount ? `${desk.kpis.avgApprovalSeconds} sec` : "Instant"}
            sub="Down from 6.5 hrs manual TPA average"
            accent="emerald"
            icon={Clock}
          />
          <KpiCard
            label="Pending Hospital Queue"
            value={`${desk?.kpis.pendingCount ?? 0} Claims`}
            sub="Ready for Python -> Node.js Graft audit"
            accent="amber"
            icon={Building2}
          />
        </div>
      </section>

      {/* MAIN 3-COLUMN WORKBENCH */}
      <main className="max-w-[1440px] mx-auto w-full px-4 sm:px-6 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1">
        {/* LEFT (3 cols): HOSPITAL CLAIMS QUEUE */}
        <div className="lg:col-span-3 flex flex-col gap-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Cashless Claims Queue
              </h2>
              {!IS_LIVE_GRAFT_MODE && (
                <button
                  onClick={handleInjectLiveBill}
                  disabled={loadingId === "NEW"}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-teal-300 border border-slate-700 transition"
                >
                  <FilePlus2 className="w-3 h-3" />
                  + New Bill
                </button>
              )}
            </div>

            {!IS_LIVE_GRAFT_MODE && (
              <button
                onClick={handleAdjudicateAll}
                disabled={loadingId !== null}
                className="w-full rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white font-bold text-xs py-2.5 px-3 shadow-lg shadow-teal-950/50 transition flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                {loadingId === "ALL" ? "Adjudicating Queue..." : "Adjudicate All Pending Claims"}
              </button>
            )}

            <div className="space-y-2">
              {claims.map((c) => {
                const isSelected = selected?.id === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full text-left rounded-xl border p-3 transition ${
                      isSelected
                        ? "border-teal-500/60 bg-teal-500/10"
                        : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-white">{c.id}</span>
                      <StatusBadge status={c.status} />
                    </div>
                    <div className="text-xs font-semibold text-slate-200 mt-1 truncate">
                      {c.patientName} • {c.policyId}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">{c.hospitalName}</div>
                    <div className="flex items-center justify-between mt-2 text-xs font-mono">
                      <span className="text-slate-400">Billed: {inr(c.totalBilled)}</span>
                      {c.adjudication ? (
                        <span className="text-teal-400 font-bold">OK: {inr(c.adjudication.approvedAmount)}</span>
                      ) : (
                        <span className="text-amber-400">Pending</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* CENTER (5 cols): BILL ADJUDICATION & PRE-AUTH SHEET */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {selected && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-extrabold text-white">{selected.procedure}</h2>
                    <StatusBadge status={selected.status} />
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    {selected.patientName} ({selected.age} yrs) • {selected.hospitalName}
                  </p>
                  <p className="text-xs text-slate-300 mt-2 bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 leading-relaxed">
                    {selected.clinicalSummary}
                  </p>
                </div>
              </div>

              {/* Policy Rules Strip */}
              {selected.policy && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <RuleBox label="Insurer & Plan" value={selected.policy.insurer} sub={selected.policy.planName} />
                  <RuleBox
                    label="Room Rent Cap"
                    value={selected.policy.roomRentCapWaived || selected.policy.roomRentCapPerDay === 0 ? "NO CAP" : `${inr(selected.policy.roomRentCapPerDay)}/day`}
                    sub={`Actual: ${inr(selected.roomRatePerDay)}/day`}
                    warn={!selected.policy.roomRentCapWaived && selected.policy.roomRentCapPerDay > 0 && selected.roomRatePerDay > selected.policy.roomRentCapPerDay}
                  />
                  <RuleBox
                    label="Policy Co-Pay"
                    value={`${selected.policy.copayPercent}%`}
                    sub={`Sum Insured: ${inr(selected.policy.sumInsured)}`}
                  />
                  <RuleBox
                    label="Stay Duration"
                    value={`${selected.daysStayed} Day(s)`}
                    sub={selected.roomCategory}
                  />
                </div>
              )}

              {/* Primary Action CTA */}
              <button
                onClick={() => handleAdjudicateOne(selected.id)}
                disabled={loadingId !== null}
                className="w-full rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-500 hover:to-sky-500 disabled:opacity-50 text-white font-bold text-xs py-3 px-4 shadow-lg transition flex items-center justify-center gap-2"
              >
                <Zap className="w-4 h-4" />
                {loadingId === selected.id
                  ? "Adjudicating through Python Graft..."
                  : adj
                  ? `Re-Adjudicate ${selected.id} via Graftcode`
                  : IS_LIVE_GRAFT_MODE
                  ? `Adjudicate ${selected.id} via Python Graft`
                  : `Adjudicate ${selected.id} via demo simulator`}
              </button>

              {/* Line-by-Line Hospital Bill Breakdown */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Itemized Hospital Bill & IRDAI Rule Audit
                </h3>
                <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/70">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 text-[11px] text-slate-400 bg-slate-900/60">
                      <tr>
                        <th className="py-2 px-3">Hospital Line Item</th>
                        <th className="py-2 px-2 text-right">Billed</th>
                        <th className="py-2 px-2 text-right">Deducted</th>
                        <th className="py-2 px-3 text-right">Payable</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70 font-mono">
                      {(adj ? adj.breakdown : selected.items).map((row, i) => (
                        <tr key={i} className="hover:bg-slate-900/40">
                          <td className="py-2 px-3 font-sans">
                            <div className="text-slate-200 font-medium">{row.description}</div>
                            {row.rule && (
                              <div className={`text-[10px] mt-0.5 ${row.deduction > 0 ? "text-rose-400" : "text-teal-400"}`}>
                                {row.rule}
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-2 text-right text-slate-300">
                            {row.billed ? inr(row.billed) : "—"}
                          </td>
                          <td className={`py-2 px-2 text-right ${row.deduction > 0 ? "text-rose-400 font-semibold" : "text-slate-500"}`}>
                            {adj ? (row.deduction > 0 ? `-${inr(row.deduction)}` : "₹0") : "—"}
                          </td>
                          <td className="py-2 px-3 text-right text-emerald-400 font-semibold">
                            {adj ? inr(row.payable) : "Pending"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* CASHLESS PRE-AUTH APPROVAL LETTER */}
              {adj && (
                <div className="rounded-xl border border-teal-500/40 bg-teal-950/25 p-4">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-extrabold text-teal-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-teal-400" />
                      CASHLESS PRE-AUTH APPROVED • {selected.authCode}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">{adj.adjudicatedAt}</span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed mb-3">{adj.summary}</p>
                  <div className="grid grid-cols-3 gap-2 font-mono text-xs pt-2 border-t border-teal-500/20">
                    <div>
                      <div className="text-[10px] text-slate-400">Insurer Cashless Payout</div>
                      <div className="text-sm font-extrabold text-teal-400">{inr(adj.approvedAmount)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Patient Co-Pay / Balance</div>
                      <div className="text-sm font-extrabold text-amber-300">{inr(adj.patientCopay)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Leakage Prevented</div>
                      <div className="text-sm font-extrabold text-rose-300">{inr(adj.leakageSaved)}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT (4 cols): LIVE SCOPE OR DEMO CO-PILOT + AUDIT LOG */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {IS_LIVE_GRAFT_MODE ? (
            <div className="rounded-2xl border border-teal-500/30 bg-slate-900/80 p-4 flex flex-col gap-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-teal-300">
                Live frontend scope
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Single-claim adjudication runs through the Python Graft, which reads and saves claim data through the Node Graft. Batch adjudication and Gemini/MCP Co-Pilot commands are not enabled in the live frontend.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-sky-500/30 bg-slate-900/80 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                  <Bot className="w-4 h-4 text-sky-400" />
                  Demo TPA Co-Pilot Simulator
                </h2>
                <span className="text-[10px] font-mono text-slate-400">Demo only</span>
              </div>

              <form onSubmit={handleCommand} className="flex gap-2">
                <input
                  type="text"
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  placeholder='e.g. "Approve ₹4500 exception on CLM-2041"'
                  className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
                />
                <button
                  type="submit"
                  disabled={loadingId !== null}
                  className="rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white px-3 py-2 text-xs font-semibold flex items-center gap-1 transition"
                >
                  <Send className="w-3.5 h-3.5" />
                  Run
                </button>
              </form>

              {/* Quick demo command suggestions */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  "Adjudicate all pending claims",
                  "Approve ₹4500 exception on CLM-2041",
                  "Waive room cap on POL-882 and re-adjudicate",
                ].map((preset) => (
                  <button
                    key={preset}
                    onClick={() => setCommandInput(preset)}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700/80 transition"
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                {copilotFeed.map((item, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl px-3 py-2 text-xs border ${
                      item.role === "user"
                        ? "bg-sky-500/10 border-sky-500/30 text-sky-200"
                        : item.role === "error"
                        ? "bg-rose-500/10 border-rose-500/30 text-rose-200"
                        : item.role === "system"
                        ? "bg-slate-950 border-slate-800 text-slate-400 font-mono"
                        : "bg-teal-500/10 border-teal-500/30 text-teal-100"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] opacity-70 mb-0.5 font-mono">
                      <span className="uppercase font-bold">{item.role}</span>
                      <span>{item.time}</span>
                    </div>
                    <div className="leading-relaxed">{item.text}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 flex-1">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5 flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-slate-400" />
              Node.js Policy Core Audit Trail
            </h2>
            <div className="max-h-60 overflow-y-auto space-y-1.5 font-mono text-[11px] pr-1">
              {(desk?.auditLog || []).map((a, idx) => (
                <div key={idx} className="rounded-lg bg-slate-950/70 border border-slate-800/70 px-2.5 py-1.5">
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="text-teal-400 font-semibold">{a.action}</span>
                    <span>{a.time}</span>
                  </div>
                  <div className="text-slate-300 mt-0.5">{a.detail}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      <CodeProofModal open={showProof} onClose={() => setShowProof(false)} />
    </div>
  );
}

function KpiCard({ label, value, sub, accent, icon: Icon }) {
  const colors = {
    teal: "text-teal-400 border-teal-500/30 bg-teal-500/10",
    sky: "text-sky-400 border-sky-500/30 bg-sky-500/10",
    emerald: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
    amber: "text-amber-400 border-amber-500/30 bg-amber-500/10",
  };
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-slate-400">{label}</span>
        <span className={`p-1.5 rounded-lg border ${colors[accent]}`}>
          <Icon className="w-3.5 h-3.5" />
        </span>
      </div>
      <div className="mt-2 text-xl font-extrabold font-mono tracking-tight text-white">{value}</div>
      <div className="text-[10px] text-slate-500 mt-0.5">{sub}</div>
    </div>
  );
}

function RuleBox({ label, value, sub, warn }) {
  return (
    <div className={`rounded-xl border px-3 py-2 ${warn ? "border-rose-500/40 bg-rose-500/10" : "border-slate-800 bg-slate-950/60"}`}>
      <div className="text-[10px] text-slate-400">{label}</div>
      <div className={`font-bold mt-0.5 truncate ${warn ? "text-rose-300" : "text-slate-100"}`}>{value}</div>
      <div className="text-[10px] text-slate-500 truncate">{sub}</div>
    </div>
  );
}

function StatusBadge({ status }) {
  const isApproved = status === "PREAUTH_APPROVED";
  return (
    <span
      className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded border ${
        isApproved
          ? "bg-teal-500/15 text-teal-300 border-teal-500/30"
          : "bg-amber-500/15 text-amber-300 border-amber-500/30"
      }`}
    >
      {isApproved ? "PRE-AUTH OK" : "PENDING TPA"}
    </span>
  );
}
