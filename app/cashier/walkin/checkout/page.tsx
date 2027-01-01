"use client";

import { Suspense, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { cn } from "@/lib/utils/cn";
import { api } from "@/lib/api";
import { formatDuration, formatPrice, formatDateDDMMYYYY } from "@/lib/utils/format";

interface Service { service_id: string; name: string; duration_minutes: number; price: string }

interface CustomerLookup {
  customer_id: string;
  name: string;
  phone: string;
  email: string;
}

function WalkinCheckoutContent() {
  const router = useRouter();
  const params = useSearchParams();
  const serviceIds = params.get("services")?.split(",") ?? [];
  const totalDuration = Number(params.get("duration") ?? "45");
  const capsterId = params.get("capster") ?? "";
  const date = params.get("date") ?? "";
  const time = params.get("time") ?? "";
  const endTime = params.get("endTime") ?? "";

  const [services, setServices] = useState<Service[]>([]);
  const [capsterName, setCapsterName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerLookup, setCustomerLookup] = useState<CustomerLookup | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");

  useEffect(() => {
    api<{ data: { categories: { services: Service[] }[] } }>("/api/categories")
      .then((r) => {
        const all = (r.data.categories || []).flatMap((c) => c.services);
        setServices(all);
      })
      .catch(() => {});
    api<{ data: { staff: { user_id: string; name: string }[] } }>("/api/staff")
      .then((r) => {
        const c = (r.data.staff || []).find((s) => s.user_id === capsterId);
        if (c) setCapsterName(c.name);
      })
      .catch(() => {});
  }, [capsterId]);

  const handlePhoneLookup = async (phone: string) => {
    if (!phone.trim()) {
      setCustomerLookup(null);
      setLookupError("");
      return;
    }
    setLookupLoading(true);
    setLookupError("");
    try {
      const res = await api<{ data: CustomerLookup }>(`/api/cashier/customers/lookup?phone=${encodeURIComponent(phone)}`);
      setCustomerLookup(res.data);
    } catch {
      setCustomerLookup(null);
      setLookupError("Customer tidak ditemukan dengan nomor tersebut");
    } finally {
      setLookupLoading(false);
    }
  };

  if (!serviceIds.length || !date || !time || !capsterId) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 px-5 text-center">
        <p className="text-sm text-gray-500">Data walk-in tidak lengkap. Silakan ulangi dari awal.</p>
        <Link href="/cashier/walkin" className="rounded-xl bg-black px-4 py-2 text-sm font-bold text-white">
          Kembali
        </Link>
      </div>
    );
  }

  const selectedServices = services.filter((s) => serviceIds.includes(s.service_id));
  const totalPrice = selectedServices.reduce((sum, s) => sum + Number(s.price), 0);

  const reservationEnd = endTime || (time ? (() => {
    const [h, m] = time.split(":").map(Number);
    const t = h * 60 + m + totalDuration;
    return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
  })() : "");

  const backHref = `/cashier/walkin/schedule?services=${encodeURIComponent(serviceIds.join(","))}&duration=${totalDuration}`;

  const handleConfirm = async () => {
    setSubmitting(true);
    setSubmitError("");
    try {
      await api("/api/cashier/walkin", {
        method: "POST",
        body: {
          service_ids: serviceIds,
          capster_id: capsterId,
          booking_date: date,
          start_time: time,
          end_time: endTime || undefined,
          customer_phone: customerPhone.trim() || undefined,
        },
      });
      router.push("/cashier");
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Gagal membuat walk-in");
      setSubmitting(false);
    }
  };

  return (
    <div className="pb-24">
      <div className="mb-4 flex items-center gap-3">
        <Link href={backHref} aria-label="Kembali ke jadwal" className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 hover:bg-gray-50">
          <Icon name="arrowLeft" className="h-5 w-5" />
        </Link>
        <h1 className="text-xl font-bold text-black">Ringkasan Walk In</h1>
      </div>

      {submitError && (
        <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          <span>{submitError}</span>
          <button type="button" onClick={() => setSubmitError("")} className="rounded-md px-2 py-1 text-xs font-bold text-red-700 hover:bg-red-100">
            Tutup
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">Layanan</h3>
          {selectedServices.map((s) => (
            <div key={s.service_id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
              <div>
                <div className="text-sm font-bold text-black">{s.name}</div>
                <div className="text-xs text-gray-500">{formatDuration(s.duration_minutes)}</div>
              </div>
              <div className="text-sm font-bold text-black">{formatPrice(Number(s.price))}</div>
            </div>
          ))}
          <div className="flex items-center justify-between pt-2 mt-1 border-t border-gray-200">
            <span className="text-sm font-bold text-black">Total</span>
            <span className="text-sm font-bold text-black">{formatPrice(totalPrice)} · {formatDuration(totalDuration)}</span>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">Customer</div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-gray-500">Nomor HP Customer (opsional)</label>
                <div className="mt-1 flex gap-2">
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    onBlur={() => handlePhoneLookup(customerPhone)}
                    placeholder="081xxx"
                    className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm text-black outline-none focus:border-black"
                  />
                  <button
                    type="button"
                    onClick={() => handlePhoneLookup(customerPhone)}
                    disabled={lookupLoading}
                    className={cn(
                      "rounded-lg px-3 py-2 text-xs font-bold transition",
                      lookupLoading ? "bg-gray-100 text-gray-400" : "bg-black text-white active:scale-95"
                    )}
                  >
                    {lookupLoading ? "..." : "Cari"}
                  </button>
                </div>
              </div>
              {lookupError && (
                <p className="text-xs text-red-500">{lookupError}</p>
              )}
              {customerLookup && (
                <div className="rounded-lg bg-green-50 border border-green-200 p-3">
                  <div className="flex items-center gap-2">
                    <Icon name="check" className="h-4 w-4 text-green-600" />
                    <span className="text-sm font-bold text-black">{customerLookup.name}</span>
                  </div>
                  <div className="mt-1 text-xs text-gray-600">{customerLookup.phone}</div>
                </div>
              )}
              {!customerLookup && !lookupError && customerPhone && !lookupLoading && (
                <p className="text-xs text-gray-400">Customer baru akan digunakan (walk-in placeholder)</p>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">Detail</div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-gray-500">Capster</span><span className="font-semibold text-black">{capsterName || capsterId}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Tanggal</span><span className="font-semibold text-black">{formatDateDDMMYYYY(date)}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Waktu</span><span className="font-semibold text-black">{time} – {reservationEnd}</span></div>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
            <p className="text-xs text-gray-500">
              Walk-in akan dibuat sebagai sesi <span className="font-semibold text-black">Booked</span>. Pembayaran dilakukan di kasir (Bayar di Tempat / Bayar QRIS) setelah sesi dibuat.
            </p>
          </div>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 lg:left-64 right-0 z-30 border-t border-gray-200 bg-white px-5 py-4">
        <button onClick={handleConfirm} disabled={submitting} className={cn("w-full rounded-xl py-3 text-sm font-bold transition active:scale-95", submitting ? "bg-gray-200 text-gray-400" : "bg-black text-white")}>
          {submitting ? "Memproses..." : "Buat Walk In"}
        </button>
      </div>
    </div>
  );
}

export default function WalkinCheckoutPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-gray-400">Memuat...</div>}>
      <WalkinCheckoutContent />
    </Suspense>
  );
}
