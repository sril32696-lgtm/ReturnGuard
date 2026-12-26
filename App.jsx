import { useEffect, useMemo, useState } from "react";
import { api } from "./api";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bot,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cpu,
  DollarSign,
  Eye,
  FileText,
  Filter,
  FlaskConical,
  Info,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Pause,
  Play,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Unlock,
  Upload,
  UserCheck,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const MODEL_NAME = "gpt-4o-mini (simulated)";
const PROMPT_VERSION = "v2.4.1";

const daysAgoIso = (days) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
};

const nowIso = () => new Date().toISOString();

const fmtMoney = (n) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

const fmtShortDate = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

const fmtTime = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
};

const SEED_ORDERS = [
  { orderId: "ORD-1001", customerId: "CUST-201", customerName: "Alice Chen", customerEmail: "alice.chen@example.com", productName: "Pulse Pro Wireless Headphones", amount: 149.99, purchaseDate: daysAgoIso(6), priorRefunds: 0 },
  { orderId: "ORD-1002", customerId: "CUST-202", customerName: "Marcus Vance", customerEmail: "m.vance@example.com", productName: "Chronos Smart Watch Ultra", amount: 899.0, purchaseDate: daysAgoIso(10), priorRefunds: 0 },
  { orderId: "ORD-1003", customerId: "CUST-203", customerName: "Priya Nair", customerEmail: "priya.nair@example.com", productName: "KeyForge Mechanical Keyboard", amount: 119.5, purchaseDate: daysAgoIso(4), priorRefunds: 1 },
  { orderId: "ORD-1004", customerId: "CUST-204", customerName: "Devon Brooks", customerEmail: "devon.b@example.com", productName: "Apex 27-inch Gaming Monitor", amount: 320.0, purchaseDate: daysAgoIso(8), priorRefunds: 5 },
  { orderId: "ORD-1005", customerId: "CUST-205", customerName: "Sofia Martinez", customerEmail: "sofia.m@example.com", productName: "AeroStride Running Shoes", amount: 94.0, purchaseDate: daysAgoIso(5), priorRefunds: 0 },
  { orderId: "ORD-1006", customerId: "CUST-206", customerName: "Liam O'Connor", customerEmail: "liam.oc@example.com", productName: "BrewMaster Burr Grinder", amount: 68.0, purchaseDate: daysAgoIso(48), priorRefunds: 0 },
  { orderId: "ORD-1007", customerId: "CUST-207", customerName: "Maya Patel", customerEmail: "maya.p@example.com", productName: "UrbanSlim Laptop Sleeve", amount: 45.0, purchaseDate: daysAgoIso(3), priorRefunds: 0 },
  { orderId: "ORD-1008", customerId: "CUST-208", customerName: "Noah Takahashi", customerEmail: "noah.t@example.com", productName: "SonicDock USB-C Hub", amount: 129.0, purchaseDate: daysAgoIso(11), priorRefunds: 1 },
];

const INITIAL_POLICY = {
  version: "POL-3.2",
  returnWindowDays: 30,
  maxAutoApproveAmount: 250,
  highRiskThreshold: 60,
  requireEvidence: true,
  flagDuplicates: true,
  maxCustomerRefunds90d: 3,
  updatedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
  updatedBy: "Admin (Elena Rostova)",
};

const SCENARIOS = [
  { id: "SC-1", title: "Legitimate Refund", badge: "Low Risk", color: "from-emerald-500 to-teal-500", description: "Valid order within return window, low amount, evidence attached.", expectedOutcome: "Approved", payload: { customerName: "Maya Patel", customerEmail: "maya.p@example.com", orderId: "ORD-1007", productName: "UrbanSlim Laptop Sleeve", purchaseDate: daysAgoIso(3), refundAmount: 45.0, returnReason: "Wrong Size", description: "Sleeve is slightly too tight for my 16-inch laptop. Unopened tags intact.", evidenceName: "sleeve_photo_01.jpg" } },
  { id: "SC-2", title: "Duplicate Refund", badge: "Fraud Pattern", color: "from-rose-500 to-pink-600", description: "Order ORD-1003 already has an active/approved refund request.", expectedOutcome: "Human Review Required", payload: { customerName: "Priya Nair", customerEmail: "priya.nair@example.com", orderId: "ORD-1003", productName: "KeyForge Mechanical Keyboard", purchaseDate: daysAgoIso(4), refundAmount: 119.5, returnReason: "Defective Product", description: "Submitting refund request again because I have not seen the credit.", evidenceName: "keyboard_receipt.pdf" } },
  { id: "SC-3", title: "Expensive Refund", badge: "Over Limit", color: "from-amber-500 to-orange-500", description: "Valid high-value item exceeding the configured auto-approval limit.", expectedOutcome: "Human Review Required", payload: { customerName: "Marcus Vance", customerEmail: "m.vance@example.com", orderId: "ORD-1002", productName: "Chronos Smart Watch Ultra", purchaseDate: daysAgoIso(10), refundAmount: 899.0, returnReason: "Changed Mind", description: "Prefer a smaller dial size; watch is factory sealed with invoice.", evidenceName: "watch_box_seal.png" } },
  { id: "SC-4", title: "Suspicious Frequency", badge: "High Risk", color: "from-purple-600 to-fuchsia-600", description: "Customer Devon Brooks has 5 prior refunds in the last 90 days.", expectedOutcome: "Human Review Required", payload: { customerName: "Devon Brooks", customerEmail: "devon.b@example.com", orderId: "ORD-1004", productName: "Apex 27-inch Gaming Monitor", purchaseDate: daysAgoIso(8), refundAmount: 320.0, returnReason: "Item Not as Described", description: "Colors look slightly different from online listing.", evidenceName: "monitor_desk.jpg" } },
  { id: "SC-5", title: "Invalid Order ID", badge: "Policy Reject", color: "from-red-600 to-rose-700", description: "Submitted order ID does not exist in the commerce database.", expectedOutcome: "Rejected", payload: { customerName: "Ghost Buyer", customerEmail: "unknown@example.com", orderId: "ORD-9999", productName: "Luxury Soundbar", purchaseDate: daysAgoIso(2), refundAmount: 210.0, returnReason: "Defective Product", description: "Soundbar stopped working on arrival.", evidenceName: "photo.jpg" } },
  { id: "SC-6", title: "Missing Evidence", badge: "Incomplete", color: "from-blue-500 to-indigo-600", description: "Required photo or receipt document is omitted from the request.", expectedOutcome: "Human Review Required", payload: { customerName: "Sofia Martinez", customerEmail: "sofia.m@example.com", orderId: "ORD-1005", productName: "AeroStride Running Shoes", purchaseDate: daysAgoIso(5), refundAmount: 94.0, returnReason: "Damaged on Arrival", description: "Shoebox arrived crushed, forgot to attach photos.", evidenceName: "" } },
];

const CHART_COLORS = {
  purple: "#8b5cf6",
  emerald: "#10b981",
  amber: "#f59e0b",
  rose: "#f43f5e",
  cyan: "#06b6d4",
  indigo: "#6366f1",
};

