"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, resolveImageUrl } from "@/lib/api";
import { formatDateDDMMYYYY } from "@/lib/utils/format";
import { getPaginationItems } from "@/lib/utils/pagination";
import { Icon } from "@/components/icons";
import DateFilterModal from "@/components/admin/DateFilterModal";
import Avatar from "@/components/admin/Avatar";
import type { Staff } from "@/lib/types/admin";

interface Stats {
  total_completed: number;
}

interface Pagination {
  total_items: number;
  total_pages: number;
  current_page: number;
  per_page: number;
}

interface Reservation {
  reservation_id: string;
  customer_name: string;
  customer_phone: string;
  service_names: string;
  booking_date: string;
  start_time: string;
  duration_minutes: number;
  status: string;
}

interface PerformanceResponse {
  staff: Staff;
  stats: Stats;
  reservations: Reservation[];
  pagination: Pagination;
}

const STATUS_LABELS: Record<string, string> = {
  BOOKED: "BOOKED",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
  PENDING_PAYMENT: "PENDING",
};

const STATUS_COLORS: Record<string, string> = {
  BOOKED: "bg-blue-100 text-blue-700",
  COMPLETED: "bg-green-100 text-green-700",
  CANCELLED: "bg-red-100 text-red-700",
  PENDING_PAYMENT: "bg-yellow-100 text-yellow-700",
};

