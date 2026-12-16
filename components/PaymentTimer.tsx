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

  useEffect(() => {
    if (disabled || !state.expiresAt) return;

    const target = new Date(state.expiresAt).getTime();
    const offsetMs = state.serverTimeOffsetMs ?? 0;

    let expiredHandled = false;
    let cancelled = false;

    const handleExpiry = async () => {
      if (expiredHandled) return;
      expiredHandled = true;
      setTimeLeft(0);

      if (state.reservationId) {
        const token = localStorage.getItem("customer_token");
        const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

        try {
          const cancelRes = await fetch(`${API_URL}/api/reservations/${state.reservationId}/cancel`, {
            method: "PATCH",
            headers,
          });

          if (!cancelRes.ok) {
            // Check whether payment actually settled right before expiry
            const statusRes = await fetch(`${API_URL}/api/reservations/${state.reservationId}`, { headers });
            if (statusRes.ok) {
              const statusJson = await statusRes.json();
              const latestStatus = statusJson?.data?.status;
              if (latestStatus === "BOOKED" || latestStatus === "COMPLETED") {
                if (!cancelled) onSettled?.();
                return;
              }
            }
          }
        } catch {
          // Proceed with expiry redirect if network fails
        }
      }

      if (cancelled) return;
      alert("Waktu pembayaran telah habis (maksimal 3 menit). Reservasi dan QRIS Anda otomatis dibatalkan.");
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
        {m.toString().padStart(2, "0")}:{s.toString().padStart(2, "0")}
      </span>
    </div>
  );
}
