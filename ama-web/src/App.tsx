import React, { useState, useEffect, useMemo, useRef } from 'react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  runTransaction,
  writeBatch,
  serverTimestamp,
  getDocs
} from 'firebase/firestore';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  ArrowDownToLine,
  ArrowUpFromLine,
  Truck,
  History,
  Wallet,
  BarChart3,
  Settings,
  Search,
  LogOut,
  Menu,
  X,
  Plus,
  Edit,
  Trash2,
  Power,
  Printer,
  Download,
  Upload,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Building2,
  Database,
  ChevronLeft,
  ChevronRight,
  Info,
  Factory,
  Lock,
  ShieldCheck,
  TrendingUp,
  Layers,
  ArrowRight,
  ClipboardList,
  ShoppingBag,
  MapPin,
  Check,
  UserCheck,
  Receipt
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';

// ============================================================================
// 1. KONFIGURASI FIREBASE AMAN & KONSTANTA SISTEM AMA WEB
// ============================================================================
const firebaseConfig = (() => {
  try {
    const raw = import.meta.env.VITE_FIREBASE_CONFIG;
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
})();

const appId: string = import.meta.env.VITE_APP_ID || 'ama-web-default';

let app = null;
let auth = null;
let db = null;

if (firebaseConfig && firebaseConfig.apiKey) {
  app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
}

const DEFAULT_COMPANY_ID = 'ama-hq-01';

const UNITS = ['roll', 'pcs', 'lembar', 'pack', 'box', 'lusin', 'meter', 'rim', 'carton'];

const STOCK_OUT_REASONS = [
  'Barang Rusak / Reject Cetak',
  'Bahan Kedaluwarsa',
  'Barang Hilang / Selisih Opname',
  'Pemakaian Internal / Uji Coba Mesin',
  'Sampel Produk Klien',
  'Koreksi Stock Opname'
];

const CASH_IN_CATEGORIES = [
  { value: 'Penerimaan Piutang Pelanggan', isCapital: false },
  { value: 'Modal Tambahan Perusahaan', isCapital: true },
  { value: 'Pendapatan Lainnya', isCapital: false }
];

const CASH_OUT_CATEGORIES = [
  'Biaya Listrik Pabrik',
  'Biaya Air',
  'Biaya Sewa Pabrik/Gudang',
  'Gaji Karyawan & Operator',
  'Perawatan Mesin & Operasional Cetak',
  'Transportasi & Pengiriman',
  'Pengeluaran Operasional Lainnya'
];

const ROLE_CONFIG = {
  owner: {
    label: 'Owner / Direktur',
    short: 'Owner',
    badge: 'bg-slate-900 text-white',
    pill: 'bg-slate-100 text-slate-800 border-slate-200',
    menus: ['dashboard', 'customer_orders', 'pos', 'products', 'stock_in', 'stock_out', 'suppliers', 'transactions', 'finance', 'reports', 'settings']
  },
  admin: {
    label: 'Admin',
    short: 'Admin',
    badge: 'bg-[#1E3A5F] text-white',
    pill: 'bg-blue-50 text-[#1E3A5F] border-blue-200',
    menus: ['dashboard', 'customer_orders', 'pos', 'products', 'stock_in', 'stock_out', 'suppliers', 'transactions', 'reports']
  }
};

const STAFF_ACCOUNTS = [
  {
    id: 'usr-owner-01',
    name: 'Syaifullah',
    username: 'owner_ama',
    password: 'AMA@Owner2026',
    role: 'owner',
    companyId: DEFAULT_COMPANY_ID,
    status: 'active'
  },
  {
    id: 'usr-admin-01',
    name: 'Meitha',
    username: 'admin_ama',
    password: 'AMA@Admin2026',
    role: 'admin',
    companyId: DEFAULT_COMPANY_ID,
    status: 'active'
  }
];

const MENU_META = {
  dashboard: { title: 'Dashboard Operasional', section: 'Utama' },
  customer_orders: { title: 'Pesanan Pelanggan', section: 'Utama' },
  pos: { title: 'Penjualan / Kasir (POS)', section: 'Utama' },
  products: { title: 'Data Produk Label', section: 'Operasional Gudang' },
  stock_in: { title: 'Stok Masuk (GRN)', section: 'Operasional Gudang' },
  stock_out: { title: 'Stok Keluar Non-Penjualan', section: 'Operasional Gudang' },
  suppliers: { title: 'Supplier & Utang Usaha', section: 'Operasional Gudang' },
  transactions: { title: 'Riwayat Transaksi', section: 'Keuangan & Laporan' },
  finance: { title: 'Manajemen Keuangan', section: 'Keuangan & Laporan' },
  reports: { title: 'Laporan & Analitik', section: 'Keuangan & Laporan' },
  settings: { title: 'Pengaturan Sistem', section: 'Sistem' }
};

const ORDER_STATUS_META = {
  pending: { label: 'Menunggu Konfirmasi', badge: 'bg-amber-50 text-amber-800 border-amber-200/80' },
  processing: { label: 'Sedang Diproses', badge: 'bg-blue-50 text-[#1E3A5F] border-blue-200/80' },
  completed: { label: 'Selesai / Terbit Invoice', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200/80' },
  cancelled: { label: 'Dibatalkan', badge: 'bg-rose-50 text-rose-700 border-rose-200/80' }
};

const CHART_COLORS = ['#1E3A5F', '#059669', '#0284C7', '#D97706', '#64748B', '#0F172A'];

// Helper path Firestore standar sandbox
const getColRef = (name) => collection(db, 'artifacts', appId, 'public', 'data', name);
const getDocRef = (name, id) => doc(db, 'artifacts', appId, 'public', 'data', name, id);

// Katalog produk resmi dari website ptarmildamuliaabadi.netlify.app (bagian Produk)
const CATALOG_CATEGORIES = ['Label Roll & Stiker', 'Label Industri & Barcode', 'Label QC & Safety', 'Label Custom'];

const CATALOG_PRODUCTS = [
  { id: 'PRD-AMA-01', sku: 'LBL-ROLL-STK', name: 'Sticker & Roll Label', category: CATALOG_CATEGORIES[0], itemType: 'barang_jadi', unit: 'roll', specs: 'Label stiker gulungan berbagai ukuran untuk kemasan, barcode, dan branding. Daya rekat tinggi, cocok untuk produksi massal.' },
  { id: 'PRD-AMA-02', sku: 'LBL-BARCODE', name: 'Barcode Label', category: CATALOG_CATEGORIES[1], itemType: 'barang_jadi', unit: 'roll', specs: 'Label barcode & serial number berkualitas tinggi untuk inventori, logistik, dan kontrol produk manufaktur.' },
  { id: 'PRD-AMA-03', sku: 'LBL-QC-INSP', name: 'Inspection & QC Label', category: CATALOG_CATEGORIES[2], itemType: 'barang_jadi', unit: 'roll', specs: 'Label kontrol kualitas (QC Passed, Inspection) untuk proses quality control di pabrik dan gudang.' },
  { id: 'PRD-AMA-04', sku: 'LBL-CAUTION', name: 'Caution & Warning Label', category: CATALOG_CATEGORIES[2], itemType: 'barang_jadi', unit: 'roll', specs: 'Label peringatan dan safety dalam berbagai warna (kuning, merah) untuk keamanan produk dan peralatan.' },
  { id: 'PRD-AMA-05', sku: 'LBL-ROUND-LOGO', name: 'Round & Logo Sticker', category: CATALOG_CATEGORIES[0], itemType: 'barang_jadi', unit: 'roll', specs: 'Stiker bulat dan logo brand dengan finishing premium. Cocok untuk seal, product marking, dan identitas.' },
  { id: 'PRD-AMA-06', sku: 'LBL-BRAND', name: 'Brand & Product Label', category: CATALOG_CATEGORIES[1], itemType: 'barang_jadi', unit: 'roll', specs: 'Label identitas brand dan spesifikasi produk (seperti label komponen otomotif) yang tahan lama dan profesional.' },
  { id: 'PRD-AMA-07', sku: 'LBL-COLOR', name: 'Color Coded Label', category: CATALOG_CATEGORIES[0], itemType: 'barang_jadi', unit: 'roll', specs: 'Label gulungan berwarna (biru, hijau, kuning, ungu, dll) untuk sistem coding, inventory, dan visual management.' },
  { id: 'PRD-AMA-08', sku: 'LBL-CUSTOM', name: 'Custom Label', category: CATALOG_CATEGORIES[3], itemType: 'barang_jadi', unit: 'pcs', specs: 'Custom bentuk, ukuran, warna, bahan, dan desain khusus sesuai kebutuhan brand.' }
];

// ============================================================================
// 2. UTILITAS FORMATTER INDONESIA (IDR, TANGGAL ASIA/JAKARTA, CSV)
// ============================================================================
const formatIDR = (amount) => {
  const num = Number(amount) || 0;
  const isNeg = num < 0;
  const formatted = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(Math.abs(num)).replace(/\s/g, '');
  return isNeg ? `-${formatted}` : formatted;
};

const safeDate = (val) => {
  if (!val) return new Date();
  if (val instanceof Date) return isNaN(val.getTime()) ? new Date() : val;
  if (typeof val?.toDate === 'function') {
    const d = val.toDate();
    return isNaN(d.getTime()) ? new Date() : d;
  }
  if (typeof val === 'object' && typeof val.seconds === 'number') {
    return new Date(val.seconds * 1000);
  }
  if (typeof val === 'string' || typeof val === 'number') {
    const d = new Date(val);
    return isNaN(d.getTime()) ? new Date() : d;
  }
  return new Date();
};

const formatDateID = (val, includeTime = false) => {
  const d = safeDate(val);
  const opts: Intl.DateTimeFormatOptions = {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta'
  };
  if (includeTime) {
    opts.hour = '2-digit';
    opts.minute = '2-digit';
  }
  return new Intl.DateTimeFormat('id-ID', opts).format(d);
};

const getJakartaDateStr = (val = new Date()) => {
  const d = safeDate(val);
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Jakarta'
  }).format(d);
};

const generateDocNumber = (prefix) => {
  const now = new Date();
  const datePart = getJakartaDateStr(now).replace(/-/g, '');
  const timePart = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Asia/Jakarta'
  }).format(now).replace(/:/g, '');
  const rand = Math.floor(10 + Math.random() * 90);
  return `${prefix}-AMA-${datePart}-${timePart}${rand}`;
};

const getInitials = (name = '') =>
  String(name)
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || 'AM';

const exportToCSV = (filename, headers, rows) => {
  const escapeCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csvContent = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}_${getJakartaDateStr()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};

// ============================================================================
// 3. ERROR BOUNDARY & KOMPONEN UI ENTERPRISE REUSABLE
// ============================================================================
class ErrorBoundary extends React.Component<any, any> {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || 'Terjadi kesalahan antarmuka.' };
  }
  componentDidCatch(error, info) {
    console.error('AMA Web ErrorBoundary:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl border border-rose-200 shadow-lg p-8 max-w-md w-full text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-extrabold text-slate-900">Terjadi Gangguan Sistem</h2>
            <p className="text-xs text-slate-600 leading-relaxed">{this.state.errorMessage}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#0F172A] text-white text-xs font-bold rounded-xl hover:bg-[#1E3A5F]"
            >
              Muat Ulang AMA Web
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const AmaLogoSVG = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    <rect width="40" height="40" rx="10" fill="#059669" />
    <path d="M11 28L17.5 12H22.5L29 28H24.6L23.3 24.5H16.7L15.4 28H11Z" fill="white" />
    <path d="M18.1 20.8H21.9L20 15.6L18.1 20.8Z" fill="#0F172A" />
    <circle cx="31" cy="10" r="3" fill="#34D399" />
  </svg>
);

const ToastContainer = ({ toasts, removeToast }) => (
  <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full px-4 sm:px-0">
    {toasts.map((t) => (
      <div
        key={t.id}
        className={`flex items-start gap-3 p-4 rounded-xl shadow-lg border text-sm backdrop-blur-md transition-all ${
          t.type === 'success'
            ? 'bg-white/95 border-emerald-200 text-slate-800'
            : t.type === 'error'
            ? 'bg-white/95 border-rose-200 text-slate-800'
            : 'bg-slate-900/95 border-slate-700 text-white'
        }`}
      >
        {t.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />}
        {t.type === 'error' && <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />}
        {t.type === 'info' && <Info className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />}
        <div className="flex-1 leading-snug font-medium text-xs">{t.message}</div>
        <button onClick={() => removeToast(t.id)} className="opacity-50 hover:opacity-100">
          <X className="w-4 h-4" />
        </button>
      </div>
    ))}
  </div>
);

const ConfirmModal = ({ open, title, message, confirmLabel = 'Ya, Lanjutkan', danger = false, onConfirm, onCancel, loading = false, children = null }: any) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
        <div className="p-6">
          <div className="flex items-start gap-4">
            <div className={`p-2.5 rounded-xl shrink-0 ${danger ? 'bg-rose-50 text-rose-600 border border-rose-100' : 'bg-blue-50 text-[#1E3A5F] border border-blue-100'}`}>
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <h3 className="text-base font-bold text-slate-900">{title}</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{message}</p>
              {children && <div className="mt-3.5">{children}</div>}
            </div>
          </div>
        </div>
        <div className="bg-slate-50/80 px-6 py-3.5 flex justify-end gap-2.5 border-t border-slate-200/80">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`px-4 py-2 text-xs font-semibold text-white rounded-lg flex items-center gap-2 transition-colors ${
              danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#1E3A5F] hover:bg-slate-800'
            } disabled:opacity-50`}
          >
            {loading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

const EmptyState = ({ icon: Icon = Package, title, description, action = null }: any) => (
  <div className="flex flex-col items-center justify-center py-14 px-6 text-center bg-white rounded-2xl border border-dashed border-slate-300">
    <div className="p-3.5 bg-slate-100 rounded-2xl text-slate-400 mb-3.5">
      <Icon className="w-7 h-7" />
    </div>
    <h4 className="text-sm font-bold text-slate-800">{title}</h4>
    <p className="text-xs text-slate-500 mt-1 max-w-sm leading-relaxed">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

const KpiCard = ({ title, value, sub, icon: Icon, iconBg = 'bg-slate-100 text-slate-700' }) => (
  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-slate-300 transition-all flex items-start justify-between gap-3">
    <div className="min-w-0">
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">{title}</div>
      <div className="text-xl font-extrabold text-slate-900 mt-1.5 tabular-nums truncate">{value}</div>
      {sub && <div className="text-[11px] text-slate-500 mt-1 truncate">{sub}</div>}
    </div>
    {Icon && (
      <div className={`p-2.5 rounded-xl shrink-0 ${iconBg}`}>
        <Icon className="w-5 h-5" />
      </div>
    )}
  </div>
);

const StockBadge = ({ stock, minStock }) => {
  if (Number(stock) <= 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200/70">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" /> Habis
      </span>
    );
  }
  if (Number(stock) <= Number(minStock)) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/70">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Menipis
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70">
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Aman
    </span>
  );
};

const StockProgressBar = ({ stock, minStock }) => {
  const safeTarget = Math.max(1, (Number(minStock) || 10) * 2.5);
  const pct = Math.min(100, Math.max(0, ((Number(stock) || 0) / safeTarget) * 100));
  const color = Number(stock) <= 0 ? 'bg-rose-500' : Number(stock) <= Number(minStock) ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1 ml-auto">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
};

