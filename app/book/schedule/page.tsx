"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import BackButton from "@/components/BackButton";
import BottomBar from "@/components/BottomBar";
import { PrimaryButton, SecondaryButton } from "@/components/Buttons";
import { Icon } from "@/components/icons";
import { useBooking } from "@/context/BookingContext";
import { api } from "@/lib/api";
import {
  formatDateID,
  getMonthMatrix,
  toISODate,
  todayISO,
  WEEKDAYS,
  MONTHS_LONG,
} from "@/lib/utils/availability";
import {
  addMinutes,
  formatDuration,
  sumDurations,
} from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export default function SchedulePage() {
  const router = useRouter();
  const { state, dispatch, reset, isHydrated } = useBooking();
  const artist = state.artist;
  const services = state.services;

  useEffect(() => {
    if (isHydrated && (services.length === 0 || !artist)) {
      router.replace("/book");
    }
  }, [isHydrated, services.length, artist, router]);

  const now = new Date();
  const today = todayISO();
  const initialDate = state.date && state.date >= today ? state.date : null;
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<string | null>(initialDate);
  const [selectedTime, setSelectedTime] = useState<string | null>(initialDate ? state.time : null);

  // IT4-03: Clear any hydrated past date if a booking session crossed midnight.
  useEffect(() => {
    if (isHydrated && selectedDate && selectedDate < todayISO()) {
      setSelectedDate(null);
      setSelectedTime(null);
    }
  }, [isHydrated, selectedDate]);

  const cells = useMemo(() => getMonthMatrix(year, month), [year, month]);

  const [availableDates, setAvailableDates] = useState<string[]>([]);

  const [slots, setSlots] = useState<{ time: string; available: boolean }[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotRefreshKey, setSlotRefreshKey] = useState(0);
  const [checking, setChecking] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");

  const totalDuration = sumDurations(services);

  useEffect(() => {
    if (!artist) return;
    api<{ data?: { available_dates?: string[] } }>("/api/availability/month", {
      query: { worker_id: artist.id, year, month: month + 1 },
    })
      .then((data) => {
        setAvailableDates(data.data?.available_dates || []);
      })
      .catch((err) => console.error(err));
  }, [artist, year, month, slotRefreshKey]);

  useEffect(() => {
    if (!artist || !selectedDate) return;
    let cancelled = false;
    setSlotsLoading(true);
    setSlots([]);
    api<{ data?: { slots?: { time: string; available: boolean }[] } }>("/api/availability/day", {
      query: {
        worker_id: artist.id,
        date: selectedDate,
        ...(totalDuration > 0 ? { duration_minutes: totalDuration } : {}),
      },
    })
      .then((data) => {
        if (!cancelled) {
          setSlots(data.data?.slots || []);
        }
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) {
          setSlots([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setSlotsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [artist, selectedDate, totalDuration, slotRefreshKey]);

  if (!artist) {
    return (
      <div className="flex flex-col items-center gap-4 pt-16 text-center">
        <p className="text-[14px] text-graphite">
          Please choose a hair artist first.
        </p>
        <PrimaryButton onClick={() => router.push("/book/artists")}>
          Select Artist
        </PrimaryButton>
      </div>
    );
  }

  if (services.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 pt-16 text-center">
        <p className="text-[14px] text-graphite">
          Please select at least one service first.
        </p>
        <PrimaryButton onClick={() => router.push("/book")}>
          Choose Services
        </PrimaryButton>
      </div>
    );
  }

  const slotsNeeded = Math.max(1, Math.ceil(totalDuration / 15));

  const changeMonth = (delta: number) => {
    const next = new Date(year, month + delta, 1);
    setYear(next.getFullYear());
    setMonth(next.getMonth());
    setSelectedDate(null);
    setSelectedTime(null);
  };

  const selectDate = (iso: string) => {
    setSelectedDate(iso);
    setSelectedTime(null);
    setCheckoutError("");
  };

  // slots are now fetched via useEffect

  const canStartAt = (index: number) => Boolean(slots[index]?.available);

  const selectedIndex = selectedTime
    ? slots.findIndex((slot) => slot.time === selectedTime)
    : -1;

  const reservationEnd =
    selectedTime != null ? addMinutes(selectedTime, totalDuration) : null;

  const canCheckout = Boolean(selectedDate && selectedTime);

  const handleCheckout = async () => {
    if (!selectedDate || !selectedTime) return;
    setChecking(true);
    setCheckoutError("");

    try {
      const data = await api<{ data?: { available?: boolean } }>("/api/reservations/check-slot", {
        method: "POST",
        body: {
          capster_id: artist.id,
          service_ids: services.map((service) => service.service_id),
          booking_date: selectedDate,
          start_time: selectedTime,
        },
      });
      if (!data.data?.available) {
        setCheckoutError("Maaf, jadwal ini baru saja diambil oleh pelanggan lain. Silakan pilih waktu lain.");
        setChecking(false);
        setSelectedTime(null);
        // Refetch slots in place without losing selected services/artist
        setSlotRefreshKey((k) => k + 1);
        return;
      }

      dispatch({
        type: "SET_DATETIME",
        payload: { date: selectedDate, time: selectedTime },
      });
      
      if (state.user && localStorage.getItem("customer_token")) {
        router.push("/book/confirm");
      } else {
        router.push("/book/details");
      }
    } catch (err) {
      console.error("Slot check error:", err);
      setCheckoutError("Terjadi kesalahan saat memeriksa ketersediaan jadwal. Silakan coba lagi.");
      setChecking(false);
    }
  };

  const handleCancel = () => {
    reset();
    router.push("/");
  };

  return (
    <div>
      <div className="flex items-center gap-4">
        <BackButton href="/book/artists" />
        <div className="min-w-0">
          <h1 className="truncate text-[20px] font-bold text-ink">
            Pick Schedule with {artist.name}
          </h1>
        </div>
      </div>

      <div className="mt-6 rounded-3xl border border-line bg-paper p-5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => changeMonth(-1)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-paper text-ink transition active:scale-95"
          >
            <Icon name="chevronLeft" className="h-4.5 w-4.5" />
          </button>
          <div className="text-[15px] font-bold text-ink">
            {MONTHS_LONG[month]} {year}
          </div>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => changeMonth(1)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-paper text-ink transition active:scale-95"
          >
            <Icon name="chevronRight" className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="flex items-center justify-center py-1 text-[11px] font-semibold text-graphite"
            >
              {day}
            </div>
          ))}
          {cells.map((cell, index) => {
            if (!cell) {
              return <div key={`empty-${index}`} />;
            }
            const iso = toISODate(cell);
            const available = availableDates.includes(iso);
            const isSelected = selectedDate === iso;
            const isPast = iso < today;
            const disabled = !available || isPast;
            return (
              <button
                key={iso}
                type="button"
                disabled={disabled}
                onClick={() => selectDate(iso)}
                className={cn(
                  "flex aspect-square items-center justify-center rounded-full text-[13px] transition active:scale-95",
                  isSelected
                    ? "bg-ink font-bold text-paper"
                    : disabled
                      ? "text-smoke outline outline-1 outline-fog"
                      : "text-ink hover:bg-mist",
                )}
              >
                {cell.getDate()}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5">
        <p className="text-[12.5px] text-graphite italic">
          Please select the booking date &amp; time.
        </p>

        {selectedDate ? (
          <div className="animate-fade-in mt-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[17px] font-bold text-ink">Choose Time</h2>
              <span className="text-[12.5px] text-graphite">
                {formatDateID(selectedDate)}
              </span>
            </div>
            <div className="mt-3 flex flex-col gap-1.5 rounded-xl border border-line p-3 text-[12.5px] text-graphite">
              {services.map((svc) => (
                <div key={svc.service_id} className="flex items-center justify-between">
                  <span>{svc.name}</span>
                  <span>{formatDuration(svc.duration_minutes)}</span>
                </div>
              ))}
              <div className="mt-1 flex items-center justify-between border-t border-line pt-2 font-bold text-ink">
                <span>Total Duration</span>
                <span>{formatDuration(totalDuration)}</span>
              </div>
            </div>

            {checkoutError && (
              <div
                role="alert"
                className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] font-medium text-red-700"
              >
                <span>{checkoutError}</span>
                <button
                  type="button"
                  onClick={() => setCheckoutError("")}
                  className="shrink-0 text-xs font-bold underline"
                >
                  Tutup
                </button>
              </div>
            )}

            {slotsLoading ? (
              <div className="mt-4 rounded-xl border border-line bg-mist/40 px-4 py-6 text-center text-[13px] text-graphite">
                Memuat slot waktu tersedia...
              </div>
            ) : slots.length === 0 ? (
              <div className="mt-4 rounded-xl border border-line bg-mist/40 px-4 py-6 text-center text-[13px] text-graphite">
                Tidak ada slot waktu tersedia di tanggal ini. Silakan pilih tanggal lain.
              </div>
            ) : (
            <>
            <div className="mt-3 grid grid-cols-3 gap-2.5">
              {slots.map((slot, index) => {
                const inBlock =
                  selectedIndex >= 0 &&
                  index >= selectedIndex &&
                  index < selectedIndex + slotsNeeded;
                const isStart = selectedTime === slot.time;
                const disabled = !slot.available || !canStartAt(index);
                return (
                  <button
                    key={slot.time}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setSelectedTime(slot.time);
                      setCheckoutError("");
                    }}
                    className={cn(
                      "relative rounded-full py-2.5 text-[13px] font-semibold transition active:scale-95",
                      inBlock
                        ? "bg-ink text-paper"
                        : disabled
                          ? "bg-fog text-smoke"
                          : "border border-line bg-paper text-ink hover:bg-mist",
                    )}
                  >
                    {slot.time}
                    {isStart ? (
                      <span className="absolute -top-1.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-ink" />
                    ) : null}
                  </button>
                );
              })}
            </div>

            {reservationEnd ? (
              <div className="mt-4 rounded-xl border border-line bg-paper p-3 text-graphite">
                <p className="text-[12.5px] leading-relaxed">
                  Your session starts at <strong className="text-ink">{selectedTime}</strong> and will finish exactly at <strong className="text-ink">{reservationEnd}</strong>.
                </p>
                <p className="mt-1 text-[11px] italic">
                  *The highlighted blocks represent the {formatDuration(totalDuration)} needed for your services.
                </p>
              </div>
            ) : (
              <p className="mt-4 text-[11.5px] text-graphite">
                Tap a start time — the full block of{" "}
                {formatDuration(totalDuration)} will be highlighted.
              </p>
            )}
            </>
            )}
          </div>
        ) : null}
      </div>

      <BottomBar>
        <SecondaryButton onClick={handleCancel}>Cancel</SecondaryButton>
        <PrimaryButton
          onClick={handleCheckout}
          disabled={!canCheckout || checking}
          className={cn(!canCheckout && "cursor-not-allowed")}
        >
          Checkout
        </PrimaryButton>
      </BottomBar>
    </div>
  );
}
