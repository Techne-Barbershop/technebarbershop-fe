"use client";

import { Icon } from "@/components/icons";
import { useApiPath } from "@/lib/useApi";
import type { DashboardStats } from "@/lib/types/admin";
import { api } from "@/lib/api";
import { useEffect, useState } from "react";
import type { Reservation } from "@/lib/types/admin";
import { addMinutes, formatDateDDMMYYYY, formatDateTimeDDMMYYYY, jakartaISODate, todayJakartaISO } from "@/lib/utils/format";

function formatRupiah(value: string): string {
  const num = Number(value);
  if (Number.isNaN(num)) return "Rp 0";
  return "Rp " + num.toLocaleString("id-ID");
}

function formatAxisLabel(value: number): string {
  if (value <= 0) return "0";
  if (value >= 1_000_000) {
    const jt = value / 1_000_000;
    return `${Number.isInteger(jt) ? jt : Number(jt.toFixed(2))}Jt`;
  }
  return `${Math.round(value / 1_000)}k`;
}

function toJakartaDateKey(raw: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const normalized = trimmed.includes("T") ? trimmed : trimmed.replace(" ", "T");
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return null;
  return jakartaISODate(parsed);
}

function formatDateTime(dateString: string) {
  return formatDateTimeDDMMYYYY(dateString);
}

function formatDate(dateString: string) {
  return formatDateDDMMYYYY(dateString);
}

const STATUS_LABELS: Record<string, string> = {
  BOOKED: "BOOKED",
  PAID: "PAID",
  PENDING: "PENDING",
  PENDING_PAYMENT: "PENDING PAYMENT",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
};

const STATUS_BADGE_CLASSES: Record<string, string> = {
  COMPLETED: "bg-green-100 text-green-700",
  BOOKED: "bg-blue-100 text-blue-700",
  PENDING_PAYMENT: "bg-amber-50 text-amber-800",
  CANCELLED: "bg-red-50 text-red-700",
};

interface MergedTransaction {
  id: string;
  title: string;
  subtitle: string;
  total_price: string;
  date: string;
  status: string;
  is_product: boolean;
}

