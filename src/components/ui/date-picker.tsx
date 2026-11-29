"use client";

import * as Popover from "@radix-ui/react-popover";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";

const monthNames = Array.from({ length: 12 }, (_, month) =>
  new Intl.DateTimeFormat("en", { month: "short" }).format(new Date(2000, month, 1)));

export function DatePicker({ value, onChange, label, mode = "date", placeholder }: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  mode?: "date" | "month";
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = value ? new Date(value + (mode === "month" ? "-01" : "") + "T00:00:00") : undefined;
  const [year, setYear] = useState(() => selected?.getFullYear() ?? new Date().getFullYear());
  const display = selected?.toLocaleDateString("en", mode === "month"
    ? { month: "long", year: "numeric" }
    : { month: "short", day: "numeric", year: "numeric" }) ?? (placeholder ?? "Pick a date");

  function choose(value: string) {
    onChange(value);
    setOpen(false);
  }

  return <Popover.Root open={open} onOpenChange={(next) => {
    if (next) setYear(selected?.getFullYear() ?? new Date().getFullYear());
    setOpen(next);
  }}>
    <Popover.Trigger type="button" className="tracker-date-trigger" aria-label={label + ", " + display}>
      <CalendarDays size={17} aria-hidden /><span>{display}</span><ChevronDown size={15} aria-hidden />
    </Popover.Trigger>
    <Popover.Portal>
      <Popover.Content className="tracker-date-popover" aria-label={label} sideOffset={8} collisionPadding={10}>
        {mode === "month" ? <>
          <div className="tracker-month-heading">
            <button type="button" aria-label="Previous year" onClick={() => setYear(year - 1)}><ChevronLeft size={18} /></button>
            <b>{year}</b>
            <button type="button" aria-label="Next year" onClick={() => setYear(year + 1)}><ChevronRight size={18} /></button>
          </div>
          <div className="tracker-month-grid">{monthNames.map((month, index) => {
            const key = String(year).padStart(4, "0") + "-" + String(index + 1).padStart(2, "0");
            return <button key={month} type="button" aria-pressed={value === key} onClick={() => choose(key)}>{month}</button>;
          })}</div>
        </> : <DayPicker mode="single" selected={selected} defaultMonth={selected} autoFocus onSelect={(day) => {
          if (day) choose([day.getFullYear(), String(day.getMonth() + 1).padStart(2, "0"), String(day.getDate()).padStart(2, "0")].join("-"));
        }} />}
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>;
}
