"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Wrench,
  Lock,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Send,
  ShieldCheck,
  Truck,
  Wallet,
  Calculator,
  AlertTriangle,
  Bell,
  FileText,
  FlaskConical,
  PackageCheck,
  ArrowRight,
  Package,
  Sparkles,
  XCircle,
  RotateCcw,
  Crown,
  Banknote,
  Star,
  Zap,
} from "lucide-react";
import {
  ORDER_STATUS_META,
  ESCROW_STATUS_META,
  calculateMitraQuote,
  formatIDR,
  formatDateTime,
} from "@/lib/format";
import { OrderChatBox } from "@/components/OrderChatBox";

interface Partner {
  id: string;
  name: string;
  shopName: string;
  district: string;
  rating: number;
  reviewCount: number;
  isPro: boolean;
}

interface WalletSummary {
  isPro: boolean;
  proExpiresAt: string | null;
  grossEarned: number;
  b2bDeductedTotal: number;
  subPaidViaWallet: number;
  withdrawnTotal: number;
  availableBalance: number;
  withdrawals: Array<{
    id: string;
    withdrawCode: string;
    amount: number;
    bankName: string;
    accountNumber: string;
    accountHolder: string;
    status: string;
    createdAt: string;
  }>;
}

interface B2bBill {
  id: string;
  orderCode: string;
  partnerId: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  linkedOrderCode: string | null;
  itemsJson: string;
  status: string;
}

interface Order {
  id: string;
  trackingCode: string;
  customerName: string;
  customerPhone: string;
  deviceBrand: string;
  deviceModel: string;
  aiDiagnosis: string;
  symptomNotes: string | null;
  estimatedMin: number;
  estimatedMax: number;
  partCost: number;
  laborCost: number;
  returnShippingFee: number;
  damageReport: string | null;
  partsToReplace: string | null;
  b2bDeducted: number;
  finalQuote: number | null;
  pickupMethod: string;
  pickupAddress: string | null;
  status: string;
  escrowStatus: string;
  platformFee: number;
  partnerPayout: number;
  warrantyDays?: number;
  cancelledBy: string | null;
  cancelReason: string | null;
  cancelRequestedBy: string | null;
  cancelRequestReason: string | null;
  cancelReturnMethod: string | null;
  cancelReturnFee: number;
  cancelReturnPaid: boolean;
  cancelReturnStatus: string | null;
  cancelReturnCourier: string | null;
  customerRating: number | null;
  customerReview: string | null;
  partnerId: string;
  componentSeals: Array<{
    id: string;
    componentType: string;
    brandSpec: string;
    serialNumber: string;
    conditionNote: string;
    sealHash: string;
  }>;
}

const WORKFLOW_TABS = [
  { step: 1, title: "1. Sampai Bengkel", icon: PackageCheck },
  { step: 2, title: "2. Cek & Digital Seal", icon: Lock },
  { step: 3, title: "3. Kirim Invoice", icon: FileText },
  { step: 4, title: "4. Pengerjaan", icon: Wrench },
  { step: 5, title: "5. Pengetesan", icon: FlaskConical },
  { step: 6, title: "6. Pengembalian", icon: Truck },
];

function getRecommendedTab(status: string): number {
  switch (status) {
    case "DIAGNOSED":
      return 1;
    case "PICKED_UP":
      return 2;
    case "DIGITAL_SEAL_LOCKED":
      return 3;
    case "WAITING_QUOTE_APPROVAL":
      return 4;
    case "IN_REPAIR":
      return 5;
    case "QUALITY_CONTROL":
      return 6;
    case "RETURN_SHIPPED":
    case "COMPLETED":
      return 6;
    default:
      return 1;
  }
}

function extractBillItemsSummary(bills: B2bBill[]): string {
  return bills
    .flatMap((b) => {
      try {
        const parsed = JSON.parse(b.itemsJson) as Array<{ name: string; qty: number }>;
        return parsed.map((it) => `${it.name} (${it.qty}x)`);
      } catch {
        return [b.orderCode];
      }
    })
    .join(", ");
}