export default function BerandaView({ mode }: { mode: "admin" | "cashier" }) {
  const isAdmin = mode === "admin";
  const { data: statsData, loading, error } = useApiPath<{ data: DashboardStats }>("/api/admin/dashboard");
  const [transactions, setTransactions] = useState<MergedTransaction[]>([]);
  const [bookings, setBookings] = useState<Reservation[]>([]);
  const [chartData, setChartData] = useState<{ date: string; label: string; revenue: number }[]>([]);
  const [txError, setTxError] = useState<string | null>(null);
  const [bookingsError, setBookingsError] = useState<string | null>(null);

  const stats = statsData?.data;

  useEffect(() => {
    const today = todayJakartaISO();
    const [ty, tm, td] = today.split("-").map(Number);
    // Generate last 7 days in Asia/Jakarta calendar
    const last7Days: { date: string; label: string; revenue: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const utc = new Date(Date.UTC(ty, tm - 1, td - i));
      const y = utc.getUTCFullYear();
      const m = String(utc.getUTCMonth() + 1).padStart(2, "0");
      const day = String(utc.getUTCDate()).padStart(2, "0");
      const iso = `${y}-${m}-${day}`;
      last7Days.push({ date: iso, label: `${day}-${m}`, revenue: 0 });
    }
    const startDate = last7Days[0].date;

    Promise.all([
      api<{ data: { transactions: any[] } }>("/api/admin/transactions", { query: { start_date: startDate, end_date: today, page: 1, page_size: 1000 } }),
      api<{ data: { sales: any[] } }>("/api/admin/product-sales", { query: { start_date: startDate, end_date: today, page: 1, page_size: 1000, include_bundled: "false", status: "SETTLEMENT" } })
    ])
      .then(([txRes, psRes]) => {
        setTxError(null);
        const txs = txRes.data.transactions || [];
        const pss = psRes.data.sales || [];
        
        // Calculate chart data
        const newChartData = last7Days.map((d) => ({ ...d }));
        const merged: MergedTransaction[] = [];

        for (const tx of txs) {
          const txTimestamp = tx.paid_at || tx.updated_at;
          if ((tx.status === "PAID" || tx.status === "COMPLETED" || tx.status === "SETTLEMENT") && txTimestamp) {
            const txDate = toJakartaDateKey(txTimestamp);
            const dayIndex = txDate ? newChartData.findIndex(d => d.date === txDate) : -1;
            if (dayIndex !== -1) {
              newChartData[dayIndex].revenue += Number(tx.total_price) || 0;
            }
            // IT4-04: Only include settled/paid transactions in "5 Transaksi Terbaru"
            // so cancelled QRIS attempts and unpaid bookings match product-sales filtering.
            merged.push({
              id: tx.transaction_id,
              title: tx.customer_name || tx.customer_id,
              subtitle: "Jasa/Layanan",
              total_price: tx.total_price,
              date: txTimestamp,
              status: tx.status,
              is_product: false,
            });
          }
        }

        for (const ps of pss) {
          if (ps.payment_status === "SETTLEMENT" && ps.sale_date) {
            const saleDate = toJakartaDateKey(ps.sale_date);
            const dayIndex = saleDate ? newChartData.findIndex(d => d.date === saleDate) : -1;
            if (dayIndex !== -1) {
              newChartData[dayIndex].revenue += Number(ps.total_price) || 0;
            }
          }
          merged.push({
            id: ps.id,
            title: ps.product_name,
            subtitle: "Produk",
            total_price: ps.total_price,
            date: ps.sale_date,
            status: ps.payment_status === "SETTLEMENT" ? "PAID" : ps.payment_status,
            is_product: true,
          });
        }

        merged.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        setChartData(newChartData);
        setTransactions(merged);
      })
      .catch((err) => {
        setTxError(err instanceof Error ? err.message : "Gagal memuat transaksi mingguan");
        setTransactions([]);
        setChartData(last7Days);
      });

    api<{ data: { reservations: Reservation[] } }>("/api/admin/reservations", { query: { start_date: today, end_date: today } })
      .then((p) => {
        setBookingsError(null);
        setBookings(p.data?.reservations || []);
      })
      .catch((err) => {
        setBookingsError(err instanceof Error ? err.message : "Gagal memuat reservasi hari ini");
        setBookings([]);
      });
  }, []);

  const rawMaxRevenue = Math.max(0, ...chartData.map((d) => d.revenue));
  const chartStep = rawMaxRevenue > 3_000_000 ? 1_000_000 : rawMaxRevenue > 1_200_000 ? 500_000 : 200_000;
  const chartMax = Math.max(1_200_000, Math.ceil(rawMaxRevenue / chartStep) * chartStep);
  const yAxisTicks = Array.from({ length: 7 }, (_, i) => Math.round((chartMax * (6 - i)) / 6));

  const statCards = isAdmin
    ? [
        { label: "Total Pelanggan", value: stats ? stats.total_customers.toLocaleString("id-ID") : "0", icon: "users" },
        { label: "Penjualan Bulan Ini", value: stats ? formatRupiah(stats.revenue_month) : "Rp 0", icon: "chart" },
        { label: "Kunjungan Hari Ini", value: stats ? stats.reservations_today.toLocaleString("id-ID") : "0", icon: "calendar" },
        { label: "Staf Aktif", value: stats ? stats.active_staff.toLocaleString("id-ID") : "0", icon: "user" },
      ]
    : [
        { label: "Total Pelanggan", value: stats ? stats.total_customers.toLocaleString("id-ID") : "0", icon: "users" },
        { label: "Kunjungan Hari Ini", value: stats ? stats.reservations_today.toLocaleString("id-ID") : "0", icon: "calendar" },
        { label: "Staf Aktif", value: stats ? stats.active_staff.toLocaleString("id-ID") : "0", icon: "user" },
      ];

  const recentTransactionsCard = (
    <div className="rounded-lg border border-gray-200 bg-white p-5">
      <h2 className="text-base font-bold text-black">5 Transaksi Terbaru</h2>
      {txError && <p className="mt-2 text-xs text-red-500">{txError}</p>}
      <div className="mt-4 flex flex-col divide-y divide-gray-100">
        {!txError && transactions.length === 0 && <p className="py-3 text-sm text-gray-400">Belum ada transaksi.</p>}
        {transactions.slice(0, 5).map((transaction) => (
          <div key={transaction.id} className="flex items-center gap-3 py-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-200 text-xs font-semibold text-gray-600 uppercase">
              {transaction.is_product ? "P" : (transaction.title ? transaction.title.charAt(0) : "?")}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-black">{transaction.title} · {formatRupiah(transaction.total_price)}</div>
              <div className="truncate text-xs text-gray-500">
                {transaction.subtitle}
              </div>
              <div className="truncate text-xs text-gray-500">
                {formatDateTime(transaction.date)}
              </div>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${
                  transaction.status === "PAID" || transaction.status === "COMPLETED" || transaction.status === "SETTLEMENT" ? "bg-green-100 text-green-700" :
                  transaction.status === "PENDING" ? "bg-yellow-100 text-yellow-700" :
                  transaction.status === "CANCELLED" ? "bg-red-50 text-red-700" :
                  "bg-gray-100 text-gray-700"
                }`}>
              {STATUS_LABELS[transaction.status] ?? transaction.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );

  const reservationsTodayCard = (
    <div className={`rounded-lg border border-gray-200 bg-white${isAdmin ? "" : " xl:col-span-2"}`}>
      <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
        <h2 className="text-base font-bold text-black">Reservasi Hari Ini - {formatDate(todayJakartaISO())}</h2>
      </div>
      {bookingsError && <p className="px-5 py-3 text-xs text-red-500">{bookingsError}</p>}
      <div className="overflow-x-auto">
        <table className={`w-full ${isAdmin ? "min-w-[640px]" : "min-w-[600px]"} text-sm`}>
          <thead>
            <tr className="border-b border-gray-200 text-left text-xs text-gray-500 uppercase">
              <th className="px-5 py-3 font-semibold">ID Reservasi</th>
              <th className="px-5 py-3 font-semibold">Customer</th>
              <th className="px-5 py-3 font-semibold">Capster</th>
              <th className="px-5 py-3 font-semibold">Jam Reservasi</th>
              <th className="px-5 py-3 font-semibold text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {bookings.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-3 text-sm text-gray-400">Belum ada reservasi hari ini.</td>
              </tr>
            )}
            {bookings.map((booking) => (
              <tr key={booking.reservation_id} className="hover:bg-gray-50">
                <td className="px-5 py-3 font-medium text-gray-600">{booking.reservation_id}</td>
                <td className="px-5 py-3 font-semibold text-black">{booking.customer_name || booking.customer_id}</td>
                <td className="px-5 py-3 font-semibold text-black">{booking.capster_name || booking.capster_id}</td>
                <td className="px-5 py-3 text-gray-600">{booking.start_time} - {addMinutes(booking.start_time, booking.duration_minutes || 0)}</td>
                <td className="px-5 py-3 text-center font-semibold text-black">
                  <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-medium ${STATUS_BADGE_CLASSES[booking.status] ?? "bg-gray-100 text-gray-700"}`}>
                    {STATUS_LABELS[booking.status] || booking.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className={isAdmin ? "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" : "grid grid-cols-1 gap-4 sm:grid-cols-3"}>
        {statCards.map((stat) => (
          <div key={stat.label} className="rounded-lg border border-gray-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">{stat.label}</span>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gray-100 text-gray-600">
                <Icon name={stat.icon as never} className="h-4.5 w-4.5" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-bold text-black">{stat.value}</div>
          </div>
        ))}
      </div>

      {loading && <p className="text-sm text-gray-400">Memuat data...</p>}
      {error && <p className="text-sm text-red-500">{error}</p>}

      {isAdmin ? (
        <>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <div className="flex flex-col rounded-lg border border-gray-200 bg-white p-5 xl:col-span-2">
              <div className="flex items-center justify-between shrink-0">
                <h2 className="text-base font-bold text-black">Pendapatan Mingguan</h2>
                <span className="text-xs text-gray-400">7 Hari Terakhir</span>
              </div>
              <div className="mt-6 flex min-h-[14rem] flex-1 w-full gap-3 pb-6">
                {/* Y-Axis */}
                <div className="flex w-12 shrink-0 flex-col justify-between text-right text-[10px] font-medium text-gray-400">
                  {yAxisTicks.map((tick, idx) => (
                    <span key={idx}>{formatAxisLabel(tick)}</span>
                  ))}
                </div>

                {/* Bars */}
                <div className="relative flex flex-1 items-end gap-2 border-b border-gray-200">
                  {/* Grid Lines */}
                  <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                    {Array.from({ length: 7 }).map((_, i) => (
                      <div key={i} className="h-0 w-full border-t border-dashed border-gray-100" />
                    ))}
                  </div>

                  {chartData.map((data, index) => {
                    const heightPercentage = chartMax > 0 ? Math.min((data.revenue / chartMax) * 100, 100) : 0;
                    const fullDateLabel = formatDateDDMMYYYY(data.date);
                    return (
                      <div key={index} className="group relative z-10 flex h-full flex-1 flex-col items-center justify-end">
                        {/* Tooltip Popup */}
                        <div
                          className="pointer-events-none absolute z-50 flex flex-col items-center opacity-0 transition-opacity group-hover:opacity-100"
                          style={{ bottom: `calc(${Math.max(heightPercentage, 4)}% + 8px)` }}
                        >
                          <div className="whitespace-nowrap rounded-lg bg-black px-3 py-2 text-center text-xs text-white shadow-xl">
                            <div className="font-bold">{fullDateLabel}</div>
                            <div className="mt-1 font-medium">{formatRupiah(data.revenue.toString())}</div>
                          </div>
                          <div className="h-0 w-0 border-l-[6px] border-r-[6px] border-t-[6px] border-l-transparent border-r-transparent border-t-black" />
                        </div>

                        <div
                          className="w-full max-w-[32px] rounded-t bg-black transition-all group-hover:opacity-80 md:max-w-[40px]"
                          style={{ height: `${heightPercentage}%` }}
                        />
                        <span className="absolute -bottom-6 whitespace-nowrap text-[10px] text-gray-400">
                          {data.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {recentTransactionsCard}
          </div>

          {reservationsTodayCard}
        </>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          {reservationsTodayCard}
          {recentTransactionsCard}
        </div>
      )}
    </div>
  );
}