function runGovernedPipeline(input, existingRequests, policy, automationPaused, requestId, createdAtIso) {
  const matchedOrder = SEED_ORDERS.find(
    (o) => o.orderId.toUpperCase() === input.orderId.trim().toUpperCase()
  );
  const customerId = matchedOrder ? matchedOrder.customerId : `CUST-UNK-${requestId.slice(-3)}`;
  const duplicateExists = existingRequests.some(
    (r) => r.orderId.toUpperCase() === input.orderId.trim().toUpperCase() && r.status !== "Reversed"
  );
  const missingEvidence = policy.requireEvidence && !input.evidenceName.trim();
  const missingFields =
    !input.customerName.trim() || !input.customerEmail.trim() || !input.description.trim() || input.refundAmount <= 0;

  const purchaseMs = new Date(input.purchaseDate).getTime();
  const refMs = new Date(createdAtIso).getTime();
  const daysSincePurchase = Number.isNaN(purchaseMs)
    ? 999
    : Math.max(0, Math.floor((refMs - purchaseMs) / 86400000));

  // Agent 1: Request Intake Agent
  const intakeTokens = 210 + Math.floor((input.description.length || 20) * 1.4);
  const intakeMs = 115 + ((input.orderId.length * 7) % 60);
  const intakeStatus = !matchedOrder || missingEvidence || missingFields ? "Warning" : "Success";
  const intakeSummary = !matchedOrder
    ? `Order ${input.orderId} not found in commerce database.`
    : missingEvidence
    ? `Order ${input.orderId} validated, but required supporting evidence is missing.`
    : `Validated customer ${input.customerName}, order ${input.orderId}, and evidence (${input.evidenceName}).`;

  // Agent 2: Policy Validation Agent
  const policyViolations = [];
  if (!matchedOrder) policyViolations.push("Order ID does not exist in order registry");
  if (daysSincePurchase > policy.returnWindowDays) {
    policyViolations.push(`Purchase age (${daysSincePurchase}d) exceeds ${policy.returnWindowDays}-day return window`);
  }
  if (input.refundAmount > policy.maxAutoApproveAmount) {
    policyViolations.push(`Refund amount (${fmtMoney(input.refundAmount)}) exceeds auto-approval cap (${fmtMoney(policy.maxAutoApproveAmount)})`);
  }
  if (missingEvidence) policyViolations.push("Required return evidence document is missing");
  if (matchedOrder && Math.abs(matchedOrder.amount - input.refundAmount) > 0.01) {
    policyViolations.push(`Claimed refund (${fmtMoney(input.refundAmount)}) differs from order total (${fmtMoney(matchedOrder.amount)})`);
  }

  const policyTokens = 290;
  const policyMs = 148 + policyViolations.length * 22;
  const policyStatus = policyViolations.length > 0 ? "Flagged" : "Success";
  const policySummary =
    policyViolations.length === 0
      ? `All ${policy.version} eligibility checks passed (${daysSincePurchase}d / ${policy.returnWindowDays}d window).`
      : `Detected ${policyViolations.length} policy constraint(s): ${policyViolations[0]}.`;

  // Agent 3: Fraud Detection Agent
  let riskScore = 10;
  const riskFactors = [];
  if (!matchedOrder) { riskScore += 55; riskFactors.push("Unverified order ID (+55 risk)"); }
  if (policy.flagDuplicates && duplicateExists) { riskScore += 52; riskFactors.push("Duplicate refund attempt on existing order ID (+52 risk)"); }
  if (matchedOrder && matchedOrder.priorRefunds >= policy.maxCustomerRefunds90d) {
    riskScore += 48;
    riskFactors.push(`High refund velocity: ${matchedOrder.priorRefunds} refunds in 90d (threshold ${policy.maxCustomerRefunds90d}) (+48 risk)`);
  } else if (matchedOrder && matchedOrder.priorRefunds >= 2) {
    riskScore += 18;
    riskFactors.push(`Elevated prior refund count (${matchedOrder.priorRefunds}) (+18 risk)`);
  }
  if (input.refundAmount > policy.maxAutoApproveAmount * 2) { riskScore += 22; riskFactors.push("Very high refund amount (>2x auto-approval cap) (+22 risk)"); }
  else if (input.refundAmount > policy.maxAutoApproveAmount) { riskScore += 12; riskFactors.push("Amount exceeds auto-approval threshold (+12 risk)"); }
  if (missingEvidence) { riskScore += 20; riskFactors.push("Missing photographic/document evidence (+20 risk)"); }
  if (daysSincePurchase > policy.returnWindowDays) { riskScore += 14; riskFactors.push("Outside normal return window (+14 risk)"); }
  if (riskFactors.length === 0) riskFactors.push("No suspicious velocity, duplication, or amount anomalies detected");
  riskScore = Math.min(99, Math.max(4, riskScore));

  const fraudTokens = 345;
  const fraudMs = 210 + Math.round(riskScore * 1.1);
  const fraudStatus = riskScore >= policy.highRiskThreshold ? "Flagged" : riskScore >= 35 ? "Warning" : "Success";
  const fraudSummary = `Calculated fraud risk score ${riskScore}/100. ${riskFactors[0]}.`;

  // Agent 4: Refund Decision Agent
  let status = "Approved";
  let aiRecommendation = "Approve";
  let explanation = "";

  if (!matchedOrder) {
    status = "Rejected";
    aiRecommendation = "Reject";
    explanation = `Governance rule: Order ID "${input.orderId}" could not be verified in the order database. Auto-rejected to prevent unauthorized payout.`;
  } else if (daysSincePurchase > policy.returnWindowDays) {
    status = "Rejected";
    aiRecommendation = "Reject";
    explanation = `Policy rule (${policy.version}): Purchase is ${daysSincePurchase} days old, exceeding the ${policy.returnWindowDays}-day return window.`;
  } else if (automationPaused) {
    status = "Human Review Required";
    aiRecommendation = riskScore >= policy.highRiskThreshold ? "Human Review" : "Approve";
    explanation = "Governance Kill Switch is ACTIVE: Automated approvals are paused. Escalated to human review queue.";
  } else if (duplicateExists && policy.flagDuplicates) {
    status = "Human Review Required";
    aiRecommendation = "Human Review";
    explanation = `Fraud governance rule: Order ${input.orderId} already has a refund record. Routed to human fraud specialist.`;
  } else if (missingEvidence || missingFields) {
    status = "Human Review Required";
    aiRecommendation = "Human Review";
    explanation = "Missing information rule: Required evidence or details are incomplete. Manual review requested before any payout.";
  } else if (input.refundAmount > policy.maxAutoApproveAmount) {
    status = "Human Review Required";
    aiRecommendation = "Human Review";
    explanation = `High-value governance rule: Refund (${fmtMoney(input.refundAmount)}) exceeds auto-approval cap (${fmtMoney(policy.maxAutoApproveAmount)}). Human sign-off required.`;
  } else if (riskScore >= policy.highRiskThreshold) {
    status = "Human Review Required";
    aiRecommendation = "Human Review";
    explanation = `Risk governance rule: Risk score ${riskScore}/100 exceeds threshold ${policy.highRiskThreshold}. Escalated for manual inspection.`;
  } else {
    status = "Approved";
    aiRecommendation = "Approve";
    explanation = `Eligible & low risk (${riskScore}/100) within ${policy.version} auto-approval limit (${fmtMoney(policy.maxAutoApproveAmount)}). Approved without issuing direct payout until settlement confirmation.`;
  }

  // Agent 5: Audit & Monitoring Agent
  const decisionTokens = 260;
  const decisionMs = 132;
  const auditTokens = 140;
  const auditMs = 64;
  const totalTokens = intakeTokens + policyTokens + fraudTokens + decisionTokens + auditTokens;
  const totalCostUsd = Number(((totalTokens / 1000) * 0.0018).toFixed(5));
  const processingMs = intakeMs + policyMs + fraudMs + decisionMs + auditMs;

  const mkExec = (idx, agentName, execStatus, executionMs, tokens, summary, outputJson) => ({
    id: `${requestId}-AG${idx}`,
    requestId,
    agentName,
    status: execStatus,
    executionMs,
    modelVersion: MODEL_NAME,
    promptVersion: PROMPT_VERSION,
    policyVersion: policy.version,
    tokens,
    costUsd: Number(((tokens / 1000) * 0.0018).toFixed(5)),
    summary,
    outputJson,
    timestamp: createdAtIso,
  });

  const agentTrace = [
    mkExec(1, "Request Intake Agent", intakeStatus, intakeMs, intakeTokens, intakeSummary, { orderFound: Boolean(matchedOrder), customerId, evidenceAttached: !missingEvidence, fieldsComplete: !missingFields }),
    mkExec(2, "Policy Validation Agent", policyStatus, policyMs, policyTokens, policySummary, { policyVersion: policy.version, daysSincePurchase, returnWindowDays: policy.returnWindowDays, violations: policyViolations }),
    mkExec(3, "Fraud Detection Agent", fraudStatus, fraudMs, fraudTokens, fraudSummary, { riskScore, duplicateDetected: duplicateExists, priorRefunds90d: matchedOrder ? matchedOrder.priorRefunds : 0, riskFactors }),
    mkExec(4, "Refund Decision Agent", status === "Approved" ? "Success" : status === "Rejected" ? "Flagged" : "Warning", decisionMs, decisionTokens, `Recommendation: ${aiRecommendation} -> Final status: ${status}.`, { recommendation: aiRecommendation, finalStatus: status, governanceEnforced: true }),
    mkExec(5, "Audit and Monitoring Agent", "Success", auditMs, auditTokens, `Recorded immutable trace (${totalTokens} tokens, $${totalCostUsd.toFixed(4)}).`, { totalTokens, estimatedCostUsd: totalCostUsd, immutableLogged: true }),
  ];

  return {
    id: requestId,
    customerId,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    orderId: input.orderId.toUpperCase(),
    productName: input.productName,
    purchaseDate: input.purchaseDate,
    refundAmount: Number(input.refundAmount),
    returnReason: input.returnReason,
    description: input.description,
    evidenceName: input.evidenceName,
    status,
    aiRecommendation,
    riskScore,
    riskFactors,
    policyViolations,
    explanation,
    processingMs,
    totalTokens,
    totalCostUsd,
    modelVersion: MODEL_NAME,
    promptVersion: PROMPT_VERSION,
    policyVersion: policy.version,
    createdAt: createdAtIso,
    agentTrace,
    overrides: [],
    isDuplicate: duplicateExists,
  };
}

function createInitialData() {
  const requests = [];
  const audits = [];
  const seeds = [
    { id: "RG-2041", daysBack: 5, payload: { customerName: "Alice Chen", customerEmail: "alice.chen@example.com", orderId: "ORD-1001", productName: "Pulse Pro Wireless Headphones", purchaseDate: daysAgoIso(6), refundAmount: 149.99, returnReason: "Audio Crackling", description: "Left earcup crackles above 70% volume. Included video receipt.", evidenceName: "headphones_invoice.pdf" } },
    { id: "RG-2042", daysBack: 4, payload: { customerName: "Priya Nair", customerEmail: "priya.nair@example.com", orderId: "ORD-1003", productName: "KeyForge Mechanical Keyboard", purchaseDate: daysAgoIso(4), refundAmount: 119.5, returnReason: "Defective Keycap", description: "Spacebar switch sticks intermittently.", evidenceName: "keyboard_switch.jpg" } },
    { id: "RG-2043", daysBack: 3, payload: { customerName: "Liam O'Connor", customerEmail: "liam.oc@example.com", orderId: "ORD-1006", productName: "BrewMaster Burr Grinder", purchaseDate: daysAgoIso(48), refundAmount: 68.0, returnReason: "Changed Mind", description: "Bought a different espresso machine later.", evidenceName: "grinder_receipt.png" } },
    { id: "RG-2044", daysBack: 2, payload: { customerName: "Marcus Vance", customerEmail: "m.vance@example.com", orderId: "ORD-1002", productName: "Chronos Smart Watch Ultra", purchaseDate: daysAgoIso(10), refundAmount: 899.0, returnReason: "Changed Mind", description: "Unopened package; looking for a different band color.", evidenceName: "watch_receipt_scan.pdf" } },
    { id: "RG-2045", daysBack: 2, payload: { customerName: "Devon Brooks", customerEmail: "devon.b@example.com", orderId: "ORD-1004", productName: "Apex 27-inch Gaming Monitor", purchaseDate: daysAgoIso(8), refundAmount: 320.0, returnReason: "Item Not as Described", description: "Expected higher peak brightness in sunny room.", evidenceName: "monitor_photo.jpg" } },
    { id: "RG-2046", daysBack: 1, payload: { customerName: "Noah Takahashi", customerEmail: "noah.t@example.com", orderId: "ORD-1008", productName: "SonicDock USB-C Hub", purchaseDate: daysAgoIso(11), refundAmount: 129.0, returnReason: "Incompatible Port", description: "HDMI output did not match dual-4K monitor setup.", evidenceName: "hub_serial.jpg" } },
    { id: "RG-2047", daysBack: 0, payload: { customerName: "Sofia Martinez", customerEmail: "sofia.m@example.com", orderId: "ORD-1005", productName: "AeroStride Running Shoes", purchaseDate: daysAgoIso(5), refundAmount: 94.0, returnReason: "Damaged on Arrival", description: "Box corner was dented during shipping.", evidenceName: "" } },
    { id: "RG-2048", daysBack: 0, payload: { customerName: "Priya Nair", customerEmail: "priya.nair@example.com", orderId: "ORD-1003", productName: "KeyForge Mechanical Keyboard", purchaseDate: daysAgoIso(4), refundAmount: 119.5, returnReason: "Defective Keycap", description: "Re-submitted ticket checking refund status.", evidenceName: "keyboard_switch.jpg" } },
  ];

  for (const s of seeds) {
    const ts = new Date(Date.now() - s.daysBack * 86400000 - 3600000 * 2).toISOString();
    const rec = runGovernedPipeline(s.payload, requests, INITIAL_POLICY, false, s.id, ts);
    requests.push(rec);
    audits.push({
      id: `AUD-${s.id}`,
      requestId: rec.id,
      customerId: rec.customerId,
      eventType: "AI_DECISION",
      actor: "ReturnGuard Multi-Agent Pipeline",
      actorRole: "system",
      decision: rec.status,
      riskScore: rec.riskScore,
      modelVersion: rec.modelVersion,
      promptVersion: rec.promptVersion,
      policyVersion: rec.policyVersion,
      tokens: rec.totalTokens,
      costUsd: rec.totalCostUsd,
      summary: rec.explanation,
      timestamp: ts,
    });
  }
  return { requests: requests.reverse(), audits: audits.reverse() };
}

const statusBadgeClass = (status) => {
  switch (status) {
    case "Approved": return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200";
    case "Rejected": return "bg-rose-50 text-rose-700 ring-1 ring-rose-200";
    case "Human Review Required": return "bg-amber-50 text-amber-700 ring-1 ring-amber-200";
    case "Reversed": return "bg-purple-50 text-purple-700 ring-1 ring-purple-200";
    default: return "bg-sky-50 text-sky-700 ring-1 ring-sky-200";
  }
};

const riskBarColor = (score) =>
  score >= 70 ? "from-rose-500 to-red-600" : score >= 45 ? "from-amber-400 to-orange-500" : "from-emerald-400 to-teal-500";

const riskBadgeClass = (score) =>
  score >= 70 ? "bg-rose-100 text-rose-700" : score >= 45 ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700";