function PartnerPortalContent() {
  const searchParams = useSearchParams();
  const queryPartnerId = searchParams.get("partnerId") || "";
  const queryOrderCode = (searchParams.get("order") || "").toUpperCase();
  const queryTab = Number(searchParams.get("tab") || 0);

  const [partners, setPartners] = useState<Partner[]>([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState("");
  const [authChecked, setAuthChecked] = useState(false);
  const [loggedPartner, setLoggedPartner] = useState<{
    id: string;
    shopName: string;
    district: string;
    city: string;
    curationStatus: string;
    curationNote: string | null;
    nikKtp: string | null;
    nibNumber: string | null;
    experienceYears: number;
    certifications: string | null;
    toolsChecklist: string[];
    bankName: string | null;
    bankAccountNumber: string | null;
    bankAccountHolder: string | null;
  } | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [b2bBills, setB2bBills] = useState<B2bBill[]>([]);
  const [walletSummary, setWalletSummary] = useState<WalletSummary | null>(null);
  const [showCashOutModal, setShowCashOutModal] = useState(false);
  const [showSubPanel, setShowSubPanel] = useState(false);
  const [bankName, setBankName] = useState("BCA");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolder, setAccountHolder] = useState("");
  const [cashOutAmount, setCashOutAmount] = useState("");
  const [subPaymentMethod, setSubPaymentMethod] = useState<
    "QRIS_INSTANT" | "MIDTRANS_VA" | "WALLET_BALANCE"
  >("QRIS_INSTANT");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [activeTab, setActiveTab] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  // Step 2: Digital Seal inputs
  const [componentType, setComponentType] = useState("RAM");
  const [brandSpec, setBrandSpec] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [conditionNote, setConditionNote] = useState("");

  // Step 3: Invoice & Kalkulator Mitra inputs (Auto-filled from B2B Sparepart Bills!)
  const [damageReport, setDamageReport] = useState("");
  const [partsToReplace, setPartsToReplace] = useState("");
  const [partCostInput, setPartCostInput] = useState("0");
  const [laborCostInput, setLaborCostInput] = useState("");
  const [shippingCostInput, setShippingCostInput] = useState("0");
  const [autoFilledBillCodes, setAutoFilledBillCodes] = useState<string[]>([]);

  // Step 4, 5, 6 notes
  const [repairNote, setRepairNote] = useState("");
  const [testNote, setTestNote] = useState("");
  const [returnCourier, setReturnCourier] = useState("");
  const [returnNote, setReturnNote] = useState("");

  // Partner Cancellation & B2B Return Choice state
  const [showPartnerCancel, setShowPartnerCancel] = useState(false);
  const [partnerCancelReason, setPartnerCancelReason] = useState(
    "Kerusakan fatal jalur motherboard / CPU (tidak dapat diperbaiki)"
  );
  const [partnerB2bChoice, setPartnerB2bChoice] = useState<
    "RETURN_TO_HUB" | "KEEP_AS_STOCK"
  >("RETURN_TO_HUB");
  const [cancelCourierNote, setCancelCourierNote] = useState("");

  const syncFormWithOrder = useCallback(
    (order: Order | null, bills: B2bBill[], autoJumpTab = true, forcedTab?: number) => {
      if (!order) return;
      setDamageReport(order.damageReport || order.aiDiagnosis || "");
      setLaborCostInput(order.laborCost > 0 ? String(order.laborCost) : "");
      setShippingCostInput(
        order.returnShippingFee > 0
          ? String(order.returnShippingFee)
          : order.pickupMethod === "INSURED_PICKUP"
          ? "20000"
          : "0"
      );

      // Find unpaid B2B sparepart bills to auto-populate Invoice!
      const openLinkedBills = bills.filter(
        (b) => b.linkedOrderCode === order.trackingCode && b.remainingAmount > 0
      );
      const openGeneralBills = bills.filter(
        (b) => !b.linkedOrderCode && b.remainingAmount > 0
      );

      if (openLinkedBills.length > 0 && order.escrowStatus === "UNPAID") {
        const totalB2b = openLinkedBills.reduce((s, b) => s + b.remainingAmount, 0);
        setPartCostInput(String(totalB2b));
        setPartsToReplace(extractBillItemsSummary(openLinkedBills));
        setAutoFilledBillCodes(openLinkedBills.map((b) => b.orderCode));
      } else if (
        openGeneralBills.length > 0 &&
        order.escrowStatus === "UNPAID" &&
        order.partCost === 0
      ) {
        const totalB2b = openGeneralBills.reduce((s, b) => s + b.remainingAmount, 0);
        setPartCostInput(String(totalB2b));
        setPartsToReplace(extractBillItemsSummary(openGeneralBills));
        setAutoFilledBillCodes(openGeneralBills.map((b) => b.orderCode));
      } else {
        setPartCostInput(order.partCost > 0 ? String(order.partCost) : "0");
        setPartsToReplace(order.partsToReplace || "");
        setAutoFilledBillCodes(
          openLinkedBills.length > 0 ? openLinkedBills.map((b) => b.orderCode) : []
        );
      }

      if (forcedTab && forcedTab >= 1 && forcedTab <= 6) {
        setActiveTab(forcedTab);
      } else if (autoJumpTab) {
        setActiveTab(getRecommendedTab(order.status));
      }
    },
    []
  );

  const loadData = useCallback(
    async (partnerId?: string, autoJumpTab = true, preferredOrderCode?: string, forcedTab?: number) => {
      const [sessRes, pRes] = await Promise.all([
        fetch("/api/auth/session?portal=PARTNER").then((r) => r.json()),
        fetch("/api/partners").then((r) => r.json()),
      ]);
      const partnerList: Partner[] = pRes.partners || [];
      setPartners(partnerList);
      setAuthChecked(true);

      if (!sessRes?.user || !sessRes?.partner) {
        setLoggedPartner(null);
        setLoading(false);
        return;
      }

      setLoggedPartner(sessRes.partner);
      if (sessRes.partner.bankName) {
        setBankName((prev) => prev || sessRes.partner.bankName);
      }
      if (sessRes.partner.bankAccountNumber) {
        setAccountNumber((prev) => prev || sessRes.partner.bankAccountNumber);
      }
      if (sessRes.partner.bankAccountHolder) {
        setAccountHolder((prev) => prev || sessRes.partner.bankAccountHolder);
      }

      const activePartner = sessRes.partner.id || partnerId || queryPartnerId || "";
      if (activePartner) {
        setSelectedPartnerId(activePartner);
      }

      const [oRes, spRes, wRes] = await Promise.all([
        fetch(`/api/orders${activePartner ? `?partnerId=${activePartner}` : ""}`).then((r) =>
          r.json()
        ),
        fetch(`/api/spareparts${activePartner ? `?partnerId=${activePartner}` : ""}`).then((r) =>
          r.json()
        ),
        activePartner
          ? fetch(`/api/partners/${activePartner}/wallet`).then((r) => r.json())
          : Promise.resolve(null),
      ]);

      const orderList: Order[] = (oRes.orders || []).filter((o: Order) =>
        activePartner ? o.partnerId === activePartner : true
      );
      const billList: B2bBill[] = spRes.recentOrders || [];

      setOrders(orderList);
      setB2bBills(billList);
      if (wRes && !wRes.error) {
        setWalletSummary(wRes);
      }

      setSelectedOrder((prev) => {
        const codeToFind = preferredOrderCode || prev?.trackingCode || "";
        const target = codeToFind
          ? orderList.find((o) => o.trackingCode === codeToFind) || orderList[0] || null
          : orderList[0] || null;
        syncFormWithOrder(target, billList, autoJumpTab, forcedTab);
        return target;
      });

      setLoading(false);
    },
    [queryPartnerId, syncFormWithOrder]
  );

  useEffect(() => {
    void Promise.resolve().then(() =>
      loadData(
        queryPartnerId || undefined,
        true,
        queryOrderCode || undefined,
        queryTab || undefined
      )
    );
  }, [loadData, queryPartnerId, queryOrderCode, queryTab]);

  function handleSelectOrder(o: Order) {
    setSelectedOrder(o);
    setFeedback(null);
    syncFormWithOrder(o, b2bBills, true);
  }

  function applyBillsToInvoice(billsToApply: B2bBill[]) {
    const sum = billsToApply.reduce((s, b) => s + b.remainingAmount, 0);
    setPartCostInput(String(sum));
    setPartsToReplace(extractBillItemsSummary(billsToApply));
    setAutoFilledBillCodes(billsToApply.map((b) => b.orderCode));
  }

  async function updateOrderStatus(
    payload: Record<string, unknown>,
    successMessage: string,
    nextTab?: number
  ) {
    if (!selectedOrder) return;
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/orders/${selectedOrder.trackingCode}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memperbarui status.");
      setFeedback({ type: "ok", msg: successMessage });
      await loadData(selectedPartnerId, false, selectedOrder.trackingCode);
      if (nextTab) setActiveTab(nextTab);
    } catch (err) {
      setFeedback({
        type: "err",
        msg: err instanceof Error ? err.message : "Terjadi kesalahan saat menyimpan.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handlePartnerCancelAction(
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    if (!selectedOrder) return;
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/orders/${selectedOrder.trackingCode}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memproses pembatalan.");
      setShowPartnerCancel(false);
      setFeedback({ type: "ok", msg: successMsg });
      await loadData(selectedPartnerId, false, selectedOrder.trackingCode);
    } catch (err) {
      setFeedback({
        type: "err",
        msg: err instanceof Error ? err.message : "Terjadi kesalahan.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleLockSeal(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!selectedOrder || !brandSpec.trim() || !serialNumber.trim()) {
      setFeedback({ type: "err", msg: "Merek/spesifikasi dan serial number wajib diisi." });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/orders/${selectedOrder.trackingCode}/seal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          componentType,
          brandSpec,
          serialNumber,
          conditionNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengunci seal.");
      setBrandSpec("");
      setSerialNumber("");
      setConditionNote("");
      setFeedback({
        type: "ok",
        msg: `Digital Seal ${componentType} berhasil dikunci! Anda bisa pesan sparepart B2B atau lanjut kirim Invoice.`,
      });
      await loadData(selectedPartnerId, false, selectedOrder.trackingCode);
    } catch (err) {
      setFeedback({ type: "err", msg: err instanceof Error ? err.message : "Gagal mengunci seal." });
    } finally {
      setSaving(false);
    }
  }

  const liveCalc = calculateMitraQuote({
    partCost: Number(partCostInput || 0),
    laborCost: Number(laborCostInput || 0),
    returnShippingFee: Number(shippingCostInput || 0),
  });

  async function handleSendInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (!damageReport.trim()) {
      setFeedback({
        type: "err",
        msg: "Mohon isi detail kerusakan hasil pengecekan terlebih dahulu.",
      });
      return;
    }
    if (!liveCalc.isCalculated) {
      setFeedback({
        type: "err",
        msg: "Masukkan minimal Harga Jasa atau Harga Barang pada Kalkulator Mitra.",
      });
      return;
    }

    await updateOrderStatus(
      {
        status: "WAITING_QUOTE_APPROVAL",
        damageReport,
        partsToReplace: partsToReplace.trim() || "Tidak ada penggantian sparepart",
        partCost: liveCalc.partCost,
        laborCost: liveCalc.laborCost,
        returnShippingFee: liveCalc.returnShippingFee,
      },
      `Invoice Resmi (${formatIDR(liveCalc.customerTotalPay)}) berhasil dikirim ke Pelanggan!`,
      4
    );
  }

  async function handleCashOutSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPartnerId) return;
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/partners/${selectedPartnerId}/wallet`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CASH_OUT",
          bankName,
          accountNumber,
          accountHolder,
          amount: Number(cashOutAmount || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal melakukan Cash Out.");
      setCashOutAmount("");
      setFeedback({
        type: "ok",
        msg: `Cash Out ${formatIDR(data.withdrawal.amount)} ke ${data.withdrawal.bankName} (${data.withdrawal.accountNumber}) berhasil dicairkan! Kode: ${data.withdrawal.withdrawCode}`,
      });
      await loadData(selectedPartnerId, false, selectedOrder?.trackingCode);
    } catch (err) {
      setFeedback({
        type: "err",
        msg: err instanceof Error ? err.message : "Gagal melakukan Cash Out.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleSubscribePro() {
    if (!selectedPartnerId) return;
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/partners/${selectedPartnerId}/wallet`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SUBSCRIBE_PRO",
          paymentMethod: subPaymentMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengaktifkan langganan PRO.");
      setFeedback({
        type: "ok",
        msg: `Selamat! Langganan FixHub PRO Mitra aktif! Bengkel Anda mendapatkan Prioritas Pengiriman Sparepart & Rekomendasi Utama ke Customer.`,
      });
      await loadData(selectedPartnerId, false, selectedOrder?.trackingCode);
    } catch (err) {
      setFeedback({
        type: "err",
        msg: err instanceof Error ? err.message : "Gagal berlangganan PRO.",
      });
    } finally {
      setSaving(false);
    }
  }

  const newOrders = orders.filter((o) => o.status === "DIAGNOSED");
  const grossDisbursedTotal = orders
    .filter((o) => o.escrowStatus === "RELEASED_TO_PARTNER")
    .reduce((sum, o) => sum + o.partnerPayout, 0);
  const deductedFromDisbursed = orders
    .filter((o) => o.escrowStatus === "RELEASED_TO_PARTNER")
    .reduce((sum, o) => sum + (o.b2bDeducted || 0), 0);
  const netWalletBalance = Math.max(0, grossDisbursedTotal - deductedFromDisbursed);
  const pendingEscrowForPartner = orders
    .filter((o) => o.escrowStatus === "HELD_IN_ESCROW")
    .reduce((sum, o) => sum + o.partnerPayout, 0);

  const unpaidB2bBills = b2bBills.filter((b) => b.remainingAmount > 0);
  const unpaidB2bTotal = unpaidB2bBills.reduce((acc, b) => acc + b.remainingAmount, 0);
  const paidB2bTotal = b2bBills.reduce((acc, b) => acc + b.paidAmount, 0);

  if (!loading && authChecked && !loggedPartner) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-400 text-slate-950 shadow-lg shadow-sky-500/20">
          <Wrench className="h-7 w-7 stroke-[2.4]" />
        </div>
        <h1 className="text-2xl font-bold text-white">
          Selamat Datang di Web FixHub <span className="text-sky-400">Mitra</span>
        </h1>
        <p className="text-sm text-slate-400 leading-relaxed">
          Portal khusus bengkel &amp; teknisi terverifikasi untuk mengelola order servis, Kalkulator Mitra, Cash Out, Langganan PRO, dan kulakan Sparepart B2B.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href="/partner/login"
            className="rounded-xl bg-sky-400 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-sky-300 transition"
          >
            Masuk Akun Mitra
          </Link>
          <Link
            href="/partner/register"
            className="rounded-xl border border-slate-700 bg-slate-900 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition"
          >
            Daftar &amp; Cek Syarat Mitra Baru
          </Link>
        </div>
      </div>
    );
  }

  if (!loading && loggedPartner && loggedPartner.curationStatus !== "APPROVED") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 space-y-6">
        <div
          className={`rounded-2xl border p-7 space-y-4 ${
            loggedPartner.curationStatus === "REJECTED"
              ? "border-rose-500/40 bg-rose-950/20"
              : "border-amber-500/40 bg-amber-950/20"
          }`}
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-300">
            Status Kurasi FixHub Mitra: {loggedPartner.curationStatus}
          </div>
          <h1 className="text-2xl font-bold text-white">
            {loggedPartner.curationStatus === "REJECTED"
              ? `Pendaftaran ${loggedPartner.shopName} Memerlukan Revisi Berkas`
              : `Pendaftaran ${loggedPartner.shopName} Sedang Dikurasi Admin FixHub`}
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            {loggedPartner.curationStatus === "REJECTED"
              ? `Catatan Kurator Admin: "${loggedPartner.curationNote || "Mohon perbarui kelengkapan data profil bengkel Anda."}"`
              : "Terima kasih telah mendaftar! Tim Kurator FixHub Admin telah menerima notifikasi pendaftaran Anda dan sedang memverifikasi NIK KTP, kelengkapan peralatan bengkel, serta rekening pencairan Anda."}
          </p>

          <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 text-xs text-slate-300 space-y-1.5">
            <div>
              <strong>Ringkasan Berkas Anda:</strong> NIK {loggedPartner.nikKtp || "-"} • NIB{" "}
              {loggedPartner.nibNumber || "-"} • Pengalaman {loggedPartner.experienceYears} Tahun
            </div>
            <div>
              <strong>Sertifikasi:</strong> {loggedPartner.certifications || "-"}
            </div>
            <div>
              <strong>Alat Bengkel Terdaftar:</strong>{" "}
              {loggedPartner.toolsChecklist?.join(", ") || "-"}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/partner/profile"
              className="rounded-xl bg-sky-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-300"
            >
              Lihat / Perbarui Profil &amp; Berkas Bengkel
            </Link>
            <Link
              href="/admin"
              className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-5 py-2.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
            >
              Buka FixHub Admin (Untuk Simulasi Setujui Kurasi) →
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      {/* Header & Logged-in Workshop Badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">
            <Wrench className="h-3.5 w-3.5" />
            Web Resmi FixHub Mitra
          </div>
          <h1 className="mt-2 text-3xl font-bold text-white">
            {loggedPartner ? loggedPartner.shopName : "Workspace Mitra Teknisi"}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Kelola servis 6 langkah, Kalkulator Mitra (+12%), Cash Out, Langganan PRO &amp; Chat Customer.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/partner/profile"
            className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-sky-500/50 transition"
          >
            Pengaturan Profil &amp; Rekening Bengkel
          </Link>
        </div>
      </div>

      {/* NEW ORDER NOTIFICATION BANNER */}
      {newOrders.length > 0 && (
        <div className="rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="relative rounded-xl bg-amber-500/20 p-2.5 text-amber-300">
              <Bell className="h-5 w-5" />
              <span className="absolute -right-1 -top-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-400" />
              </span>
            </div>
            <div>
              <div className="text-sm font-bold text-white">
                Notifikasi Pesanan Baru Masuk! ({newOrders.length} Order Menunggu)
              </div>
              <div className="text-xs text-slate-300">
                Order terbaru:{" "}
                <strong className="font-mono text-amber-300">
                  {newOrders[0].trackingCode}
                </strong>{" "}
                ({newOrders[0].deviceBrand} {newOrders[0].deviceModel} — {newOrders[0].customerName})
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleSelectOrder(newOrders[0])}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 transition"
          >
            Proses Pesanan Ini <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Wallet, Cash Out, B2B Bills & PRO Subscription Bar */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Saldo Siap Cash Out */}
        <div className="rounded-2xl border border-emerald-500/30 bg-slate-900/70 p-4 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs text-slate-400">Saldo Siap Cash Out</div>
              <div className="mt-1 text-xl font-bold text-emerald-400">
                {formatIDR(walletSummary ? walletSummary.availableBalance : netWalletBalance)}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Sudah ditarik: {formatIDR(walletSummary?.withdrawnTotal || 0)}
              </div>
            </div>
            <Wallet className="h-5 w-5 text-emerald-400 shrink-0" />
          </div>
          <button
            type="button"
            onClick={() => {
              setShowCashOutModal((v) => !v);
              setShowSubPanel(false);
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition"
          >
            <Banknote className="h-3.5 w-3.5" />
            {showCashOutModal ? "Tutup Panel Cash Out" : "Cash Out / Tarik Dana"}
          </button>
        </div>

        {/* 2. Tagihan Sparepart B2B */}
        <div className="rounded-2xl border border-violet-500/30 bg-slate-900/70 p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs text-slate-400">Tagihan Sparepart B2B</div>
              <div className="mt-1 text-xl font-bold text-violet-300">
                {formatIDR(unpaidB2bTotal)}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Sudah lunas otomatis: {formatIDR(paidB2bTotal)}
              </div>
            </div>
            <Calculator className="h-5 w-5 text-violet-400 shrink-0" />
          </div>
          <Link
            href="/spareparts"
            className="mt-2 inline-flex items-center justify-center rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/20"
          >
            Buka Katalog &amp; Tagihan B2B →
          </Link>
        </div>

        {/* 3. Dana Menunggu di Escrow */}
        <div className="rounded-2xl border border-amber-500/30 bg-slate-900/70 p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs text-slate-400">Menunggu di Escrow</div>
              <div className="mt-1 text-xl font-bold text-amber-300">
                {formatIDR(pendingEscrowForPartner)}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Cair saat servis pelanggan selesai
              </div>
            </div>
            <ShieldCheck className="h-5 w-5 text-amber-400 shrink-0" />
          </div>
          <div className="mt-2 text-[11px] text-slate-400">
            Rating Bengkel:{" "}
            <strong className="text-amber-300">
              ★ {partners.find((p) => p.id === selectedPartnerId)?.rating ?? 4.8} (
              {partners.find((p) => p.id === selectedPartnerId)?.reviewCount ?? 0} ulasan)
            </strong>
          </div>
        </div>

        {/* 4. Langganan FixHub PRO Mitra */}
        <div className="rounded-2xl border border-cyan-500/40 bg-gradient-to-br from-cyan-950/40 to-slate-900 p-4 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs text-cyan-300 font-semibold flex items-center gap-1">
                <Crown className="h-3.5 w-3.5 text-amber-400" />
                Langganan Mitra
              </div>
              <div className="mt-1 text-base font-bold text-white">
                {walletSummary?.isPro ? "FixHub PRO Aktif" : "Paket Reguler (Free)"}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                {walletSummary?.isPro
                  ? "⚡ Prioritas Sparepart & Rekomendasi"
                  : "Upgrade utk prioritas part & rekomendasi"}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowSubPanel((v) => !v);
              setShowCashOutModal(false);
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 transition"
          >
            <Crown className="h-3.5 w-3.5" />
            {walletSummary?.isPro ? "Kelola / Perpanjang PRO" : "Upgrade PRO (Rp 199rb/bln)"}
          </button>
        </div>
      </div>

      {/* CASH OUT DRAWER PANEL */}
      {showCashOutModal && (
        <div className="rounded-2xl border border-emerald-500/40 bg-slate-900/90 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="rounded-xl bg-emerald-500/15 p-2 text-emerald-400">
                <Banknote className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Cash Out — Pencairan Dana Agen Mitra
                </h3>
                <p className="text-xs text-slate-400">
                  Cairkan saldo bersih hasil servis ke rekening Bank atau E-Wallet bengkel Anda secara instan.
                </p>
              </div>
            </div>
            <div className="text-right text-xs">
              <span className="text-slate-400">Saldo Tersedia: </span>
              <strong className="text-base text-emerald-400">
                {formatIDR(walletSummary?.availableBalance || 0)}
              </strong>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <form onSubmit={handleCashOutSubmit} className="lg:col-span-6 space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Bank / E-Wallet Tujuan
                  </label>
                  <select
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    <option value="BCA">Bank BCA</option>
                    <option value="Mandiri">Bank Mandiri</option>
                    <option value="BRI">Bank BRI</option>
                    <option value="BNI">Bank BNI</option>
                    <option value="GoPay">GoPay Mitra</option>
                    <option value="DANA">DANA Bisnis</option>
                    <option value="OVO">OVO</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Nomor Rekening / No. Akun
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: 7120998812"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Nama Pemilik Rekening
                  </label>
                  <input
                    type="text"
                    placeholder="Nama sesuai buku tabungan"
                    value={accountHolder}
                    onChange={(e) => setAccountHolder(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="flex items-center justify-between text-xs text-slate-300 mb-1">
                    <span>Nominal Cash Out (Rp)</span>
                    <button
                      type="button"
                      onClick={() =>
                        setCashOutAmount(String(walletSummary?.availableBalance || 0))
                      }
                      className="text-[10px] font-bold text-emerald-400 hover:underline"
                    >
                      Tarik Semua
                    </button>
                  </label>
                  <input
                    type="number"
                    min={10000}
                    placeholder="Minimal 10000"
                    value={cashOutAmount}
                    onChange={(e) => setCashOutAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving || (walletSummary?.availableBalance || 0) < 10000}
                className="w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition"
              >
                {saving ? "Memproses Pencairan..." : "Cairkan Dana Sekarang (Cash Out)"}
              </button>
            </form>

            <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-slate-950/80 p-4 space-y-2.5">
              <div className="text-xs font-bold text-slate-300">
                Riwayat Pencairan Dana (Cash Out)
              </div>
              {!walletSummary?.withdrawals?.length ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  Belum ada riwayat penarikan Cash Out untuk bengkel ini.
                </div>
              ) : (
                <div className="max-h-44 overflow-y-auto space-y-2">
                  {walletSummary.withdrawals.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="font-mono font-bold text-emerald-300">
                          {w.withdrawCode} • {formatIDR(w.amount)}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {w.bankName} — {w.accountNumber} a.n. {w.accountHolder}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          CAIR
                        </span>
                        <div className="mt-0.5 text-[10px] text-slate-500">
                          {formatDateTime(w.createdAt)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUBSCRIPTION / LANGGANAN PRO PANEL */}
      {showSubPanel && (
        <div className="rounded-2xl border border-amber-400/50 bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/30 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="rounded-xl bg-amber-400/15 p-2 text-amber-300">
                <Crown className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Program Langganan FixHub PRO Mitra — {formatIDR(199000)} / Bulan
                </h3>
                <p className="text-xs text-slate-300">
                  Status Saat Ini:{" "}
                  {walletSummary?.isPro ? (
                    <strong className="text-emerald-400">
                      AKTIF{" "}
                      {walletSummary.proExpiresAt
                        ? `(Berlaku s/d ${formatDateTime(walletSummary.proExpiresAt)})`
                        : "(Mitra PRO Terverifikasi)"}
                    </strong>
                  ) : (
                    <strong className="text-slate-400">Belum Berlangganan (Reguler)</strong>
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-violet-500/30 bg-slate-950/80 p-4 flex items-start gap-3">
              <Zap className="h-5 w-5 text-violet-400 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <div className="font-bold text-white">
                  Benefit 1: Pendahuluan Pengiriman Sparepart B2B
                </div>
                <p className="text-slate-400 leading-relaxed">
                  Setiap pesanan sparepart di B2B Hub otomatis masuk jalur{" "}
                  <strong className="text-violet-300">Express Prioritas Utama (Didahulukan 2 Jam)</strong> di atas antrean bengkel reguler.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-slate-950/80 p-4 flex items-start gap-3">
              <Star className="h-5 w-5 text-amber-400 fill-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <div className="font-bold text-white">
                  Benefit 2: Rekomendasi Utama ke Customer
                </div>
                <p className="text-slate-400 leading-relaxed">
                  Bengkel Anda selalu tampil di posisi paling atas dengan badge{" "}
                  <strong className="text-amber-300">⭐ Direkomendasikan FixHub</strong> saat customer memilih bengkel di halaman Diagnosa AI.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t border-slate-800 pt-4">
            <div className="w-full sm:w-72">
              <label className="block text-xs text-slate-300 mb-1">
                Metode Pembayaran Langganan ({formatIDR(199000)})
              </label>
              <select
                value={subPaymentMethod}
                onChange={(e) =>
                  setSubPaymentMethod(
                    e.target.value as "QRIS_INSTANT" | "MIDTRANS_VA" | "WALLET_BALANCE"
                  )
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                <option value="QRIS_INSTANT">QRIS Instant Mitra</option>
                <option value="MIDTRANS_VA">Midtrans Virtual Account</option>
                <option value="WALLET_BALANCE">
                  Potong Saldo Dompet Mitra ({formatIDR(walletSummary?.availableBalance || 0)})
                </option>
              </select>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleSubscribePro}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-50 transition"
            >
              <Crown className="h-4 w-4" />
              {walletSummary?.isPro
                ? "Perpanjang Langganan PRO (+30 Hari)"
                : "Aktifkan Langganan FixHub PRO Sekarang"}
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "ok"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/40 bg-rose-500/10 text-rose-300"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
          )}
          {feedback.msg}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-slate-400">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-sky-400 mb-2" />
          Memuat antrean bengkel...
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center text-slate-400">
          Belum ada order masuk untuk bengkel ini. Buat order baru melalui{" "}
          <Link href="/diagnose" className="text-emerald-400 underline">
            Diagnosa AI
          </Link>
          .
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Queue */}
          <div className="lg:col-span-4 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Daftar Order Masuk ({orders.length})
            </h2>
            {orders.map((o) => {
              const st = ORDER_STATUS_META[o.status] || ORDER_STATUS_META.DIAGNOSED;
              const active = selectedOrder?.id === o.id;
              const isNew = o.status === "DIAGNOSED";
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => handleSelectOrder(o)}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    active
                      ? "border-sky-500 bg-sky-500/10"
                      : isNew
                      ? "border-amber-500/50 bg-amber-500/5 hover:border-amber-400"
                      : "border-slate-800 bg-slate-900/60 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-sky-300 flex items-center gap-1.5">
                      {o.trackingCode}
                      {isNew && (
                        <span className="rounded bg-amber-400 px-1.5 py-0.5 font-sans text-[9px] font-extrabold text-slate-950">
                          BARU
                        </span>
                      )}
                    </span>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${st.badgeClass}`}>
                      {st.label}
                    </span>
                  </div>
                  <div className="mt-2 text-sm font-semibold text-white">
                    {o.deviceBrand} {o.deviceModel}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {o.customerName} •{" "}
                    {o.finalQuote
                      ? `Invoice ${formatIDR(o.finalQuote)}`
                      : `Est. ${formatIDR(o.estimatedMin)}`}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: 6-Step Chronological Guided Workspace */}
          {selectedOrder && (
            <div className="lg:col-span-8 space-y-5">
              {/* Selected Order Header */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-lg font-bold text-white">
                      {selectedOrder.trackingCode}
                    </span>
                    <span className="ml-2.5 text-sm font-medium text-slate-300">
                      {selectedOrder.deviceBrand} {selectedOrder.deviceModel}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/spareparts?partnerId=${selectedPartnerId}&order=${selectedOrder.trackingCode}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
                    >
                      <Package className="h-3.5 w-3.5" />
                      Beli Sparepart B2B Utk Order Ini
                    </Link>
                    <Link
                      href={`/track/${selectedOrder.trackingCode}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                    >
                      Halaman Pelanggan <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                <div className="text-xs text-slate-300 space-y-1">
                  <div>
                    Pelanggan: <strong className="text-white">{selectedOrder.customerName}</strong> ({selectedOrder.customerPhone}) •{" "}
                    Metode:{" "}
                    <strong className="text-sky-300">
                      {selectedOrder.pickupMethod === "INSURED_PICKUP"
                        ? `Kirim Balik ke Rumah (${selectedOrder.pickupAddress || "-"})`
                        : "Antar-Jemput di Bengkel"}
                    </strong>
                  </div>
                  <div>
                    Keluhan Awal &amp; AI: <strong className="text-white">{selectedOrder.aiDiagnosis}</strong>
                    {selectedOrder.symptomNotes ? ` ("${selectedOrder.symptomNotes}")` : ""}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-slate-400">Status Saat Ini:</span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        (ORDER_STATUS_META[selectedOrder.status] || ORDER_STATUS_META.DIAGNOSED).badgeClass
                      }`}
                    >
                      {(ORDER_STATUS_META[selectedOrder.status] || ORDER_STATUS_META.DIAGNOSED).label}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        (ESCROW_STATUS_META[selectedOrder.escrowStatus] || ESCROW_STATUS_META.UNPAID).badgeClass
                      }`}
                    >
                      {(ESCROW_STATUS_META[selectedOrder.escrowStatus] || ESCROW_STATUS_META.UNPAID).label}
                    </span>
                  </div>
                </div>
              </div>

              {/* BUYER CANCEL REQUEST APPROVAL BANNER */}
              {selectedOrder.cancelRequestedBy === "CUSTOMER" &&
                selectedOrder.status !== "CANCELLED" && (
                  <div className="rounded-2xl border border-amber-400/50 bg-amber-950/30 p-5 space-y-4">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                      <div className="text-xs space-y-1">
                        <div className="text-sm font-bold text-white">
                          Pembeli Mengajukan Permintaan Pembatalan!
                        </div>
                        <div className="text-amber-200">
                          Alasan Pembeli: &quot;{selectedOrder.cancelRequestReason}&quot;
                        </div>
                        <div className="text-slate-300">
                          Opsi Pengembalian Unit:{" "}
                          <strong>
                            {selectedOrder.cancelReturnMethod === "PICKUP_AT_SHOP"
                              ? "Ambil Sendiri di Bengkel (Rp 0)"
                              : `Kirim Balik ke Rumah (Ongkir ${formatIDR(selectedOrder.cancelReturnFee)})`}
                          </strong>
                        </div>
                      </div>
                    </div>

                    {b2bBills.some(
                      (b) =>
                        b.linkedOrderCode === selectedOrder.trackingCode &&
                        b.remainingAmount > 0
                    ) && (
                      <div className="rounded-xl border border-violet-500/30 bg-slate-950/80 p-3.5 space-y-2 text-xs">
                        <div className="font-semibold text-violet-300">
                          Perlakuan Sparepart B2B Terkait Jika Batal Disetujui:
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <button
                            type="button"
                            onClick={() => setPartnerB2bChoice("RETURN_TO_HUB")}
                            className={`rounded-lg border p-2.5 text-left transition ${
                              partnerB2bChoice === "RETURN_TO_HUB"
                                ? "border-emerald-400 bg-emerald-500/15 text-white"
                                : "border-slate-800 text-slate-400"
                            }`}
                          >
                            <div className="font-bold">Retur ke FixHub (Rp 0)</div>
                            <div className="text-[10px]">Tagihan B2B dihapus &amp; stok kembali</div>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPartnerB2bChoice("KEEP_AS_STOCK")}
                            className={`rounded-lg border p-2.5 text-left transition ${
                              partnerB2bChoice === "KEEP_AS_STOCK"
                                ? "border-violet-400 bg-violet-500/15 text-white"
                                : "border-slate-800 text-slate-400"
                            }`}
                          >
                            <div className="font-bold">Simpan Jadi Stok Bengkel</div>
                            <div className="text-[10px]">Tagihan tetap aktif utk servis lain</div>
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          handlePartnerCancelAction(
                            {
                              action: "APPROVE_CANCEL_REQUEST",
                              actor: "PARTNER",
                              b2bChoice: partnerB2bChoice,
                            },
                            "Pengajuan pembatalan pembeli disetujui & dana Escrow telah di-refund."
                          )
                        }
                        className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-400 disabled:opacity-50"
                      >
                        Setujui Batal &amp; Refund Escrow
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          handlePartnerCancelAction(
                            {
                              action: "REJECT_CANCEL_REQUEST",
                              note: "Sparepart sudah dipasang dan pengerjaan sedang diselesaikan.",
                            },
                            "Pengajuan batal ditolak; pengerjaan dilanjutkan."
                          )
                        }
                        className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                      >
                        Tolak &amp; Lanjutkan Pengerjaan
                      </button>
                    </div>
                  </div>
                )}

              {/* CANCELLED ORDER MANAGEMENT PANEL */}
              {selectedOrder.status === "CANCELLED" ? (
                <div className="rounded-2xl border border-rose-500/40 bg-slate-900/70 p-6 space-y-5">
                  <div className="flex items-center gap-2.5">
                    <XCircle className="h-6 w-6 text-rose-400" />
                    <div>
                      <h3 className="text-base font-bold text-white">
                        Pesanan Dibatalkan (Oleh{" "}
                        {selectedOrder.cancelledBy === "PARTNER"
                          ? "Mitra"
                          : selectedOrder.cancelledBy === "ADMIN"
                          ? "Admin"
                          : "Pembeli"}
                        )
                      </h3>
                      <p className="text-xs text-slate-400">
                        Alasan: &quot;{selectedOrder.cancelReason || "-"}&quot; • Biaya Pengecekan: Rp 0
                      </p>
                    </div>
                  </div>

                  {/* Choice for linked unpaid B2B bills if Customer cancelled */}
                  {b2bBills.some(
                    (b) =>
                      b.linkedOrderCode === selectedOrder.trackingCode &&
                      b.remainingAmount > 0
                  ) && (
                    <div className="rounded-xl border border-violet-500/40 bg-violet-950/30 p-4 space-y-3">
                      <div className="flex items-center gap-2 text-xs font-bold text-violet-200">
                        <RotateCcw className="h-4 w-4 text-violet-300" />
                        Pilih Perlakuan Sparepart B2B pada Order Batal Ini:
                      </div>
                      <div className="flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            handlePartnerCancelAction(
                              {
                                action: "RESOLVE_B2B_ON_CANCEL",
                                b2bChoice: "RETURN_TO_HUB",
                              },
                              "Sparepart B2B berhasil diretur ke Gudang FixHub! Tagihan B2B Anda menjadi Rp 0 & stok kembali."
                            )
                          }
                          className="rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition"
                        >
                          Retur ke FixHub (Tagihan Rp 0 &amp; Stok Balik)
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            handlePartnerCancelAction(
                              {
                                action: "RESOLVE_B2B_ON_CANCEL",
                                b2bChoice: "KEEP_AS_STOCK",
                              },
                              "Sparepart B2B disimpan menjadi stok umum bengkel Anda."
                            )
                          }
                          className="rounded-xl border border-violet-400/50 bg-violet-500/15 px-4 py-2.5 text-xs font-bold text-violet-200 hover:bg-violet-500/25 transition"
                        >
                          Simpan Jadi Stok Bengkel Saya
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Physical Return Status */}
                  {selectedOrder.cancelReturnStatus &&
                    selectedOrder.cancelReturnStatus !== "NOT_NEEDED" && (
                      <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 space-y-3 text-xs">
                        <div className="font-bold text-white">
                          Status Pengembalian Fisik Unit ke Pembeli:
                        </div>

                        {selectedOrder.cancelReturnStatus === "WAITING_CHOICE" && (
                          <p className="text-amber-300">
                            Menunggu Pembeli memilih Ambil Sendiri di Bengkel (Rp 0) atau Kirim Balik ke Rumah.
                          </p>
                        )}

                        {selectedOrder.cancelReturnStatus === "WAITING_SHIPPING_PAYMENT" && (
                          <p className="text-amber-300">
                            Pembeli memilih Kirim Balik ke Rumah — menunggu pembayaran Ongkir Kirim Balik ({formatIDR(selectedOrder.cancelReturnFee)}).
                          </p>
                        )}

                        {(selectedOrder.cancelReturnStatus === "READY_AT_SHOP" ||
                          selectedOrder.cancelReturnStatus === "READY_TO_SHIP_BACK" ||
                          selectedOrder.cancelReturnStatus === "SHIPPED_BACK") && (
                          <div className="space-y-2.5">
                            <div className="text-slate-300">
                              Metode Pembeli:{" "}
                              <strong className="text-emerald-300">
                                {selectedOrder.cancelReturnMethod === "PICKUP_AT_SHOP"
                                  ? "Ambil Sendiri di Bengkel (Rp 0)"
                                  : `Kirim Balik ke Rumah (Ongkir Lunas ${formatIDR(selectedOrder.cancelReturnFee)})`}
                              </strong>
                            </div>
                            <input
                              type="text"
                              placeholder={
                                selectedOrder.cancelReturnMethod === "PICKUP_AT_SHOP"
                                  ? "Catatan: Unit sudah dirakit rapi & siap diambil di meja depan"
                                  : "Contoh: GoSend Instant • Resi GK-990120 menuju rumah pembeli"
                              }
                              value={cancelCourierNote}
                              onChange={(e) => setCancelCourierNote(e.target.value)}
                              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                            />
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() =>
                                handlePartnerCancelAction(
                                  {
                                    action: "SHIP_CANCELLED_UNIT",
                                    courier: cancelCourierNote,
                                  },
                                  "Info pengembalian unit batal berhasil dikirim ke halaman Pembeli!"
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-300"
                            >
                              <Truck className="h-3.5 w-3.5" />
                              {selectedOrder.cancelReturnMethod === "PICKUP_AT_SHOP"
                                ? "Kabari Pembeli: Unit Siap Diambil di Bengkel"
                                : "Kirim Unit Batal ke Rumah Pembeli"}
                            </button>
                          </div>
                        )}

                        {selectedOrder.cancelReturnStatus === "RETURNED_COMPLETE" && (
                          <p className="text-emerald-300 font-semibold">
                            ✓ Unit batal sudah diterima kembali secara utuh oleh Pembeli.
                          </p>
                        )}
                      </div>
                    )}
                </div>
              ) : (
                <>
              {/* 6-Step Stepper Navigation */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {WORKFLOW_TABS.map((t) => {
                  const Icon = t.icon;
                  const isActive = activeTab === t.step;
                  const recommended = getRecommendedTab(selectedOrder.status) === t.step;
                  return (
                    <button
                      key={t.step}
                      type="button"
                      onClick={() => setActiveTab(t.step)}
                      className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition ${
                        isActive
                          ? "border-sky-400 bg-sky-500/15 text-white"
                          : recommended
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                          : "border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      <Icon className={`h-4 w-4 ${isActive ? "text-sky-300" : "text-slate-400"}`} />
                      <span className="text-[11px] font-semibold leading-tight">{t.title}</span>
                    </button>
                  );
                })}
              </div>

              {/* STEP 1: BARANG SAMPAI DI BENGKEL */}
              {activeTab === 1 && (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <PackageCheck className="h-5 w-5 text-indigo-400" />
                    <div>
                      <h3 className="text-base font-bold text-white">
                        Tahap 1: Konfirmasi Barang Sudah Sampai di Bengkel
                      </h3>
                      <p className="text-xs text-slate-400">
                        Klik tombol di bawah begitu perangkat dari pelanggan sudah tiba di meja penerimaan bengkel.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      updateOrderStatus(
                        {
                          status: "PICKED_UP",
                          note: "Barang pelanggan sudah sampai di bengkel mitra. Siap dilakukan pengecekan & penguncian Digital Seal.",
                        },
                        "Barang dikonfirmasi sampai di bengkel! Lanjut ke Pengecekan & Digital Seal.",
                        2
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50 transition"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Konfirmasi Barang Sudah Sampai di Bengkel &amp; Lanjut Cek
                  </button>
                </div>
              )}

              {/* STEP 2: PENGECEKAN + DIGITAL SEAL */}
              {activeTab === 2 && (
                <div className="rounded-2xl border border-emerald-500/30 bg-slate-900/70 p-6 space-y-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Lock className="h-5 w-5 text-emerald-400" />
                      <div>
                        <h3 className="text-base font-bold text-white">
                          Tahap 2: Pengecekan Fisik &amp; Kunci Digital Seal
                        </h3>
                        <p className="text-xs text-slate-400">
                          Catat serial number komponen asli pelanggan (read-only). Jika ada part rusak yang harus dibeli, klik tombol Beli Sparepart B2B agar otomatis masuk ke Invoice.
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                      {selectedOrder.componentSeals.length} Komponen Terkunci
                    </span>
                  </div>

                  {selectedOrder.componentSeals.length > 0 && (
                    <div className="space-y-2">
                      {selectedOrder.componentSeals.map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2 text-xs"
                        >
                          <span>
                            <strong className="text-emerald-300">{s.componentType}</strong> — {s.brandSpec} (S/N:{" "}
                            <span className="font-mono text-white">{s.serialNumber}</span>)
                          </span>
                          <span className="font-mono text-[10px] text-slate-500">{s.sealHash}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleLockSeal} className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Komponen</label>
                        <select
                          value={componentType}
                          onChange={(e) => setComponentType(e.target.value)}
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                        >
                          <option value="RAM">RAM</option>
                          <option value="SSD_STORAGE">SSD / Storage</option>
                          <option value="BATTERY">Baterai</option>
                          <option value="MOTHERBOARD">Motherboard / Logic Board</option>
                          <option value="LCD_PANEL">Panel LCD / OLED</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Merek &amp; Spesifikasi</label>
                        <input
                          type="text"
                          placeholder="Contoh: Samsung PM9B1 512GB NVMe"
                          value={brandSpec}
                          onChange={(e) => setBrandSpec(e.target.value)}
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Serial Number (S/N)</label>
                        <input
                          type="text"
                          placeholder="Contoh: S64HNE0R812491"
                          value={serialNumber}
                          onChange={(e) => setSerialNumber(e.target.value)}
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white placeholder-slate-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Kondisi Saat Dibuka</label>
                        <input
                          type="text"
                          placeholder="Original utuh, segel aman"
                          value={conditionNote}
                          onChange={(e) => setConditionNote(e.target.value)}
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60 transition"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        + Kunci Digital Seal
                      </button>

                      <Link
                        href={`/spareparts?partnerId=${selectedPartnerId}&order=${selectedOrder.trackingCode}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/15 px-4 py-2.5 text-xs font-bold text-violet-200 hover:bg-violet-500/25 transition"
                      >
                        <Package className="h-3.5 w-3.5" />
                        Beli Sparepart B2B (Auto-Isi Invoice)
                      </Link>

                      <button
                        type="button"
                        onClick={() => setActiveTab(3)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-400/10 px-4 py-2.5 text-xs font-bold text-amber-300 hover:bg-amber-400/20 transition"
                      >
                        Lanjut Buat Invoice <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* STEP 3: KIRIM INVOICE (AUTO-FILLED DARI TAGIHAN PEMBELIAN SPAREPART MITRA!) */}
              {activeTab === 3 && (
                <form
                  onSubmit={handleSendInvoice}
                  className="rounded-2xl border border-amber-500/40 bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/20 p-6 space-y-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="rounded-xl bg-amber-500/15 p-2 text-amber-400">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-white">
                          Tahap 3: Kirim Invoice Resmi ke Pelanggan
                        </h3>
                        <p className="text-xs text-slate-400">
                          Harga Barang &amp; Daftar Sparepart otomatis terisi sesuai Tagihan Pembelian Sparepart B2B oleh Mitra.
                        </p>
                      </div>
                    </div>

                    <Link
                      href={`/spareparts?partnerId=${selectedPartnerId}&order=${selectedOrder.trackingCode}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/15 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 transition"
                    >
                      <Package className="h-3.5 w-3.5" />
                      + Beli / Tambah Sparepart B2B
                    </Link>
                  </div>

                  {/* Auto-fill Banner when B2B Sparepart Bill is detected */}
                  {autoFilledBillCodes.length > 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-500/40 bg-violet-500/15 px-4 py-3 text-xs text-violet-100">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-violet-300 shrink-0" />
                        <span>
                          <strong>Otomatis Terisi dari Tagihan Pembelian Sparepart B2B:</strong>{" "}
                          <span className="font-mono text-violet-200">
                            {autoFilledBillCodes.join(", ")}
                          </span>{" "}
                          ({formatIDR(Number(partCostInput || 0))})
                        </span>
                      </div>
                    </div>
                  ) : unpaidB2bBills.length > 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-950/70 px-4 py-2.5 text-xs text-slate-300">
                      <span>
                        Tersedia {unpaidB2bBills.length} Tagihan Sparepart B2B aktif ({formatIDR(unpaidB2bTotal)}):
                      </span>
                      <button
                        type="button"
                        onClick={() => applyBillsToInvoice(unpaidB2bBills)}
                        className="rounded-lg bg-violet-500 px-3 py-1 text-[11px] font-bold text-white hover:bg-violet-400"
                      >
                        Isi Otomatis dari Tagihan B2B
                      </button>
                    </div>
                  ) : null}

                  {/* Laporan Kerusakan & Barang Diganti */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-200 mb-1">
                        Detail Kerusakan Hasil Pengecekan *
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Contoh: SSD lama health 9% bad sector & thermal paste kering..."
                        value={damageReport}
                        onChange={(e) => setDamageReport(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-200 mb-1">
                        Barang / Sparepart yang Diganti{" "}
                        {autoFilledBillCodes.length > 0 && (
                          <span className="text-violet-300 font-normal">(Otomatis dari B2B)</span>
                        )}
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Otomatis terisi saat Mitra beli sparepart di B2B Hub (atau isi manual)"
                        value={partsToReplace}
                        onChange={(e) => setPartsToReplace(e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Kalkulator Mitra */}
                  <div className="grid gap-6 md:grid-cols-12 pt-2 border-t border-slate-800">
                    <div className="md:col-span-6 space-y-3">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                        <Calculator className="h-4 w-4" />
                        Kalkulator Mitra FixHub
                      </div>

                      <div>
                        <label className="flex items-center justify-between text-xs text-slate-300 mb-1">
                          <span>1. Harga Barang / Sparepart (Rp)</span>
                          {autoFilledBillCodes.length > 0 && (
                            <span className="rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-violet-300">
                              Sesuai Tagihan B2B
                            </span>
                          )}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={partCostInput}
                          onChange={(e) => setPartCostInput(e.target.value)}
                          className="w-full rounded-xl border border-violet-500/40 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs text-slate-300 mb-1">
                          2. Harga Jasa Servis (Rp)
                        </label>
                        <input
                          type="number"
                          min={0}
                          placeholder="Contoh: 150000"
                          value={laborCostInput}
                          onChange={(e) => setLaborCostInput(e.target.value)}
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs text-slate-300 mb-1">
                          3. Ongkos Kirim Balik ke Rumah Pelanggan (Rp)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={shippingCostInput}
                          onChange={(e) => setShippingCostInput(e.target.value)}
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="md:col-span-6 flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-950/90 p-5 space-y-4">
                      <div className="space-y-2 text-xs">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                          Pratinjau Invoice Pelanggan
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>Harga Barang (Tagihan B2B)</span>
                          <span className="text-violet-300 font-medium">{formatIDR(liveCalc.partCost)}</span>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>Harga Jasa Teknisi</span>
                          <span className="text-slate-200">{formatIDR(liveCalc.laborCost)}</span>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>Ongkos Kirim Balik</span>
                          <span className="text-slate-200">{formatIDR(liveCalc.returnShippingFee)}</span>
                        </div>
                        <div className="border-t border-slate-800 pt-2 flex justify-between font-bold text-emerald-400 text-sm">
                          <span>Total Hak Kotor Mitra</span>
                          <span>{formatIDR(liveCalc.mitraSubtotal)}</span>
                        </div>
                        {unpaidB2bTotal > 0 && (
                          <div className="flex justify-between text-[11px] text-violet-300">
                            <span>− Auto-Lunas Tagihan Part B2B saat cair</span>
                            <span>
                              − {formatIDR(Math.min(liveCalc.mitraSubtotal, unpaidB2bTotal))}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between font-semibold text-sky-300">
                          <span>+ Otomatis Admin FixHub (12%)</span>
                          <span>+ {formatIDR(liveCalc.adminFee12Percent)}</span>
                        </div>
                        <div className="border-t border-slate-700 pt-2.5 flex justify-between items-baseline">
                          <span className="text-xs font-bold uppercase text-white">Total Invoice Pelanggan</span>
                          <span className="text-lg font-extrabold text-amber-300">
                            {formatIDR(liveCalc.customerTotalPay)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={saving || !liveCalc.isCalculated}
                        className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50 transition"
                      >
                        <Send className="h-4 w-4" />
                        Kirim Invoice Resmi ke Pelanggan
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* STEP 4: PROSES PENGERJAAN */}
              {activeTab === 4 && (
                <div className="rounded-2xl border border-violet-500/30 bg-slate-900/70 p-6 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <Wrench className="h-5 w-5 text-violet-400" />
                    <div>
                      <h3 className="text-base font-bold text-white">
                        Tahap 4: Proses Pengerjaan Perbaikan
                      </h3>
                      <p className="text-xs text-slate-400">
                        Status Escrow saat ini:{" "}
                        <strong className="text-amber-300">
                          {(ESCROW_STATUS_META[selectedOrder.escrowStatus] || ESCROW_STATUS_META.UNPAID).label}
                        </strong>
                        . Mulai atau perbarui catatan proses pengerjaan unit.
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1.5">
                      Catatan Pengerjaan Teknisi
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Pemasangan sparepart baru & pembersihan jalur motherboard sedang berlangsung..."
                      value={repairNote}
                      onChange={(e) => setRepairNote(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      updateOrderStatus(
                        {
                          status: "IN_REPAIR",
                          note:
                            repairNote ||
                            "Teknisi sedang melakukan proses pengerjaan & penggantian komponen sesuai Invoice.",
                        },
                        "Status diperbarui ke Proses Pengerjaan! Lanjut ke Proses Pengetesan setelah selesai.",
                        5
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-violet-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-400 disabled:opacity-50 transition"
                  >
                    <Wrench className="h-4 w-4" />
                    Mulai / Simpan Proses Pengerjaan &amp; Lanjut Pengetesan
                  </button>
                </div>
              )}

              {/* STEP 5: PROSES PENGETESAN (QC) */}
              {activeTab === 5 && (
                <div className="rounded-2xl border border-cyan-500/30 bg-slate-900/70 p-6 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <FlaskConical className="h-5 w-5 text-cyan-400" />
                    <div>
                      <h3 className="text-base font-bold text-white">
                        Tahap 5: Proses Pengetesan (Quality Control)
                      </h3>
                      <p className="text-xs text-slate-400">
                        Pastikan suhu normal, fungsi komponen yang diganti berjalan baik, dan serial number Digital Seal cocok.
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1.5">
                      Hasil Pengetesan Fungsi &amp; Stress-Test
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Lolos stress-test 1 jam, suhu stabil 68°C, semua fungsi berjalan baik."
                      value={testNote}
                      onChange={(e) => setTestNote(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      updateOrderStatus(
                        {
                          status: "QUALITY_CONTROL",
                          note:
                            testNote ||
                            "Seluruh proses pengetesan (stress-test, suhu, dan fungsi hardware) menunjukkan hasil baik & normal.",
                        },
                        "Proses Pengetesan selesai dengan hasil baik! Lanjut ke Pengembalian Barang.",
                        6
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-300 disabled:opacity-50 transition"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Semua Hasil Tes Baik → Lanjut ke Pengembalian Barang
                  </button>
                </div>
              )}

              {/* STEP 6: PENGEMBALIAN BARANG KE PELANGGAN */}
              {activeTab === 6 && (
                <div className="rounded-2xl border border-teal-500/40 bg-slate-900/70 p-6 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <Truck className="h-5 w-5 text-teal-400" />
                    <div>
                      <h3 className="text-base font-bold text-white">
                        Tahap 6: Pengembalian Barang ke Rumah Pelanggan
                      </h3>
                      <p className="text-xs text-slate-400">
                        Semua pengetesan sudah baik. Masukkan info kurir / resi pengembalian barang ke pelanggan.
                      </p>
                    </div>
                  </div>

                  {selectedOrder.status === "COMPLETED" ? (
                    <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs text-emerald-200">
                      <strong>Order Sudah Selesai Tuntas!</strong> Barang telah diterima pelanggan, tagihan sparepart B2B terpotong otomatis ({formatIDR(selectedOrder.b2bDeducted)}), dan sisa dana bersih telah masuk ke Saldo Dompet Mitra.
                    </div>
                  ) : (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs text-slate-300 mb-1">
                            Kurir &amp; Nomor Resi Pengembalian
                          </label>
                          <input
                            type="text"
                            placeholder="Contoh: GoSend Instant • Resi GK-8829101"
                            value={returnCourier}
                            onChange={(e) => setReturnCourier(e.target.value)}
                            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-300 mb-1">
                            Catatan Pengembalian Barang
                          </label>
                          <input
                            type="text"
                            placeholder="Unit sudah dipacking bubble-wrap aman & diserahkan ke kurir."
                            value={returnNote}
                            onChange={(e) => setReturnNote(e.target.value)}
                            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          updateOrderStatus(
                            {
                              status: "RETURN_SHIPPED",
                              returnCourier,
                              note:
                                returnNote ||
                                "Semua pengetesan baik. Barang sudah dikirim kembali menuju alamat rumah pelanggan.",
                            },
                            "Barang sudah dalam proses Pengembalian ke Pelanggan! Begitu pelanggan konfirmasi barang diterima, dana Escrow langsung cair & tagihan B2B otomatis lunas."
                          )
                        }
                        className="inline-flex items-center gap-2 rounded-xl bg-teal-400 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50 transition"
                      >
                        <Truck className="h-4 w-4" />
                        Kembalikan / Kirim Barang ke Rumah Pelanggan
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* PARTNER CANCELLATION PANEL (Steps 1..4/5 before QC/Completion) */}
              {["DIAGNOSED", "PICKED_UP", "DIGITAL_SEAL_LOCKED", "WAITING_QUOTE_APPROVAL", "IN_REPAIR"].includes(
                selectedOrder.status
              ) && (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
                  {!showPartnerCancel ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-slate-400">
                        Unit tidak dapat diperbaiki (Dead-on-Board / Part Kosong / Antrean Penuh)?
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowPartnerCancel(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Batalkan Servis oleh Mitra
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold text-rose-300 flex items-center gap-1.5">
                          <XCircle className="h-4 w-4" />
                          Batalkan Pesanan Servis oleh Mitra
                        </h4>
                        <button
                          type="button"
                          onClick={() => setShowPartnerCancel(false)}
                          className="text-xs text-slate-400 hover:text-white"
                        >
                          Tutup
                        </button>
                      </div>

                      <div className="space-y-2">
                        <label className="block text-xs text-slate-300">
                          Alasan Teknis Pembatalan
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            "Kerusakan fatal jalur motherboard / CPU (tidak dapat diperbaiki)",
                            "Sparepart langka / khusus saat ini kosong",
                            "Antrean teknisi spesialis sedang penuh",
                          ].map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setPartnerCancelReason(r)}
                              className={`rounded-lg border px-2.5 py-1 text-[11px] transition ${
                                partnerCancelReason === r
                                  ? "border-rose-400 bg-rose-500/20 text-rose-200"
                                  : "border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
                              }`}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={partnerCancelReason}
                          onChange={(e) => setPartnerCancelReason(e.target.value)}
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                        />
                      </div>

                      {b2bBills.some(
                        (b) =>
                          b.linkedOrderCode === selectedOrder.trackingCode &&
                          b.remainingAmount > 0
                      ) && (
                        <div className="space-y-2">
                          <label className="block text-xs font-semibold text-violet-300">
                            Perlakuan Sparepart B2B yang Sudah Diambil untuk Order Ini:
                          </label>
                          <div className="grid gap-2 sm:grid-cols-2 text-xs">
                            <button
                              type="button"
                              onClick={() => setPartnerB2bChoice("RETURN_TO_HUB")}
                              className={`rounded-xl border p-3 text-left transition ${
                                partnerB2bChoice === "RETURN_TO_HUB"
                                  ? "border-emerald-400 bg-emerald-500/15 text-white"
                                  : "border-slate-800 bg-slate-950 text-slate-400"
                              }`}
                            >
                              <div className="font-bold">Retur ke FixHub (Tagihan Rp 0)</div>
                              <div className="text-[10px]">Stok dikembalikan ke gudang B2B</div>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPartnerB2bChoice("KEEP_AS_STOCK")}
                              className={`rounded-xl border p-3 text-left transition ${
                                partnerB2bChoice === "KEEP_AS_STOCK"
                                  ? "border-violet-400 bg-violet-500/15 text-white"
                                  : "border-slate-800 bg-slate-950 text-slate-400"
                              }`}
                            >
                              <div className="font-bold">Simpan Jadi Stok Bengkel</div>
                              <div className="text-[10px]">Dipakai untuk order berikutnya</div>
                            </button>
                          </div>
                        </div>
                      )}

                      <p className="text-[11px] text-slate-400">
                        Catatan: Biaya pengecekan <strong>Gratis Rp 0</strong>. Jika barang sudah di bengkel, Pembeli akan memilih sendiri antara <strong>Ambil di Bengkel (Rp 0)</strong> atau <strong>Kirim Balik ke Rumah (Bayar Ongkir Balik)</strong>.
                      </p>

                      <button
                        type="button"
                        disabled={saving || !partnerCancelReason.trim()}
                        onClick={() =>
                          handlePartnerCancelAction(
                            {
                              action: "CANCEL_BY_PARTNER",
                              actor: "PARTNER",
                              reason: partnerCancelReason,
                              b2bChoice: partnerB2bChoice,
                              returnShippingFee: Number(shippingCostInput || 20000),
                            },
                            "Pesanan berhasil dibatalkan oleh Mitra."
                          )
                        }
                        className="rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-400 disabled:opacity-50 transition"
                      >
                        Konfirmasi Batalkan Servis
                      </button>
                    </div>
                  )}
                </div>
              )}
                </>
              )}

              {/* CUSTOMER RATING DISPLAY FOR THIS ORDER */}
              {selectedOrder.customerRating && (
                <div className="rounded-2xl border border-amber-500/40 bg-amber-950/20 p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-amber-300 flex items-center gap-1.5">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                      Ulasan &amp; Rating dari Customer ({selectedOrder.customerRating}/5 ★)
                    </div>
                    <p className="text-slate-200 italic">
                      &quot;{selectedOrder.customerReview || "Pelayanan sangat baik."}&quot;
                    </p>
                  </div>
                </div>
              )}

              {/* LIVE CHAT TEKNISI <-> CUSTOMER */}
              <OrderChatBox
                trackingCode={selectedOrder.trackingCode}
                role="PARTNER"
                counterpartLabel={`Customer (${selectedOrder.customerName})`}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function PartnerPortalPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-20 text-center text-slate-400">
          Memuat Portal Mitra...
        </div>
      }
    >
      <PartnerPortalContent />
    </Suspense>
  );
}
