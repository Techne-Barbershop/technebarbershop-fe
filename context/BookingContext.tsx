"use client";

import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { Dispatch, ReactNode } from "react";
import { usePathname } from "next/navigation";
import { API_URL } from "@/lib/api";
import type {
  Artist,
  BookingState,
  PaymentMethod,
  UserDetails,
} from "@/lib/types";
import type { Service } from "@/lib/types/admin";

type Action =
  | { type: "SET_SERVICES"; payload: Service[] }
  | { type: "SET_ARTIST"; payload: Artist }
  | { type: "SET_DATETIME"; payload: { date: string; time: string } }
  | { type: "SET_USER"; payload: UserDetails | null }
  | { type: "SET_PAYMENT"; payload: PaymentMethod }
  | { type: "SET_RESERVATION"; payload: { id: string; expiresAt: string; serverTimeOffsetMs?: number } }
  | { type: "CLEAR_RESERVATION" }
  | { type: "MARK_CONFIRMED" }
  | { type: "HYDRATE"; payload: BookingState }
  | { type: "RESET" };

const initialState: BookingState = {
  services: [],
  artist: null,
  date: null,
  time: null,
  user: null,
  paymentMethod: null,
  reservationId: null,
  expiresAt: null,
  serverTimeOffsetMs: 0,
  bookingConfirmed: false,
};

function reducer(state: BookingState, action: Action): BookingState {
  switch (action.type) {
    case "SET_SERVICES":
      return { ...state, services: action.payload };
    case "SET_ARTIST":
      return { ...state, artist: action.payload };
    case "SET_DATETIME":
      return { ...state, date: action.payload.date, time: action.payload.time };
    case "SET_USER":
      return { ...state, user: action.payload };
    case "SET_PAYMENT":
      return { ...state, paymentMethod: action.payload };
    case "SET_RESERVATION":
      return {
        ...state,
        reservationId: action.payload.id,
        expiresAt: action.payload.expiresAt,
        serverTimeOffsetMs: action.payload.serverTimeOffsetMs ?? 0,
        bookingConfirmed: false,
      };
    case "CLEAR_RESERVATION":
      return {
        ...state,
        reservationId: null,
        expiresAt: null,
        serverTimeOffsetMs: 0,
      };
    case "MARK_CONFIRMED":
      return {
        ...state,
        reservationId: null,
        expiresAt: null,
        serverTimeOffsetMs: 0,
        bookingConfirmed: true,
      };
    case "HYDRATE":
      return action.payload;
    case "RESET":
      return initialState;
    default:
      return state;
  }
}

interface BookingContextValue {
  state: BookingState;
  dispatch: Dispatch<Action>;
  reset: () => void;
  isHydrated: boolean;
}

const BookingContext = createContext<BookingContextValue | null>(null);

function bestEffortCancelPendingReservation(reservationId: string | null | undefined) {
  if (!reservationId) return;
  const token = localStorage.getItem("customer_token");
  if (!token) return;
  void fetch(
    `${API_URL}/api/reservations/${encodeURIComponent(reservationId)}/cancel`,
    {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
      keepalive: true,
    },
  ).catch(() => {});
}

export function BookingProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [state, dispatch] = useReducer(reducer, initialState);
  const [isHydrated, setIsHydrated] = useState(false);
  const latestReservationIdRef = useRef<string | null>(null);

  useEffect(() => {
    latestReservationIdRef.current = state.reservationId;
  }, [state.reservationId]);

  useEffect(() => {
    const isBookingPage = window.location.pathname.startsWith("/book");

    if (isBookingPage) {
      const savedState = localStorage.getItem("booking_state");
      if (savedState) {
        try {
          const parsed = JSON.parse(savedState);
          if (parsed && typeof parsed === "object") {
            dispatch({ type: "HYDRATE", payload: { ...initialState, ...parsed } });
          }
        } catch {
          localStorage.removeItem("booking_state");
        }
      }
    } else {
      // IT2-01: Also cancel any leftover unpaid PENDING_PAYMENT reservation when
      // returning to a non-/book page via full-page load / new tab.
      const savedState = localStorage.getItem("booking_state");
      if (savedState) {
        try {
          const parsed = JSON.parse(savedState);
          if (
            parsed &&
            typeof parsed === "object" &&
            typeof parsed.reservationId === "string" &&
            parsed.reservationId
          ) {
            bestEffortCancelPendingReservation(parsed.reservationId);
          }
        } catch {
          // ignore malformed stored state
        }
      }
      localStorage.removeItem("booking_state");
    }
    setIsHydrated(true);
  }, []);

  // BUG-05 & IT2-01: Reset booking state on client-side SPA navigation out of /book
  // (e.g. clicking <Link href="/"> in Header). If an unpaid PENDING_PAYMENT reservation
  // is still open, best-effort cancel it first so the customer does not hit the 1-QRIS quota lockout.
  useEffect(() => {
    if (!isHydrated || !pathname) return;
    if (!pathname.startsWith("/book")) {
      const pendingReservationId = latestReservationIdRef.current;
      latestReservationIdRef.current = null;
      bestEffortCancelPendingReservation(pendingReservationId);
      localStorage.removeItem("booking_state");
      dispatch({ type: "RESET" });
    }
  }, [pathname, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    if (pathname?.startsWith("/book")) {
      localStorage.setItem("booking_state", JSON.stringify(state));
    }
  }, [state, isHydrated, pathname]);

  const value = useMemo(
    () => ({
      state,
      dispatch,
      isHydrated,
      reset: () => {
        localStorage.removeItem("booking_state");
        dispatch({ type: "RESET" });
      },
    }),
    [state, isHydrated],
  );

  return (
    <BookingContext.Provider value={value}>{children}</BookingContext.Provider>
  );
}

export function useBooking(): BookingContextValue {
  const context = useContext(BookingContext);
  if (!context) {
    throw new Error("useBooking must be used within BookingProvider");
  }
  return context;
}