// ============================================================================
// 4. MODAL CETAK INVOICE / NOTA RESMI PT ARMILDA MULIA ABADI
// ============================================================================
const InvoicePrintModal = ({ sale, companyProfile, onClose }) => {
  if (!sale) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 bg-[#0F172A] text-white print:hidden">
          <div className="flex items-center gap-2.5 font-semibold text-sm">
            <Printer className="w-4 h-4 text-emerald-400" />
            Pratinjau Invoice Resmi — AMA Web
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" /> Cetak Nota
            </button>
            <button onClick={onClose} className="p-1.5 hover:bg-slate-800 rounded-lg transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div id="ama-printable-invoice" className="p-6 sm:p-8 text-slate-800 text-sm bg-white">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start border-b-2 border-slate-900 pb-4 gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
                {companyProfile?.companyName || 'PT ARMILDA MULIA ABADI'}
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                {companyProfile?.address || 'Kawasan Industri Jababeka, Cikarang, Bekasi - Jawa Barat'}
              </p>
              <p className="text-xs text-slate-600">
                Telp: {companyProfile?.phone || '(021) 8934-5510'} • Email: {companyProfile?.email || 'operasional@armilda.co.id'}
              </p>
            </div>
            <div className="sm:text-right">
              <div className="text-[11px] font-bold uppercase tracking-widest text-slate-400">INVOICE PENJUALAN</div>
              <div className="text-base font-bold text-[#1E3A5F] font-mono mt-0.5">{sale.invoiceNumber}</div>
              <div className="text-xs text-slate-500 mt-0.5">{formatDateID(sale.date || sale.createdAt, true)}</div>
              {sale.status === 'cancelled' && (
                <span className="inline-block mt-1.5 px-2.5 py-0.5 bg-rose-100 text-rose-700 text-xs font-bold rounded-full">
                  DIBATALKAN (VOID)
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 py-4 text-xs border-b border-slate-200">
            <div>
              <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block">Kepada Yth</span>
              <span className="font-bold text-slate-900 text-sm mt-0.5 block">{sale.customerName || 'Pelanggan Umum'}</span>
              {sale.notes && <p className="text-slate-500 mt-1">Catatan: {sale.notes}</p>}
            </div>
            <div className="text-right">
              <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block">Pembayaran</span>
              <span className="font-bold text-slate-900 uppercase mt-0.5 block">{sale.paymentMethod || '-'}</span>
              <span className="text-slate-500 block mt-1">Petugas: {sale.createdByName || '-'}</span>
            </div>
          </div>

          <table className="w-full mt-4 text-xs tabular-nums">
            <thead>
              <tr className="border-b border-slate-300 text-slate-500 uppercase text-[10px] tracking-wider">
                <th className="py-2.5 text-left font-bold">Produk Label</th>
                <th className="py-2.5 text-right font-bold">Qty</th>
                <th className="py-2.5 text-right font-bold">Harga Satuan</th>
                <th className="py-2.5 text-right font-bold">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(sale.items || []).map((it, idx) => (
                <tr key={idx}>
                  <td className="py-2.5">
                    <div className="font-semibold text-slate-900">{it.productName}</div>
                    <div className="text-[11px] text-slate-500 font-mono">{it.sku}</div>
                  </td>
                  <td className="py-2.5 text-right">{it.qty} {it.unit}</td>
                  <td className="py-2.5 text-right">{formatIDR(it.sellPrice)}</td>
                  <td className="py-2.5 text-right font-semibold">{formatIDR(it.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-5 pt-4 border-t border-slate-300 flex justify-end">
            <div className="w-full sm:w-64 space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatIDR(sale.subtotal ?? sale.totalAmount)}</span>
              </div>
              {Number(sale.discount) > 0 && (
                <div className="flex justify-between text-rose-600">
                  <span>Diskon</span>
                  <span>-{formatIDR(sale.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-2 border-t border-slate-200">
                <span>Total Bayar</span>
                <span>{formatIDR(sale.totalAmount)}</span>
              </div>
              {sale.paymentMethod === 'Tunai' && sale.cashReceived !== undefined && (
                <>
                  <div className="flex justify-between text-slate-600">
                    <span>Uang Diterima</span>
                    <span>{formatIDR(sale.cashReceived)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-bold">
                    <span>Kembalian</span>
                    <span>{formatIDR(sale.changeAmount)}</span>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-dashed border-slate-300 text-center text-xs text-slate-500">
            {companyProfile?.receiptFooter || 'Terima kasih atas kepercayaan Anda bertransaksi dengan PT Armilda Mulia Abadi.'}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 5. HALAMAN LOGIN EKSEKUTIF SPLIT-SCREEN (AMA WEB)
// ============================================================================
const LoginScreen = ({ onLoginSuccess, onEnterCustomerPortal, fbReady }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const uname = username.trim().toLowerCase();
    const found = STAFF_ACCOUNTS.find(
      (u) => u.username.toLowerCase() === uname && u.password === password && u.status !== 'inactive'
    );
    setTimeout(() => {
      if (found) onLoginSuccess(found);
      else setError('Username atau kata sandi tidak valid. Silakan periksa kembali.');
      setSubmitting(false);
    }, 180);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Panel Kiri: Identitas Korporat PT Armilda Mulia Abadi */}
      <div className="lg:w-5/12 xl:w-1/2 bg-[#0F172A] text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center gap-3.5">
            <AmaLogoSVG className="w-11 h-11" />
            <div>
              <div className="text-xl font-extrabold tracking-tight leading-none">AMA Web</div>
              <div className="text-xs text-emerald-400 font-medium mt-1">PT Armilda Mulia Abadi</div>
            </div>
          </div>

          <div className="mt-12 lg:mt-16 max-w-md">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800/90 border border-slate-700 text-[11px] font-semibold text-emerald-400">
              <Factory className="w-3.5 h-3.5" /> Enterprise Manufacturing & Sales ERP
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-4 leading-tight">
              Kelola Stok, Penjualan Label, dan Keuangan Pabrik dalam Satu Sistem.
            </h1>
            <p className="text-sm text-slate-400 mt-4 leading-relaxed">
              Platform operasional terpadu untuk distribusi label barcode, stiker kemasan, garment, hangtag, ribbon, serta pemesanan pelanggan langsung berbasis Cloud Firestore.
            </p>

            <div className="mt-8 space-y-3.5 text-xs text-slate-300">
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <span>Transaksi POS & Pesanan Pelanggan atomik dengan HPP Weighted Average.</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <span>Pemisahan akuntansi presisi: Kas, Bank, Omzet, Laba Kotor, dan Biaya Pabrik.</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                  <Layers className="w-4 h-4" />
                </div>
                <span>Arsitektur modular siap ekspansi modul Produksi Label Custom & SPK (Fase 2).</span>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-10 pt-6 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <span>© 2026 PT Armilda Mulia Abadi</span>
          <span className="font-mono text-slate-400">companyId: {DEFAULT_COMPANY_ID}</span>
        </div>
      </div>

      {/* Panel Kanan: Form Login Staff + Akses Portal Pelanggan */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-5">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200/90 p-7 sm:p-8">
            <div className="mb-6">
              <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Login Internal Staff</h2>
              <p className="text-xs text-slate-500 mt-1">Masuk menggunakan Username & Password Owner / Direktur atau Admin.</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              {error && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Username</label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] transition-all"
                  placeholder="Masukkan username staff"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kata Sandi</label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F] transition-all"
                  placeholder="••••••••"
                />
              </div>

              <button
                type="submit"
                disabled={!fbReady || submitting}
                className="w-full py-2.5 bg-[#0F172A] hover:bg-[#1E3A5F] text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50 mt-2"
              >
                <Lock className="w-4 h-4 text-emerald-400" />
                {!fbReady ? 'Menghubungkan ke Server...' : submitting ? 'Memverifikasi...' : 'Masuk ke Dashboard'}
              </button>
            </form>
          </div>

          {/* Kartu Akses Pelanggan Tanpa Login */}
          <div className="bg-white rounded-2xl shadow-sm border border-emerald-200/90 p-5 hover:border-emerald-400 transition-all">
            <div className="flex items-start gap-3.5">
              <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl shrink-0">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-extrabold text-slate-900">Masuk sebagai Pelanggan (Tanpa Login)</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Pesan produk label PT Armilda Mulia Abadi secara langsung tanpa akun dan lacak status pesanan Anda.
                </p>
                <button
                  type="button"
                  disabled={!fbReady}
                  onClick={onEnterCustomerPortal}
                  className="mt-3.5 w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <span>Buka Portal Pemesanan Pelanggan</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 5B. PORTAL PEMESANAN PELANGGAN (TANPA LOGIN / USERNAME & PASSWORD)
// ============================================================================
const CustomerPortal = ({ products, categories, customerOrders, companyId, companyProfile, addToast, onExit }) => {
  const [tab, setTab] = useState('catalog');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryType, setDeliveryType] = useState('delivery');
  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Transfer Bank');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [myOrderNumbers, setMyOrderNumbers] = useState(() => {
    try {
      const saved = sessionStorage.getItem('ama_customer_orders');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [trackSearch, setTrackSearch] = useState('');
  const [printOrder, setPrintOrder] = useState(null);

  const catalogProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (p.status === 'inactive') return false;
      if (p.itemType === 'bahan_baku') return false;
      if (catFilter !== 'ALL' && p.category !== catFilter) return false;
      if (!q) return true;
      return (
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.sku || '').toLowerCase().includes(q) ||
        String(p.specs || '').toLowerCase().includes(q)
      );
    });
  }, [products, search, catFilter]);

  const catalogCategories = useMemo(() => {
    const set = new Set(products.filter((p) => p.status !== 'inactive' && p.itemType !== 'bahan_baku').map((p) => p.category));
    return categories.filter((c) => set.has(c.name));
  }, [products, categories]);

  const addToCart = (prod) => {
    if (Number(prod.sellPrice) <= 0) return addToast(`Harga ${prod.name} belum tersedia. Silakan hubungi kami.`, 'info');
    if (Number(prod.stock) <= 0) return addToast(`Maaf, stok ${prod.name} sedang habis.`, 'error');
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === prod.id);
      if (idx > -1) {
        if (prev[idx].qty + 1 > Number(prod.stock)) {
          addToast(`Maksimal pemesanan ${prod.name} saat ini ${prod.stock} ${prod.unit}.`, 'error');
          return prev;
        }
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          productId: prod.id,
          sku: prod.sku || '',
          productName: prod.name || '',
          category: prod.category || 'Lainnya',
          unit: prod.unit || 'pcs',
          sellPrice: Number(prod.sellPrice) || 0,
          maxStock: Number(prod.stock) || 0,
          qty: 1
        }
      ];
    });
  };

  const updateQty = (productId, val) => {
    const qty = Math.max(1, Number(val) || 1);
    setCart((prev) =>
      prev.map((i) => {
        if (i.productId !== productId) return i;
        if (qty > i.maxStock) {
          addToast(`Stok tersedia hanya ${i.maxStock} ${i.unit}.`, 'error');
          return { ...i, qty: i.maxStock };
        }
        return { ...i, qty };
      })
    );
  };

  const totalAmount = cart.reduce((a, b) => a + b.sellPrice * b.qty, 0);

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    if (submitting || cart.length === 0 || !db) return;
    if (!customerName.trim() || !customerPhone.trim()) {
      return addToast('Nama pemesan dan nomor WhatsApp wajib diisi.', 'error');
    }
    if (deliveryType === 'delivery' && !shippingAddress.trim()) {
      return addToast('Alamat pengiriman wajib diisi (atau pilih Ambil di Pabrik).', 'error');
    }

    setSubmitting(true);
    const orderNumber = generateDocNumber('ORD');
    const nowIso = new Date().toISOString();
    const orderItems = cart.map((i) => ({
      productId: i.productId,
      sku: i.sku,
      productName: i.productName,
      category: i.category,
      unit: i.unit,
      qty: Number(i.qty) || 1,
      sellPrice: Number(i.sellPrice) || 0,
      subtotal: (Number(i.sellPrice) || 0) * (Number(i.qty) || 1)
    }));

    try {
      await setDoc(getDocRef('customerOrders', orderNumber), {
        companyId,
        orderNumber,
        date: nowIso,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        shippingAddress: deliveryType === 'pickup' ? 'Ambil di Pabrik (PT Armilda Mulia Abadi)' : shippingAddress.trim(),
        paymentMethod,
        notes: notes.trim(),
        items: orderItems,
        totalAmount: Number(totalAmount) || 0,
        status: 'pending',
        createdAt: serverTimestamp()
      });

      const updatedNums = [orderNumber, ...myOrderNumbers];
      setMyOrderNumbers(updatedNums);
      try {
        sessionStorage.setItem('ama_customer_orders', JSON.stringify(updatedNums));
      } catch { /* ignore */ }

      setCart([]);
      setNotes('');
      addToast(`Pesanan ${orderNumber} berhasil dikirim! Menunggu konfirmasi Admin/Owner.`, 'success');
      setTab('track');
    } catch (err) {
      addToast('Gagal mengirim pesanan: ' + (err?.message || 'Error jaringan'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const trackedOrders = useMemo(() => {
    const q = trackSearch.trim().toLowerCase();
    return customerOrders.filter((o) => {
      if (q) {
        return (
          String(o.orderNumber || '').toLowerCase().includes(q) ||
          String(o.customerPhone || '').toLowerCase().includes(q)
        );
      }
      return myOrderNumbers.includes(o.orderNumber);
    });
  }, [customerOrders, myOrderNumbers, trackSearch]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 h-16 flex items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <AmaLogoSVG className="w-9 h-9 shrink-0" />
          <div>
            <div className="text-sm font-extrabold text-slate-900 leading-none">AMA Web</div>
            <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">Portal Pemesanan Pelanggan — PT Armilda Mulia Abadi</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setTab('catalog')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
              tab === 'catalog' ? 'bg-[#0F172A] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Katalog Produk Label
          </button>
          <button
            onClick={() => setTab('track')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              tab === 'track' ? 'bg-[#0F172A] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span>Lacak Pesanan Saya</span>
            {myOrderNumbers.length > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500 text-white">{myOrderNumbers.length}</span>
            )}
          </button>
          <button
            onClick={onExit}
            className="ml-2 px-3 py-2 text-xs font-semibold text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-xl border border-slate-200 flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Keluar ke Login</span>
          </button>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1500px] w-full mx-auto">
        {tab === 'catalog' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 xl:col-span-8 space-y-4">
              <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari produk label barcode, stiker kemasan, hangtag, ribbon..."
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-[#1E3A5F]"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => setCatFilter('ALL')}
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${catFilter === 'ALL' ? 'bg-[#0F172A] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                  >
                    Semua Kategori
                  </button>
                  {catalogCategories.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setCatFilter(c.name)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold ${catFilter === c.name ? 'bg-[#0F172A] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>

              {catalogProducts.length === 0 ? (
                <EmptyState icon={ShoppingBag} title="Belum ada produk label tersedia" description="Katalog produk sedang diperbarui oleh tim PT Armilda Mulia Abadi." />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {catalogProducts.map((p) => {
                    const isOut = Number(p.stock) <= 0;
                    const noPrice = Number(p.sellPrice) <= 0;
                    const isLow = Number(p.stock) > 0 && Number(p.stock) <= Number(p.minStock);
                    return (
                      <div key={p.id} className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between hover:border-emerald-400/70 transition-all">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono text-slate-400">{p.sku}</span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isOut ? 'bg-rose-50 text-rose-700' : isLow ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-700'
                            }`}>
                              {isOut ? 'Habis' : isLow ? 'Stok Terbatas' : `Tersedia: ${p.stock} ${p.unit}`}
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-slate-900 mt-2 leading-snug">{p.name}</h4>
                          {p.specs && <p className="text-xs text-slate-500 mt-1">{p.specs}</p>}
                        </div>

                        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 tabular-nums">
                          <div>
                            {noPrice ? (
                              <div className="text-xs font-bold text-slate-500">Hubungi kami untuk harga</div>
                            ) : (
                              <>
                                <div className="text-sm font-extrabold text-[#1E3A5F]">{formatIDR(p.sellPrice)}</div>
                                <div className="text-[11px] text-slate-400">per {p.unit}</div>
                              </>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={isOut || noPrice}
                            onClick={() => addToCart(p)}
                            className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl disabled:opacity-40 flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" /> Pesan
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 xl:col-span-4">
              <form onSubmit={handleSubmitOrder} className="bg-white rounded-2xl border border-slate-200/90 shadow-sm sticky top-20 overflow-hidden">
                <div className="px-5 py-4 bg-[#0F172A] text-white flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <ShoppingCart className="w-4 h-4 text-emerald-400" />
                    Keranjang Pesanan ({cart.reduce((a, b) => a + b.qty, 0)})
                  </div>
                  {cart.length > 0 && (
                    <button type="button" onClick={() => setCart([])} className="text-xs text-slate-400 hover:text-white">Kosongkan</button>
                  )}
                </div>

                <div className="p-4 max-h-52 overflow-y-auto divide-y divide-slate-100">
                  {cart.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">Pilih produk label dari katalog untuk memulai pesanan.</div>
                  ) : (
                    cart.map((item) => (
                      <div key={item.productId} className="py-2.5 flex items-center justify-between gap-2 tabular-nums">
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-900 truncate">{item.productName}</div>
                          <div className="text-[11px] text-slate-500">{formatIDR(item.sellPrice)} × {item.qty} {item.unit}</div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="1"
                            max={item.maxStock}
                            value={item.qty}
                            onChange={(e) => updateQty(item.productId, e.target.value)}
                            className="w-14 px-2 py-1 text-xs text-center font-semibold border border-slate-200 rounded-lg"
                          />
                          <button type="button" onClick={() => setCart((p) => p.filter((x) => x.productId !== item.productId))} className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="p-4 bg-slate-50 border-t border-slate-200/80 space-y-3 text-xs">
                  <div className="flex justify-between text-sm font-extrabold text-slate-900 tabular-nums pb-2 border-b border-slate-200">
                    <span>Total Estimasi</span>
                    <span className="text-[#1E3A5F]">{formatIDR(totalAmount)}</span>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Nama Pemesan / Perusahaan *</label>
                    <input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Contoh: PT Maju Bersama / Bpk. Andi" className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Nomor WhatsApp / Telepon *</label>
                    <input required value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="0812-xxxx-xxxx" className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white" />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Pengiriman</label>
                    <div className="grid grid-cols-2 gap-1.5 mb-2">
                      <button type="button" onClick={() => setDeliveryType('delivery')} className={`py-1.5 rounded-lg font-semibold border ${deliveryType === 'delivery' ? 'bg-[#0F172A] text-white border-[#0F172A]' : 'bg-white text-slate-600 border-slate-200'}`}>Kirim ke Alamat</button>
                      <button type="button" onClick={() => setDeliveryType('pickup')} className={`py-1.5 rounded-lg font-semibold border ${deliveryType === 'pickup' ? 'bg-[#0F172A] text-white border-[#0F172A]' : 'bg-white text-slate-600 border-slate-200'}`}>Ambil di Pabrik</button>
                    </div>
                    {deliveryType === 'delivery' && (
                      <textarea rows={2} required value={shippingAddress} onChange={(e) => setShippingAddress(e.target.value)} placeholder="Alamat lengkap pengiriman..." className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white" />
                    )}
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Metode Pembayaran Pilihan</label>
                    <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                      <option value="Transfer Bank">Transfer Bank</option>
                      <option value="Tunai">Tunai saat Ambil / COD</option>
                      <option value="QRIS">QRIS</option>
                    </select>
                  </div>
                  <div>
                    <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Catatan tambahan (opsional)..." className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white" />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || cart.length === 0}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {submitting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    {submitting ? 'Mengirim Pesanan...' : 'Kirim Pesanan Sekarang'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto space-y-5">
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">Lacak Status Pesanan Anda</h2>
                <p className="text-xs text-slate-500">Status diperbarui secara real-time saat diterima oleh Admin atau Owner PT AMA.</p>
              </div>
              <input
                value={trackSearch}
                onChange={(e) => setTrackSearch(e.target.value)}
                placeholder="Cari No. Order (ORD-AMA-...) atau No. WA"
                className="w-full sm:w-72 px-3.5 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white"
              />
            </div>

            {trackedOrders.length === 0 ? (
              <EmptyState icon={ClipboardList} title="Belum ada pesanan dilacak" description="Buat pesanan di tab Katalog Produk Label atau masukkan nomor order ORD-AMA-... di kolom pencarian." />
            ) : (
              <div className="space-y-4">
                {trackedOrders.map((ord) => {
                  const st = ORDER_STATUS_META[ord.status] || ORDER_STATUS_META.pending;
                  return (
                    <div key={ord.id} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div>
                          <span className="font-mono font-bold text-sm text-[#1E3A5F]">{ord.orderNumber}</span>
                          <span className="ml-2 text-slate-400">{formatDateID(ord.date || ord.createdAt, true)}</span>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${st.badge}`}>{st.label}</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-600">
                        <div><strong className="text-slate-800">Pemesan:</strong> {ord.customerName} ({ord.customerPhone})</div>
                        <div><strong className="text-slate-800">Pembayaran:</strong> {ord.paymentMethod}</div>
                        <div className="sm:col-span-2"><strong className="text-slate-800">Pengiriman:</strong> {ord.shippingAddress}</div>
                        {ord.acceptedBy && (
                          <div className="sm:col-span-2 text-emerald-700 font-semibold">
                            Ditangani oleh: {ord.acceptedBy} {ord.invoiceNumber ? `• Invoice: ${ord.invoiceNumber}` : ''}
                          </div>
                        )}
                        {ord.status === 'cancelled' && ord.cancelReason && (
                          <div className="sm:col-span-2 text-rose-600 font-semibold">Alasan pembatalan: {ord.cancelReason}</div>
                        )}
                      </div>

                      <div className="bg-slate-50 rounded-xl p-3 space-y-1 tabular-nums">
                        {(ord.items || []).map((it, i) => (
                          <div key={i} className="flex justify-between">
                            <span>{it.productName} ({it.qty} {it.unit})</span>
                            <span className="font-semibold">{formatIDR(it.subtotal)}</span>
                          </div>
                        ))}
                        <div className="flex justify-between font-extrabold text-slate-900 pt-2 border-t border-slate-200">
                          <span>Total Pesanan</span>
                          <span>{formatIDR(ord.totalAmount)}</span>
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          onClick={() => setPrintOrder(ord)}
                          className="px-3.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl inline-flex items-center gap-1.5"
                        >
                          <Printer className="w-3.5 h-3.5" /> Cetak Bukti Pemesanan
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {printOrder && (
        <InvoicePrintModal
          sale={{
            ...printOrder,
            invoiceNumber: printOrder.invoiceNumber || printOrder.orderNumber,
            subtotal: printOrder.totalAmount,
            discount: 0,
            createdByName: printOrder.acceptedBy || 'Portal Pelanggan AMA Web'
          }}
          companyProfile={companyProfile}
          onClose={() => setPrintOrder(null)}
        />
      )}
    </div>
  );
};

// ============================================================================
// 6. APLIKASI UTAMA AMA WEB (DIBUNGKUS ERROR BOUNDARY)
// ============================================================================
function AmaWebInner() {
  const [fbUser, setFbUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState(db ? 'connecting' : 'offline');
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = sessionStorage.getItem('ama_web_session');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [customerMode, setCustomerMode] = useState(false);

  const [activeMenu, setActiveMenu] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState([]);
  const [printSale, setPrintSale] = useState(null);

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [sales, setSales] = useState([]);
  const [customerOrders, setCustomerOrders] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [movements, setMovements] = useState([]);
  const [cashTx, setCashTx] = useState([]);
  const [supplierPayments, setSupplierPayments] = useState([]);
  const [companyProfile, setCompanyProfile] = useState({
    companyId: DEFAULT_COMPANY_ID,
    companyName: 'PT Armilda Mulia Abadi',
    address: 'Kawasan Industri Jababeka, Cikarang, Bekasi - Jawa Barat',
    phone: '(021) 8934-5510',
    email: 'operasional@armilda.co.id',
    receiptFooter: 'Terima kasih atas kepercayaan Anda bertransaksi dengan PT Armilda Mulia Abadi.'
  });

  const addToast = (message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4500);
  };

  // Firebase Auth Init (Tanpa Email/Password provider)
  useEffect(() => {
    if (!auth) {
      setSyncStatus('offline');
      return;
    }
    const initAuth = async () => {
      try {
        await signInAnonymously(auth);
      } catch (err) {
        console.error('Firebase Auth Error:', err);
        setSyncStatus('error');
      }
    };
    initAuth();
    const unsub = onAuthStateChanged(auth, (u) => {
      setFbUser(u);
      if (u) setSyncStatus('synced');
    });
    return () => unsub();
  }, []);

  // Firestore Real-Time Listeners (Hanya aktif setelah fbUser terautentikasi)
  useEffect(() => {
    if (!db || !fbUser) return;
    const cid = currentUser?.companyId || DEFAULT_COMPANY_ID;
    const filterByCompany = (snap) =>
      snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((item) => !item.companyId || item.companyId === cid);

    const onErr = (name) => (err) => {
      console.error(`Firestore error (${name}):`, err);
      setSyncStatus('error');
    };

    const unsubs = [
      onSnapshot(getColRef('products'), (s) => setProducts(filterByCompany(s)), onErr('products')),
      onSnapshot(getColRef('categories'), (s) => setCategories(filterByCompany(s)), onErr('categories')),
      onSnapshot(getColRef('suppliers'), (s) => setSuppliers(filterByCompany(s)), onErr('suppliers')),
      onSnapshot(getColRef('sales'), (s) => {
        setSales(filterByCompany(s).sort((a, b) => safeDate(b.date || b.createdAt) - safeDate(a.date || a.createdAt)));
      }, onErr('sales')),
      onSnapshot(getColRef('customerOrders'), (s) => {
        setCustomerOrders(filterByCompany(s).sort((a, b) => safeDate(b.date || b.createdAt) - safeDate(a.date || a.createdAt)));
      }, onErr('customerOrders')),
      onSnapshot(getColRef('purchases'), (s) => {
        setPurchases(filterByCompany(s).sort((a, b) => safeDate(b.date || b.createdAt) - safeDate(a.date || a.createdAt)));
      }, onErr('purchases')),
      onSnapshot(getColRef('inventoryMovements'), (s) => {
        setMovements(filterByCompany(s).sort((a, b) => safeDate(b.date || b.createdAt) - safeDate(a.date || a.createdAt)));
      }, onErr('inventoryMovements')),
      onSnapshot(getColRef('cashTransactions'), (s) => {
        setCashTx(filterByCompany(s).sort((a, b) => safeDate(b.date || b.createdAt) - safeDate(a.date || a.createdAt)));
      }, onErr('cashTransactions')),
      onSnapshot(getColRef('supplierPayments'), (s) => {
        setSupplierPayments(filterByCompany(s).sort((a, b) => safeDate(b.date || b.createdAt) - safeDate(a.date || a.createdAt)));
      }, onErr('supplierPayments')),
      onSnapshot(getDocRef('settings', cid), (snap) => {
        if (snap.exists()) setCompanyProfile((prev) => ({ ...prev, ...snap.data() }));
      }, onErr('settings'))
    ];

    setSyncStatus('synced');
    return () => unsubs.forEach((u) => u());
  }, [fbUser, currentUser?.companyId]);

  useEffect(() => {
    if (!currentUser) return;
    const allowed = ROLE_CONFIG[currentUser.role]?.menus || ['dashboard'];
    if (!allowed.includes(activeMenu)) setActiveMenu(allowed[0]);
  }, [currentUser, activeMenu]);

  const financialBalances = useMemo(() => {
    let kas = 0;
    let bank = 0;
    let totalIn = 0;
    let totalOut = 0;
    cashTx.forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      const isKas = tx.account === 'kas';
      if (tx.type === 'IN') {
        if (isKas) kas += amt;
        else bank += amt;
        if (!tx.isInternalTransfer) totalIn += amt;
      } else if (tx.type === 'OUT') {
        if (isKas) kas -= amt;
        else bank -= amt;
        if (!tx.isInternalTransfer) totalOut += amt;
      }
    });
    return { kas, bank, totalSaldo: kas + bank, totalIn, totalOut };
  }, [cashTx]);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.status !== 'inactive' && Number(p.stock) <= Number(p.minStock)).length,
    [products]
  );

  const pendingOrdersCount = useMemo(
    () => customerOrders.filter((o) => o.status === 'pending').length,
    [customerOrders]
  );

  const globalSearchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return null;
    return {
      matchedProducts: products.filter((p) => String(p.name || '').toLowerCase().includes(q) || String(p.sku || '').toLowerCase().includes(q)).slice(0, 4),
      matchedSales: sales.filter((s) => String(s.invoiceNumber || '').toLowerCase().includes(q) || String(s.customerName || '').toLowerCase().includes(q)).slice(0, 4),
      matchedSuppliers: suppliers.filter((s) => String(s.name || '').toLowerCase().includes(q) || String(s.pic || '').toLowerCase().includes(q)).slice(0, 3)
    };
  }, [globalSearch, products, sales, suppliers]);

  // Render Portal Pelanggan (Tanpa Login)
  if (customerMode && !currentUser) {
    return (
      <div style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
          @media print {
            body * { visibility: hidden; }
            #ama-printable-invoice, #ama-printable-invoice * { visibility: visible; }
            #ama-printable-invoice { position: absolute; left: 0; top: 0; width: 100%; padding: 16px; }
          }
        `}</style>
        <CustomerPortal
          products={products}
          categories={categories}
          customerOrders={customerOrders}
          companyId={DEFAULT_COMPANY_ID}
          companyProfile={companyProfile}
          addToast={addToast}
          onExit={() => setCustomerMode(false)}
        />
        <ToastContainer toasts={toasts} removeToast={(id) => setToasts((p) => p.filter((x) => x.id !== id))} />
      </div>
    );
  }

  // Render Halaman Login
  if (!currentUser) {
    return (
      <div style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');`}</style>
        <LoginScreen
          fbReady={!!fbUser || !db}
          onLoginSuccess={(u) => {
            const { password: _pw, ...safeUser } = u;
            setCurrentUser(safeUser);
            try { sessionStorage.setItem('ama_web_session', JSON.stringify(safeUser)); } catch { /* ignore */ }
            addToast(`Selamat datang di AMA Web, ${u.name} (${ROLE_CONFIG[u.role]?.label})`, 'success');
          }}
          onEnterCustomerPortal={() => setCustomerMode(true)}
        />
        <ToastContainer toasts={toasts} removeToast={(id) => setToasts((p) => p.filter((x) => x.id !== id))} />
      </div>
    );
  }

  const allowedMenus = ROLE_CONFIG[currentUser.role]?.menus || [];
  const navGroups: any[] = [
    {
      label: 'Utama',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'customer_orders', label: 'Pesanan Pelanggan', icon: ClipboardList, badge: pendingOrdersCount > 0 ? pendingOrdersCount : null, badgeColor: 'bg-emerald-500 text-white' },
        { id: 'pos', label: 'Penjualan / Kasir', icon: ShoppingCart }
      ]
    },
    {
      label: 'Operasional Gudang',
      items: [
        { id: 'products', label: 'Data Produk Label', icon: Package, badge: lowStockCount > 0 ? lowStockCount : null },
        { id: 'stock_in', label: 'Stok Masuk (GRN)', icon: ArrowDownToLine },
        { id: 'stock_out', label: 'Stok Keluar', icon: ArrowUpFromLine },
        { id: 'suppliers', label: 'Supplier', icon: Truck }
      ]
    },
    {
      label: 'Keuangan & Laporan',
      items: [
        { id: 'transactions', label: 'Riwayat Transaksi', icon: History },
        { id: 'finance', label: 'Keuangan', icon: Wallet },
        { id: 'reports', label: 'Laporan', icon: BarChart3 }
      ]
    },
    {
      label: 'Sistem',
      items: [{ id: 'settings', label: 'Pengaturan', icon: Settings }]
    }
  ]
    .map((g) => ({ ...g, items: g.items.filter((i) => allowedMenus.includes(i.id)) }))
    .filter((g) => g.items.length > 0);

  const sharedProps = {
    currentUser,
    companyId: currentUser.companyId || DEFAULT_COMPANY_ID,
    companyProfile,
    products,
    categories,
    suppliers,
    sales,
    customerOrders,
    purchases,
    movements,
    cashTx,
    supplierPayments,
    financialBalances,
    addToast,
    setActiveMenu,
    setPrintSale
  };

  const currentMeta = MENU_META[activeMenu] || { title: 'AMA Web', section: 'Utama' };

  return (
    <div
      className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col lg:flex-row"
      style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        @media print {
          body * { visibility: hidden; }
          #ama-printable-invoice, #ama-printable-invoice * { visibility: visible; }
          #ama-printable-invoice { position: absolute; left: 0; top: 0; width: 100%; padding: 16px; }
        }
      `}</style>

      {sidebarOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-30 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* SIDEBAR NAVIGASI ENTERPRISE */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-[#0F172A] text-slate-300 flex flex-col border-r border-slate-800/80 transition-transform duration-200 print:hidden ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-5 h-16 border-b border-slate-800/80 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <AmaLogoSVG className="w-8 h-8 shrink-0" />
            <div>
              <div className="font-extrabold text-white text-sm tracking-tight leading-none">AMA Web</div>
              <div className="text-[11px] text-slate-400 mt-0.5 truncate max-w-[140px]">PT Armilda Mulia Abadi</div>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400 hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-5">
          {navGroups.map((group) => (
            <div key={group.label}>
              <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeMenu === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveMenu(item.id);
                        setSidebarOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-all ${
                        active
                          ? 'bg-emerald-500/15 text-white font-semibold border-l-2 border-emerald-400'
                          : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-400' : 'text-slate-500'}`} />
                        <span className="truncate">{item.label}</span>
                      </div>
                      {item.badge && (
                        <span className={`px-1.5 py-0.5 text-[10px] font-bold rounded-full tabular-nums ${item.badgeColor || 'bg-amber-500/20 text-amber-300'}`}>
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800/80 text-[11px] text-slate-400 space-y-1.5 bg-slate-950/30">
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Unit Bisnis</span>
            <span className="font-mono text-slate-300">{currentUser.companyId}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Modul Produksi</span>
            <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Siap Fase 2
            </span>
          </div>
        </div>
      </aside>

      {/* MAIN WORKSPACE */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 h-16 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100">
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden md:block">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 leading-none">
                AMA Web / {currentMeta.section}
              </div>
              <div className="text-sm font-bold text-slate-900 mt-0.5 leading-tight">{currentMeta.title}</div>
            </div>
          </div>

          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Cari produk label, SKU, invoice, supplier..."
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-100/80 border border-slate-200/80 rounded-xl focus:outline-none focus:bg-white focus:border-[#1E3A5F] focus:ring-2 focus:ring-[#1E3A5F]/15 transition-all"
            />
            {globalSearchResults && (
              <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-3 space-y-3 text-xs">
                {globalSearchResults.matchedProducts.length === 0 &&
                globalSearchResults.matchedSales.length === 0 &&
                globalSearchResults.matchedSuppliers.length === 0 ? (
                  <div className="text-slate-400 text-center py-3">Tidak ada hasil untuk "{globalSearch}"</div>
                ) : (
                  <>
                    {globalSearchResults.matchedProducts.length > 0 && (
                      <div>
                        <div className="font-bold text-[10px] text-slate-400 uppercase tracking-wider mb-1 px-2">Produk Label</div>
                        {globalSearchResults.matchedProducts.map((p) => (
                          <button
                            key={p.id}
                            onClick={() => { setActiveMenu('products'); setGlobalSearch(''); }}
                            className="w-full text-left px-2.5 py-2 hover:bg-slate-50 rounded-lg flex justify-between items-center"
                          >
                            <span className="font-semibold text-slate-800 truncate">{p.name}</span>
                            <span className="font-mono text-[11px] text-slate-500 ml-2 shrink-0">{p.sku} ({p.stock})</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {globalSearchResults.matchedSales.length > 0 && (
                      <div>
                        <div className="font-bold text-[10px] text-slate-400 uppercase tracking-wider mb-1 px-2">Invoice Penjualan</div>
                        {globalSearchResults.matchedSales.map((s) => (
                          <button
                            key={s.id}
                            onClick={() => { setPrintSale(s); setGlobalSearch(''); }}
                            className="w-full text-left px-2.5 py-2 hover:bg-slate-50 rounded-lg flex justify-between items-center"
                          >
                            <span className="font-mono font-semibold text-[#1E3A5F]">{s.invoiceNumber}</span>
                            <span className="text-slate-600 tabular-nums">{formatIDR(s.totalAmount)}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {globalSearchResults.matchedSuppliers.length > 0 && (
                      <div>
                        <div className="font-bold text-[10px] text-slate-400 uppercase tracking-wider mb-1 px-2">Supplier</div>
                        {globalSearchResults.matchedSuppliers.map((sup) => (
                          <button
                            key={sup.id}
                            onClick={() => { if (allowedMenus.includes('suppliers')) setActiveMenu('suppliers'); setGlobalSearch(''); }}
                            className="w-full text-left px-2.5 py-2 hover:bg-slate-50 rounded-lg flex justify-between items-center"
                          >
                            <span className="font-semibold text-slate-800">{sup.name}</span>
                            <span className="text-slate-500">{sup.pic}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div
              className={`hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                syncStatus === 'synced'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                  : syncStatus === 'error'
                  ? 'bg-rose-50 text-rose-700 border-rose-200/80'
                  : 'bg-amber-50 text-amber-700 border-amber-200/80'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  syncStatus === 'synced' ? 'bg-emerald-500' : syncStatus === 'error' ? 'bg-rose-500' : 'bg-amber-500 animate-pulse'
                }`}
              />
              {syncStatus === 'synced' ? 'Cloud Aktif' : syncStatus === 'error' ? 'Offline' : 'Menghubungkan...'}
            </div>

            <div className="flex items-center gap-2.5 pl-3 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-[#1E3A5F] text-white text-xs font-bold flex items-center justify-center shrink-0">
                {getInitials(currentUser.name)}
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-xs font-bold text-slate-900 leading-none">{currentUser.name}</div>
                <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${ROLE_CONFIG[currentUser.role]?.pill}`}>
                  {ROLE_CONFIG[currentUser.role]?.short}
                </span>
              </div>
              <button
                onClick={() => {
                  setCurrentUser(null);
                  try { sessionStorage.removeItem('ama_web_session'); } catch { /* ignore */ }
                  addToast('Anda telah keluar dari AMA Web.', 'info');
                }}
                title="Keluar"
                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1600px] w-full mx-auto">
          {activeMenu === 'dashboard' && <DashboardPage {...sharedProps} />}
          {activeMenu === 'customer_orders' && <CustomerOrdersPage {...sharedProps} />}
          {activeMenu === 'pos' && <POSPage {...sharedProps} />}
          {activeMenu === 'products' && <ProductsPage {...sharedProps} />}
          {activeMenu === 'stock_in' && <StockInPage {...sharedProps} />}
          {activeMenu === 'stock_out' && <StockOutPage {...sharedProps} />}
          {activeMenu === 'suppliers' && <SuppliersPage {...sharedProps} />}
          {activeMenu === 'transactions' && <TransactionsPage {...sharedProps} />}
          {activeMenu === 'finance' && <FinancePage {...sharedProps} />}
          {activeMenu === 'reports' && <ReportsPage {...sharedProps} />}
          {activeMenu === 'settings' && <SettingsPage {...sharedProps} />}
        </main>
      </div>

      <InvoicePrintModal sale={printSale} companyProfile={companyProfile} onClose={() => setPrintSale(null)} />
      <ToastContainer toasts={toasts} removeToast={(id) => setToasts((p) => p.filter((x) => x.id !== id))} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AmaWebInner />
    </ErrorBoundary>
  );
}

// ============================================================================
// 7. MODUL 1: DASHBOARD OPERASIONAL & GRAFIK REAL-TIME
// ============================================================================
const DashboardPage = ({ products, sales, cashTx, financialBalances, setActiveMenu }) => {
  const [period, setPeriod] = useState('30d');
  const [customStart, setCustomStart] = useState(getJakartaDateStr(new Date(Date.now() - 14 * 86400000)));
  const [customEnd, setCustomEnd] = useState(getJakartaDateStr());

  const stats = useMemo(() => {
    const todayStr = getJakartaDateStr();
    let startStr = todayStr;
    let endStr = todayStr;
    if (period === '7d') startStr = getJakartaDateStr(new Date(Date.now() - 6 * 86400000));
    else if (period === '30d') startStr = getJakartaDateStr(new Date(Date.now() - 29 * 86400000));
    else if (period === 'custom') {
      startStr = customStart;
      endStr = customEnd;
    }

    const activeProducts = products.filter((p) => p.status !== 'inactive');
    const lowStockList = activeProducts.filter((p) => Number(p.stock) <= Number(p.minStock)).sort((a, b) => Number(a.stock) - Number(b.stock));
    const inventoryValue = activeProducts.reduce((sum, p) => sum + (Number(p.stock) || 0) * (Number(p.costPrice) || 0), 0);

    const completedSales = sales.filter((s) => s.status !== 'cancelled');
    const todaySales = completedSales.filter((s) => getJakartaDateStr(s.date || s.createdAt) === todayStr);
    const omzetToday = todaySales.reduce((a, b) => a + (Number(b.totalAmount) || 0), 0);

    const periodSales = completedSales.filter((s) => {
      const d = getJakartaDateStr(s.date || s.createdAt);
      return d >= startStr && d <= endStr;
    });
    const grossProfitPeriod = periodSales.reduce((a, b) => a + ((Number(b.totalAmount) || 0) - (Number(b.totalCost) || 0)), 0);

    const dailyMap: Record<string, any> = {};
    periodSales.forEach((s) => {
      const d = getJakartaDateStr(s.date || s.createdAt).slice(5);
      if (!dailyMap[d]) dailyMap[d] = { date: d, omzet: 0, laba: 0 };
      dailyMap[d].omzet += Number(s.totalAmount) || 0;
      dailyMap[d].laba += (Number(s.totalAmount) || 0) - (Number(s.totalCost) || 0);
    });
    const dailyChart = Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date));

    const prodMap: Record<string, number> = {};
    const catMap: Record<string, number> = {};
    periodSales.forEach((s) => {
      (s.items || []).forEach((it) => {
        const pName = it.productName || 'Produk';
        const cName = it.category || 'Lainnya';
        prodMap[pName] = (prodMap[pName] || 0) + (Number(it.subtotal) || 0);
        catMap[cName] = (catMap[cName] || 0) + (Number(it.subtotal) || 0);
      });
    });

    const topProducts = Object.entries(prodMap)
      .map(([name, omzet]) => ({ name: name.length > 22 ? name.slice(0, 22) + '…' : name, omzet }))
      .sort((a, b) => b.omzet - a.omzet)
      .slice(0, 5);

    const topCategories = Object.entries(catMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const periodCash = cashTx.filter((c) => {
      if (c.isInternalTransfer) return false;
      const d = getJakartaDateStr(c.date || c.createdAt);
      return d >= startStr && d <= endStr;
    });
    const cashInPeriod = periodCash.filter((c) => c.type === 'IN').reduce((a, b) => a + (Number(b.amount) || 0), 0);
    const cashOutPeriod = periodCash.filter((c) => c.type === 'OUT').reduce((a, b) => a + (Number(b.amount) || 0), 0);

    return {
      omzetToday,
      txTodayCount: todaySales.length,
      activeProductsCount: activeProducts.length,
      lowStockList,
      inventoryValue,
      grossProfitPeriod,
      cashInPeriod,
      cashOutPeriod,
      dailyChart,
      topProducts,
      topCategories
    };
  }, [products, sales, cashTx, period, customStart, customEnd]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Ringkasan Operasional Pabrik</h1>
          <p className="text-xs text-slate-500">Data real-time stok label, penjualan, dan arus kas PT Armilda Mulia Abadi.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'today', label: 'Hari Ini' },
            { id: '7d', label: '7 Hari' },
            { id: '30d', label: '30 Hari' },
            { id: 'custom', label: 'Rentang Khusus' }
          ].map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                period === p.id ? 'bg-[#0F172A] text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {p.label}
            </button>
          ))}
          {period === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white" />
              <span className="text-xs text-slate-400">-</span>
              <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white" />
            </div>
          )}
        </div>
      </div>

      {/* 9 KPI Utama */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <KpiCard title="Omzet Hari Ini" value={formatIDR(stats.omzetToday)} sub={`${stats.txTodayCount} transaksi hari ini`} icon={TrendingUp} iconBg="bg-emerald-50 text-emerald-600" />
        <KpiCard title="Saldo Kas & Bank" value={formatIDR(financialBalances.totalSaldo)} sub={`Kas: ${formatIDR(financialBalances.kas)} • Bank: ${formatIDR(financialBalances.bank)}`} icon={Wallet} iconBg="bg-blue-50 text-[#1E3A5F]" />
        <KpiCard title="Estimasi Laba Kotor" value={formatIDR(stats.grossProfitPeriod)} sub="Omzet bersih dikurangi HPP" icon={BarChart3} iconBg="bg-slate-100 text-slate-800" />
        <KpiCard title="Nilai Persediaan (HPP)" value={formatIDR(stats.inventoryValue)} sub={`${stats.activeProductsCount} produk label aktif`} icon={Package} iconBg="bg-indigo-50 text-indigo-600" />
        <KpiCard title="Pemasukan Kas & Bank" value={formatIDR(stats.cashInPeriod)} sub="Periode terpilih (non-transfer)" icon={ArrowDownToLine} iconBg="bg-emerald-50 text-emerald-600" />
        <KpiCard title="Pengeluaran Kas & Bank" value={formatIDR(stats.cashOutPeriod)} sub="Periode terpilih (non-transfer)" icon={ArrowUpFromLine} iconBg="bg-rose-50 text-rose-600" />
      </div>

      {/* Grafik */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 mb-4">Tren Omzet & Laba Kotor Harian</h3>
          {stats.dailyChart.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400">Belum ada transaksi penjualan pada periode ini.</div>
          ) : (
            <div className="w-full h-64 min-w-0">
              <ResponsiveContainer width="100%" height={256}>
                <AreaChart data={stats.dailyChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v / 1000000).toFixed(1)}jt`} />
                  <Tooltip formatter={(v) => formatIDR(v)} contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area type="monotone" dataKey="omzet" name="Omzet" stroke="#1E3A5F" fill="#1E3A5F" fillOpacity={0.12} strokeWidth={2} />
                  <Area type="monotone" dataKey="laba" name="Laba Kotor" stroke="#059669" fill="#059669" fillOpacity={0.15} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 mb-4">Komposisi Kategori Label Terlaris</h3>
          {stats.topCategories.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400">Belum ada data kategori terjual.</div>
          ) : (
            <div className="w-full h-64 min-w-0">
              <ResponsiveContainer width="100%" height={256}>
                <PieChart>
                  <Pie data={stats.topCategories} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} innerRadius={48}>
                    {stats.topCategories.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => formatIDR(v)} contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Produk Terlaris & Stok Hampir Habis */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 mb-4">5 Produk Label Terlaris</h3>
          {stats.topProducts.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">Belum ada produk terjual pada periode ini.</div>
          ) : (
            <div className="w-full h-56 min-w-0">
              <ResponsiveContainer width="100%" height={224}>
                <BarChart data={stats.topProducts} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} tickFormatter={(v) => `${(v / 1000000).toFixed(1)}jt`} />
                  <YAxis type="category" dataKey="name" width={135} tick={{ fontSize: 11, fill: '#334155' }} />
                  <Tooltip formatter={(v) => formatIDR(v)} contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }} />
                  <Bar dataKey="omzet" name="Omzet" fill="#1E3A5F" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200/80 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Peringatan Stok Menipis ({stats.lowStockList.length})</h3>
            <button onClick={() => setActiveMenu('stock_in')} className="text-xs font-semibold text-[#1E3A5F] hover:underline">Restock Sekarang →</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left tabular-nums">
              <thead className="bg-slate-50/80 text-[10px] uppercase text-slate-500 border-b">
                <tr><th className="px-5 py-2.5">Produk Label</th><th className="px-5 py-2.5 text-right">Stok</th><th className="px-5 py-2.5 text-right">Min</th><th className="px-5 py-2.5">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.lowStockList.length === 0 ? (
                  <tr><td colSpan={4} className="px-5 py-10 text-center text-slate-400">Semua stok produk dalam batas aman.</td></tr>
                ) : (
                  stats.lowStockList.slice(0, 6).map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-2.5 font-semibold text-slate-800">{p.name}<div className="text-[10px] font-mono text-slate-400">{p.sku}</div></td>
                      <td className="px-5 py-2.5 text-right font-bold">{p.stock} {p.unit}</td>
                      <td className="px-5 py-2.5 text-right text-slate-500">{p.minStock}</td>
                      <td className="px-5 py-2.5"><StockBadge stock={p.stock} minStock={p.minStock} /></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 7B. MODUL PESANAN PELANGGAN (DITERIMA & DIPROSES OLEH OWNER & ADMIN)
// ============================================================================
const CustomerOrdersPage = ({ customerOrders, products, companyId, currentUser, addToast, setPrintSale }) => {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [processingId, setProcessingId] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customerOrders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(o.orderNumber || '').toLowerCase().includes(q) ||
        String(o.customerName || '').toLowerCase().includes(q) ||
        String(o.customerPhone || '').toLowerCase().includes(q)
      );
    });
  }, [customerOrders, statusFilter, search]);

  const handleAcceptOrder = async (ord) => {
    if (processingId || !db) return;
    setProcessingId(ord.id);
    try {
      const handlerLabel = `${currentUser.name} (${ROLE_CONFIG[currentUser.role]?.label})`;
      await updateDoc(getDocRef('customerOrders', ord.id), {
        status: 'processing',
        acceptedBy: handlerLabel,
        acceptedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      addToast(`Pesanan ${ord.orderNumber} diterima dan sedang diproses.`, 'success');
    } catch (err) {
      addToast('Gagal menerima pesanan: ' + (err?.message || 'Error'), 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleCompleteOrder = async (ord) => {
    if (processingId || !db) return;
    setProcessingId(ord.id);
    const invoiceNumber = generateDocNumber('INV');
    const nowIso = new Date().toISOString();
    const account = ord.paymentMethod === 'Tunai' ? 'kas' : 'bank';
    const handlerLabel = `${currentUser.name} (${ROLE_CONFIG[currentUser.role]?.label})`;

    try {
      let createdSale = null;
      await runTransaction(db, async (tx) => {
        const ordRef = getDocRef('customerOrders', ord.id);
        const ordSnap = await tx.get(ordRef);
        if (!ordSnap.exists()) throw new Error('Pesanan tidak ditemukan.');
        if (ordSnap.data().status === 'completed') throw new Error('Pesanan ini sudah diselesaikan sebelumnya.');

        // SEMUA READ DIJALANKAN SEBELUM WRITE
        const prodReads = [];
        for (const item of ord.items || []) {
          const pRef = getDocRef('products', item.productId);
          const pSnap = await tx.get(pRef);
          if (!pSnap.exists()) throw new Error(`Produk ${item.productName} tidak ditemukan di gudang.`);
          const pData = pSnap.data();
          if ((Number(pData.stock) || 0) < Number(item.qty)) {
            throw new Error(`Stok ${item.productName} tidak mencukupi (tersedia: ${pData.stock} ${pData.unit}).`);
          }
          prodReads.push({ ref: pRef, data: pData, item });
        }

        const saleItems = prodReads.map(({ data, item }) => ({
          productId: item.productId,
          sku: data.sku || '',
          productName: data.name || '',
          category: data.category || 'Lainnya',
          unit: data.unit || 'pcs',
          qty: Number(item.qty) || 1,
          sellPrice: Number(item.sellPrice) || 0,
          costPrice: Number(data.costPrice) || 0,
          subtotal: (Number(item.sellPrice) || 0) * (Number(item.qty) || 1),
          totalCost: (Number(data.costPrice) || 0) * (Number(item.qty) || 1)
        }));

        const totalAmount = saleItems.reduce((a, b) => a + b.subtotal, 0);
        const totalCost = saleItems.reduce((a, b) => a + b.totalCost, 0);

        createdSale = {
          id: invoiceNumber,
          companyId,
          invoiceNumber,
          orderNumber: ord.orderNumber || '',
          date: nowIso,
          customerName: ord.customerName || 'Pelanggan Umum',
          notes: `Pesanan Portal Pelanggan (${ord.orderNumber})${ord.notes ? ' • ' + ord.notes : ''}`,
          items: saleItems,
          subtotal: totalAmount,
          discount: 0,
          totalAmount,
          totalCost,
          grossProfit: totalAmount - totalCost,
          paymentMethod: ord.paymentMethod || 'Transfer Bank',
          account,
          cashReceived: totalAmount,
          changeAmount: 0,
          status: 'completed',
          createdBy: currentUser.id,
          createdByName: handlerLabel,
          createdAt: serverTimestamp()
        };

        // SEMUA WRITE SETELAH READ
        tx.set(getDocRef('sales', invoiceNumber), createdSale);

        for (const { ref, data, item } of prodReads) {
          const newStock = (Number(data.stock) || 0) - (Number(item.qty) || 0);
          tx.update(ref, { stock: newStock, updatedAt: serverTimestamp() });
          tx.set(getDocRef('inventoryMovements', `MOV-${invoiceNumber}-${item.productId}`), {
            companyId,
            date: nowIso,
            type: 'SALE_OUT',
            productId: item.productId,
            productName: data.name || '',
            sku: data.sku || '',
            qtyChange: -(Number(item.qty) || 0),
            stockBefore: Number(data.stock) || 0,
            stockAfter: newStock,
            unit: data.unit || 'pcs',
            referenceId: invoiceNumber,
            reason: `Pesanan Pelanggan ${ord.orderNumber} → ${invoiceNumber}`,
            createdBy: currentUser.id,
            createdByName: currentUser.name,
            createdAt: serverTimestamp()
          });
        }

        tx.set(getDocRef('cashTransactions', `CASH-${invoiceNumber}`), {
          companyId,
          date: nowIso,
          type: 'IN',
          category: 'Penjualan Label',
          amount: totalAmount,
          account,
          paymentMethod: ord.paymentMethod || 'Transfer Bank',
          description: `Penjualan ${invoiceNumber} (${ord.orderNumber}) - ${ord.customerName}`,
          referenceId: invoiceNumber,
          saleId: invoiceNumber,
          isSystemGenerated: true,
          createdBy: currentUser.id,
          createdByName: currentUser.name,
          createdAt: serverTimestamp()
        });

        tx.update(ordRef, {
          status: 'completed',
          invoiceNumber,
          acceptedBy: ord.acceptedBy || handlerLabel,
          completedBy: handlerLabel,
          completedAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      });

      addToast(`Pesanan ${ord.orderNumber} selesai! Invoice ${invoiceNumber} diterbitkan & stok telah dipotong.`, 'success');
      if (createdSale) setPrintSale(createdSale);
    } catch (err) {
      addToast(err?.message || 'Gagal menyelesaikan pesanan.', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectOrder = async () => {
    if (!cancelTarget || processingId || !db) return;
    setProcessingId(cancelTarget.id);
    try {
      await updateDoc(getDocRef('customerOrders', cancelTarget.id), {
        status: 'cancelled',
        cancelReason: cancelReason.trim() || 'Dibatalkan oleh tim operasional',
        acceptedBy: `${currentUser.name} (${ROLE_CONFIG[currentUser.role]?.label})`,
        updatedAt: serverTimestamp()
      });
      addToast(`Pesanan ${cancelTarget.orderNumber} telah dibatalkan.`, 'info');
      setCancelTarget(null);
      setCancelReason('');
    } catch {
      addToast('Gagal membatalkan pesanan.', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Pesanan Masuk dari Pelanggan</h1>
        <p className="text-xs text-slate-500">Order yang dikirim melalui Portal Pelanggan (Tanpa Login) masuk secara real-time untuk diproses Owner & Admin.</p>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap gap-3">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari No. Order, nama pelanggan, atau WhatsApp..." className="flex-1 min-w-[220px] px-3.5 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white" />
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'ALL', label: 'Semua' },
            { id: 'pending', label: 'Menunggu' },
            { id: 'processing', label: 'Diproses' },
            { id: 'completed', label: 'Selesai' },
            { id: 'cancelled', label: 'Dibatalkan' }
          ].map((s) => (
            <button key={s.id} onClick={() => setStatusFilter(s.id)} className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${statusFilter === s.id ? 'bg-[#0F172A] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={ClipboardList} title="Belum ada pesanan pelanggan" description="Pesanan yang dibuat melalui tombol 'Masuk sebagai Pelanggan' akan otomatis muncul di sini." />
      ) : (
        <div className="space-y-4">
          {filtered.map((ord) => {
            const st = ORDER_STATUS_META[ord.status] || ORDER_STATUS_META.pending;
            const busy = processingId === ord.id;
            return (
              <div key={ord.id} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono font-extrabold text-sm text-[#1E3A5F]">{ord.orderNumber}</span>
                    <span className="text-slate-400">• {formatDateID(ord.date || ord.createdAt, true)}</span>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${st.badge}`}>{st.label}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-slate-600">
                  <div className="flex items-start gap-2">
                    <UserCheck className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <div><div className="font-bold text-slate-900">{ord.customerName}</div><div className="text-[11px]">{ord.customerPhone}</div></div>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <div><div className="font-semibold text-slate-800">Pengiriman</div><div className="text-[11px]">{ord.shippingAddress}</div></div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Wallet className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-slate-800">{ord.paymentMethod}</div>
                      {ord.acceptedBy && <div className="text-[11px] text-emerald-700 font-semibold">PIC: {ord.acceptedBy}</div>}
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 rounded-xl p-3.5 space-y-1.5 tabular-nums">
                  {(ord.items || []).map((it, idx) => {
                    const liveProd = products.find((p) => p.id === it.productId);
                    const liveStock = liveProd ? Number(liveProd.stock) : 0;
                    const enough = liveStock >= Number(it.qty);
                    const priceChanged = !!liveProd && Number(liveProd.sellPrice) !== Number(it.sellPrice);
                    return (
                      <div key={idx} className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold text-slate-800">{it.productName}</span>
                          <span className="text-slate-500 ml-1.5">({it.qty} {it.unit} × {formatIDR(it.sellPrice)})</span>
                          {ord.status !== 'completed' && ord.status !== 'cancelled' && (
                            <span className={`ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded ${enough ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                              Stok Gudang: {liveStock}
                            </span>
                          )}
                          {ord.status !== 'completed' && ord.status !== 'cancelled' && priceChanged && (
                            <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                              Harga pesanan berbeda dari harga sekarang ({formatIDR(liveProd.sellPrice)})
                            </span>
                          )}
                        </div>
                        <span className="font-bold text-slate-900">{formatIDR(it.subtotal)}</span>
                      </div>
                    );
                  })}
                  <div className="flex justify-between font-extrabold text-sm text-slate-900 pt-2 border-t border-slate-200">
                    <span>Total Pesanan</span>
                    <span className="text-[#1E3A5F]">{formatIDR(ord.totalAmount)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="text-slate-500">{ord.notes ? `Catatan: ${ord.notes}` : ''}</div>
                  <div className="flex flex-wrap gap-2">
                    {ord.status === 'pending' && (
                      <button
                        disabled={busy}
                        onClick={() => handleAcceptOrder(ord)}
                        className="px-4 py-2 bg-[#1E3A5F] hover:bg-slate-800 text-white font-bold rounded-xl flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" /> Terima & Proses
                      </button>
                    )}
                    {(ord.status === 'pending' || ord.status === 'processing') && (
                      <>
                        <button
                          disabled={busy}
                          onClick={() => handleCompleteOrder(ord)}
                          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl flex items-center gap-1.5 disabled:opacity-50"
                        >
                          {busy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                          Selesaikan & Buat Invoice
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => setCancelTarget(ord)}
                          className="px-3.5 py-2 bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 font-semibold rounded-xl"
                        >
                          Tolak / Batalkan
                        </button>
                      </>
                    )}
                    {ord.status === 'completed' && (
                      <button
                        onClick={() => setPrintSale({ ...ord, invoiceNumber: ord.invoiceNumber || ord.orderNumber, subtotal: ord.totalAmount, discount: 0, createdByName: ord.completedBy || ord.acceptedBy })}
                        className="px-4 py-2 bg-slate-900 text-white font-semibold rounded-xl flex items-center gap-1.5"
                      >
                        <Printer className="w-3.5 h-3.5 text-emerald-400" /> Cetak Invoice ({ord.invoiceNumber})
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={!!cancelTarget}
        title={`Batalkan Pesanan ${cancelTarget?.orderNumber}?`}
        message="Pesanan akan ditandai dibatalkan dan statusnya langsung terlihat oleh pelanggan."
        confirmLabel="Ya, Batalkan Pesanan"
        danger
        loading={!!processingId}
        onConfirm={handleRejectOrder}
        onCancel={() => { setCancelTarget(null); setCancelReason(''); }}
      >
        <input value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="Alasan penolakan / pembatalan..." className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl" />
      </ConfirmModal>
    </div>
  );
};

// ============================================================================
// 8. MODUL 2: PENJUALAN / KASIR (POS & SALES ORDER)
// ============================================================================
const POSPage = ({ products, companyId, currentUser, addToast, setPrintSale }) => {
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [notes, setNotes] = useState('');
  const [discount, setDiscount] = useState<any>(0);
  const [paymentMethod, setPaymentMethod] = useState('Tunai');
  const [cashReceived, setCashReceived] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (p.status === 'inactive') return false;
      if (!q) return true;
      return (
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.sku || '').toLowerCase().includes(q) ||
        String(p.barcode || '').toLowerCase().includes(q)
      );
    });
  }, [products, search]);

  const addToCart = (prod) => {
    if (Number(prod.sellPrice) <= 0) return addToast(`Harga jual ${prod.name} belum diisi. Isi dulu di menu Data Produk Label.`, 'error');
    if (Number(prod.stock) <= 0) return addToast(`Stok ${prod.name} habis.`, 'error');
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === prod.id);
      if (idx > -1) {
        if (prev[idx].qty + 1 > Number(prod.stock)) {
          addToast(`Stok ${prod.name} hanya tersisa ${prod.stock} ${prod.unit}.`, 'error');
          return prev;
        }
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          productId: prod.id,
          sku: prod.sku || '',
          productName: prod.name || '',
          category: prod.category || 'Lainnya',
          unit: prod.unit || 'pcs',
          sellPrice: Number(prod.sellPrice) || 0,
          costPrice: Number(prod.costPrice) || 0,
          maxStock: Number(prod.stock) || 0,
          qty: 1
        }
      ];
    });
  };

  const subtotal = cart.reduce((a, b) => a + b.sellPrice * b.qty, 0);
  const safeDiscount = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const totalAmount = Math.max(0, subtotal - safeDiscount);
  const cashNum = Number(cashReceived) || 0;
  const changeAmount = paymentMethod === 'Tunai' ? Math.max(0, cashNum - totalAmount) : 0;

  const handleCheckout = async () => {
    if (submitting || cart.length === 0 || !db) return;
    if (paymentMethod === 'Tunai' && cashNum < totalAmount) {
      return addToast('Nominal uang diterima kurang dari total pembayaran.', 'error');
    }

    setSubmitting(true);
    const invoiceNumber = generateDocNumber('INV');
    const nowIso = new Date().toISOString();
    const account = paymentMethod === 'Tunai' ? 'kas' : 'bank';

    try {
      let createdSale = null;
      await runTransaction(db, async (tx) => {
        const prodReads = [];
        for (const item of cart) {
          const pRef = getDocRef('products', item.productId);
          const pSnap = await tx.get(pRef);
          if (!pSnap.exists()) throw new Error(`Produk ${item.productName} tidak ditemukan.`);
          const pData = pSnap.data();
          if ((Number(pData.stock) || 0) < item.qty) {
            throw new Error(`Stok ${item.productName} tidak mencukupi (tersedia: ${pData.stock}).`);
          }
          prodReads.push({ ref: pRef, data: pData, item });
        }

        const saleItems = prodReads.map(({ data, item }) => ({
          productId: item.productId,
          sku: data.sku || '',
          productName: data.name || '',
          category: data.category || 'Lainnya',
          unit: data.unit || 'pcs',
          qty: Number(item.qty) || 1,
          sellPrice: Number(item.sellPrice) || 0,
          costPrice: Number(data.costPrice) || 0,
          subtotal: (Number(item.sellPrice) || 0) * (Number(item.qty) || 1),
          totalCost: (Number(data.costPrice) || 0) * (Number(item.qty) || 1)
        }));

        const totalCost = saleItems.reduce((a, b) => a + b.totalCost, 0);

        createdSale = {
          id: invoiceNumber,
          companyId,
          invoiceNumber,
          date: nowIso,
          customerName: customerName.trim() || 'Pelanggan Umum',
          notes: notes.trim(),
          items: saleItems,
          subtotal,
          discount: safeDiscount,
          totalAmount,
          totalCost,
          grossProfit: totalAmount - totalCost,
          paymentMethod,
          account,
          cashReceived: paymentMethod === 'Tunai' ? cashNum : totalAmount,
          changeAmount,
          status: 'completed',
          createdBy: currentUser.id,
          createdByName: currentUser.name,
          createdAt: serverTimestamp()
        };

        tx.set(getDocRef('sales', invoiceNumber), createdSale);

        for (const { ref, data, item } of prodReads) {
          const newStock = (Number(data.stock) || 0) - Number(item.qty);
          tx.update(ref, { stock: newStock, updatedAt: serverTimestamp() });
          tx.set(getDocRef('inventoryMovements', `MOV-${invoiceNumber}-${item.productId}`), {
            companyId,
            date: nowIso,
            type: 'SALE_OUT',
            productId: item.productId,
            productName: data.name || '',
            sku: data.sku || '',
            qtyChange: -Number(item.qty),
            stockBefore: Number(data.stock) || 0,
            stockAfter: newStock,
            unit: data.unit || 'pcs',
            referenceId: invoiceNumber,
            reason: `Penjualan POS ${invoiceNumber}`,
            createdBy: currentUser.id,
            createdByName: currentUser.name,
            createdAt: serverTimestamp()
          });
        }

        tx.set(getDocRef('cashTransactions', `CASH-${invoiceNumber}`), {
          companyId,
          date: nowIso,
          type: 'IN',
          category: 'Penjualan Label',
          amount: totalAmount,
          account,
          paymentMethod,
          description: `Penjualan ${invoiceNumber} - ${createdSale.customerName}`,
          referenceId: invoiceNumber,
          saleId: invoiceNumber,
          isSystemGenerated: true,
          createdBy: currentUser.id,
          createdByName: currentUser.name,
          createdAt: serverTimestamp()
        });
      });

      addToast(`Transaksi ${invoiceNumber} berhasil disimpan!`, 'success');
      setCart([]);
      setCustomerName('');
      setNotes('');
      setDiscount(0);
      setCashReceived('');
      if (createdSale) setPrintSale(createdSale);
    } catch (err) {
      addToast(err?.message || 'Transaksi gagal diproses.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 xl:col-span-8 space-y-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Scan barcode atau cari nama produk label / SKU..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-[#1E3A5F]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {filteredProducts.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={Number(p.stock) <= 0}
              onClick={() => addToCart(p)}
              className="text-left bg-white p-4 rounded-2xl border border-slate-200/80 hover:border-[#1E3A5F] shadow-xs transition-all disabled:opacity-50 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-slate-400">{p.sku}</span>
                  <StockBadge stock={p.stock} minStock={p.minStock} />
                </div>
                <div className="text-sm font-bold text-slate-900 mt-2 leading-snug">{p.name}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{p.category}</div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between tabular-nums">
                <span className="text-sm font-extrabold text-[#1E3A5F]">{formatIDR(p.sellPrice)}</span>
                <span className="text-[11px] text-slate-500 font-medium">Stok: {p.stock} {p.unit}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="lg:col-span-5 xl:col-span-4">
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm sticky top-20 overflow-hidden">
          <div className="px-5 py-4 bg-[#0F172A] text-white flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-sm">
              <Receipt className="w-4 h-4 text-emerald-400" />
              Keranjang Kasir ({cart.reduce((a, b) => a + b.qty, 0)})
            </div>
            {cart.length > 0 && (
              <button onClick={() => setCart([])} className="text-xs text-slate-400 hover:text-white">Reset</button>
            )}
          </div>

          <div className="p-4 max-h-56 overflow-y-auto divide-y divide-slate-100">
            {cart.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">Klik produk label di sebelah kiri untuk menambahkan ke keranjang.</div>
            ) : (
              cart.map((item) => (
                <div key={item.productId} className="py-2.5 flex items-center justify-between gap-2 tabular-nums">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 truncate">{item.productName}</div>
                    <div className="text-[11px] text-slate-500">{formatIDR(item.sellPrice)} × {item.qty} {item.unit}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="1"
                      max={item.maxStock}
                      value={item.qty}
                      onChange={(e) => {
                        const val = Math.min(item.maxStock, Math.max(1, Number(e.target.value) || 1));
                        setCart((prev) => prev.map((x) => (x.productId === item.productId ? { ...x, qty: val } : x)));
                      }}
                      className="w-14 px-2 py-1 text-xs text-center font-semibold border border-slate-200 rounded-lg"
                    />
                    <button onClick={() => setCart((p) => p.filter((x) => x.productId !== item.productId))} className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="p-4 bg-slate-50 border-t border-slate-200/80 space-y-3 text-xs tabular-nums">
            <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Nama Pelanggan / Perusahaan (default: Pelanggan Umum)" className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white" />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Diskon (Rp)</label>
                <input type="number" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-full px-3 py-1.5 border border-slate-200 rounded-xl bg-white" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Pembayaran</label>
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full px-3 py-1.5 border border-slate-200 rounded-xl bg-white">
                  <option value="Tunai">Tunai</option>
                  <option value="Transfer Bank">Transfer Bank</option>
                  <option value="QRIS">QRIS</option>
                </select>
              </div>
            </div>

            {paymentMethod === 'Tunai' && (
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-slate-600">Uang Diterima (Rp)</label>
                <input type="number" min="0" value={cashReceived} onChange={(e) => setCashReceived(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-bold" />
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => setCashReceived(String(totalAmount))} className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-[11px] font-semibold hover:bg-slate-100">Uang Pas</button>
                  {[50000, 100000, 500000].map((nom) => (
                    <button key={nom} type="button" onClick={() => setCashReceived(String(nom))} className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-[11px] font-semibold hover:bg-slate-100">{formatIDR(nom)}</button>
                  ))}
                </div>
                <div className="flex justify-between text-emerald-700 font-bold pt-1">
                  <span>Kembalian</span>
                  <span>{formatIDR(changeAmount)}</span>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-slate-200 flex justify-between text-base font-extrabold text-slate-900">
              <span>Total</span>
              <span className="text-[#1E3A5F]">{formatIDR(totalAmount)}</span>
            </div>

            <button
              type="button"
              disabled={submitting || cart.length === 0}
              onClick={handleCheckout}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              {submitting ? 'Memproses...' : 'Simpan & Cetak Invoice'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 9. MODUL 3: MANAJEMEN DATA PRODUK LABEL
// ============================================================================
const ProductsPage = ({ products, categories, suppliers, companyId, addToast }) => {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef(null);

  const emptyForm = {
    name: '', sku: '', barcode: '', category: categories[0]?.name || 'Label Barcode & Thermal',
    itemType: 'barang_jadi', specs: '', unit: 'roll', costPrice: 0, sellPrice: 0, stock: 0, minStock: 10, supplierId: ''
  };
  const [form, setForm] = useState<any>(emptyForm);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'ALL' && p.category !== catFilter) return false;
      if (typeFilter !== 'ALL' && p.itemType !== typeFilter) return false;
      if (!q) return true;
      return String(p.name || '').toLowerCase().includes(q) || String(p.sku || '').toLowerCase().includes(q) || String(p.barcode || '').toLowerCase().includes(q);
    });
  }, [products, search, catFilter, typeFilter]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openModal = (prod = null) => {
    setEditing(prod);
    setForm(prod ? { ...emptyForm, ...prod } : emptyForm);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving || !db) return;
    const skuClean = form.sku.trim().toUpperCase();
    const dup = products.find((p) => String(p.sku || '').toUpperCase() === skuClean && p.id !== editing?.id);
    if (dup) return addToast(`SKU ${skuClean} sudah digunakan produk lain.`, 'error');
    if (Number(form.costPrice) < 0 || Number(form.sellPrice) < 0 || Number(form.stock) < 0) {
      return addToast('Harga dan stok tidak boleh bernilai negatif.', 'error');
    }

    setSaving(true);
    try {
      const id = editing?.id || `PRD-${Date.now()}`;
      await setDoc(getDocRef('products', id), {
        companyId,
        name: form.name.trim(),
        sku: skuClean,
        barcode: (form.barcode || '').trim(),
        category: form.category || 'Lainnya',
        itemType: form.itemType || 'barang_jadi',
        specs: (form.specs || '').trim(),
        unit: form.unit || 'roll',
        costPrice: Number(form.costPrice) || 0,
        sellPrice: Number(form.sellPrice) || 0,
        stock: Number(form.stock) || 0,
        minStock: Number(form.minStock) || 0,
        supplierId: form.supplierId || '',
        status: editing?.status || 'active',
        updatedAt: serverTimestamp(),
        ...(editing ? {} : { createdAt: serverTimestamp() })
      }, { merge: true });
      addToast(editing ? 'Produk berhasil diperbarui.' : 'Produk label baru ditambahkan.', 'success');
      setModalOpen(false);
    } catch (err) {
      addToast('Gagal menyimpan produk: ' + (err?.message || 'Error'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (prod) => {
    if (!db) return;
    const next = prod.status === 'inactive' ? 'active' : 'inactive';
    try {
      await updateDoc(getDocRef('products', prod.id), { status: next, updatedAt: serverTimestamp() });
      addToast(`Produk ${prod.name} diubah menjadi ${next === 'active' ? 'Aktif' : 'Nonaktif'}.`, 'info');
    } catch {
      addToast('Gagal mengubah status produk.', 'error');
    }
  };

  const handleImportCSV = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !db) return;
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) return addToast('File CSV kosong atau tidak valid.', 'error');
      const batch = writeBatch(db);
      let count = 0;
      let skipped = 0;
      const knownSkus = new Set(products.map((p) => String(p.sku || '').toUpperCase()));
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        if (!cols[0] || !cols[1]) continue;
        if (knownSkus.has(cols[0].toUpperCase())) { skipped++; continue; }
        knownSkus.add(cols[0].toUpperCase());
        const id = `PRD-CSV-${Date.now()}-${i}`;
        batch.set(getDocRef('products', id), {
          companyId, sku: cols[0].toUpperCase(), name: cols[1], category: cols[2] || 'Label Barcode & Thermal',
          itemType: cols[3] === 'bahan_baku' ? 'bahan_baku' : 'barang_jadi', unit: cols[4] || 'roll',
          costPrice: Number(cols[5]) || 0, sellPrice: Number(cols[6]) || 0, stock: Number(cols[7]) || 0,
          minStock: Number(cols[8]) || 10, status: 'active', createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        count++;
      }
      if (count > 0) await batch.commit();
      addToast(`${count} produk diimpor dari CSV${skipped > 0 ? `, ${skipped} dilewati karena SKU sudah ada` : ''}.`, skipped > 0 && count === 0 ? 'error' : 'success');
    } catch {
      addToast('Gagal mengimpor CSV.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Data Produk Label & Bahan Baku</h1>
          <p className="text-xs text-slate-500">Kelola katalog barang jadi label & bahan baku produksi dengan validasi SKU unik.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={fileInputRef} type="file" accept=".csv" onChange={handleImportCSV} className="hidden" />
          <button onClick={() => fileInputRef.current?.click()} className="px-3.5 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-xl hover:bg-slate-50 flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5" /> Impor CSV
          </button>
          <button
            onClick={() => {
              exportToCSV('produk_label_ama', ['SKU', 'Nama', 'Kategori', 'Jenis', 'Satuan', 'HPP', 'Harga Jual', 'Stok', 'Min Stok'],
                filtered.map((p) => [p.sku, p.name, p.category, p.itemType, p.unit, p.costPrice, p.sellPrice, p.stock, p.minStock])
              );
              addToast('Data produk diekspor ke CSV.', 'success');
            }}
            className="px-3.5 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-xl hover:bg-slate-50 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Ekspor CSV
          </button>
          <button onClick={() => openModal()} className="px-4 py-2 bg-[#0F172A] hover:bg-[#1E3A5F] text-white text-xs font-bold rounded-xl flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-emerald-400" /> Tambah Produk
          </button>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap gap-3">
        <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari nama, SKU, atau barcode..." className="flex-1 min-w-[200px] px-3.5 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white" />
        <select value={catFilter} onChange={(e) => { setCatFilter(e.target.value); setPage(1); }} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
          <option value="ALL">Semua Kategori</option>
          {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
        </select>
        <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
          <option value="ALL">Semua Jenis Item</option>
          <option value="barang_jadi">Barang Jadi</option>
          <option value="bahan_baku">Bahan Baku</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left tabular-nums">
            <thead className="bg-slate-50/80 text-[10px] uppercase tracking-wider text-slate-500 border-b">
              <tr>
                <th className="px-5 py-3">Produk & SKU</th>
                <th className="px-5 py-3">Kategori</th>
                <th className="px-5 py-3 text-right">HPP</th>
                <th className="px-5 py-3 text-right">Harga Jual</th>
                <th className="px-5 py-3 text-right">Stok</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.length === 0 ? (
                <tr><td colSpan={7} className="px-5 py-10 text-center text-slate-400">Belum ada data produk label.</td></tr>
              ) : (
                paginated.map((p) => {
                  const margin = (Number(p.sellPrice) || 0) - (Number(p.costPrice) || 0);
                  return (
                    <tr key={p.id} className={`hover:bg-slate-50/70 ${p.status === 'inactive' ? 'opacity-50' : ''}`}>
                      <td className="px-5 py-3">
                        <div className="font-bold text-slate-900">{p.name}</div>
                        <div className="text-[11px] font-mono text-slate-500">{p.sku} • <span className="uppercase">{p.itemType === 'bahan_baku' ? 'Bahan Baku' : 'Barang Jadi'}</span></div>
                      </td>
                      <td className="px-5 py-3 text-slate-600">{p.category}</td>
                      <td className="px-5 py-3 text-right text-slate-600">{formatIDR(p.costPrice)}</td>
                      <td className="px-5 py-3 text-right">
                        <div className="font-bold text-slate-900">{formatIDR(p.sellPrice)}</div>
                        <div className="text-[10px] text-emerald-700 font-semibold">Margin: {formatIDR(margin)}</div>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="font-bold text-slate-900">{p.stock} {p.unit}</div>
                        <StockProgressBar stock={p.stock} minStock={p.minStock} />
                      </td>
                      <td className="px-5 py-3">
                        {p.status === 'inactive' ? (
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[11px] font-semibold">Nonaktif</span>
                        ) : (
                          <StockBadge stock={p.stock} minStock={p.minStock} />
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button onClick={() => openModal(p)} className="p-1.5 text-slate-500 hover:text-[#1E3A5F] hover:bg-slate-100 rounded-lg" title="Edit"><Edit className="w-3.5 h-3.5" /></button>
                          <button onClick={() => toggleStatus(p)} className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg" title="Aktif/Nonaktif"><Power className="w-3.5 h-3.5" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-3 bg-slate-50/60 border-t flex items-center justify-between text-xs text-slate-500">
          <span>Menampilkan {paginated.length} dari {filtered.length} produk</span>
          <div className="flex items-center gap-1.5">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="p-1.5 bg-white border border-slate-200 rounded-lg disabled:opacity-40"><ChevronLeft className="w-3.5 h-3.5" /></button>
            <span className="px-2 font-semibold">{page} / {totalPages}</span>
            <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="p-1.5 bg-white border border-slate-200 rounded-lg disabled:opacity-40"><ChevronRight className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
          <form onSubmit={handleSave} className="bg-white rounded-2xl shadow-2xl max-w-xl w-full border border-slate-200 overflow-hidden my-auto text-xs">
            <div className="px-6 py-4 bg-[#0F172A] text-white flex items-center justify-between">
              <span className="font-bold text-sm">{editing ? 'Edit Produk Label' : 'Tambah Produk Label Baru'}</span>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Nama Produk Label *</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">SKU Unik *</label>
                <input required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="LBL-THM-100150" className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Barcode (Opsional)</label>
                <input value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kategori</label>
                <input list="ama-cat-list" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
                <datalist id="ama-cat-list">
                  {categories.map((c) => <option key={c.id} value={c.name} />)}
                </datalist>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Jenis Item</label>
                <select value={form.itemType} onChange={(e) => setForm({ ...form, itemType: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  <option value="barang_jadi">Barang Jadi (Dijual)</option>
                  <option value="bahan_baku">Bahan Baku Produksi</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Satuan</label>
                <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Supplier Utama</label>
                <select value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  <option value="">-- Opsional --</option>
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Harga Modal / HPP (Rp)</label>
                <input type="number" min="0" required value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Harga Jual (Rp)</label>
                <input type="number" min="0" required value={form.sellPrice} onChange={(e) => setForm({ ...form, sellPrice: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Stok Saat Ini</label>
                <input type="number" min="0" required value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Stok Minimum</label>
                <input type="number" min="0" required value={form.minStock} onChange={(e) => setForm({ ...form, minStock: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Spesifikasi Singkat</label>
                <input value={form.specs} onChange={(e) => setForm({ ...form, specs: e.target.value })} placeholder="Ukuran, bahan, finishing..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
              </div>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 bg-white border border-slate-200 rounded-xl font-semibold">Batal</button>
              <button type="submit" disabled={saving} className="px-5 py-2 bg-emerald-600 text-white rounded-xl font-bold">{saving ? 'Menyimpan...' : 'Simpan Produk'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 10. MODUL 4: STOK MASUK (GRN & PEMBELIAN SUPPLIER)
// ============================================================================
const StockInPage = ({ products, suppliers, purchases, companyId, currentUser, addToast }) => {
  const [supplierId, setSupplierId] = useState('');
  const [sourceType, setSourceType] = useState('purchase');
  const [date, setDate] = useState(getJakartaDateStr());
  const [refDoc, setRefDoc] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('paid');
  const [paidAmount, setPaidAmount] = useState('');
  const [account, setAccount] = useState('bank');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<any[]>([{ productId: '', qty: 1, costPrice: 0 }]);
  const [saving, setSaving] = useState(false);

  const totalAmount = items.reduce((a, b) => a + (Number(b.qty) || 0) * (Number(b.costPrice) || 0), 0);

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving || !db) return;
    const validItems = items.filter((i) => i.productId && Number(i.qty) > 0);
    if (validItems.length === 0) return addToast('Pilih minimal 1 produk dengan jumlah valid.', 'error');

    const actualPaid = paymentStatus === 'paid' ? totalAmount : paymentStatus === 'unpaid' ? 0 : Math.min(totalAmount, Math.max(0, Number(paidAmount) || 0));
    const remainingDebt = Math.max(0, totalAmount - actualPaid);

    setSaving(true);
    const grnNumber = generateDocNumber('GRN');
    const nowIso = new Date(date + 'T12:00:00+07:00').toISOString();
    const sup = suppliers.find((s) => s.id === supplierId);

    try {
      await runTransaction(db, async (tx) => {
        const prodReads = [];
        for (const it of validItems) {
          const pRef = getDocRef('products', it.productId);
          const pSnap = await tx.get(pRef);
          if (!pSnap.exists()) throw new Error('Produk tidak ditemukan.');
          prodReads.push({ ref: pRef, data: pSnap.data(), it });
        }

        const savedItems = prodReads.map(({ data, it }) => ({
          productId: it.productId,
          sku: data.sku || '',
          productName: data.name || '',
          unit: data.unit || 'pcs',
          qty: Number(it.qty),
          costPrice: Number(it.costPrice) || 0,
          subtotal: Number(it.qty) * (Number(it.costPrice) || 0)
        }));

        tx.set(getDocRef('purchases', grnNumber), {
          companyId,
          grnNumber,
          date: nowIso,
          sourceType,
          supplierId: supplierId || '',
          supplierName: sup?.name || (sourceType === 'initial_stock' ? 'Stok Awal Pabrik' : 'Tanpa Supplier'),
          refDoc: refDoc.trim(),
          items: savedItems,
          totalAmount,
          paidAmount: actualPaid,
          remainingDebt,
          paymentStatus,
          account,
          notes: notes.trim(),
          createdBy: currentUser.id,
          createdByName: currentUser.name,
          createdAt: serverTimestamp()
        });

        for (const { ref, data, it } of prodReads) {
          const oldStock = Number(data.stock) || 0;
          const oldCost = Number(data.costPrice) || 0;
          const addQty = Number(it.qty);
          const newCost = Number(it.costPrice) || oldCost;
          const newStock = oldStock + addQty;
          // Weighted Average HPP
          const weightedCost = newStock > 0 ? Math.round(((oldStock * oldCost) + (addQty * newCost)) / newStock) : newCost;

          tx.update(ref, { stock: newStock, costPrice: weightedCost, updatedAt: serverTimestamp() });
          tx.set(getDocRef('inventoryMovements', `MOV-${grnNumber}-${it.productId}`), {
            companyId, date: nowIso, type: 'STOCK_IN', productId: it.productId, productName: data.name || '',
            sku: data.sku || '', qtyChange: addQty, stockBefore: oldStock, stockAfter: newStock,
            unit: data.unit || 'pcs', referenceId: grnNumber, reason: `Stok Masuk ${grnNumber}`,
            createdBy: currentUser.id, createdByName: currentUser.name, createdAt: serverTimestamp()
          });
        }

        if (actualPaid > 0 && sourceType === 'purchase') {
          tx.set(getDocRef('cashTransactions', `CASH-${grnNumber}`), {
            companyId, date: nowIso, type: 'OUT', category: 'Pembelian Barang & Bahan', amount: actualPaid, account,
            description: `Pembayaran ${grnNumber} - ${sup?.name || 'Supplier'}`, referenceId: grnNumber,
            createdBy: currentUser.id, createdByName: currentUser.name, createdAt: serverTimestamp()
          });
        }
      });

      addToast(`Penerimaan ${grnNumber} berhasil disimpan!`, 'success');
      setItems([{ productId: '', qty: 1, costPrice: 0 }]);
      setRefDoc('');
      setNotes('');
      setPaidAmount('');
    } catch (err) {
      addToast(err?.message || 'Gagal menyimpan stok masuk.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Stok Masuk & Penerimaan Barang (GRN)</h1>
        <p className="text-xs text-slate-500">Catat pembelian dari supplier atau stok awal dengan pembaruan HPP Weighted Average otomatis.</p>
      </div>

      <form onSubmit={handleSave} className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Sumber Stok</label>
            <select value={sourceType} onChange={(e) => setSourceType(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
              <option value="purchase">Pembelian Supplier</option>
              <option value="initial_stock">Input Stok Awal Pabrik</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Supplier</label>
            <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
              <option value="">-- Pilih Supplier --</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Tanggal Penerimaan</label>
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">No. Invoice / Surat Jalan</label>
            <input value={refDoc} onChange={(e) => setRefDoc(e.target.value)} placeholder="Opsional" className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
          </div>
        </div>

        <div className="space-y-2 pt-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-800">Daftar Barang Diterima</span>
            <button type="button" onClick={() => setItems([...items, { productId: '', qty: 1, costPrice: 0 }])} className="text-[#1E3A5F] font-bold hover:underline">+ Tambah Baris</button>
          </div>
          {items.map((row, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 rounded-xl">
              <select
                value={row.productId}
                onChange={(e) => {
                  const p = products.find((x) => x.id === e.target.value);
                  const copy = [...items];
                  copy[idx] = { ...copy[idx], productId: e.target.value, costPrice: p ? Number(p.costPrice) : 0 };
                  setItems(copy);
                }}
                className="sm:col-span-5 px-3 py-2 border border-slate-200 rounded-xl bg-white"
              >
                <option value="">-- Pilih Produk --</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.sku} - {p.name}</option>)}
              </select>
              <input type="number" min="1" value={row.qty} onChange={(e) => { const c = [...items]; c[idx].qty = e.target.value; setItems(c); }} placeholder="Qty" className="sm:col-span-2 px-3 py-2 border border-slate-200 rounded-xl bg-white" />
              <input type="number" min="0" value={row.costPrice} onChange={(e) => { const c = [...items]; c[idx].costPrice = e.target.value; setItems(c); }} placeholder="HPP/Unit" className="sm:col-span-3 px-3 py-2 border border-slate-200 rounded-xl bg-white" />
              <div className="sm:col-span-2 flex items-center justify-between font-bold tabular-nums px-1">
                <span>{formatIDR((Number(row.qty) || 0) * (Number(row.costPrice) || 0))}</span>
                {items.length > 1 && <button type="button" onClick={() => setItems(items.filter((_, i) => i !== idx))} className="text-rose-500"><Trash2 className="w-4 h-4" /></button>}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Status Pembayaran</label>
            <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
              <option value="paid">Lunas</option>
              <option value="partial">Dibayar Sebagian (DP)</option>
              <option value="unpaid">Belum Dibayar (Tempo / Utang)</option>
            </select>
          </div>
          {paymentStatus === 'partial' && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Nominal Dibayar Sekarang (Rp)</label>
              <input type="number" min="0" max={totalAmount} value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
            </div>
          )}
          {paymentStatus !== 'unpaid' && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Sumber Dana</label>
              <select value={account} onChange={(e) => setAccount(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                <option value="bank">Rekening Bank</option>
                <option value="kas">Kas Tunai</option>
              </select>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="text-sm font-extrabold text-slate-900 tabular-nums">Total Pembelian: <span className="text-[#1E3A5F]">{formatIDR(totalAmount)}</span></div>
          <button type="submit" disabled={saving} className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl disabled:opacity-50">
            {saving ? 'Menyimpan...' : 'Simpan Penerimaan Barang (GRN)'}
          </button>
        </div>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b font-bold text-sm text-slate-900">Riwayat Penerimaan Barang (GRN)</div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left tabular-nums">
            <thead className="bg-slate-50/80 text-[10px] uppercase text-slate-500 border-b">
              <tr><th className="px-5 py-3">No. GRN</th><th className="px-5 py-3">Tanggal</th><th className="px-5 py-3">Supplier</th><th className="px-5 py-3 text-right">Total</th><th className="px-5 py-3 text-right">Sisa Utang</th><th className="px-5 py-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {purchases.slice(0, 20).map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3 font-mono font-bold text-[#1E3A5F]">{p.grnNumber}</td>
                  <td className="px-5 py-3">{formatDateID(p.date || p.createdAt)}</td>
                  <td className="px-5 py-3 font-medium">{p.supplierName}</td>
                  <td className="px-5 py-3 text-right font-bold">{formatIDR(p.totalAmount)}</td>
                  <td className="px-5 py-3 text-right font-semibold text-rose-600">{formatIDR(p.remainingDebt)}</td>
                  <td className="px-5 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.paymentStatus === 'paid' ? 'bg-emerald-50 text-emerald-700' : p.paymentStatus === 'partial' ? 'bg-amber-50 text-amber-800' : 'bg-rose-50 text-rose-700'}`}>
                      {p.paymentStatus === 'paid' ? 'Lunas' : p.paymentStatus === 'partial' ? 'Sebagian' : 'Tempo'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 11. MODUL 5: STOK KELUAR NON-PENJUALAN
// ============================================================================
const StockOutPage = ({ products, movements, companyId, currentUser, addToast }) => {
  const [productId, setProductId] = useState('');
  const [qty, setQty] = useState<any>(1);
  const [reason, setReason] = useState(STOCK_OUT_REASONS[0]);
  const [date, setDate] = useState(getJakartaDateStr());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const stockOutHistory = useMemo(() => movements.filter((m) => m.type === 'STOCK_OUT'), [movements]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving || !productId || !db) return;
    const outQty = Number(qty) || 0;
    if (outQty <= 0) return addToast('Jumlah keluar harus lebih dari 0.', 'error');

    setSaving(true);
    const nowIso = new Date(date + 'T12:00:00+07:00').toISOString();
    try {
      await runTransaction(db, async (tx) => {
        const pRef = getDocRef('products', productId);
        const pSnap = await tx.get(pRef);
        if (!pSnap.exists()) throw new Error('Produk tidak ditemukan.');
        const pData = pSnap.data();
        const curStock = Number(pData.stock) || 0;
        if (curStock < outQty) throw new Error(`Stok tidak mencukupi (tersedia: ${curStock} ${pData.unit}).`);

        const newStock = curStock - outQty;
        tx.update(pRef, { stock: newStock, updatedAt: serverTimestamp() });
        tx.set(getDocRef('inventoryMovements', `OUT-${Date.now()}`), {
          companyId, date: nowIso, type: 'STOCK_OUT', productId, productName: pData.name || '',
          sku: pData.sku || '', qtyChange: -outQty, stockBefore: curStock, stockAfter: newStock,
          unit: pData.unit || 'pcs', reason, notes: notes.trim(),
          createdBy: currentUser.id, createdByName: currentUser.name, createdAt: serverTimestamp()
        });
      });
      addToast('Stok keluar non-penjualan berhasil dicatat.', 'success');
      setProductId('');
      setQty(1);
      setNotes('');
    } catch (err) {
      addToast(err?.message || 'Gagal mencatat stok keluar.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Stok Keluar Non-Penjualan</h1>
        <p className="text-xs text-slate-500">Catat barang reject cetak, sampel klien, pemakaian mesin internal, atau koreksi opname.</p>
      </div>

      <form onSubmit={handleSave} className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
        <div className="sm:col-span-2 lg:col-span-1">
          <label className="block font-semibold text-slate-700 mb-1">Produk Label / Bahan *</label>
          <select required value={productId} onChange={(e) => setProductId(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
            <option value="">-- Pilih Produk --</option>
            {products.filter((p) => p.status !== 'inactive').map((p) => (
              <option key={p.id} value={p.id}>{p.sku} - {p.name} (Stok: {p.stock})</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Jumlah Keluar *</label>
          <input type="number" min="1" required value={qty} onChange={(e) => setQty(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Alasan *</label>
          <select value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
            {STOCK_OUT_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Tanggal</label>
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
        </div>
        <div className="sm:col-span-2">
          <label className="block font-semibold text-slate-700 mb-1">Catatan</label>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Keterangan tambahan..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
        </div>
        <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
          <button type="submit" disabled={saving} className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl disabled:opacity-50">
            {saving ? 'Menyimpan...' : 'Catat Pengeluaran Stok'}
          </button>
        </div>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b font-bold text-sm text-slate-900">Riwayat Stok Keluar Non-Penjualan</div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left tabular-nums">
            <thead className="bg-slate-50/80 text-[10px] uppercase text-slate-500 border-b">
              <tr><th className="px-5 py-3">Tanggal</th><th className="px-5 py-3">Produk</th><th className="px-5 py-3 text-right">Qty</th><th className="px-5 py-3">Alasan</th><th className="px-5 py-3">Petugas</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stockOutHistory.length === 0 ? (
                <tr><td colSpan={5} className="px-5 py-8 text-center text-slate-400">Belum ada catatan stok keluar non-penjualan.</td></tr>
              ) : (
                stockOutHistory.slice(0, 25).map((m) => (
                  <tr key={m.id}>
                    <td className="px-5 py-3">{formatDateID(m.date || m.createdAt)}</td>
                    <td className="px-5 py-3 font-semibold">{m.productName}</td>
                    <td className="px-5 py-3 text-right font-bold text-rose-600">{m.qtyChange} {m.unit}</td>
                    <td className="px-5 py-3">{m.reason} {m.notes ? `• ${m.notes}` : ''}</td>
                    <td className="px-5 py-3 text-slate-500">{m.createdByName}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 12. MODUL 6: SUPPLIER & PEMBAYARAN UTANG
// ============================================================================
const SuppliersPage = ({ suppliers, purchases, companyId, currentUser, addToast }) => {
  const [name, setName] = useState('');
  const [pic, setPic] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);

  const [payTarget, setPayTarget] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payAccount, setPayAccount] = useState('bank');

  const supplierStats = useMemo(() => {
    return suppliers.map((s) => {
      const supPurchases = purchases.filter((p) => p.supplierId === s.id);
      const totalBuy = supPurchases.reduce((a, b) => a + (Number(b.totalAmount) || 0), 0);
      const totalDebt = supPurchases.reduce((a, b) => a + (Number(b.remainingDebt) || 0), 0);
      const unpaidList = supPurchases.filter((p) => Number(p.remainingDebt) > 0);
      return { ...s, totalBuy, totalDebt, unpaidList };
    });
  }, [suppliers, purchases]);

  const handleAddSupplier = async (e) => {
    e.preventDefault();
    if (saving || !db) return;
    setSaving(true);
    try {
      await setDoc(getDocRef('suppliers', `SUP-${Date.now()}`), {
        companyId, name: name.trim(), pic: pic.trim(), phone: phone.trim(), address: address.trim(), createdAt: serverTimestamp()
      });
      addToast('Supplier baru berhasil ditambahkan.', 'success');
      setName(''); setPic(''); setPhone(''); setAddress('');
    } catch {
      addToast('Gagal menambahkan supplier.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePayDebt = async () => {
    if (!payTarget || !db) return;
    const amt = Number(payAmount) || 0;
    if (amt <= 0 || amt > Number(payTarget.remainingDebt)) {
      return addToast('Nominal pembayaran tidak valid.', 'error');
    }
    setSaving(true);
    const nowIso = new Date().toISOString();
    const payId = `PAY-${Date.now()}`;
    try {
      await runTransaction(db, async (tx) => {
        const pRef = getDocRef('purchases', payTarget.id);
        const pSnap = await tx.get(pRef);
        if (!pSnap.exists()) throw new Error('Data pembelian tidak ditemukan.');
        const pData = pSnap.data();
        const newDebt = Math.max(0, (Number(pData.remainingDebt) || 0) - amt);
        const newPaid = (Number(pData.paidAmount) || 0) + amt;

        tx.update(pRef, {
          paidAmount: newPaid,
          remainingDebt: newDebt,
          paymentStatus: newDebt === 0 ? 'paid' : 'partial',
          updatedAt: serverTimestamp()
        });
        tx.set(getDocRef('supplierPayments', payId), {
          companyId, date: nowIso, purchaseId: payTarget.id, grnNumber: payTarget.grnNumber,
          supplierId: payTarget.supplierId, supplierName: payTarget.supplierName, amount: amt, account: payAccount,
          createdBy: currentUser.id, createdByName: currentUser.name, createdAt: serverTimestamp()
        });
        tx.set(getDocRef('cashTransactions', `CASH-${payId}`), {
          companyId, date: nowIso, type: 'OUT', category: 'Pembayaran Utang Supplier', amount: amt, account: payAccount,
          description: `Bayar Utang ${payTarget.grnNumber} - ${payTarget.supplierName}`, referenceId: payTarget.grnNumber,
          isDebtPayment: true, createdBy: currentUser.id, createdByName: currentUser.name, createdAt: serverTimestamp()
        });
      });
      addToast(`Pembayaran utang ${payTarget.grnNumber} sebesar ${formatIDR(amt)} berhasil.`, 'success');
      setPayTarget(null);
      setPayAmount('');
    } catch (err) {
      addToast(err?.message || 'Gagal membayar utang.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Manajemen Supplier & Utang Usaha</h1>
        <p className="text-xs text-slate-500">Daftar pemasok bahan label, ribbon, tinta, serta pelunasan utang pembelian.</p>
      </div>

      <form onSubmit={handleAddSupplier} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs items-end">
        <div><label className="block font-semibold text-slate-700 mb-1">Nama Supplier *</label><input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" /></div>
        <div><label className="block font-semibold text-slate-700 mb-1">PIC</label><input value={pic} onChange={(e) => setPic(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" /></div>
        <div><label className="block font-semibold text-slate-700 mb-1">Telepon</label><input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" /></div>
        <div><label className="block font-semibold text-slate-700 mb-1">Alamat</label><input value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" /></div>
        <button type="submit" disabled={saving} className="py-2.5 bg-[#0F172A] hover:bg-[#1E3A5F] text-white font-bold rounded-xl">+ Tambah Supplier</button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {supplierStats.map((s) => (
          <div key={s.id} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-3 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">{s.name}</h3>
                <p className="text-slate-500 mt-0.5">PIC: {s.pic || '-'} • {s.phone || '-'}</p>
                <p className="text-slate-400 text-[11px]">{s.address || '-'}</p>
              </div>
              <div className="text-right tabular-nums">
                <div className="text-[10px] uppercase font-bold text-slate-400">Utang Berjalan</div>
                <div className={`text-sm font-extrabold ${s.totalDebt > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{formatIDR(s.totalDebt)}</div>
                <div className="text-[11px] text-slate-400">Total Beli: {formatIDR(s.totalBuy)}</div>
              </div>
            </div>

            {s.unpaidList.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                {s.unpaidList.map((u) => (
                  <div key={u.id} className="flex items-center justify-between bg-rose-50/60 px-3 py-2 rounded-xl tabular-nums">
                    <div><span className="font-mono font-bold text-slate-800">{u.grnNumber}</span> <span className="text-rose-700 font-bold ml-2">Sisa: {formatIDR(u.remainingDebt)}</span></div>
                    <button onClick={() => { setPayTarget(u); setPayAmount(String(u.remainingDebt)); }} className="px-3 py-1 bg-rose-600 text-white font-bold rounded-lg hover:bg-rose-700">Bayar</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <ConfirmModal
        open={!!payTarget}
        title={`Bayar Utang ${payTarget?.grnNumber}`}
        message={`Sisa utang ke ${payTarget?.supplierName}: ${formatIDR(payTarget?.remainingDebt)}.`}
        confirmLabel="Konfirmasi Pembayaran"
        loading={saving}
        onConfirm={handlePayDebt}
        onCancel={() => setPayTarget(null)}
      >
        <div className="space-y-2.5 text-xs">
          <input type="number" min="1" max={payTarget?.remainingDebt || 0} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold" />
          <select value={payAccount} onChange={(e) => setPayAccount(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
            <option value="bank">Rekening Bank</option>
            <option value="kas">Kas Tunai</option>
          </select>
        </div>
      </ConfirmModal>
    </div>
  );
};

// ============================================================================
// 13. MODUL 7: RIWAYAT TRANSAKSI & PEMBATALAN TERKONTROL
// ============================================================================
const TransactionsPage = ({ sales, companyId, currentUser, addToast, setPrintSale }) => {
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [voidTarget, setVoidTarget] = useState(null);
  const [voiding, setVoiding] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      if (methodFilter !== 'ALL' && s.paymentMethod !== methodFilter) return false;
      if (!q) return true;
      return String(s.invoiceNumber || '').toLowerCase().includes(q) || String(s.customerName || '').toLowerCase().includes(q);
    });
  }, [sales, search, methodFilter]);

  const handleVoidSale = async () => {
    if (!voidTarget || voiding || !db) return;
    setVoiding(true);
    const nowIso = new Date().toISOString();
    try {
      await runTransaction(db, async (tx) => {
        const sRef = getDocRef('sales', voidTarget.id);
        const sSnap = await tx.get(sRef);
        if (!sSnap.exists() || sSnap.data().status === 'cancelled') throw new Error('Transaksi sudah dibatalkan.');

        const prodReads = [];
        for (const it of voidTarget.items || []) {
          const pRef = getDocRef('products', it.productId);
          const pSnap = await tx.get(pRef);
          if (pSnap.exists()) prodReads.push({ ref: pRef, data: pSnap.data(), it });
        }

        tx.update(sRef, { status: 'cancelled', cancelledAt: serverTimestamp(), cancelledBy: currentUser.name });

        for (const { ref, data, it } of prodReads) {
          const newStock = (Number(data.stock) || 0) + (Number(it.qty) || 0);
          tx.update(ref, { stock: newStock, updatedAt: serverTimestamp() });
          tx.set(getDocRef('inventoryMovements', `VOID-${voidTarget.invoiceNumber}-${it.productId}`), {
            companyId, date: nowIso, type: 'SALE_VOID_RETURN', productId: it.productId, productName: data.name || '',
            sku: data.sku || '', qtyChange: Number(it.qty) || 0, stockBefore: Number(data.stock) || 0, stockAfter: newStock,
            unit: data.unit || 'pcs', referenceId: voidTarget.invoiceNumber, reason: `Pembatalan Invoice ${voidTarget.invoiceNumber}`,
            createdBy: currentUser.id, createdByName: currentUser.name, createdAt: serverTimestamp()
          });
        }

        tx.set(getDocRef('cashTransactions', `VOID-CASH-${voidTarget.invoiceNumber}`), {
          companyId, date: nowIso, type: 'OUT', category: 'Koreksi Pembatalan Penjualan', amount: Number(voidTarget.totalAmount) || 0,
          account: voidTarget.account || 'kas', description: `Koreksi Void ${voidTarget.invoiceNumber}`,
          referenceId: voidTarget.invoiceNumber, isCorrection: true, createdBy: currentUser.id, createdByName: currentUser.name, createdAt: serverTimestamp()
        });
      });

      addToast(`Invoice ${voidTarget.invoiceNumber} dibatalkan & stok telah dikembalikan.`, 'info');
      setVoidTarget(null);
    } catch (err) {
      addToast(err?.message || 'Gagal membatalkan transaksi.', 'error');
    } finally {
      setVoiding(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Riwayat Transaksi Penjualan</h1>
        <p className="text-xs text-slate-500">Cetak ulang invoice resmi atau lakukan pembatalan (void) dengan pengembalian stok otomatis.</p>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap gap-3">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari No. Invoice atau pelanggan..." className="flex-1 min-w-[200px] px-3.5 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white" />
        <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white">
          <option value="ALL">Semua Metode</option>
          <option value="Tunai">Tunai</option>
          <option value="Transfer Bank">Transfer Bank</option>
          <option value="QRIS">QRIS</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left tabular-nums">
            <thead className="bg-slate-50/80 text-[10px] uppercase text-slate-500 border-b">
              <tr><th className="px-5 py-3">Invoice</th><th className="px-5 py-3">Tanggal</th><th className="px-5 py-3">Pelanggan</th><th className="px-5 py-3">Metode</th><th className="px-5 py-3 text-right">Total</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Aksi</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="px-5 py-10 text-center text-slate-400">Belum ada transaksi penjualan.</td></tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono font-bold text-[#1E3A5F]">{s.invoiceNumber}</td>
                    <td className="px-5 py-3">{formatDateID(s.date || s.createdAt, true)}</td>
                    <td className="px-5 py-3 font-medium">{s.customerName}</td>
                    <td className="px-5 py-3">{s.paymentMethod}</td>
                    <td className="px-5 py-3 text-right font-bold">{formatIDR(s.totalAmount)}</td>
                    <td className="px-5 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${s.status === 'cancelled' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                        {s.status === 'cancelled' ? 'Dibatalkan' : 'Selesai'}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right space-x-1.5">
                      <button onClick={() => setPrintSale(s)} className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg font-semibold">Cetak</button>
                      {s.status !== 'cancelled' && (
                        <button onClick={() => setVoidTarget(s)} className="px-2.5 py-1 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-lg font-semibold">Void</button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal
        open={!!voidTarget}
        title={`Batalkan Invoice ${voidTarget?.invoiceNumber}?`}
        message="Stok produk akan dikembalikan ke gudang dan catatan koreksi kas akan dibuat otomatis."
        confirmLabel="Ya, Batalkan (Void)"
        danger
        loading={voiding}
        onConfirm={handleVoidSale}
        onCancel={() => setVoidTarget(null)}
      />
    </div>
  );
};

// ============================================================================
// 14. MODUL 8: MANAJEMEN KEUANGAN PABRIK
// ============================================================================
const FinancePage = ({ cashTx, sales, financialBalances, companyId, currentUser, addToast }) => {
  const [txMode, setTxMode] = useState('OUT');
  const [category, setCategory] = useState(CASH_OUT_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [account, setAccount] = useState('bank');
  const [transferTo, setTransferTo] = useState('kas');
  const [date, setDate] = useState(getJakartaDateStr());
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const summary = useMemo(() => {
    const completedSales = sales.filter((s) => s.status !== 'cancelled');
    const omzet = completedSales.reduce((a, b) => a + (Number(b.totalAmount) || 0), 0);
    const hpp = completedSales.reduce((a, b) => a + (Number(b.totalCost) || 0), 0);
    const grossProfit = omzet - hpp;
    const opex = cashTx.filter((c) => c.type === 'OUT' && !c.isInternalTransfer && !c.isDebtPayment && !c.isCorrection && c.category !== 'Pembelian Barang & Bahan')
      .reduce((a, b) => a + (Number(b.amount) || 0), 0);

    const map: Record<string, any> = {};
    cashTx.filter((c) => !c.isInternalTransfer).forEach((c) => {
      const d = getJakartaDateStr(c.date || c.createdAt).slice(5);
      if (!map[d]) map[d] = { date: d, masuk: 0, keluar: 0 };
      if (c.type === 'IN') map[d].masuk += Number(c.amount) || 0;
      else map[d].keluar += Number(c.amount) || 0;
    });
    return { omzet, hpp, grossProfit, opex, netProfitEst: grossProfit - opex, chartData: Object.values(map).sort((a, b) => a.date.localeCompare(b.date)).slice(-14) };
  }, [cashTx, sales]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving || !db) return;
    const amt = Number(amount) || 0;
    if (amt <= 0) return addToast('Nominal harus lebih dari 0.', 'error');
    setSaving(true);
    const nowIso = new Date(date + 'T12:00:00+07:00').toISOString();
    const batch = writeBatch(db);
    try {
      if (txMode === 'TRANSFER') {
        if (account === transferTo) {
          addToast('Rekening asal dan tujuan tidak boleh sama.', 'error');
          setSaving(false);
          return;
        }
        const refId = `TRF-${Date.now()}`;
        batch.set(getDocRef('cashTransactions', `${refId}-OUT`), {
          companyId, date: nowIso, type: 'OUT', category: 'Transfer Antar Rekening', amount: amt, account,
          description: description.trim() || `Transfer ke ${transferTo.toUpperCase()}`, referenceId: refId,
          isInternalTransfer: true, createdBy: currentUser.id, createdByName: currentUser.name, createdAt: serverTimestamp()
        });
        batch.set(getDocRef('cashTransactions', `${refId}-IN`), {
          companyId, date: nowIso, type: 'IN', category: 'Transfer Antar Rekening', amount: amt, account: transferTo,
          description: description.trim() || `Transfer dari ${account.toUpperCase()}`, referenceId: refId,
          isInternalTransfer: true, createdBy: currentUser.id, createdByName: currentUser.name, createdAt: serverTimestamp()
        });
      } else {
        const catMeta = CASH_IN_CATEGORIES.find((c) => c.value === category);
        batch.set(getDocRef('cashTransactions', `FIN-${Date.now()}`), {
          companyId, date: nowIso, type: txMode, category, amount: amt, account,
          description: description.trim() || category, isCapital: txMode === 'IN' ? !!catMeta?.isCapital : false,
          createdBy: currentUser.id, createdByName: currentUser.name, createdAt: serverTimestamp()
        });
      }
      await batch.commit();
      addToast('Transaksi keuangan berhasil dicatat.', 'success');
      setAmount('');
      setDescription('');
    } catch {
      addToast('Gagal mencatat transaksi keuangan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Manajemen Keuangan & Arus Kas</h1>
        <p className="text-xs text-slate-500">Pemisahan presisi saldo Kas, Bank, Omzet Penjualan, Laba Kotor, dan Biaya Operasional Pabrik.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Saldo Kas Tunai" value={formatIDR(financialBalances.kas)} sub="Akun Kas Pabrik" icon={Wallet} iconBg="bg-emerald-50 text-emerald-600" />
        <KpiCard title="Saldo Rekening Bank" value={formatIDR(financialBalances.bank)} sub="Akun Bank Perusahaan" icon={Building2} iconBg="bg-blue-50 text-[#1E3A5F]" />
        <KpiCard title="Laba Kotor" value={formatIDR(summary.grossProfit)} sub={`Omzet: ${formatIDR(summary.omzet)}`} icon={TrendingUp} iconBg="bg-slate-100 text-slate-800" />
        <KpiCard title="Estimasi Laba Bersih" value={formatIDR(summary.netProfitEst)} sub={`Biaya Ops: ${formatIDR(summary.opex)}`} icon={BarChart3} iconBg="bg-amber-50 text-amber-600" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSave} className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4 text-xs">
          <h3 className="text-sm font-bold text-slate-900">Catat Transaksi Keuangan</h3>
          <div className="grid grid-cols-3 gap-1.5">
            {[{ id: 'OUT', label: 'Uang Keluar' }, { id: 'IN', label: 'Uang Masuk' }, { id: 'TRANSFER', label: 'Transfer' }].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setTxMode(m.id);
                  if (m.id === 'IN') setCategory(CASH_IN_CATEGORIES[0].value);
                  if (m.id === 'OUT') setCategory(CASH_OUT_CATEGORIES[0]);
                }}
                className={`py-2 rounded-xl font-semibold border transition-colors ${
                  txMode === m.id ? 'bg-[#0F172A] text-white border-[#0F172A]' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {txMode !== 'TRANSFER' && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Kategori</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                {(txMode === 'IN' ? CASH_IN_CATEGORIES.map((c) => c.value) : CASH_OUT_CATEGORIES).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div><label className="block font-semibold text-slate-700 mb-1">Tanggal</label><input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl" /></div>
            <div><label className="block font-semibold text-slate-700 mb-1">Nominal (Rp)</label><input type="number" min="1" required value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold" /></div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">{txMode === 'TRANSFER' ? 'Dari Akun' : 'Akun Kas / Bank'}</label>
              <select value={account} onChange={(e) => setAccount(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                <option value="bank">Rekening Bank</option>
                <option value="kas">Kas Tunai</option>
              </select>
            </div>
            {txMode === 'TRANSFER' && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Ke Akun</label>
                <select value={transferTo} onChange={(e) => setTransferTo(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white">
                  <option value="kas">Kas Tunai</option>
                  <option value="bank">Rekening Bank</option>
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Deskripsi</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Contoh: Tagihan listrik pabrik..." className="w-full px-3 py-2 border border-slate-200 rounded-xl" />
          </div>

          <button type="submit" disabled={saving} className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl">
            {saving ? 'Menyimpan...' : 'Simpan Catatan Keuangan'}
          </button>
        </form>

        <div className="lg:col-span-7 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 mb-4">Grafik Pemasukan vs Pengeluaran</h3>
          {summary.chartData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400">Belum ada data arus kas.</div>
          ) : (
            <div className="w-full h-64 min-w-0">
              <ResponsiveContainer width="100%" height={256}>
                <BarChart data={summary.chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v / 1000000).toFixed(1)}jt`} />
                  <Tooltip formatter={(v) => formatIDR(v)} contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="masuk" name="Uang Masuk" fill="#059669" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="keluar" name="Uang Keluar" fill="#E11D48" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/80 font-bold text-sm text-slate-900">Buku Besar Transaksi Keuangan</div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left tabular-nums">
            <thead className="bg-slate-50/80 text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr><th className="px-5 py-3">Tanggal</th><th className="px-5 py-3">Kategori</th><th className="px-5 py-3">Deskripsi</th><th className="px-5 py-3">Akun</th><th className="px-5 py-3 text-right">Nominal</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cashTx.slice(0, 30).map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/80">
                  <td className="px-5 py-3 text-slate-600">{formatDateID(c.date || c.createdAt)}</td>
                  <td className="px-5 py-3 font-semibold text-slate-900">
                    {c.category}
                    {c.isInternalTransfer && <span className="ml-1.5 px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded text-[10px]">Transfer</span>}
                  </td>
                  <td className="px-5 py-3 text-slate-600">{c.description}</td>
                  <td className="px-5 py-3 uppercase font-mono text-[11px]">{c.account}</td>
                  <td className={`px-5 py-3 text-right font-bold ${c.type === 'IN' ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {c.type === 'IN' ? '+' : '-'}{formatIDR(c.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 15. MODUL 9: LAPORAN KOMPREHENSIF
// ============================================================================
const ReportsPage = ({ products, sales, purchases, movements, cashTx, addToast }) => {
  const [tab, setTab] = useState('pnl');
  const [startDate, setStartDate] = useState(getJakartaDateStr(new Date(Date.now() - 30 * 86400000)));
  const [endDate, setEndDate] = useState(getJakartaDateStr());

  const reportData = useMemo(() => {
    const inRange = (val) => {
      const d = getJakartaDateStr(val);
      return d >= startDate && d <= endDate;
    };

    const periodSales = sales.filter((s) => inRange(s.date || s.createdAt));
    const completedSales = periodSales.filter((s) => s.status !== 'cancelled');
    const cancelledSales = periodSales.filter((s) => s.status === 'cancelled');
    const omzet = completedSales.reduce((a, b) => a + (Number(b.totalAmount) || 0), 0);
    const hpp = completedSales.reduce((a, b) => a + (Number(b.totalCost) || 0), 0);
    const grossProfit = omzet - hpp;

    const periodCash = cashTx.filter((c) => !c.isInternalTransfer && inRange(c.date || c.createdAt));
    const opexItems = periodCash.filter((c) => c.type === 'OUT' && !c.isDebtPayment && !c.isCorrection && c.category !== 'Pembelian Barang & Bahan');
    const totalOpex = opexItems.reduce((a, b) => a + (Number(b.amount) || 0), 0);

    const soldMap = {};
    completedSales.forEach((s) => {
      (s.items || []).forEach((it) => {
        if (!soldMap[it.productId]) soldMap[it.productId] = { qty: 0, revenue: 0 };
        soldMap[it.productId].qty += Number(it.qty) || 0;
        soldMap[it.productId].revenue += Number(it.subtotal) || 0;
      });
    });

    const productPerf = products.map((p) => ({ ...p, soldQty: soldMap[p.id]?.qty || 0, soldRevenue: soldMap[p.id]?.revenue || 0 })).sort((a, b) => b.soldRevenue - a.soldRevenue);
    const fgValue = products.filter((p) => p.itemType !== 'bahan_baku').reduce((a, p) => a + (Number(p.stock) || 0) * (Number(p.costPrice) || 0), 0);
    const rmValue = products.filter((p) => p.itemType === 'bahan_baku').reduce((a, p) => a + (Number(p.stock) || 0) * (Number(p.costPrice) || 0), 0);

    return {
      completedSales, cancelledSales, omzet, hpp, grossProfit, totalOpex, netProfit: grossProfit - totalOpex,
      opexItems, productPerf, fgValue, rmValue,
      periodMovements: movements.filter((m) => inRange(m.date || m.createdAt)),
      unpaidPurchases: purchases.filter((p) => Number(p.remainingDebt) > 0)
    };
  }, [products, sales, purchases, movements, cashTx, startDate, endDate]);

  const handleExport = () => {
    if (tab === 'sales') {
      exportToCSV('laporan_penjualan_ama', ['Invoice', 'Tanggal', 'Pelanggan', 'Metode', 'Total', 'HPP', 'Laba Kotor', 'Status'],
        reportData.completedSales.map((s) => [s.invoiceNumber, formatDateID(s.date), s.customerName, s.paymentMethod, s.totalAmount, s.totalCost, s.grossProfit, s.status])
      );
    } else if (tab === 'products') {
      exportToCSV('laporan_performa_produk_ama', ['SKU', 'Nama Produk', 'Stok', 'Qty Terjual', 'Omzet'],
        reportData.productPerf.map((p) => [p.sku, p.name, p.stock, p.soldQty, p.soldRevenue])
      );
    } else if (tab === 'stock') {
      exportToCSV('laporan_mutasi_stok_ama', ['Tanggal', 'Tipe', 'SKU', 'Produk', 'Perubahan', 'Stok Akhir', 'Alasan'],
        reportData.periodMovements.map((m) => [formatDateID(m.date), m.type, m.sku, m.productName, m.qtyChange, m.stockAfter, m.reason])
      );
    } else {
      exportToCSV('laporan_laba_rugi_ama', ['Komponen', 'Nominal'], [
        ['Omzet Penjualan Bersih', reportData.omzet], ['HPP', reportData.hpp], ['Laba Kotor', reportData.grossProfit],
        ['Biaya Operasional', reportData.totalOpex], ['Estimasi Laba Bersih', reportData.netProfit]
      ]);
    }
    addToast('Laporan berhasil diekspor ke CSV.', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Laporan Operasional & Keuangan</h1>
          <p className="text-xs text-slate-500">Single source of truth dari Cloud Firestore dengan ekspor CSV.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="px-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white" />
          <span className="text-xs text-slate-400">s/d</span>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="px-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white" />
          <button onClick={handleExport} className="px-4 py-2 bg-[#0F172A] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5 text-emerald-400" /> Ekspor CSV
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'pnl', label: 'Laba Rugi' },
          { id: 'sales', label: 'Penjualan & Void' },
          { id: 'products', label: 'Produk Terlaris & Slow-Moving' },
          { id: 'stock', label: 'Mutasi & Nilai Persediaan' },
          { id: 'debt', label: 'Utang Supplier & Biaya Ops' }
        ].map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`px-4 py-2 text-xs font-semibold rounded-xl transition-colors ${tab === t.id ? 'bg-[#0F172A] text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'pnl' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs max-w-2xl space-y-3 text-sm tabular-nums">
          <h3 className="font-bold text-slate-900 border-b pb-3">Laporan Laba Rugi Ringkas</h3>
          <div className="flex justify-between"><span>Omzet Penjualan Bersih ({reportData.completedSales.length} transaksi)</span><span className="font-bold">{formatIDR(reportData.omzet)}</span></div>
          <div className="flex justify-between text-rose-600"><span>Harga Pokok Penjualan (HPP)</span><span>-{formatIDR(reportData.hpp)}</span></div>
          <div className="flex justify-between font-bold text-slate-900 pt-2 border-t"><span>Laba Kotor</span><span>{formatIDR(reportData.grossProfit)}</span></div>
          <div className="flex justify-between text-amber-700"><span>Total Biaya Operasional Pabrik</span><span>-{formatIDR(reportData.totalOpex)}</span></div>
          <div className="flex justify-between text-base font-extrabold text-emerald-700 pt-3 border-t-2 border-slate-900">
            <span>Estimasi Laba Bersih</span><span>{formatIDR(reportData.netProfit)}</span>
          </div>
        </div>
      )}

      {tab === 'sales' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-4 border-b text-xs font-semibold text-slate-700">Selesai: {reportData.completedSales.length} • Dibatalkan: {reportData.cancelledSales.length}</div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left tabular-nums">
              <thead className="bg-slate-50/80 border-b text-[10px] uppercase text-slate-500">
                <tr><th className="px-5 py-3">Invoice</th><th className="px-5 py-3">Tanggal</th><th className="px-5 py-3">Pelanggan</th><th className="px-5 py-3 text-right">Omzet</th><th className="px-5 py-3 text-right">Laba Kotor</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportData.completedSales.map((s) => (
                  <tr key={s.id}><td className="px-5 py-2.5 font-mono font-semibold">{s.invoiceNumber}</td><td className="px-5 py-2.5">{formatDateID(s.date)}</td><td className="px-5 py-2.5">{s.customerName}</td><td className="px-5 py-2.5 text-right font-bold">{formatIDR(s.totalAmount)}</td><td className="px-5 py-2.5 text-right text-emerald-700 font-semibold">{formatIDR(s.grossProfit)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'products' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left tabular-nums">
              <thead className="bg-slate-50/80 border-b text-[10px] uppercase text-slate-500">
                <tr><th className="px-5 py-3">SKU</th><th className="px-5 py-3">Nama Produk</th><th className="px-5 py-3 text-right">Stok</th><th className="px-5 py-3 text-right">Terjual</th><th className="px-5 py-3 text-right">Omzet</th><th className="px-5 py-3">Performa</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportData.productPerf.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-2.5 font-mono">{p.sku}</td>
                    <td className="px-5 py-2.5 font-semibold">{p.name}</td>
                    <td className="px-5 py-2.5 text-right">{p.stock} {p.unit}</td>
                    <td className="px-5 py-2.5 text-right font-bold">{p.soldQty}</td>
                    <td className="px-5 py-2.5 text-right font-bold">{formatIDR(p.soldRevenue)}</td>
                    <td className="px-5 py-2.5">{p.soldQty === 0 ? <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[11px] font-semibold">Slow-Moving</span> : <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">Aktif</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'stock' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <KpiCard title="Nilai Persediaan Barang Jadi" value={formatIDR(reportData.fgValue)} sub="Berdasarkan HPP aktif" icon={Package} iconBg="bg-blue-50 text-[#1E3A5F]" />
            <KpiCard title="Nilai Persediaan Bahan Baku" value={formatIDR(reportData.rmValue)} sub="Kesiapan modul produksi Fase 2" icon={Layers} iconBg="bg-amber-50 text-amber-600" />
          </div>
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left tabular-nums">
                <thead className="bg-slate-50/80 border-b text-[10px] uppercase text-slate-500">
                  <tr><th className="px-5 py-3">Tanggal</th><th className="px-5 py-3">Tipe</th><th className="px-5 py-3">Produk</th><th className="px-5 py-3 text-right">Perubahan</th><th className="px-5 py-3 text-right">Stok Akhir</th><th className="px-5 py-3">Keterangan</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportData.periodMovements.slice(0, 40).map((m) => (
                    <tr key={m.id}><td className="px-5 py-2.5">{formatDateID(m.date)}</td><td className="px-5 py-2.5 font-mono text-[11px]">{m.type}</td><td className="px-5 py-2.5 font-semibold">{m.productName}</td><td className={`px-5 py-2.5 text-right font-bold ${m.qtyChange > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{m.qtyChange > 0 ? `+${m.qtyChange}` : m.qtyChange}</td><td className="px-5 py-2.5 text-right">{m.stockAfter} {m.unit}</td><td className="px-5 py-2.5 text-slate-500">{m.reason}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'debt' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b font-bold text-xs text-slate-900">Utang Supplier Belum Lunas</div>
            <table className="w-full text-xs text-left tabular-nums">
              <thead className="bg-slate-50/80 border-b text-[10px] uppercase text-slate-500"><tr><th className="px-5 py-2.5">GRN</th><th className="px-5 py-2.5">Supplier</th><th className="px-5 py-2.5 text-right">Sisa Utang</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {reportData.unpaidPurchases.length === 0 ? <tr><td colSpan={3} className="px-5 py-8 text-center text-slate-400">Tidak ada utang supplier.</td></tr> :
                  reportData.unpaidPurchases.map((p) => <tr key={p.id}><td className="px-5 py-2.5 font-mono">{p.grnNumber}</td><td className="px-5 py-2.5 font-medium">{p.supplierName}</td><td className="px-5 py-2.5 text-right font-bold text-rose-600">{formatIDR(p.remainingDebt)}</td></tr>)}
              </tbody>
            </table>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b font-bold text-xs text-slate-900">Biaya Operasional Pabrik</div>
            <table className="w-full text-xs text-left tabular-nums">
              <thead className="bg-slate-50/80 border-b text-[10px] uppercase text-slate-500"><tr><th className="px-5 py-2.5">Tanggal</th><th className="px-5 py-2.5">Kategori</th><th className="px-5 py-2.5 text-right">Nominal</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {reportData.opexItems.length === 0 ? <tr><td colSpan={3} className="px-5 py-8 text-center text-slate-400">Belum ada biaya operasional.</td></tr> :
                  reportData.opexItems.map((c) => <tr key={c.id}><td className="px-5 py-2.5">{formatDateID(c.date)}</td><td className="px-5 py-2.5 font-medium">{c.category}</td><td className="px-5 py-2.5 text-right font-bold text-amber-700">{formatIDR(c.amount)}</td></tr>)}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 16. MODUL 10: PENGATURAN, KESIAPAN PRODUKSI & MODE DEMO PT AMA
// ============================================================================
const SettingsPage = ({ companyProfile, companyId, currentUser, addToast }) => {
  const [profile, setProfile] = useState(companyProfile);
  useEffect(() => { setProfile(companyProfile); }, [companyProfile]);
  const [savingProfile, setSavingProfile] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!db) return;
    setSavingProfile(true);
    try {
      await setDoc(getDocRef('settings', companyId), { ...profile, companyId, updatedAt: serverTimestamp() }, { merge: true });
      addToast('Profil perusahaan PT Armilda Mulia Abadi disimpan.', 'success');
    } catch {
      addToast('Gagal menyimpan profil.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSeedDemo = async () => {
    if (demoLoading || currentUser.role !== 'owner' || !db) return;
    setDemoLoading(true);
    try {
      const batch = writeBatch(db);
      const now = Date.now();
      const dayMs = 86400000;

      const demoCats = CATALOG_CATEGORIES;
      demoCats.forEach((name, i) => batch.set(getDocRef('categories', `DEMO-CAT-${i + 1}`), { companyId, name, isDemo: true, createdAt: serverTimestamp() }));

      const demoSuppliers = [
        { id: 'DEMO-SUP-1', name: 'PT Kertas Label Nusantara', pic: 'Hendra Wijaya', phone: '021-88901122', address: 'Cikarang Barat, Bekasi' },
        { id: 'DEMO-SUP-2', name: 'CV Tinta & Ribbon Sejahtera', pic: 'Siti Rahma', phone: '021-55412290', address: 'Tangerang, Banten' },
        { id: 'DEMO-SUP-3', name: 'PT Bahan Stiker Indonesia', pic: 'Agus Setiawan', phone: '021-89104433', address: 'Karawang Timur, Jawa Barat' }
      ];
      demoSuppliers.forEach((sp) => batch.set(getDocRef('suppliers', sp.id), { ...sp, companyId, isDemo: true, createdAt: serverTimestamp() }));

      // Produk demo = katalog website, dengan harga & stok CONTOH (bukan harga resmi)
      const demoSample = [
        { costPrice: 30000, sellPrice: 48000, stock: 120, minStock: 25 },
        { costPrice: 36000, sellPrice: 55000, stock: 85, minStock: 20 },
        { costPrice: 28000, sellPrice: 45000, stock: 14, minStock: 20 },
        { costPrice: 32000, sellPrice: 50000, stock: 60, minStock: 15 },
        { costPrice: 24000, sellPrice: 40000, stock: 95, minStock: 20 },
        { costPrice: 40000, sellPrice: 65000, stock: 8, minStock: 15 },
        { costPrice: 26000, sellPrice: 42000, stock: 70, minStock: 15 },
        { costPrice: 50000, sellPrice: 80000, stock: 40, minStock: 10 }
      ];
      const demoProducts = CATALOG_PRODUCTS.map((p, i) => ({ ...p, ...demoSample[i], id: `DEMO-PRD-${String(i + 1).padStart(2, '0')}` }));
      demoProducts.forEach((p) => batch.set(getDocRef('products', p.id), { ...p, companyId, status: 'active', isDemo: true, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));

      const demoCash = [
        { id: 'DEMO-CASH-01', date: new Date(now - 14 * dayMs).toISOString(), type: 'IN', category: 'Modal Tambahan Perusahaan', amount: 85000000, account: 'bank', description: 'Saldo Awal Rekening Operasional PT AMA', isCapital: true },
        { id: 'DEMO-CASH-02', date: new Date(now - 14 * dayMs).toISOString(), type: 'IN', category: 'Modal Tambahan Perusahaan', amount: 12000000, account: 'kas', description: 'Kas Kecil Pabrik PT AMA', isCapital: true },
        { id: 'DEMO-CASH-03', date: new Date(now - 7 * dayMs).toISOString(), type: 'OUT', category: 'Biaya Listrik Pabrik', amount: 3850000, account: 'bank', description: 'Tagihan Listrik PLN Mesin Cetak Label' },
        { id: 'DEMO-CASH-04', date: new Date(now - 5 * dayMs).toISOString(), type: 'OUT', category: 'Perawatan Mesin & Operasional Cetak', amount: 1450000, account: 'kas', description: 'Servis pisau die-cut & pembersihan roller' },
        { id: 'DEMO-CASH-05', date: new Date(now - 3 * dayMs).toISOString(), type: 'OUT', category: 'Gaji Karyawan & Operator', amount: 14500000, account: 'bank', description: 'Gaji operator slitting, gudang & admin' },
        { id: 'DEMO-CASH-06', date: new Date(now - 1 * dayMs).toISOString(), type: 'OUT', category: 'Transportasi & Pengiriman', amount: 680000, account: 'kas', description: 'BBM & tol pengiriman order klien Jabodetabek' }
      ];
      demoCash.forEach((c) => batch.set(getDocRef('cashTransactions', c.id), { ...c, companyId, isDemo: true, createdBy: currentUser.id, createdByName: currentUser.name, createdAt: serverTimestamp() }));

      const mkItem = (idx, qty) => { const p = demoProducts[idx]; return { productId: p.id, sku: p.sku, productName: p.name, unit: p.unit, qty, costPrice: p.costPrice, subtotal: p.costPrice * qty }; };
      const demoPurchases = [
        { id: 'DEMO-GRN-01', grnNumber: 'GRN-AMA-20261208-1001', date: new Date(now - 11 * dayMs).toISOString(), sourceType: 'purchase', supplierId: 'DEMO-SUP-1', supplierName: 'PT Kertas Label Nusantara', items: [mkItem(0, 100)], account: 'bank', paidFraction: 1 },
        { id: 'DEMO-GRN-02', grnNumber: 'GRN-AMA-20261212-1002', date: new Date(now - 7 * dayMs).toISOString(), sourceType: 'purchase', supplierId: 'DEMO-SUP-2', supplierName: 'CV Tinta & Ribbon Sejahtera', items: [mkItem(1, 60)], account: 'bank', paidFraction: 0.5 },
        { id: 'DEMO-GRN-03', grnNumber: 'GRN-AMA-20261216-1003', date: new Date(now - 3 * dayMs).toISOString(), sourceType: 'purchase', supplierId: 'DEMO-SUP-3', supplierName: 'PT Bahan Stiker Indonesia', items: [mkItem(6, 80)], account: 'bank', paidFraction: 0 }
      ].map((p) => {
        const totalAmount = p.items.reduce((a, b) => a + b.subtotal, 0);
        const paidAmount = Math.round(totalAmount * p.paidFraction);
        const { paidFraction, ...rest } = p;
        return { ...rest, totalAmount, paidAmount, remainingDebt: totalAmount - paidAmount, paymentStatus: paidAmount === 0 ? 'unpaid' : paidAmount >= totalAmount ? 'paid' : 'partial' };
      });
      demoPurchases.forEach((p) => {
        batch.set(getDocRef('purchases', p.id), { ...p, companyId, isDemo: true, createdBy: currentUser.id, createdByName: currentUser.name, createdAt: serverTimestamp() });
        if (p.paidAmount > 0) {
          batch.set(getDocRef('cashTransactions', `DEMO-CASH-${p.id}`), {
            companyId, date: p.date, type: 'OUT', category: 'Pembelian Barang & Bahan', amount: p.paidAmount, account: p.account,
            description: `Pembayaran ${p.grnNumber} - ${p.supplierName}`, referenceId: p.grnNumber, isDemo: true, createdAt: serverTimestamp()
          });
        }
      });

      const demoSalesDef = [
        { inv: 'INV-AMA-20261209-2001', daysAgo: 10, cust: 'PT Logistik Cepat Nusantara', method: 'Transfer Bank', acc: 'bank', lines: [[0, 20], [1, 15]] },
        { inv: 'INV-AMA-20261211-2002', daysAgo: 8, cust: 'Toko Berkah Jaya', method: 'Tunai', acc: 'kas', lines: [[4, 30], [6, 10]] },
        { inv: 'INV-AMA-20261213-2003', daysAgo: 6, cust: 'CV Komponen Sentosa', method: 'Transfer Bank', acc: 'bank', lines: [[5, 4], [2, 3], [3, 5]] },
        { inv: 'INV-AMA-20261215-2004', daysAgo: 4, cust: 'UD Maju Pack', method: 'QRIS', acc: 'bank', lines: [[0, 10], [7, 6]] },
        { inv: 'INV-AMA-20261217-2005', daysAgo: 2, cust: 'Pelanggan Umum', method: 'Tunai', acc: 'kas', lines: [[6, 12], [4, 8]] },
        { inv: 'INV-AMA-20261218-2006', daysAgo: 1, cust: 'PT Ekspedisi Kilat', method: 'Transfer Bank', acc: 'bank', lines: [[1, 10], [3, 20]] }
      ];

      demoSalesDef.forEach((s) => {
        const date = new Date(now - s.daysAgo * dayMs).toISOString();
        const items = s.lines.map(([idx, qty]) => {
          const p = demoProducts[idx];
          return {
            productId: p.id, sku: p.sku, productName: p.name, category: p.category, unit: p.unit,
            qty, sellPrice: p.sellPrice, costPrice: p.costPrice,
            subtotal: p.sellPrice * qty, totalCost: p.costPrice * qty
          };
        });
        const subtotal = items.reduce((a, b) => a + b.subtotal, 0);
        const totalCost = items.reduce((a, b) => a + b.totalCost, 0);
        batch.set(getDocRef('sales', s.inv), {
          id: s.inv, companyId, invoiceNumber: s.inv, date, customerName: s.cust, notes: 'Data demo',
          items, subtotal, discount: 0, totalAmount: subtotal, totalCost, grossProfit: subtotal - totalCost,
          paymentMethod: s.method, account: s.acc, cashReceived: subtotal, changeAmount: 0, status: 'completed',
          isDemo: true, createdBy: currentUser.id, createdByName: currentUser.name, createdAt: serverTimestamp()
        });
        batch.set(getDocRef('cashTransactions', `DEMO-CASH-${s.inv}`), {
          companyId, date, type: 'IN', category: 'Penjualan Label', amount: subtotal, account: s.acc,
          paymentMethod: s.method, description: `Penjualan ${s.inv} - ${s.cust}`, referenceId: s.inv, saleId: s.inv,
          isSystemGenerated: true, isDemo: true, createdBy: currentUser.id, createdByName: currentUser.name, createdAt: serverTimestamp()
        });
      });

      await batch.commit();
      addToast('Data demo PT Armilda Mulia Abadi berhasil dimuat.', 'success');
    } catch (err) {
      console.error(err);
      addToast('Gagal memuat data demo.', 'error');
    } finally {
      setDemoLoading(false);
    }
  };

  const handleSeedCatalog = async () => {
    if (demoLoading || currentUser.role !== 'owner' || !db) return;
    setDemoLoading(true);
    try {
      const batch = writeBatch(db);
      CATALOG_CATEGORIES.forEach((name, i) => batch.set(getDocRef('categories', `CAT-AMA-${i + 1}`), { companyId, name, createdAt: serverTimestamp() }, { merge: true }));
      CATALOG_PRODUCTS.forEach((p) => batch.set(getDocRef('products', p.id), {
        ...p, companyId, status: 'active', costPrice: 0, sellPrice: 0, stock: 0, minStock: 10,
        createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      }, { merge: true }));
      await batch.commit();
      addToast('8 produk katalog website dimuat. Isi harga & stok di menu Data Produk Label.', 'success');
    } catch (err) {
      console.error(err);
      addToast('Gagal memuat katalog produk.', 'error');
    } finally {
      setDemoLoading(false);
    }
  };

  const handleClearDemo = async () => {
    if (demoLoading || currentUser.role !== 'owner' || !db) return;
    setDemoLoading(true);
    try {
      const names = ['categories', 'suppliers', 'products', 'cashTransactions', 'purchases', 'sales', 'inventoryMovements'];
      const refs = [];
      for (const n of names) {
        const snap = await getDocs(getColRef(n));
        snap.docs.forEach((d) => {
          const data = d.data();
          if (data.isDemo || String(d.id).startsWith('DEMO-')) refs.push(d.ref);
        });
      }
      for (let i = 0; i < refs.length; i += 400) {
        const batch = writeBatch(db);
        refs.slice(i, i + 400).forEach((r) => batch.delete(r));
        await batch.commit();
      }
      addToast(`${refs.length} dokumen demo dihapus.`, 'success');
    } catch (err) {
      console.error(err);
      addToast('Gagal menghapus data demo.', 'error');
    } finally {
      setDemoLoading(false);
      setConfirmClearDemo(false);
    }
  };

  const isOwner = currentUser.role === 'owner';
  const readiness = [
    { label: 'Koneksi Firebase', ok: !!db },
    { label: 'Profil perusahaan terisi', ok: !!(profile.companyName && profile.address && profile.phone) },
    { label: 'Footer nota terisi', ok: !!profile.receiptFooter }
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 font-bold text-sm text-slate-900"><Building2 className="w-4 h-4 text-[#1E3A5F]" /> Profil Perusahaan</div>
        <div className="grid sm:grid-cols-2 gap-4 text-xs">
          {[
            ['companyName', 'Nama Perusahaan'],
            ['phone', 'Telepon'],
            ['email', 'Email'],
            ['address', 'Alamat']
          ].map(([key, label]) => (
            <label key={key} className={`block ${key === 'address' ? 'sm:col-span-2' : ''}`}>
              <span className="block font-semibold text-slate-600 mb-1">{label}</span>
              <input
                value={profile[key] || ''}
                onChange={(e) => setProfile((p) => ({ ...p, [key]: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-[#1E3A5F] focus:ring-2 focus:ring-[#1E3A5F]/15"
              />
            </label>
          ))}
          <label className="block sm:col-span-2">
            <span className="block font-semibold text-slate-600 mb-1">Footer Nota</span>
            <textarea
              rows={2}
              value={profile.receiptFooter || ''}
              onChange={(e) => setProfile((p) => ({ ...p, receiptFooter: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-[#1E3A5F] focus:ring-2 focus:ring-[#1E3A5F]/15"
            />
          </label>
        </div>
        <button type="submit" disabled={savingProfile || !db} className="px-4 py-2 bg-[#1E3A5F] text-white text-xs font-bold rounded-xl disabled:opacity-50">
          {savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
        </button>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2 font-bold text-sm text-slate-900"><ShieldCheck className="w-4 h-4 text-emerald-600" /> Kesiapan Produksi</div>
        <ul className="space-y-1.5 text-xs">
          {readiness.map((r) => (
            <li key={r.label} className="flex items-center gap-2">
              {r.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <XCircle className="w-4 h-4 text-rose-500" />}
              <span className={r.ok ? 'text-slate-700' : 'text-rose-600 font-semibold'}>{r.label}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2 font-bold text-sm text-slate-900"><Database className="w-4 h-4 text-[#1E3A5F]" /> Mode Demo</div>
        <p className="text-xs text-slate-500">Katalog Produk Website memuat 8 produk asli dari website PT AMA (harga dan stok diisi sendiri di Data Produk Label). Data Demo memuat contoh transaksi dengan harga dan stok contoh untuk uji coba. Hanya untuk Owner.</p>
        <div className="flex flex-wrap gap-2">
          <button onClick={handleSeedCatalog} disabled={!isOwner || demoLoading || !db} className="px-4 py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl disabled:opacity-50">
            Muat Katalog Produk Website
          </button>
          <button onClick={handleSeedDemo} disabled={!isOwner || demoLoading || !db} className="px-4 py-2 bg-[#1E3A5F] text-white text-xs font-bold rounded-xl disabled:opacity-50">
            {demoLoading ? 'Memproses...' : 'Muat Data Demo'}
          </button>
          <button onClick={() => setConfirmClearDemo(true)} disabled={!isOwner || demoLoading || !db} className="px-4 py-2 bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl disabled:opacity-50">
            Hapus Data Demo
          </button>
        </div>
      </div>

      <ConfirmModal
        open={confirmClearDemo}
        title="Hapus Semua Data Demo?"
        message="Hanya dokumen bertanda demo yang dihapus. Data asli tidak tersentuh."
        confirmLabel="Ya, Hapus Demo"
        danger
        loading={demoLoading}
        onConfirm={handleClearDemo}
        onCancel={() => setConfirmClearDemo(false)}
      />
    </div>
  );
};
