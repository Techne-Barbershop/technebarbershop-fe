"use client";

import { useState, useEffect, useMemo } from "react";
import Modal from "./Modal";
import { cn } from "@/lib/utils/cn";
import { todayJakartaISO } from "@/lib/utils/format";

interface DateFilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (startDate: string, endDate: string) => void;
  initialStartDate?: string;
  initialEndDate?: string;
}

function parseISOToUTCDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUTCDateToISO(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysISO(iso: string, deltaDays: number): string {
  const d = parseISOToUTCDate(iso);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return formatUTCDateToISO(d);
}

export default function DateFilterModal({
  isOpen,
  onClose,
  onApply,
  initialStartDate = "",
  initialEndDate = "",
}: DateFilterModalProps) {
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const [dateError, setDateError] = useState<string | null>(null);

  // Sync state when modal opens
  useEffect(() => {
    if (isOpen) {
      setStartDate(initialStartDate);
      setEndDate(initialEndDate);
      setActivePreset(null);
      setDateError(null);
    }
  }, [isOpen, initialStartDate, initialEndDate]);

  const presets = useMemo(
    () => [
      {
        name: "Hari ini",
        colSpan: 2,
        getRange: (): [string, string] => {
          const today = todayJakartaISO();
          return [today, today];
        },
      },
      {
        name: "Bulan ini",
        colSpan: 1,
        getRange: (): [string, string] => {
          const today = parseISOToUTCDate(todayJakartaISO());
          const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
          const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0));
          return [formatUTCDateToISO(start), formatUTCDateToISO(end)];
        },
      },
      {
        name: "Kemarin",
        colSpan: 1,
        getRange: (): [string, string] => {
          const yesterday = addDaysISO(todayJakartaISO(), -1);
          return [yesterday, yesterday];
        },
      },
      {
        name: "7 hari sebelumnya",
        colSpan: 2,
        getRange: (): [string, string] => {
          const end = todayJakartaISO();
          const start = addDaysISO(end, -6);
          return [start, end];
        },
      },
      {
        name: "30 hari sebelumnya",
        colSpan: 2,
        getRange: (): [string, string] => {
          const end = todayJakartaISO();
          const start = addDaysISO(end, -29);
          return [start, end];
        },
      },
      {
        name: "Bulan kemarin",
        colSpan: 1,
        getRange: (): [string, string] => {
          const today = parseISOToUTCDate(todayJakartaISO());
          const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1));
          const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0));
          return [formatUTCDateToISO(start), formatUTCDateToISO(end)];
        },
      },
      {
        name: "Tahun kemarin",
        colSpan: 1,
        getRange: (): [string, string] => {
          const today = parseISOToUTCDate(todayJakartaISO());
          const prevYear = today.getUTCFullYear() - 1;
          return [`${prevYear}-01-01`, `${prevYear}-12-31`];
        },
      },
      {
        name: "Tahun ini",
        colSpan: 2,
        getRange: (): [string, string] => {
          const today = parseISOToUTCDate(todayJakartaISO());
          const year = today.getUTCFullYear();
          return [`${year}-01-01`, `${year}-12-31`];
        },
      },
    ],
    [],
  );

  const applyPreset = (presetName: string, getRange: () => [string, string]) => {
    const [start, end] = getRange();
    setStartDate(start);
    setEndDate(end);
    setActivePreset(presetName);
    setDateError(null);
  };

  const handleReset = () => {
    setStartDate("");
    setEndDate("");
    setActivePreset(null);
    setDateError(null);
    onApply("", "");
    onClose();
  };

  const handleApply = () => {
    if (startDate && endDate && startDate > endDate) {
      setDateError("Tanggal mulai tidak boleh lebih besar dari tanggal selesai.");
      return;
    }
    setDateError(null);
    onApply(startDate, endDate);
    onClose();
  };

  useEffect(() => {
    if (activePreset) {
      const preset = presets.find((p) => p.name === activePreset);
      if (preset) {
        const [pStart, pEnd] = preset.getRange();
        if (pStart !== startDate || pEnd !== endDate) {
          setActivePreset(null);
        }
      }
    }
  }, [startDate, endDate, activePreset, presets]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Date Filter">
      <div className="flex flex-col md:flex-row gap-6">
        {/* Left Side: Presets */}
        <div className="w-full md:w-1/3 shrink-0">
          <div className="grid grid-cols-2 gap-2">
            {presets.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => applyPreset(preset.name, preset.getRange)}
                className={cn(
                  "py-2.5 px-3 text-xs font-semibold rounded-lg transition-colors text-center w-full",
                  preset.colSpan === 2 ? "col-span-2" : "col-span-1",
                  activePreset === preset.name
                    ? "bg-black text-white"
                    : "bg-gray-50 text-gray-700 hover:bg-gray-200",
                )}
              >
                {preset.name}
              </button>
            ))}
          </div>
        </div>

        {/* Right Side: Custom Dates */}
        <div className="flex-1 flex flex-col justify-center">
          <div className="flex flex-col sm:flex-row gap-4 mb-4">
            <div className="flex-1 space-y-1.5">
              <label className="text-xs font-semibold text-gray-600">Mulai Tanggal</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setActivePreset(null);
                  setDateError(null);
                }}
                className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-black outline-none transition focus:border-black focus:bg-white"
              />
            </div>
            <div className="flex-1 space-y-1.5">
              <label className="text-xs font-semibold text-gray-600">Sampai Tanggal</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setActivePreset(null);
                  setDateError(null);
                }}
                className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-black outline-none transition focus:border-black focus:bg-white"
              />
            </div>
          </div>

          {dateError && (
            <p className="mb-3 text-xs font-medium text-red-500">{dateError}</p>
          )}

          <div className="mt-auto hidden md:block rounded-xl border border-gray-100 bg-gray-50/50 p-4 text-center">
            <p className="text-xs text-gray-500 mb-1">Pilih rentang tanggal khusus di atas,</p>
            <p className="text-xs text-gray-500">atau pilih jalan pintas di sebelah kiri.</p>
          </div>
        </div>
      </div>

      {/* Footer Buttons */}
      <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-200">
        <button
          onClick={handleReset}
          className="rounded-lg border border-gray-300 bg-gray-50 px-6 py-2 text-sm font-semibold text-black transition hover:bg-gray-100"
        >
          Reset
        </button>
        <button
          onClick={handleApply}
          className="rounded-lg bg-black px-8 py-2 text-sm font-semibold text-white transition hover:bg-gray-800"
        >
          Terapkan
        </button>
      </div>
    </Modal>
  );
}
