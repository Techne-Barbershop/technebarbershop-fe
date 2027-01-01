"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import BottomBar from "@/components/BottomBar";
import PaymentTimer from "@/components/PaymentTimer";
import { PrimaryButton } from "@/components/Buttons";
import { Icon } from "@/components/icons";
import { useBooking } from "@/context/BookingContext";
import { API_URL } from "@/lib/api";
import { STORE } from "@/lib/constants";
import { formatDuration, formatPrice, sumDurations, sumPrices } from "@/lib/utils/format";
import { QRCodeSVG } from "qrcode.react";

type Status = "idle" | "submitting" | "success";

export default function PaymentInstructionsPage() {
  const router = useRouter();
  const { state, reset, dispatch, isHydrated } = useBooking();
  const [status, setStatus] = useState<Status>("idle");
  const [qrString, setQrString] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const method = state.paymentMethod;
  const services = state.services;
  const totalPrice = sumPrices(services);
  const totalDuration = sumDurations(services);
  const isQris = method?.id === "qris";
  const effectiveStatus: Status = state.bookingConfirmed ? "success" : status;

  const handleSettled = useCallback(() => {
    setStatus("success");
    dispatch({ type: "MARK_CONFIRMED" });
  }, [dispatch]);

  // IT4-01: Prevent infinite "Memuat QR..." spinner if user lands/reloads here without
  // an active reservationId and without a confirmed payment state.
  useEffect(() => {
    if (isHydrated && isQris && !state.reservationId && !state.bookingConfirmed && status !== "success") {
      router.replace("/book/payment");
    }
  }, [isHydrated, isQris, state.reservationId, state.bookingConfirmed, status, router]);

  useEffect(() => {
    if (!state.reservationId || !isQris) return;

    let isMounted = true;
    const fetchQR = async () => {
      setQrError(null);
      try {
        const token = localStorage.getItem("customer_token");
        const res = await fetch(`${API_URL}/api/reservations/${state.reservationId}/payment/qris`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        });
        if (!res.ok) {
          const text = await res.text();
          let errMsg = "Gagal memuat kode QRIS. Silakan coba lagi.";
          if (text) {
            try {
              const parsed = JSON.parse(text);
              if (parsed?.error) errMsg = parsed.error;
            } catch {
              // keep fallback message
            }
          }
          throw new Error(errMsg);
        }
        const data = await res.json();
        if (isMounted) {
          setQrString(data.data.qr_string);
          if (data.data.qr_expires_at && state.reservationId) {
            const serverOffset = data.data.server_time
              ? new Date(data.data.server_time).getTime() - Date.now()
              : 0;
            dispatch({
              type: "SET_RESERVATION",
              payload: {
                id: state.reservationId,
                expiresAt: data.data.qr_expires_at,
                serverTimeOffsetMs: serverOffset,
              },
            });
          }
        }
      } catch (err) {
        if (isMounted) {
          setQrError(err instanceof Error ? err.message : "Gagal memuat kode QRIS.");
        }
      }
    };

    fetchQR();

    return () => {
      isMounted = false;
    };
  }, [state.reservationId, isQris, retryCount, dispatch]);

  useEffect(() => {
    if (!state.reservationId || !isQris || effectiveStatus === "success") return;

    let isMounted = true;
    const interval = setInterval(async () => {
      try {
        const token = localStorage.getItem("customer_token");
        const res = await fetch(`${API_URL}/api/reservations/${state.reservationId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || !isMounted) return;

        const meData = await res.json();
        const latestStatus = meData?.data?.status;
        if (!latestStatus || !isMounted) return;

        if (latestStatus === "BOOKED" || latestStatus === "COMPLETED") {
          clearInterval(interval);
          setStatus("success");
          dispatch({ type: "MARK_CONFIRMED" });
        } else if (latestStatus === "CANCELLED") {
          clearInterval(interval);
          alert("Waktu pembayaran telah habis atau reservasi telah dibatalkan.");
          reset();
          router.push("/");
        }
      } catch (err) {
        console.error("Polling error", err);
      }
    }, 3000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [state.reservationId, isQris, effectiveStatus, dispatch, reset, router]);

  const [cancelling, setCancelling] = useState(false);

  const handleCancel = async () => {
    if (!state.reservationId) {
      router.push("/");
      return;
    }

    if (!confirm("Yakin ingin membatalkan reservasi ini?")) return;

    setCancelling(true);
    try {
      const token = localStorage.getItem("customer_token");
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch(`${API_URL}/api/reservations/${state.reservationId}/cancel`, {
        method: "PATCH",
        headers,
      });

      if (!res.ok) {
        // Verify if payment actually succeeded just before cancellation
        const statusRes = await fetch(`${API_URL}/api/reservations/${state.reservationId}`, { headers });
        if (statusRes.ok) {
          const statusData = await statusRes.json();
          const latestStatus = statusData?.data?.status;
          if (latestStatus === "BOOKED" || latestStatus === "COMPLETED") {
            setStatus("success");
            setCancelling(false);
            return;
          }
        }
        const text = await res.text();
        let errMsg = "Gagal membatalkan reservasi.";
        if (text) {
          try {
            const parsed = JSON.parse(text);
            if (parsed?.error) errMsg = parsed.error;
          } catch {
            // keep fallback
          }
        }
        throw new Error(errMsg);
      }

      dispatch({ type: "RESET" });
      router.push("/");
    } catch (e) {
      alert(e instanceof Error ? e.message : "Gagal membatalkan reservasi.");
      setCancelling(false);
    }
  };

  const handleDone = () => {
    reset();
    router.push("/");
  };

  if (!method) {
    return (
      <div className="flex flex-col items-center gap-4 pt-16 text-center">
        <p className="text-[14px] text-graphite">
          Please choose a payment method first.
        </p>
        <PrimaryButton onClick={() => router.push("/book/payment")}>
          Choose Payment Method
        </PrimaryButton>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-[22px] font-bold text-ink">Payment</h1>
        <PaymentTimer disabled={effectiveStatus === "success"} onSettled={handleSettled} />
      </div>

      <div className="mt-1">
        <p className="text-[13px] text-graphite">
          {method.name} · {formatPrice(totalPrice)}
        </p>
      </div>

      <div className="mt-6 flex flex-col gap-5">
        <div className="rounded-3xl border border-line bg-paper p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-line bg-mist text-ink">
              <Icon name={method.icon} className="h-5.5 w-5.5" />
            </div>
            <div>
              <div className="text-[15px] font-bold text-ink">{method.name}</div>
              <div className="text-[12.5px] text-graphite">
                {method.description}
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-col items-center">
            <div className="rounded-2xl border-2 border-ink p-3 bg-white flex items-center justify-center h-52 w-52">
              {qrString ? (
                <QRCodeSVG value={qrString} size={180} />
              ) : qrError ? (
                <div className="flex flex-col items-center gap-2 px-2 text-center">
                  <span className="text-xs font-medium text-red-600">{qrError}</span>
                  <button
                    type="button"
                    onClick={() => setRetryCount((c) => c + 1)}
                    className="rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-paper transition active:scale-95"
                  >
                    Coba Lagi
                  </button>
                </div>
              ) : (
                <span className="text-graphite text-xs animate-pulse">Memuat QR...</span>
              )}
            </div>
            <p className="mt-3 text-[11.5px] text-graphite">
              {method.detail.value}
            </p>
          </div>
        </div>

        <div className="rounded-3xl border border-line bg-paper p-5">
          <h2 className="text-[13px] font-bold tracking-[0.15em] text-ink uppercase">
            Payment Steps
          </h2>
          <ol className="mt-3 flex flex-col gap-3">
            {method.steps.map((step, index) => (
              <li key={step} className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-bold text-paper">
                  {index + 1}
                </span>
                <span className="pt-0.5 text-[13px] leading-relaxed text-graphite">
                  {step}
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className="flex items-center justify-between rounded-3xl border border-line bg-paper px-5 py-4">
          <div>
            <div className="text-[12px] text-graphite">
              {services.length} service{services.length === 1 ? "" : "s"} ·{" "}
              {formatDuration(totalDuration)}
            </div>
            <div className="text-[13px] font-semibold text-ink">
              {services.map((service) => service.name).join(" + ")}
            </div>
          </div>
          <div className="text-[17px] font-bold text-ink">
            {formatPrice(totalPrice)}
          </div>
        </div>
      </div>

      <BottomBar>
        <div className="flex flex-col gap-3 w-full">
          <button
            onClick={handleCancel}
            disabled={cancelling || effectiveStatus !== "idle"}
            className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50 text-[15px] font-bold text-red-600 transition active:scale-[0.99] disabled:opacity-50"
          >
            {cancelling ? "Membatalkan..." : "Batalkan Reservasi"}
          </button>
        </div>
      </BottomBar>

      {effectiveStatus !== "idle" ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <div className="animate-fade-in absolute inset-0 bg-black/50" />
          <div className="animate-sheet-up relative w-full max-w-md rounded-t-3xl bg-paper px-6 py-8 sm:rounded-3xl">
            {effectiveStatus === "submitting" ? (
              <div className="flex flex-col items-center text-center">
                <div className="flex h-16 w-16 animate-pulse items-center justify-center rounded-full bg-ink text-paper">
                  <Icon name="clock" className="h-7 w-7" />
                </div>
                <h2 className="mt-5 text-[19px] font-bold text-ink">
                  Verifying Payment…
                </h2>
                <p className="mt-2 text-[13px] leading-relaxed text-graphite">
                  Checking payment via {method.name}. This would normally be
                  confirmed by the Midtrans backend.
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-ink text-paper">
                  <Icon name="check" className="h-8 w-8" />
                </div>
                <h2 className="mt-5 text-[19px] font-bold text-ink">
                  Booking Confirmed!
                </h2>
                <p className="mt-2 text-[13px] leading-relaxed text-graphite">
                  Your payment was received. We&apos;ve sent your
                  booking details to {state.user?.phone ?? "your phone"}. See
                  you at {STORE.name}!
                </p>
                <PrimaryButton onClick={handleDone} className="mt-6">
                  Done
                </PrimaryButton>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
