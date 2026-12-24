"use client";

import { useState } from "react";
import { parseAndClampNumericString, sanitizeNumericString } from "@/lib/utils/numberInput";

type NumberInputProps = {
  id?: string;
  value: number | string | null;
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  allowDecimal?: boolean;
  placeholder?: string;
  required?: boolean;
  className?: string;
};

// Controlled numeric input that CAN be cleared (the "0 that can't be erased" fix).
// Uses type="text" with inputMode so browsers never wipe values on punctuation or
// alter numbers on mouse-wheel scroll, and enforces min/max clamping on blur.
export default function NumberInput({
  id,
  value,
  onChange,
  min,
  max,
  allowDecimal = false,
  placeholder,
  required,
  className,
}: NumberInputProps) {
  const externalValue = value === null || value === undefined ? "" : String(value);
  const [raw, setRaw] = useState<string>(externalValue);
  const [focused, setFocused] = useState(false);

  const displayValue = focused ? raw : externalValue;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = sanitizeNumericString(e.target.value, allowDecimal);
    setRaw(next);
    onChange(parseAndClampNumericString(next, { allowDecimal, min, max }));
  };

  const handleBlur = () => {
    setFocused(false);
    if (raw === "") return;
    const clamped = parseAndClampNumericString(raw, { allowDecimal, min, max });
    if (clamped === null) {
      setRaw("");
      onChange(null);
      return;
    }
    setRaw(String(clamped));
    onChange(clamped);
  };

  return (
    <input
      id={id}
      type="text"
      inputMode={allowDecimal ? "decimal" : "numeric"}
      autoComplete="off"
      required={required}
      placeholder={placeholder}
      value={displayValue}
      onChange={handleChange}
      onBlur={handleBlur}
      onFocus={() => {
        setRaw(externalValue);
        setFocused(true);
      }}
      className={
        className ??
        "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-black outline-none transition focus:border-black"
      }
    />
  );
}