function KpiCard({ label, value, sub, icon, gradient }) {
  return (
    <div className="group relative overflow-hidden rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/80 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg">
      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${gradient}`} />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
          <p className="mt-1 text-xs font-medium text-slate-500">{sub}</p>
        </div>
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${gradient} text-white shadow-md`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

function StatusPill({ status }) {
  const dotColor =
    status === "Approved"
      ? "bg-emerald-500"
      : status === "Rejected"
      ? "bg-rose-500"
      : status === "Human Review Required"
      ? "bg-amber-500"
      : status === "Reversed"
      ? "bg-purple-500"
      : "bg-sky-500";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${statusBadgeClass(status)}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
      {status}
    </span>
  );
}

export function App() {
  const [initialBundle] = useState(() => createInitialData());
  const [requests, setRequests] = useState(initialBundle.requests);
  const [audits, setAudits] = useState(initialBundle.audits);
  const [policy, setPolicy] = useState(INITIAL_POLICY);
  const [policyDraft, setPolicyDraft] = useState(INITIAL_POLICY);
  const [automationPaused, setAutomationPaused] = useState(false);

  const [role, setRole] = useState("admin");
  const [isLoggedIn, setIsLoggedIn] = useState(true);
  const [loginEmail, setLoginEmail] = useState("admin@returnguard.ai");
  const [loginRole, setLoginRole] = useState("admin");

  const [activeNav, setActiveNav] = useState("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedRequestId, setSelectedRequestId] = useState(null);
  const [reviewComments, setReviewComments] = useState({});
  const [auditSearch, setAuditSearch] = useState("");

  const [form, setForm] = useState({
    customerName: "Maya Patel",
    customerEmail: "maya.p@example.com",
    orderId: "ORD-1007",
    productName: "UrbanSlim Laptop Sleeve",
    purchaseDate: daysAgoIso(3),
    refundAmount: "45.00",
    returnReason: "Wrong Size",
    description: "Need to swap for the larger laptop sleeve size. Tags still attached.",
    evidenceName: "sleeve_tag_photo.jpg",
  });
  const [lastPipelineResult, setLastPipelineResult] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [scenarioResults, setScenarioResults] = useState({});
  const [apiUrl, setApiUrl] = useState(
    import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1"
  );
  const [activeApiUrl, setActiveApiUrl] = useState(
    import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1"
  );
  const [aiMode, setAiMode] = useState("live");
  const [backendConnected, setBackendConnected] = useState(false);
  const [storageMode, setStorageMode] = useState("local-json");

  const currentUserLabel = role === "admin" ? "Elena Rostova" : "Jordan Hayes";
  const authCtx = { baseUrl: activeApiUrl, role, userName: currentUserLabel };

  const showToast = (msg, tone = "success") => {
    setToast({ msg, tone });
    window.setTimeout(() => setToast(null), 3600);
  };

  useEffect(() => {
    let cancelled = false;
    if (aiMode !== "live") {
      setBackendConnected(false);
      return undefined;
    }
    api
      .bootstrap(activeApiUrl)
      .then((data) => {
        if (cancelled) return;
        setRequests(data.requests);
        setAudits(data.audits);
        setPolicy(data.policy);
        setPolicyDraft(data.policy);
        setAutomationPaused(Boolean(data.governance?.automationPaused));
        setStorageMode(data.storage || "local-json");
        setBackendConnected(true);
      })
      .catch(() => {
        if (cancelled) return;
        setBackendConnected(false);
        setAiMode("mock");
        showToast("Backend unreachable — running in local mock mode.", "warn");
      });
    return () => {
      cancelled = true;
    };
  }, [aiMode, activeApiUrl]);

  const stats = useMemo(() => {
    const total = requests.length;
    const approved = requests.filter((r) => r.status === "Approved").length;
    const review = requests.filter((r) => r.status === "Human Review Required").length;
    const rejected = requests.filter((r) => r.status === "Rejected").length;
    const reversed = requests.filter((r) => r.status === "Reversed").length;
    const suspicious = requests.filter((r) => r.riskScore >= policy.highRiskThreshold).length;
    const avgMs = total ? Math.round(requests.reduce((a, b) => a + b.processingMs, 0) / total) : 0;
    const totalAmount = requests.reduce((a, b) => a + b.refundAmount, 0);
    const totalCost = requests.reduce((a, b) => a + b.totalCostUsd, 0);
    const totalTokens = requests.reduce((a, b) => a + b.totalTokens, 0);
    const avgRisk = total ? Math.round(requests.reduce((a, b) => a + b.riskScore, 0) / total) : 0;
    return {
      total, approved, review, rejected, reversed, suspicious, avgMs, totalAmount, totalCost, totalTokens, avgRisk,
      autoRate: total ? Math.round((approved / total) * 100) : 0,
      reviewRate: total ? Math.round((review / total) * 100) : 0,
    };
  }, [requests, policy.highRiskThreshold]);

  const trendData = useMemo(() => {
    const buckets = {};
    for (let i = 5; i >= 0; i--) {
      const iso = daysAgoIso(i);
      buckets[iso] = { day: fmtShortDate(iso), approved: 0, review: 0, rejected: 0, tokens: 0, cost: 0 };
    }
    requests.forEach((r) => {
      const key = r.createdAt.slice(0, 10);
      if (!buckets[key]) buckets[key] = { day: fmtShortDate(key), approved: 0, review: 0, rejected: 0, tokens: 0, cost: 0 };
      if (r.status === "Approved") buckets[key].approved += 1;
      else if (r.status === "Rejected") buckets[key].rejected += 1;
      else buckets[key].review += 1;
      buckets[key].tokens += r.totalTokens;
      buckets[key].cost = Number((buckets[key].cost + r.totalCostUsd * 100).toFixed(2));
    });
    return Object.values(buckets);
  }, [requests]);

  const outcomePieData = useMemo(
    () =>
      [
        { name: "Approved", value: stats.approved, color: CHART_COLORS.emerald },
        { name: "Human Review", value: stats.review, color: CHART_COLORS.amber },
        { name: "Rejected", value: stats.rejected, color: CHART_COLORS.rose },
        { name: "Reversed", value: stats.reversed, color: CHART_COLORS.purple },
      ].filter((d) => d.value > 0),
    [stats]
  );

  const riskDistData = useMemo(() => {
    const bins = [
      { range: "0–20", count: 0, fill: CHART_COLORS.emerald },
      { range: "21–40", count: 0, fill: CHART_COLORS.cyan },
      { range: "41–60", count: 0, fill: CHART_COLORS.amber },
      { range: "61–80", count: 0, fill: "#f97316" },
      { range: "81–100", count: 0, fill: CHART_COLORS.rose },
    ];
    requests.forEach((r) => {
      if (r.riskScore <= 20) bins[0].count++;
      else if (r.riskScore <= 40) bins[1].count++;
      else if (r.riskScore <= 60) bins[2].count++;
      else if (r.riskScore <= 80) bins[3].count++;
      else bins[4].count++;
    });
    return bins;
  }, [requests]);

  const agentMetrics = useMemo(() => {
    const names = [
      "Request Intake Agent",
      "Policy Validation Agent",
      "Fraud Detection Agent",
      "Refund Decision Agent",
      "Audit and Monitoring Agent",
    ];
    return names.map((name) => {
      const execs = requests.flatMap((r) => r.agentTrace).filter((a) => a.agentName === name);
      const count = execs.length;
      const avgMs = count ? Math.round(execs.reduce((s, e) => s + e.executionMs, 0) / count) : 0;
      const totalTokens = execs.reduce((s, e) => s + e.tokens, 0);
      const totalCost = execs.reduce((s, e) => s + e.costUsd, 0);
      const flagged = execs.filter((e) => e.status === "Flagged").length;
      return {
        name,
        short: name.replace(" Agent", ""),
        count,
        avgMs,
        totalTokens,
        totalCost,
        successRate: count ? Math.round(((count - flagged) / count) * 100) : 100,
        last: execs[0] ? execs[0].timestamp : nowIso(),
        flagged,
      };
    });
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return requests.filter((r) => {
      const matchStatus = statusFilter === "ALL" || r.status === statusFilter;
      const matchQ =
        !q ||
        r.id.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.orderId.toLowerCase().includes(q) ||
        r.productName.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [requests, searchQuery, statusFilter]);

  const reviewQueue = useMemo(
    () => requests.filter((r) => r.status === "Human Review Required" || r.status === "Pending"),
    [requests]
  );

  const suspiciousList = useMemo(
    () => [...requests].filter((r) => r.riskScore >= 40 || r.isDuplicate).sort((a, b) => b.riskScore - a.riskScore),
    [requests]
  );

  const selectedRequest = useMemo(
    () => requests.find((r) => r.id === selectedRequestId) || null,
    [requests, selectedRequestId]
  );

  const filteredAudits = useMemo(() => {
    const q = auditSearch.toLowerCase().trim();
    return audits.filter(
      (a) =>
        !q ||
        a.requestId.toLowerCase().includes(q) ||
        a.customerId.toLowerCase().includes(q) ||
        a.actor.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.eventType.toLowerCase().includes(q)
    );
  }, [audits, auditSearch]);

  const submitRefund = (payloadOverride) => {
    const data = payloadOverride || {
      customerName: form.customerName,
      customerEmail: form.customerEmail,
      orderId: form.orderId,
      productName: form.productName,
      purchaseDate: form.purchaseDate,
      refundAmount: parseFloat(form.refundAmount) || 0,
      returnReason: form.returnReason,
      description: form.description,
      evidenceName: form.evidenceName,
    };
    const reqId = `RG-${2049 + requests.length}`;
    const ts = nowIso();
    const record = runGovernedPipeline(data, requests, policy, automationPaused, reqId, ts);
    setRequests((prev) => [record, ...prev]);
    setAudits((prev) => [
      {
        id: `AUD-${reqId}-${Date.now().toString().slice(-3)}`,
        requestId: reqId,
        customerId: record.customerId,
        eventType: "AI_DECISION",
        actor: "ReturnGuard Multi-Agent Pipeline",
        actorRole: "system",
        decision: record.status,
        riskScore: record.riskScore,
        modelVersion: record.modelVersion,
        promptVersion: record.promptVersion,
        policyVersion: record.policyVersion,
        tokens: record.totalTokens,
        costUsd: record.totalCostUsd,
        summary: record.explanation,
        timestamp: ts,
      },
      ...prev,
    ]);
    return record;
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    const payload = {
      customerName: form.customerName,
      customerEmail: form.customerEmail,
      orderId: form.orderId,
      productName: form.productName,
      purchaseDate: form.purchaseDate,
      refundAmount: parseFloat(form.refundAmount) || 0,
      returnReason: form.returnReason,
      description: form.description,
      evidenceName: form.evidenceName,
    };

    try {
      let rec;
      if (aiMode === "live") {
        const res = await api.createRefund(payload, authCtx);
        rec = res.request;
        setRequests((prev) => [rec, ...prev]);
        setAudits((prev) => [res.audit, ...prev]);
      } else {
        await new Promise((resolve) => window.setTimeout(resolve, 450));
        rec = submitRefund(payload);
      }
      setLastPipelineResult(rec);
      showToast(
        `${rec.id} processed -> ${rec.status} (Risk ${rec.riskScore}/100)`,
        rec.status === "Approved" ? "success" : rec.status === "Rejected" ? "warn" : "info"
      );
    } catch (err) {
      showToast(err.message || "Failed to submit refund request", "warn");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleHumanDecision = async (reqId, action, newStatus) => {
    const target = requests.find((r) => r.id === reqId);
    if (!target) return;
    const comment = (reviewComments[reqId] || "").trim();

    if (aiMode === "live") {
      try {
        const { request, audit } = await api.decideRefund(
          reqId,
          { action, newStatus, comment },
          authCtx
        );
        setRequests((prev) => prev.map((r) => (r.id === reqId ? request : r)));
        setAudits((prev) => [audit, ...prev]);
        setReviewComments((prev) => ({ ...prev, [reqId]: "" }));
        showToast(`${reqId} updated to ${newStatus} and logged to MongoDB`, "success");
      } catch (err) {
        showToast(err.message || "Failed to save decision", "warn");
      }
      return;
    }

    const fallbackComment =
      comment ||
      (action === "Approve"
        ? "Verified order and evidence; approved for payout queue."
        : action === "Reject"
        ? "Declined after manual fraud & policy inspection."
        : action === "Request Info"
        ? "Requested clearer proof of purchase / item photos."
        : action === "Reverse"
        ? "Previous decision reversed by authorized operator."
        : `Manual ${action.toLowerCase()} logged.`);
    const ts = nowIso();
    const override = {
      id: `OVR-${Date.now()}`,
      byUser: currentUserLabel,
      role,
      previousStatus: target.status,
      newStatus,
      action,
      comment: fallbackComment,
      timestamp: ts,
    };
    setRequests((prev) =>
      prev.map((r) => (r.id === reqId ? { ...r, status: newStatus, reviewerNote: fallbackComment, overrides: [override, ...r.overrides] } : r))
    );
    const eventType = action === "Reverse" ? "DECISION_REVERSED" : action === "Request Info" ? "INFO_REQUESTED" : "HUMAN_OVERRIDE";
    setAudits((prev) => [
      {
        id: `AUD-OVR-${Date.now()}`,
        requestId: reqId,
        customerId: target.customerId,
        eventType,
        actor: currentUserLabel,
        actorRole: role,
        decision: `${target.status} -> ${newStatus}`,
        riskScore: target.riskScore,
        modelVersion: target.modelVersion,
        promptVersion: target.promptVersion,
        policyVersion: policy.version,
        tokens: 0,
        costUsd: 0,
        summary: `[${action}] ${fallbackComment}`,
        timestamp: ts,
      },
      ...prev,
    ]);
    setReviewComments((prev) => ({ ...prev, [reqId]: "" }));
    showToast(`${reqId} updated to ${newStatus} and logged to Audit Trail`, "success");
  };

  const handleReEvaluate = async (reqId) => {
    const target = requests.find((r) => r.id === reqId);
    if (!target) return;

    if (aiMode === "live") {
      try {
        const { request, audit } = await api.reEvaluateRefund(reqId, authCtx);
        setRequests((prev) => prev.map((r) => (r.id === reqId ? request : r)));
        setAudits((prev) => [audit, ...prev]);
        showToast(`${reqId} re-evaluated -> ${request.status}`, "info");
      } catch (err) {
        showToast(err.message || "Failed to re-evaluate request", "warn");
      }
      return;
    }

    const ts = nowIso();
    const reEval = runGovernedPipeline(
      {
        customerName: target.customerName,
        customerEmail: target.customerEmail,
        orderId: target.orderId,
        productName: target.productName,
        purchaseDate: target.purchaseDate,
        refundAmount: target.refundAmount,
        returnReason: target.returnReason,
        description: target.description,
        evidenceName: target.evidenceName,
      },
      requests.filter((r) => r.id !== reqId),
      policy,
      automationPaused,
      target.id,
      ts
    );
    const override = {
      id: `REEV-${Date.now()}`,
      byUser: currentUserLabel,
      role,
      previousStatus: target.status,
      newStatus: reEval.status,
      action: "Re-evaluate",
      comment: `Re-evaluated against policy ${policy.version}.`,
      timestamp: ts,
    };
    setRequests((prev) => prev.map((r) => (r.id === reqId ? { ...reEval, overrides: [override, ...target.overrides] } : r)));
    setAudits((prev) => [
      {
        id: `AUD-REV-${Date.now()}`,
        requestId: reqId,
        customerId: target.customerId,
        eventType: "RE_EVALUATED",
        actor: currentUserLabel,
        actorRole: role,
        decision: `${target.status} -> ${reEval.status}`,
        riskScore: reEval.riskScore,
        modelVersion: reEval.modelVersion,
        promptVersion: reEval.promptVersion,
        policyVersion: policy.version,
        tokens: reEval.totalTokens,
        costUsd: reEval.totalCostUsd,
        summary: `Re-evaluated request with ${policy.version}: ${reEval.explanation}`,
        timestamp: ts,
      },
      ...prev,
    ]);
    showToast(`${reqId} re-evaluated -> ${reEval.status}`, "info");
  };

  const toggleKillSwitch = async () => {
    if (role !== "admin") {
      showToast("Only Admins can toggle the automated AI Kill Switch.", "warn");
      return;
    }
    const next = !automationPaused;

    if (aiMode === "live") {
      try {
        const { governance, audit } = await api.toggleKillSwitch(next, authCtx);
        setAutomationPaused(Boolean(governance.automationPaused));
        setAudits((prev) => [audit, ...prev]);
        showToast(
          governance.automationPaused
            ? "Kill Switch ENGAGED: Automated approvals paused."
            : "Automated AI decisions resumed.",
          governance.automationPaused ? "warn" : "success"
        );
      } catch (err) {
        showToast(err.message || "Failed to toggle Kill Switch", "warn");
      }
      return;
    }

    setAutomationPaused(next);
    setAudits((prev) => [
      {
        id: `AUD-KS-${Date.now()}`,
        requestId: "SYSTEM",
        customerId: "GLOBAL",
        eventType: "KILL_SWITCH",
        actor: currentUserLabel,
        actorRole: role,
        decision: next ? "AUTOMATION PAUSED" : "AUTOMATION RESUMED",
        riskScore: 0,
        modelVersion: MODEL_NAME,
        promptVersion: PROMPT_VERSION,
        policyVersion: policy.version,
        tokens: 0,
        costUsd: 0,
        summary: next ? "Kill switch engaged. All new refunds routed to Human Review Queue." : "Automated governance decisions resumed within configured policy caps.",
        timestamp: nowIso(),
      },
      ...prev,
    ]);
    showToast(next ? "Kill Switch ENGAGED: Automated approvals paused." : "Automated AI decisions resumed.", next ? "warn" : "success");
  };

  const savePolicy = async () => {
    if (role !== "admin") {
      showToast("RBAC Blocked: Only Admin accounts can modify refund policies.", "warn");
      return;
    }

    if (aiMode === "live") {
      try {
        const { policy: updated, audit } = await api.savePolicy(policyDraft, authCtx);
        setPolicy(updated);
        setPolicyDraft(updated);
        setAudits((prev) => [audit, ...prev]);
        showToast(`Policy saved as ${updated.version} in MongoDB.`, "success");
      } catch (err) {
        showToast(err.message || "Failed to save policy", "warn");
      }
      return;
    }

    const verNum = parseFloat(policy.version.replace("POL-", "")) || 3.2;
    const nextVersion = `POL-${(verNum + 0.1).toFixed(1)}`;
    const updated = { ...policyDraft, version: nextVersion, updatedAt: nowIso(), updatedBy: `Admin (${currentUserLabel})` };
    setPolicy(updated);
    setPolicyDraft(updated);
    setAudits((prev) => [
      {
        id: `AUD-POL-${Date.now()}`,
        requestId: "POLICY",
        customerId: "GLOBAL",
        eventType: "POLICY_UPDATED",
        actor: currentUserLabel,
        actorRole: role,
        decision: `Updated to ${nextVersion}`,
        riskScore: 0,
        modelVersion: MODEL_NAME,
        promptVersion: PROMPT_VERSION,
        policyVersion: nextVersion,
        tokens: 0,
        costUsd: 0,
        summary: `Cap: ${fmtMoney(updated.maxAutoApproveAmount)}, Window: ${updated.returnWindowDays}d, High Risk >= ${updated.highRiskThreshold}.`,
        timestamp: nowIso(),
      },
      ...prev,
    ]);
    showToast(`Policy saved as ${nextVersion}. Future requests will enforce it.`, "success");
  };

  const runScenario = async (sc) => {
    if (aiMode === "live") {
      try {
        const { results } = await api.runScenario(sc.id, authCtx);
        const r = results[0];
        setRequests((prev) => [r.request, ...prev]);
        setAudits((prev) => [r.audit, ...prev]);
        setScenarioResults((prev) => ({
          ...prev,
          [sc.id]: { actual: r.actual, reqId: r.reqId, risk: r.risk, pass: r.pass },
        }));
        showToast(`Scenario "${sc.title}": ${r.actual} (${r.pass ? "MATCHED" : "CHECK RULE"})`, r.pass ? "success" : "warn");
      } catch (err) {
        showToast(err.message || "Failed to run scenario", "warn");
      }
      return;
    }

    const rec = submitRefund(sc.payload);
    setScenarioResults((prev) => ({
      ...prev,
      [sc.id]: { actual: rec.status, reqId: rec.id, risk: rec.riskScore, pass: rec.status === sc.expectedOutcome },
    }));
    showToast(`Scenario "${sc.title}": ${rec.status} (${rec.status === sc.expectedOutcome ? "MATCHED" : "CHECK RULE"})`, rec.status === sc.expectedOutcome ? "success" : "warn");
  };

  const runAllScenarios = async () => {
    if (aiMode === "live") {
      try {
        const { results } = await api.runAllScenarios(authCtx);
        const nextResults = {};
        const newReqs = [];
        const newAuds = [];
        results.forEach((r) => {
          newReqs.unshift(r.request);
          newAuds.unshift(r.audit);
          nextResults[r.scenarioId] = { actual: r.actual, reqId: r.reqId, risk: r.risk, pass: r.pass };
        });
        setRequests((prev) => [...newReqs, ...prev]);
        setAudits((prev) => [...newAuds, ...prev]);
        setScenarioResults(nextResults);
        showToast("All 6 governance scenarios executed and saved to MongoDB!", "success");
      } catch (err) {
        showToast(err.message || "Failed to run scenarios", "warn");
      }
      return;
    }

    const nextResults = {};
    let rolling = [...requests];
    const newReqs = [];
    const newAuds = [];
    SCENARIOS.forEach((sc, idx) => {
      const reqId = `RG-${2050 + requests.length + idx}`;
      const ts = new Date(Date.now() + idx * 1000).toISOString();
      const rec = runGovernedPipeline(sc.payload, rolling, policy, automationPaused, reqId, ts);
      rolling = [rec, ...rolling];
      newReqs.unshift(rec);
      newAuds.unshift({
        id: `AUD-${reqId}-${idx}`,
        requestId: reqId,
        customerId: rec.customerId,
        eventType: "AI_DECISION",
        actor: "ReturnGuard Scenario Lab",
        actorRole: "system",
        decision: rec.status,
        riskScore: rec.riskScore,
        modelVersion: rec.modelVersion,
        promptVersion: rec.promptVersion,
        policyVersion: rec.policyVersion,
        tokens: rec.totalTokens,
        costUsd: rec.totalCostUsd,
        summary: `[${sc.id}: ${sc.title}] ${rec.explanation}`,
        timestamp: ts,
      });
      nextResults[sc.id] = { actual: rec.status, reqId: rec.id, risk: rec.riskScore, pass: rec.status === sc.expectedOutcome };
    });
    setRequests((prev) => [...newReqs, ...prev]);
    setAudits((prev) => [...newAuds, ...prev]);
    setScenarioResults(nextResults);
    showToast("All 6 governance scenarios executed and logged!", "success");
  };

  if (!isLoggedIn) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-950 via-indigo-950 to-purple-950 p-6">
        <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white/95 shadow-2xl ring-1 ring-white/20">
          <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 p-7 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20"><ShieldCheck className="h-7 w-7" /></div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">ReturnGuard</h1>
                <p className="text-xs font-medium text-blue-100">Governed Multi-Agent Refund Intelligence</p>
              </div>
            </div>
          </div>
          <div className="space-y-5 p-7">
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">Work Email</label>
              <input type="email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200" />
            </div>
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">Select Role (RBAC Demo)</label>
              <div className="mt-2 grid grid-cols-2 gap-3">
                <button onClick={() => { setLoginRole("admin"); setLoginEmail("admin@returnguard.ai"); }} className={`rounded-xl border p-3 text-left text-sm transition ${loginRole === "admin" ? "border-purple-500 bg-purple-50 text-purple-800 ring-2 ring-purple-200" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}><p className="font-bold">Admin</p><p className="text-xs opacity-75">Policies & Kill Switch</p></button>
                <button onClick={() => { setLoginRole("reviewer"); setLoginEmail("reviewer@returnguard.ai"); }} className={`rounded-xl border p-3 text-left text-sm transition ${loginRole === "reviewer" ? "border-blue-500 bg-blue-50 text-blue-800 ring-2 ring-blue-200" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}><p className="font-bold">Reviewer</p><p className="text-xs opacity-75">Queue & Overrides</p></button>
              </div>
            </div>
            <button onClick={() => { setRole(loginRole); setIsLoggedIn(true); showToast(`Signed in as ${loginRole.toUpperCase()}`, "success"); }} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:opacity-95"><Lock className="h-4 w-4" /> Enter ReturnGuard Console</button>
          </div>
        </div>
      </div>
    );
  }

  const navItems = [
    { key: "overview", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" />, accent: "from-blue-500 to-cyan-500" },
    { key: "requests", label: "Refund Requests", icon: <Receipt className="h-4 w-4" />, badge: stats.total, accent: "from-indigo-500 to-blue-600" },
    { key: "agents", label: "AI Agent Monitoring", icon: <Bot className="h-4 w-4" />, accent: "from-purple-500 to-indigo-600" },
    { key: "fraud", label: "Fraud Detection", icon: <ShieldAlert className="h-4 w-4" />, badge: stats.suspicious, accent: "from-rose-500 to-pink-600" },
    { key: "review", label: "Human Review Queue", icon: <UserCheck className="h-4 w-4" />, badge: reviewQueue.length, accent: "from-amber-500 to-orange-500" },
    { key: "audit", label: "Audit Logs", icon: <ScrollText className="h-4 w-4" />, accent: "from-teal-500 to-emerald-500" },
    { key: "analytics", label: "Analytics & ROI", icon: <BarChart3 className="h-4 w-4" />, accent: "from-cyan-500 to-blue-600" },
    { key: "scenarios", label: "Scenario Testing", icon: <FlaskConical className="h-4 w-4" />, accent: "from-fuchsia-500 to-purple-600" },
    { key: "policies", label: "Policy Management", icon: <FileText className="h-4 w-4" />, accent: "from-violet-500 to-purple-600" },
    { key: "settings", label: "Settings", icon: <Settings className="h-4 w-4" />, accent: "from-slate-500 to-slate-700" },
  ];

  const activeItem = navItems.find((n) => n.key === activeNav);

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/40 to-purple-50/50 text-slate-900">
      {toast && (
        <div className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-2xl ${toast.tone === "success" ? "bg-gradient-to-r from-emerald-600 to-teal-600" : toast.tone === "warn" ? "bg-gradient-to-r from-rose-600 to-orange-500" : "bg-gradient-to-r from-blue-600 to-purple-600"}`}>
          <Sparkles className="h-4 w-4" /><span>{toast.msg}</span>
        </div>
      )}

      {mobileMenuOpen && <div className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-sm lg:hidden" onClick={() => setMobileMenuOpen(false)} />}

      <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-slate-950 text-white shadow-2xl transition-transform duration-300 lg:static lg:translate-x-0 ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="relative overflow-hidden border-b border-white/10 p-5">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-purple-600/30 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-blue-500 to-purple-600 shadow-lg"><ShieldCheck className="h-6 w-6 text-white" /></div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight">ReturnGuard</h1>
                <p className="text-[11px] font-medium text-cyan-300">Governed AI Refund OS</p>
              </div>
            </div>
            <button className="rounded-lg p-1 text-slate-400 hover:bg-white/10 lg:hidden" onClick={() => setMobileMenuOpen(false)}><X className="h-5 w-5" /></button>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => {
            const active = activeNav === item.key;
            return (
              <button key={item.key} onClick={() => { setActiveNav(item.key); setMobileMenuOpen(false); }} className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${active ? `bg-gradient-to-r ${item.accent} text-white shadow-lg` : "text-slate-300 hover:bg-white/10 hover:text-white"}`}>
                <span className="flex items-center gap-3"><span className={active ? "text-white" : "text-slate-400 group-hover:text-white"}>{item.icon}</span>{item.label}</span>
                {typeof item.badge === "number" && item.badge > 0 && <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${active ? "bg-white/25 text-white" : "bg-white/10 text-cyan-300"}`}>{item.badge}</span>}
              </button>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-white/10 p-4">
          <div className={`rounded-xl border p-3 text-xs ${automationPaused ? "border-rose-500/40 bg-rose-500/15 text-rose-200" : "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"}`}>
            <div className="flex items-center justify-between font-bold">
              <span className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${automationPaused ? "bg-rose-400" : "animate-pulse bg-emerald-400"}`} />{automationPaused ? "AI Paused" : "AI Active"}</span>
              <span className="opacity-80">{policy.version}</span>
            </div>
            <p className="mt-1 text-[11px] opacity-80">{aiMode === "mock" ? "Deterministic Mock Mode" : backendConnected ? (storageMode === "mongodb" ? "Live Express + MongoDB" : "Live Express (Local JSON)") : "Connecting to API..."}</p>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-white/5 p-2.5">
            <div className="flex items-center gap-2.5">
              <div className={`flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br text-xs font-bold ${role === "admin" ? "from-purple-500 to-fuchsia-600" : "from-blue-500 to-cyan-500"}`}>{role === "admin" ? "ER" : "JH"}</div>
              <div>
                <p className="text-xs font-bold text-white">{currentUserLabel}</p>
                <p className="text-[11px] uppercase tracking-wider text-purple-300">{role}</p>
              </div>
            </div>
            <button title="Sign Out" onClick={() => setIsLoggedIn(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"><LogOut className="h-4 w-4" /></button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileMenuOpen(true)} className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"><Menu className="h-5 w-5" /></button>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900">{activeItem ? activeItem.label : "Overview"}</h2>
              <p className="hidden text-xs text-slate-500 sm:block">5-Agent Orchestration • Policy {policy.version} • {aiMode === "live" && backendConnected ? (storageMode === "mongodb" ? "Live MongoDB Backend" : "Live API (Local JSON)") : "Simulated Deterministic Mode"}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => { const next = role === "admin" ? "reviewer" : "admin"; setRole(next); showToast(`Switched active role to ${next.toUpperCase()}`, "info"); }} className={`hidden items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white shadow-sm sm:inline-flex ${role === "admin" ? "bg-gradient-to-r from-purple-600 to-indigo-600" : "bg-gradient-to-r from-blue-600 to-cyan-600"}`}>
              {role === "admin" ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />} Role: {role.toUpperCase()}
            </button>
            <button onClick={toggleKillSwitch} className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white shadow-sm ${automationPaused ? "bg-gradient-to-r from-emerald-500 to-teal-600" : "bg-gradient-to-r from-rose-500 to-orange-500"}`}>
              {automationPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />} {automationPaused ? "Resume AI" : "Kill Switch"}
            </button>
            <button onClick={() => setActiveNav("requests")} className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 px-3.5 py-2 text-xs font-bold text-white shadow-md">
              <Plus className="h-4 w-4" /> New Refund
            </button>
          </div>
        </header>

        {automationPaused && (
          <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-rose-600 via-pink-600 to-orange-500 px-6 py-2.5 text-xs font-semibold text-white">
            <span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4" /> GOVERNANCE KILL SWITCH ACTIVE — All incoming requests route to Human Review.</span>
            {role === "admin" && <button onClick={toggleKillSwitch} className="rounded-lg bg-white/20 px-3 py-1 font-bold hover:bg-white/30">Resume Now</button>}
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-6">
          {activeNav === "overview" && (
            <>
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-900 to-purple-900 p-6 text-white shadow-xl">
                <div className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-cyan-400/20 blur-3xl" />
                <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-cyan-200"><Zap className="h-3.5 w-3.5" /> Multi-Agent Autonomous Governance Active</span>
                    <h3 className="mt-3 text-2xl font-extrabold sm:text-3xl">Welcome back, {currentUserLabel}</h3>
                    <p className="mt-1.5 max-w-2xl text-sm text-indigo-100">Intake, Policy, Fraud, Decision, and Audit agents work together under strict human-in-the-loop guardrails.</p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button onClick={() => setActiveNav("scenarios")} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-indigo-900 shadow-lg hover:bg-indigo-50"><FlaskConical className="h-4 w-4 text-purple-600" /> Run Scenario Lab</button>
                    <button onClick={() => setActiveNav("review")} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-lg"><UserCheck className="h-4 w-4" /> Review Queue ({reviewQueue.length})</button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <KpiCard label="Total Requests" value={String(stats.total)} sub="Live database records" icon={<Receipt className="h-5 w-5" />} gradient="from-blue-500 to-cyan-500" />
                <KpiCard label="Auto-Approved" value={String(stats.approved)} sub={`${stats.autoRate}% autonomous rate`} icon={<CheckCircle2 className="h-5 w-5" />} gradient="from-emerald-500 to-teal-500" />
                <KpiCard label="Human Review" value={String(stats.review)} sub={`${stats.reviewRate}% escalated safely`} icon={<UserCheck className="h-5 w-5" />} gradient="from-amber-400 to-orange-500" />
                <KpiCard label="Rejected" value={String(stats.rejected)} sub="Blocked by policy rules" icon={<XCircle className="h-5 w-5" />} gradient="from-rose-500 to-red-600" />
                <KpiCard label="Suspicious Cases" value={String(stats.suspicious)} sub={`Risk >= ${policy.highRiskThreshold}/100`} icon={<ShieldAlert className="h-5 w-5" />} gradient="from-purple-600 to-fuchsia-600" />
                <KpiCard label="Avg Processing" value={`${stats.avgMs} ms`} sub="5-agent pipeline latency" icon={<Clock className="h-5 w-5" />} gradient="from-indigo-500 to-blue-600" />
                <KpiCard label="Refund Volume" value={fmtMoney(stats.totalAmount)} sub="Total requested amount" icon={<DollarSign className="h-5 w-5" />} gradient="from-cyan-500 to-blue-600" />
                <KpiCard label="AI Operating Cost" value={`$${stats.totalCost.toFixed(4)}`} sub={`${stats.totalTokens.toLocaleString()} total tokens`} icon={<Cpu className="h-5 w-5" />} gradient="from-pink-500 to-rose-500" />
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 lg:col-span-2">
                  <div className="mb-4 flex items-center justify-between">
                    <div><h4 className="font-bold">Refund Decision Trends</h4><p className="text-xs text-slate-500">Live counts across recent days</p></div>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">Real-Time</span>
                  </div>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <AreaChart data={trendData}>
                        <defs>
                          <linearGradient id="gApp" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={CHART_COLORS.emerald} stopOpacity={0.35} /><stop offset="95%" stopColor={CHART_COLORS.emerald} stopOpacity={0} /></linearGradient>
                          <linearGradient id="gRev" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={CHART_COLORS.amber} stopOpacity={0.35} /><stop offset="95%" stopColor={CHART_COLORS.amber} stopOpacity={0} /></linearGradient>
                          <linearGradient id="gRej" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={CHART_COLORS.rose} stopOpacity={0.3} /><stop offset="95%" stopColor={CHART_COLORS.rose} stopOpacity={0} /></linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Legend />
                        <Area type="monotone" dataKey="approved" name="Approved" stroke={CHART_COLORS.emerald} strokeWidth={2.5} fill="url(#gApp)" />
                        <Area type="monotone" dataKey="review" name="Human Review" stroke={CHART_COLORS.amber} strokeWidth={2.5} fill="url(#gRev)" />
                        <Area type="monotone" dataKey="rejected" name="Rejected" stroke={CHART_COLORS.rose} strokeWidth={2.5} fill="url(#gRej)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
                  <h4 className="font-bold">Approval vs Rejection Ratio</h4>
                  <p className="mb-4 text-xs text-slate-500">Current outcome distribution</p>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <PieChart>
                        <Pie data={outcomePieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={58} outerRadius={90} paddingAngle={4}>
                          {outcomePieData.map((e) => <Cell key={e.name} fill={e.color} />)}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
                  <h4 className="font-bold">Fraud Risk Distribution</h4>
                  <p className="mb-4 text-xs text-slate-500">Score buckets (0–100)</p>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <BarChart data={riskDistData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="range" tick={{ fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="count" name="Requests" radius={[10, 10, 0, 0]}>
                          {riskDistData.map((b) => <Cell key={b.range} fill={b.fill} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
                  <h4 className="font-bold">Daily AI Token Usage & Cost</h4>
                  <p className="mb-4 text-xs text-slate-500">Tokens (bars) & cost in cents (line)</p>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <ComposedChart data={trendData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                        <YAxis yAxisId="left" tick={{ fontSize: 12 }} />
                        <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Legend />
                        <Bar yAxisId="left" dataKey="tokens" name="Tokens" fill={CHART_COLORS.purple} radius={[8, 8, 0, 0]} />
                        <Line yAxisId="right" type="monotone" dataKey="cost" name="Cost (¢)" stroke={CHART_COLORS.cyan} strokeWidth={3} dot={{ r: 4 }} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                  <h4 className="font-bold">Recent Governed Refund Decisions</h4>
                  <button onClick={() => setActiveNav("requests")} className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600">View all <ChevronRight className="h-4 w-4" /></button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                      <tr><th className="px-5 py-3">Request</th><th className="px-5 py-3">Customer / Order</th><th className="px-5 py-3">Amount</th><th className="px-5 py-3">Risk</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Inspect</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {requests.slice(0, 5).map((r) => (
                        <tr key={r.id} className="hover:bg-indigo-50/40">
                          <td className="px-5 py-3 font-bold text-indigo-700">{r.id}</td>
                          <td className="px-5 py-3"><p className="font-semibold">{r.customerName}</p><p className="text-xs text-slate-500">{r.orderId} • {r.productName}</p></td>
                          <td className="px-5 py-3 font-semibold">{fmtMoney(r.refundAmount)}</td>
                          <td className="px-5 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${riskBadgeClass(r.riskScore)}`}>{r.riskScore}/100</span></td>
                          <td className="px-5 py-3"><StatusPill status={r.status} /></td>
                          <td className="px-5 py-3 text-right"><button onClick={() => setSelectedRequestId(r.id)} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-indigo-600 hover:text-white"><Eye className="h-3.5 w-3.5" /> Trace</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {activeNav === "requests" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
                <form onSubmit={handleFormSubmit} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 xl:col-span-3">
                  <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 px-6 py-4 text-white">
                    <h3 className="flex items-center gap-2 text-base font-bold"><Send className="h-4 w-4" /> Submit Refund Request</h3>
                    <p className="text-xs text-blue-100">Triggers Agents 1 → 5 sequentially and enforces {policy.version} rules</p>
                  </div>
                  <div className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2">
                    <div><label className="text-xs font-semibold text-slate-600">Customer Name</label><input required value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500" /></div>
                    <div><label className="text-xs font-semibold text-slate-600">Customer Email</label><input required type="email" value={form.customerEmail} onChange={(e) => setForm({ ...form, customerEmail: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500" /></div>
                    <div><label className="text-xs font-semibold text-slate-600">Order ID (ORD-1001 to ORD-1008)</label><input required value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm outline-none focus:border-indigo-500" /></div>
                    <div><label className="text-xs font-semibold text-slate-600">Product Name</label><input required value={form.productName} onChange={(e) => setForm({ ...form, productName: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500" /></div>
                    <div><label className="text-xs font-semibold text-slate-600">Purchase Date</label><input required type="date" value={form.purchaseDate} onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500" /></div>
                    <div><label className="text-xs font-semibold text-slate-600">Refund Amount ($)</label><input required type="number" step="0.01" value={form.refundAmount} onChange={(e) => setForm({ ...form, refundAmount: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500" /></div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600">Return Reason</label>
                      <select value={form.returnReason} onChange={(e) => setForm({ ...form, returnReason: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500">
                        <option>Wrong Size</option><option>Defective Product</option><option>Damaged on Arrival</option><option>Changed Mind</option><option>Item Not as Described</option><option>Incompatible Port</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600">Evidence / Document</label>
                      <div className="mt-1 flex items-center gap-2">
                        <input value={form.evidenceName} placeholder="Blank = test missing evidence" onChange={(e) => setForm({ ...form, evidenceName: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500" />
                        <label className="cursor-pointer rounded-xl bg-indigo-100 p-2 text-indigo-700 hover:bg-indigo-200"><Upload className="h-4 w-4" /><input type="file" className="hidden" onChange={(e) => { const file = e.target.files && e.target.files[0]; if (file) setForm({ ...form, evidenceName: file.name }); }} /></label>
                      </div>
                    </div>
                    <div className="sm:col-span-2"><label className="text-xs font-semibold text-slate-600">Description</label><textarea rows={3} required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500" /></div>
                    <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => setForm({ ...SCENARIOS[2].payload, refundAmount: String(SCENARIOS[2].payload.refundAmount) })} className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 hover:bg-amber-100">Fill Expensive</button>
                        <button type="button" onClick={() => setForm({ ...SCENARIOS[3].payload, refundAmount: String(SCENARIOS[3].payload.refundAmount) })} className="rounded-lg bg-purple-50 px-2.5 py-1 text-xs font-bold text-purple-700 hover:bg-purple-100">Fill Suspicious</button>
                        <button type="button" onClick={() => setForm({ ...SCENARIOS[4].payload, refundAmount: String(SCENARIOS[4].payload.refundAmount) })} className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-100">Fill Invalid Order</button>
                      </div>
                      <button type="submit" disabled={isSubmitting} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg disabled:opacity-60">
                        <Sparkles className="h-4 w-4" /> {isSubmitting ? "Running 5 AI Agents..." : "Submit & Run Agents"}
                      </button>
                    </div>
                  </div>
                </form>

                <div className="rounded-2xl bg-slate-950 p-5 text-white shadow-xl xl:col-span-2">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-cyan-300"><Bot className="h-4 w-4" /> Live Agent Execution Trace</h3>
                    {lastPipelineResult && <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold">{lastPipelineResult.id}</span>}
                  </div>
                  {!lastPipelineResult ? (
                    <div className="flex h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 p-6 text-center text-slate-400">
                      <Cpu className="mb-3 h-10 w-10 text-indigo-400" />
                      <p className="text-sm font-semibold text-white">Ready to Orchestrate</p>
                      <p className="mt-1 text-xs">Submit the form to run all 5 ReturnGuard agents live.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
                        <div className="flex items-center justify-between"><span className="text-xs font-semibold text-slate-300">Final Status</span><StatusPill status={lastPipelineResult.status} /></div>
                        <p className="mt-2 text-xs text-slate-200">{lastPipelineResult.explanation}</p>
                        <div className="mt-3 flex items-center justify-between text-[11px] text-cyan-300"><span>Risk: {lastPipelineResult.riskScore}/100</span><span>{lastPipelineResult.totalTokens} tokens</span><span>${lastPipelineResult.totalCostUsd.toFixed(4)}</span></div>
                      </div>
                      <div className="space-y-2">
                        {lastPipelineResult.agentTrace.map((ag, i) => (
                          <div key={ag.id} className="flex items-start gap-2.5 rounded-xl bg-white/5 p-2.5 text-xs">
                            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-bold ${ag.status === "Success" ? "bg-emerald-500/20 text-emerald-300" : ag.status === "Flagged" ? "bg-rose-500/20 text-rose-300" : "bg-amber-500/20 text-amber-300"}`}>{i + 1}</span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between"><span className="font-bold text-white">{ag.agentName}</span><span className="text-[10px] text-slate-400">{ag.executionMs}ms</span></div>
                              <p className="mt-0.5 text-slate-300">{ag.summary}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
                  <div className="relative w-full sm:w-72">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search ID, customer, order..." className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500" />
                  </div>
                  <div className="flex items-center gap-2">
                    <Filter className="h-4 w-4 text-slate-400" />
                    <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none">
                      <option value="ALL">All Statuses</option><option value="Approved">Approved</option><option value="Human Review Required">Human Review Required</option><option value="Rejected">Rejected</option><option value="Reversed">Reversed</option>
                    </select>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                      <tr><th className="px-4 py-3">ID</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Order / Product</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Risk</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredRequests.map((r) => (
                        <tr key={r.id} className="hover:bg-indigo-50/30">
                          <td className="px-4 py-3 font-bold text-indigo-700">{r.id}</td>
                          <td className="px-4 py-3"><p className="font-semibold">{r.customerName}</p><p className="text-xs text-slate-500">{r.customerEmail}</p></td>
                          <td className="px-4 py-3"><p className="font-mono text-xs font-bold text-slate-700">{r.orderId}</p><p className="text-xs text-slate-500">{r.productName}</p></td>
                          <td className="px-4 py-3 font-semibold">{fmtMoney(r.refundAmount)}</td>
                          <td className="px-4 py-3"><div className="flex items-center gap-2"><div className="h-2 w-14 overflow-hidden rounded-full bg-slate-200"><div className={`h-full rounded-full bg-gradient-to-r ${riskBarColor(r.riskScore)}`} style={{ width: `${r.riskScore}%` }} /></div><span className="text-xs font-bold">{r.riskScore}</span></div></td>
                          <td className="px-4 py-3"><StatusPill status={r.status} /></td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button onClick={() => setSelectedRequestId(r.id)} className="rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-600 hover:text-white">Inspect</button>
                              <button title="Re-evaluate" onClick={() => handleReEvaluate(r.id)} className="rounded-lg bg-slate-100 p-1.5 text-slate-600 hover:bg-purple-100 hover:text-purple-700"><RefreshCw className="h-3.5 w-3.5" /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeNav === "agents" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-fuchsia-600 p-6 text-white shadow-xl">
                <div>
                  <h3 className="text-xl font-bold">Multi-Agent Observability Console</h3>
                  <p className="mt-1 text-sm text-indigo-100">Model: {MODEL_NAME} • Prompt: {PROMPT_VERSION} • Policy: {policy.version}</p>
                </div>
                <button onClick={toggleKillSwitch} className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold shadow-lg ${automationPaused ? "bg-emerald-400 text-slate-950" : "bg-white text-rose-600"}`}>
                  {automationPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />} {automationPaused ? "Resume Automated Processing" : "Pause Automated Processing"}
                </button>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {agentMetrics.map((ag, idx) => {
                  const gradients = ["from-blue-500 to-cyan-500", "from-indigo-500 to-purple-600", "from-rose-500 to-pink-600", "from-amber-400 to-orange-500", "from-emerald-500 to-teal-500"];
                  return (
                    <div key={ag.name} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-lg">
                      <div className={`h-2 bg-gradient-to-r ${gradients[idx]}`} />
                      <div className="p-5">
                        <div className="flex items-start justify-between">
                          <div><span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Agent {idx + 1}</span><h4 className="text-base font-bold">{ag.name}</h4></div>
                          <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${automationPaused ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"}`}>{automationPaused ? "PAUSED" : "ONLINE"}</span>
                        </div>
                        <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                          <div className="rounded-xl bg-slate-50 p-2.5"><p className="text-slate-500">Avg Latency</p><p className="text-sm font-bold">{ag.avgMs} ms</p></div>
                          <div className="rounded-xl bg-slate-50 p-2.5"><p className="text-slate-500">Clear Rate</p><p className="text-sm font-bold">{ag.successRate}%</p></div>
                          <div className="rounded-xl bg-slate-50 p-2.5"><p className="text-slate-500">Tokens Used</p><p className="text-sm font-bold text-indigo-700">{ag.totalTokens.toLocaleString()}</p></div>
                          <div className="rounded-xl bg-slate-50 p-2.5"><p className="text-slate-500">Est. Cost</p><p className="text-sm font-bold text-purple-700">${ag.totalCost.toFixed(4)}</p></div>
                        </div>
                        <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                          <p><strong>Version:</strong> {MODEL_NAME} / {PROMPT_VERSION}</p>
                          <p><strong>Last Run:</strong> {fmtTime(ag.last)}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
                <h4 className="mb-4 font-bold">Agent Latency & Flagged Volume</h4>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart data={agentMetrics}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="short" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="avgMs" name="Avg Latency (ms)" fill={CHART_COLORS.indigo} radius={[8, 8, 0, 0]} />
                      <Bar dataKey="flagged" name="Flagged Cases" fill={CHART_COLORS.rose} radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {activeNav === "fraud" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <KpiCard label="High-Risk Flagged" value={String(stats.suspicious)} sub={`Threshold >= ${policy.highRiskThreshold}`} icon={<ShieldAlert className="h-5 w-5" />} gradient="from-rose-500 to-red-600" />
                <KpiCard label="Duplicate Attempts" value={String(requests.filter((r) => r.isDuplicate).length)} sub="Same order submitted more than once" icon={<AlertTriangle className="h-5 w-5" />} gradient="from-purple-600 to-fuchsia-600" />
                <KpiCard label="Average Risk Score" value={`${stats.avgRisk}/100`} sub="Across active requests" icon={<Activity className="h-5 w-5" />} gradient="from-amber-400 to-orange-500" />
              </div>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {suspiciousList.map((r) => (
                  <div key={r.id} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2"><span className="font-bold text-indigo-700">{r.id}</span>{r.isDuplicate && <span className="rounded-full bg-fuchsia-100 px-2 py-0.5 text-[10px] font-bold text-fuchsia-700">DUPLICATE ORDER</span>}</div>
                        <p className="mt-1 font-bold">{r.customerName} • {fmtMoney(r.refundAmount)}</p>
                        <p className="text-xs text-slate-500">{r.orderId} — {r.productName}</p>
                      </div>
                      <span className={`rounded-xl px-3 py-1.5 text-sm font-extrabold ${riskBadgeClass(r.riskScore)}`}>{r.riskScore}/100</span>
                    </div>
                    <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full bg-gradient-to-r ${riskBarColor(r.riskScore)}`} style={{ width: `${r.riskScore}%` }} /></div>
                    <ul className="mt-3 space-y-1.5 rounded-xl bg-rose-50/70 p-3 text-xs text-rose-900">
                      {r.riskFactors.map((f, i) => <li key={i} className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />{f}</li>)}
                    </ul>
                    <div className="mt-4 flex items-center justify-between">
                      <StatusPill status={r.status} />
                      <div className="flex gap-2">
                        <button onClick={() => setSelectedRequestId(r.id)} className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200">Full Trace</button>
                        {r.status === "Human Review Required" && <button onClick={() => setActiveNav("review")} className="rounded-lg bg-gradient-to-r from-rose-500 to-orange-500 px-3 py-1.5 text-xs font-bold text-white">Review Case</button>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeNav === "review" && (
            <div className="space-y-5">
              <div className="rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 p-5 text-white shadow-lg">
                <h3 className="text-lg font-bold">Human-in-the-Loop Fraud Review Queue ({reviewQueue.length} Pending)</h3>
                <p className="text-xs text-amber-50">Every approval, rejection, info request, or AI override is permanently written to the Audit Log.</p>
              </div>
              {reviewQueue.length === 0 ? (
                <div className="rounded-2xl bg-white p-12 text-center shadow-sm ring-1 ring-slate-200">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
                  <h4 className="mt-3 text-lg font-bold">Queue Clear!</h4>
                  <p className="mt-1 text-sm text-slate-500">Run the Scenario Lab to generate new escalated requests.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {reviewQueue.map((r) => (
                    <div key={r.id} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
                        <div className="flex items-center gap-3"><span className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-bold text-white">{r.id}</span><span className="font-bold">{r.customerName}</span><span className="text-xs text-slate-500">({r.customerEmail})</span></div>
                        <div className="flex items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${riskBadgeClass(r.riskScore)}`}>Risk {r.riskScore}/100</span><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">{fmtMoney(r.refundAmount)}</span></div>
                      </div>
                      <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-3">
                        <div className="space-y-2 lg:col-span-2">
                          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Order & Evidence Summary</p>
                          <p className="text-sm"><strong>{r.orderId}</strong> — {r.productName} • Purchased {r.purchaseDate} • Reason: <strong>{r.returnReason}</strong></p>
                          <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">&ldquo;{r.description}&rdquo; — Evidence: <strong>{r.evidenceName || "MISSING"}</strong></p>
                          <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3">
                            <p className="text-xs font-bold text-indigo-800">AI Agent Synthesis (Recommendation: {r.aiRecommendation})</p>
                            <p className="mt-1 text-xs text-indigo-900">{r.explanation}</p>
                          </div>
                          <div className="flex flex-wrap gap-2">{r.riskFactors.map((f, i) => <span key={i} className="rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">{f}</span>)}</div>
                        </div>
                        <div className="flex flex-col justify-between gap-3 rounded-2xl bg-slate-50 p-4">
                          <div>
                            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700"><MessageSquare className="h-3.5 w-3.5" /> Reviewer Comment</label>
                            <textarea rows={3} placeholder="Explain approval, rejection, or override..." value={reviewComments[r.id] || ""} onChange={(e) => setReviewComments((prev) => ({ ...prev, [r.id]: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs outline-none focus:border-indigo-500" />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <button onClick={() => handleHumanDecision(r.id, "Approve", "Approved")} className="rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-3 py-2 text-xs font-bold text-white">Approve</button>
                            <button onClick={() => handleHumanDecision(r.id, "Reject", "Rejected")} className="rounded-xl bg-gradient-to-r from-rose-500 to-red-600 px-3 py-2 text-xs font-bold text-white">Reject</button>
                            <button onClick={() => handleHumanDecision(r.id, "Request Info", "Pending")} className="rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white">Request Info</button>
                            <button onClick={() => handleHumanDecision(r.id, "Override", r.aiRecommendation === "Approve" ? "Rejected" : "Approved")} className="rounded-xl bg-purple-600 px-3 py-2 text-xs font-bold text-white">Override AI</button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeNav === "audit" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                <div><h3 className="font-bold">Immutable-Style Audit Ledger</h3><p className="text-xs text-slate-500">{audits.length} recorded events</p></div>
                <div className="relative w-full sm:w-72"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input value={auditSearch} onChange={(e) => setAuditSearch(e.target.value)} placeholder="Filter request, actor, event..." className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500" /></div>
              </div>
              <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950 uppercase tracking-wider text-slate-300">
                      <tr><th className="px-4 py-3">Time</th><th className="px-4 py-3">Event</th><th className="px-4 py-3">Req / Customer</th><th className="px-4 py-3">Actor</th><th className="px-4 py-3">Decision</th><th className="px-4 py-3">Versions</th><th className="px-4 py-3">Tokens / Cost</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredAudits.map((a) => (
                        <tr key={a.id} className="hover:bg-indigo-50/30">
                          <td className="whitespace-nowrap px-4 py-3 text-slate-500">{fmtTime(a.timestamp)}</td>
                          <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 font-bold ${a.eventType === "AI_DECISION" ? "bg-blue-100 text-blue-700" : a.eventType === "HUMAN_OVERRIDE" ? "bg-purple-100 text-purple-700" : a.eventType === "KILL_SWITCH" ? "bg-rose-100 text-rose-700" : a.eventType === "POLICY_UPDATED" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}>{a.eventType}</span></td>
                          <td className="px-4 py-3"><button onClick={() => { if (requests.some((r) => r.id === a.requestId)) setSelectedRequestId(a.requestId); }} className="font-bold text-indigo-700 hover:underline">{a.requestId}</button><p className="text-[11px] text-slate-400">{a.customerId}</p></td>
                          <td className="px-4 py-3"><p className="font-semibold text-slate-800">{a.actor}</p><p className="text-[10px] uppercase text-slate-400">{a.actorRole}</p></td>
                          <td className="max-w-xs px-4 py-3"><p className="font-bold text-slate-900">{a.decision}</p><p className="line-clamp-2 text-slate-500">{a.summary}</p></td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-slate-600">{a.policyVersion} • {a.promptVersion}</td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-700">{a.tokens} / ${a.costUsd.toFixed(4)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeNav === "analytics" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4 text-xs text-indigo-900">
                <p className="flex items-center gap-2 font-bold"><Info className="h-4 w-4 text-indigo-600" /> Transparency Notice: Measured vs Simulated Metrics</p>
                <p className="mt-1">Measured values are computed live from active session records. ROI projections assume $6.50 manual review cost per ticket and are clearly labeled Simulated.</p>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                <KpiCard label="AI Cost / Request (Measured)" value={`$${(stats.total ? stats.totalCost / stats.total : 0).toFixed(4)}`} sub="Live average" icon={<Cpu className="h-5 w-5" />} gradient="from-blue-500 to-cyan-500" />
                <KpiCard label="Human Intervention (Measured)" value={`${stats.reviewRate}%`} sub="Escalated to humans" icon={<UserCheck className="h-5 w-5" />} gradient="from-amber-400 to-orange-500" />
                <KpiCard label="Workload Reduction (Simulated)" value={`${stats.autoRate}%`} sub="Handled autonomously" icon={<TrendingUp className="h-5 w-5" />} gradient="from-emerald-500 to-teal-500" />
                <KpiCard label="Est. Savings @ 10k/mo (Simulated)" value={fmtMoney(Math.round((stats.autoRate / 100) * 10000 * 6.45))} sub="vs manual review" icon={<DollarSign className="h-5 w-5" />} gradient="from-purple-600 to-fuchsia-600" />
              </div>
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
                  <h4 className="mb-4 font-bold">Agent Performance (Avg Latency ms)</h4>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <BarChart data={agentMetrics} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis type="number" tick={{ fontSize: 12 }} />
                        <YAxis type="category" dataKey="short" width={120} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="avgMs" name="Avg ms" radius={[0, 10, 10, 0]}>
                          {agentMetrics.map((m, i) => <Cell key={m.name} fill={[CHART_COLORS.cyan, CHART_COLORS.indigo, CHART_COLORS.rose, CHART_COLORS.amber, CHART_COLORS.emerald][i]} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
                  <h4 className="mb-4 font-bold">Measured vs Simulated Benchmarks</h4>
                  <div className="space-y-3 text-sm">
                    {[
                      { label: "Avg Automated Decision Time", val: `${stats.avgMs} ms`, tag: "Measured", cls: "bg-emerald-50 text-emerald-700" },
                      { label: "Manual Benchmark Time", val: "~14 minutes", tag: "Simulated", cls: "bg-purple-50 text-purple-700" },
                      { label: "Suspicious Requests Intercepted", val: `${stats.suspicious} / ${stats.total}`, tag: "Measured", cls: "bg-emerald-50 text-emerald-700" },
                      { label: "Projected Annual Savings (10k req/mo)", val: fmtMoney(Math.round((stats.autoRate / 100) * 120000 * 6.45)), tag: "Simulated", cls: "bg-purple-50 text-purple-700" },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
                        <span className="font-medium text-slate-700">{row.label}</span>
                        <div className="flex items-center gap-2"><span className="font-bold">{row.val}</span><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${row.cls}`}>{row.tag}</span></div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeNav === "scenarios" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-fuchsia-600 via-purple-600 to-indigo-600 p-6 text-white shadow-xl">
                <div><h3 className="flex items-center gap-2 text-xl font-bold"><FlaskConical className="h-5 w-5" /> Governance Scenario Lab</h3><p className="mt-1 text-sm text-purple-100">Test all 6 end-to-end scenarios against policy {policy.version}.</p></div>
                <button onClick={runAllScenarios} className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-purple-700 shadow-lg hover:bg-purple-50"><Play className="h-4 w-4" /> Run All 6 Scenarios</button>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {SCENARIOS.map((sc) => {
                  const res = scenarioResults[sc.id];
                  return (
                    <div key={sc.id} className="flex flex-col justify-between overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
                      <div className={`h-2 bg-gradient-to-r ${sc.color}`} />
                      <div className="flex flex-1 flex-col justify-between p-5">
                        <div>
                          <div className="flex items-center justify-between"><span className="text-xs font-bold text-slate-400">{sc.id}</span><span className={`rounded-full bg-gradient-to-r ${sc.color} px-2.5 py-0.5 text-[10px] font-bold text-white`}>{sc.badge}</span></div>
                          <h4 className="mt-2 text-base font-bold">{sc.title}</h4>
                          <p className="mt-1 text-xs text-slate-600">{sc.description}</p>
                          <div className="mt-4 space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs">
                            <p className="flex justify-between"><span className="text-slate-500">Expected:</span><span className="font-bold">{sc.expectedOutcome}</span></p>
                            {res && (<><p className="flex justify-between"><span className="text-slate-500">Actual ({res.reqId}):</span><span className={`font-bold ${res.pass ? "text-emerald-600" : "text-amber-600"}`}>{res.actual}</span></p><p className="flex justify-between"><span className="text-slate-500">Risk Score:</span><span className="font-bold">{res.risk}/100</span></p></>)}
                          </div>
                        </div>
                        <div className="mt-4 flex items-center justify-between gap-2">
                          {res ? <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${res.pass ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>{res.pass ? "PASS ✓" : "GOVERNANCE DIFF"}</span> : <span className="text-[11px] text-slate-400">Not run yet</span>}
                          <button onClick={() => runScenario(sc)} className={`rounded-xl bg-gradient-to-r ${sc.color} px-3.5 py-2 text-xs font-bold text-white`}>Run Test</button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeNav === "policies" && (
            <div className="mx-auto max-w-3xl space-y-5">
              <div className="flex items-center justify-between rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
                <div><h3 className="text-lg font-bold">Active Refund Policy: {policy.version}</h3><p className="text-xs text-slate-500">Updated {fmtTime(policy.updatedAt)} by {policy.updatedBy}.</p></div>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${role === "admin" ? "bg-purple-100 text-purple-700" : "bg-slate-100 text-slate-600"}`}>{role === "admin" ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}{role === "admin" ? "Admin Edit Enabled" : "Read-Only (Reviewer)"}</span>
              </div>
              <div className="grid grid-cols-1 gap-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:grid-cols-2">
                <div><label className="text-xs font-bold text-slate-600">Return Window (Days)</label><input type="number" disabled={role !== "admin"} value={policyDraft.returnWindowDays} onChange={(e) => setPolicyDraft({ ...policyDraft, returnWindowDays: Number(e.target.value) })} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm disabled:opacity-60" /></div>
                <div><label className="text-xs font-bold text-slate-600">Auto-Approval Cap ($)</label><input type="number" disabled={role !== "admin"} value={policyDraft.maxAutoApproveAmount} onChange={(e) => setPolicyDraft({ ...policyDraft, maxAutoApproveAmount: Number(e.target.value) })} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm disabled:opacity-60" /></div>
                <div><label className="text-xs font-bold text-slate-600">High-Risk Threshold (0–100)</label><input type="number" disabled={role !== "admin"} value={policyDraft.highRiskThreshold} onChange={(e) => setPolicyDraft({ ...policyDraft, highRiskThreshold: Number(e.target.value) })} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm disabled:opacity-60" /></div>
                <div><label className="text-xs font-bold text-slate-600">Max Customer Refunds (90d)</label><input type="number" disabled={role !== "admin"} value={policyDraft.maxCustomerRefunds90d} onChange={(e) => setPolicyDraft({ ...policyDraft, maxCustomerRefunds90d: Number(e.target.value) })} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm disabled:opacity-60" /></div>
                <label className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 text-sm font-medium"><input type="checkbox" disabled={role !== "admin"} checked={policyDraft.requireEvidence} onChange={(e) => setPolicyDraft({ ...policyDraft, requireEvidence: e.target.checked })} className="h-4 w-4 accent-indigo-600" /> Require Supporting Evidence</label>
                <label className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 text-sm font-medium"><input type="checkbox" disabled={role !== "admin"} checked={policyDraft.flagDuplicates} onChange={(e) => setPolicyDraft({ ...policyDraft, flagDuplicates: e.target.checked })} className="h-4 w-4 accent-indigo-600" /> Flag Duplicate Order Requests</label>
                <div className="flex justify-end sm:col-span-2"><button onClick={savePolicy} disabled={role !== "admin"} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-2.5 text-sm font-bold text-white shadow-md disabled:cursor-not-allowed disabled:opacity-40"><ShieldCheck className="h-4 w-4" /> Save & Publish Policy</button></div>
              </div>
            </div>
          )}

          {activeNav === "settings" && (
            <div className="mx-auto max-w-3xl space-y-5">
              <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
                <h3 className="text-base font-bold">AI Engine & Backend Connectivity</h3>
                <p className="mt-1 text-xs text-slate-500">Never store secret API keys or MongoDB Atlas credentials in frontend code. Configure them via backend .env.</p>
                <div className="mt-4 space-y-4">
                  <div className="flex flex-wrap gap-3">
                    <button onClick={() => setAiMode("mock")} className={`rounded-xl border px-4 py-2.5 text-xs font-bold ${aiMode === "mock" ? "border-indigo-500 bg-indigo-50 text-indigo-700" : "border-slate-200 text-slate-600"}`}>Simulated Deterministic Mode</button>
                    <button onClick={() => { setActiveApiUrl(apiUrl); setAiMode("live"); showToast("Connecting to Express + MongoDB backend...", "info"); }} className={`rounded-xl border px-4 py-2.5 text-xs font-bold ${aiMode === "live" ? "border-purple-500 bg-purple-50 text-purple-700" : "border-slate-200 text-slate-600"}`}>Connect Live Express + MongoDB</button>
                  </div>
                  <div><label className="text-xs font-bold text-slate-600">Backend REST API Base URL</label><input value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm" /></div>
                </div>
              </div>
              <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
                <h3 className="text-base font-bold">Safety & Governance Controls</h3>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-slate-50 p-4">
                  <div><p className="text-sm font-bold">Global Automated Decision Kill Switch</p><p className="text-xs text-slate-500">Routes all incoming refund requests to manual human review.</p></div>
                  <button onClick={toggleKillSwitch} className={`rounded-xl px-4 py-2 text-xs font-bold text-white ${automationPaused ? "bg-gradient-to-r from-emerald-500 to-teal-600" : "bg-gradient-to-r from-rose-500 to-red-600"}`}>{automationPaused ? "Resume Automation" : "Pause Automation"}</button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {selectedRequest && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-sm" onClick={() => setSelectedRequestId(null)}>
          <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between bg-gradient-to-r from-slate-900 via-indigo-900 to-purple-900 px-6 py-4 text-white">
              <div><h3 className="text-lg font-bold">Explainability Trace • {selectedRequest.id}</h3><p className="text-xs text-indigo-200">{selectedRequest.customerId} • {selectedRequest.modelVersion} • {selectedRequest.policyVersion}</p></div>
              <button onClick={() => setSelectedRequestId(null)} className="rounded-lg p-1.5 hover:bg-white/15"><X className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-4">
                <div><p className="text-xs text-slate-500">Customer / Order</p><p className="font-bold">{selectedRequest.customerName} ({selectedRequest.orderId})</p><p className="text-xs text-slate-600">{selectedRequest.productName} • {fmtMoney(selectedRequest.refundAmount)}</p></div>
                <div className="flex items-center gap-2"><span className={`rounded-full px-3 py-1 text-xs font-bold ${riskBadgeClass(selectedRequest.riskScore)}`}>Risk {selectedRequest.riskScore}/100</span><StatusPill status={selectedRequest.status} /></div>
              </div>
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">Final Governance Explanation</p>
                <p className="mt-1 text-sm text-indigo-950">{selectedRequest.explanation}</p>
                <div className="mt-3 flex flex-wrap gap-4 text-[11px] font-semibold text-indigo-700"><span>Latency: {selectedRequest.processingMs} ms</span><span>Tokens: {selectedRequest.totalTokens}</span><span>Cost: ${selectedRequest.totalCostUsd.toFixed(5)}</span></div>
              </div>
              <div>
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">5-Agent Execution Sequence</h4>
                <div className="space-y-2.5">
                  {selectedRequest.agentTrace.map((ag, idx) => (
                    <div key={ag.id} className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold">{idx + 1}. {ag.agentName}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${ag.status === "Success" ? "bg-emerald-100 text-emerald-700" : ag.status === "Flagged" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700"}`}>{ag.status} • {ag.executionMs}ms</span>
                      </div>
                      <p className="mt-1 text-slate-600">{ag.summary}</p>
                      <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-950 p-2.5 text-[10px] text-cyan-200">{JSON.stringify(ag.outputJson, null, 2)}</pre>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Human Override & Reversal History</h4>
                {selectedRequest.overrides.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">No human overrides recorded yet for this request.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedRequest.overrides.map((ov) => (
                      <div key={ov.id} className="rounded-xl border border-purple-200 bg-purple-50 p-3 text-xs">
                        <div className="flex items-center justify-between font-bold text-purple-900"><span>{ov.action}: {ov.previousStatus} → {ov.newStatus}</span><span className="text-[10px] text-purple-600">{fmtTime(ov.timestamp)}</span></div>
                        <p className="mt-1 text-purple-800">{ov.comment}</p>
                        <p className="mt-1 text-[10px] text-purple-600">By {ov.byUser} ({ov.role})</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-6 py-4">
              <button onClick={() => handleReEvaluate(selectedRequest.id)} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-100 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-200"><RefreshCw className="h-3.5 w-3.5" /> Re-evaluate</button>
              <div className="flex gap-2">
                {selectedRequest.status !== "Reversed" && <button onClick={() => handleHumanDecision(selectedRequest.id, "Reverse", "Reversed")} className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 px-3.5 py-2 text-xs font-bold text-white"><RotateCcw className="h-3.5 w-3.5" /> Reverse Decision</button>}
                <button onClick={() => setSelectedRequestId(null)} className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white">Close</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;