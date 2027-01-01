"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useBooking } from "@/context/BookingContext";
import { API_URL } from "@/lib/api";
import { Icon } from "@/components/icons";

interface PaymentTimerProps {
  disabled?: boolean;
  onSettled?: () => void;
}

export default function PaymentTimer({ disabled = false, onSettled }: PaymentTimerProps) {
  const { state, reset } = useBooking();
  const router = useRouter();
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [verifying, setVerifying] = useState<boolean>(false);

  useEffect(() => {
    if (disabled || !state.expiresAt) return;

    const target = new Date(state.expiresAt).getTime();
    const offsetMs = state.serverTimeOffsetMs ?? 0;

    let expiredHandled = false;
    let cancelled = false;

    // When Midtrans QRIS reaches 00:00, do NOT immediately call PATCH /cancel:
    // a bank webhook for a last-second tap may still be in flight. Instead, poll
    // reservation status for up to 15 seconds while the backend grace-period sweeper
    // (or Midtrans expire webhook) handles cancellation safely.
    const handleExpiry = async () => {
      if (expiredHandled) return;
      expiredHandled = true;
      setTimeLeft(0);
      setVerifying(true);

      if (state.reservationId) {
        const token = localStorage.getItem("customer_token");
        const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

        for (let attempt = 0; attempt < 5; attempt++) {
          if (cancelled) return;
          try {
            const statusRes = await fetch(`${API_URL}/api/reservations/${state.reservationId}`, { headers });
            if (statusRes.ok) {
              const statusJson = await statusRes.json();
              const latestStatus = statusJson?.data?.status;
              if (latestStatus === "BOOKED" || latestStatus === "COMPLETED") {
                if (!cancelled) {
                  setVerifying(false);
                  onSettled?.();
                }
                return;
              }
              if (latestStatus === "CANCELLED") {
                break;
              }
            }
          } catch {
            // retry during short grace check
          }
          await new Promise((resolve) => setTimeout(resolve, 3000));
        }
      }

      if (cancelled) return;
      setVerifying(false);
      alert("Waktu pembayaran QRIS telah habis. Jika saldo Anda sudah terpotong, silakan hubungi admin/kasir dengan bukti pembayaran.");
      reset();
      router.push("/");
    };

    const tick = () => {
      const serverNow = Date.now() + offsetMs;
      const diff = Math.floor((target - serverNow) / 1000);
      if (diff <= 0) {
        clearInterval(interval);
        void handleExpiry();
      } else {
        setTimeLeft(diff);
      }
    };

    const interval = setInterval(tick, 1000);
    tick();

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [disabled, state.expiresAt, state.reservationId, state.serverTimeOffsetMs, onSettled, reset, router]);

  if (disabled || !state.expiresAt) return null;

  const m = Math.floor(timeLeft / 60);
  const s = timeLeft % 60;

  return (
    <div className="flex items-center gap-2 rounded-full bg-red-50 px-3 py-1.5 text-red-600">
      <Icon name="clock" className="h-4 w-4" />
      <span className="text-[13px] font-bold tabular-nums">
        {verifying ? "Memeriksa..." : `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`}
      </span>
    </div>
  );
}