export default function StafPerformaView() {
  const { id } = useParams();
  const router = useRouter();

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  const [filterOpen, setFilterOpen] = useState(false);

  const [data, setData] = useState<PerformanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchPerformance = async () => {
    setLoading(true);
    setError("");
    try {
      const query: Record<string, string | number> = { page };
      if (startDate) query.start_date = startDate;
      if (endDate) query.end_date = endDate;

      const res = await api<{ data: PerformanceResponse }>(`/api/admin/staff/${id}/performance`, {
        query
      });

      setData(res.data);
    } catch (err: any) {
      if (err.status === 401) {
        router.push("/login");
        return;
      }
      setError(err.message || "Gagal memuat performa");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchPerformance();
    }
  }, [id, startDate, endDate, page]);

  const handleApplyDate = (start: string, end: string) => {
    setStartDate(start);
    setEndDate(end);
    setPage(1); // reset to page 1 on filter change
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            aria-label="Kembali"
            onClick={() => router.back()}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-600 transition hover:bg-gray-200"
          >
            <Icon name="arrowLeft" className="h-4.5 w-4.5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-black">
              {data?.staff && data.staff.role !== "CAPSTER" ? "Performa Staf" : "Performa Capster"}
            </h1>
            <p className="text-sm text-gray-500">Lihat statistik keberhasilan dan riwayat reservasi staf ini.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setFilterOpen(true)}
          className="flex h-9 shrink-0 items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 text-sm font-semibold text-black transition hover:bg-gray-50"
        >
          <Icon name="calendar" className="h-4 w-4" />
          {startDate && endDate ? `${formatDateDDMMYYYY(startDate)} - ${formatDateDDMMYYYY(endDate)}` : "Semua Waktu"}
        </button>
      </div>

      <DateFilterModal
        isOpen={filterOpen}
        onClose={() => setFilterOpen(false)}
        onApply={handleApplyDate}
        initialStartDate={startDate}
        initialEndDate={endDate}
      />

      {loading ? (
        <p className="text-sm text-gray-400">Memuat data...</p>
      ) : error ? (
        <p className="text-sm text-red-500">{error}</p>
      ) : data ? (
        <div className="space-y-6">
          {/* Profile Section */}
          <div className="flex items-center gap-5 rounded-lg border border-gray-200 bg-white p-5">
            {data.staff.image_url ? (
              <img src={resolveImageUrl(data.staff.image_url)} alt={data.staff.name} className="h-16 w-16 rounded-full object-cover border border-gray-200" />
            ) : (
              <Avatar name={data.staff.name} size="lg" className="h-16 w-16 text-xl" />
            )}
            <div className="flex-1">
              <h2 className="text-xl font-bold text-black">{data.staff.name}</h2>
              <p className="text-sm font-semibold text-gray-500 uppercase">{data.staff.role}</p>
              <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-600">
                <span className="flex items-center gap-1.5"><Icon name="phone" className="h-4 w-4 text-gray-400" /> {data.staff.phone || "-"}</span>
                <span className="flex items-center gap-1.5"><Icon name="mail" className="h-4 w-4 text-gray-400" /> {data.staff.email || "-"}</span>
              </div>
            </div>
          </div>

          {/* Non-capster notice */}
          {data.staff.role !== "CAPSTER" && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
              Statistik reservasi hanya dicatat untuk staf dengan role Capster.
            </div>
          )}

          {/* Stat Card */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-lg border border-gray-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">Total Reservasi Berhasil</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gray-100 text-gray-600">
                  <Icon name="check" className="h-4.5 w-4.5" />
                </div>
              </div>
              <div className="mt-3 text-2xl font-bold text-black">{data.stats.total_completed.toLocaleString("id-ID")}</div>
            </div>
          </div>

          {/* Table */}
          <div className="rounded-lg border border-gray-200 bg-white">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <h2 className="text-base font-bold text-black">Daftar Reservasi</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm text-left">
                <thead>
                  <tr className="border-b border-gray-200 text-xs text-gray-500 uppercase">
                    <th className="px-5 py-3 font-semibold">ID Reservasi</th>
                    <th className="px-5 py-3 font-semibold">Customer</th>
                    <th className="px-5 py-3 font-semibold">Layanan</th>
                    <th className="px-5 py-3 font-semibold">Jadwal Booking</th>
                    <th className="px-5 py-3 font-semibold">Durasi</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.reservations.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-gray-400">
                        Belum ada reservasi untuk periode ini.
                      </td>
                    </tr>
                  ) : (
                    data.reservations.map((res) => (
                      <tr key={res.reservation_id} className="hover:bg-gray-50">
                        <td className="px-5 py-3 font-medium text-gray-600">
                          {res.reservation_id}
                        </td>
                        <td className="px-5 py-3">
                          <p className="font-semibold text-black">{res.customer_name || "-"}</p>
                          <p className="text-xs text-gray-500">{res.customer_phone || "-"}</p>
                        </td>
                        <td className="px-5 py-3 font-medium text-gray-800">
                          {res.service_names || "-"}
                        </td>
                        <td className="px-5 py-3">
                          <p className="font-semibold text-black">{formatDateDDMMYYYY(res.booking_date)}</p>
                          <p className="text-xs text-gray-500">{res.start_time}</p>
                        </td>
                        <td className="px-5 py-3 text-gray-600">
                          {res.duration_minutes} Menit
                        </td>
                        <td className="px-5 py-3">
                          <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-medium ${STATUS_COLORS[res.status] || "bg-gray-100 text-gray-700"}`}>
                            {STATUS_LABELS[res.status] || res.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {data.pagination.total_pages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 bg-gray-50 border-t border-gray-100 rounded-b-lg">
                <p className="text-xs font-medium text-gray-500">
                  Menampilkan {(data.pagination.current_page - 1) * data.pagination.per_page + 1} -{" "}
                  {Math.min(data.pagination.current_page * data.pagination.per_page, data.pagination.total_items)} dari {data.pagination.total_items} data
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Halaman sebelumnya"
                    onClick={() => setPage(page - 1)}
                    disabled={page === 1}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-300 bg-white text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Icon name="chevronLeft" className="h-4 w-4" />
                  </button>
                  <div className="flex items-center gap-1">
                    {getPaginationItems(page, data.pagination.total_pages).map((p, idx) => (
                      <button
                        key={`${p}-${idx}`}
                        type="button"
                        disabled={typeof p !== "number"}
                        onClick={() => typeof p === "number" && setPage(p)}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-semibold transition ${
                          p === page
                            ? "bg-black text-white"
                            : typeof p === "number"
                              ? "border border-gray-300 bg-white text-gray-600 hover:bg-gray-50"
                              : "cursor-default text-gray-400"
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    aria-label="Halaman berikutnya"
                    onClick={() => setPage(page + 1)}
                    disabled={page === data.pagination.total_pages}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-300 bg-white text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Icon name="chevronRight" className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
