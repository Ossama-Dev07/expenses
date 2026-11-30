"use client";

import { CalendarDays, Gift, RefreshCw, Wallet } from "lucide-react";
import { useState, type FormEvent } from "react";

export function IncomeSetup({ kind, month, onSave }: {
  kind: "salary" | "bonus";
  month: string;
  onSave: (amount: number) => Promise<void>;
}) {
  const salary = kind === "salary";
  const title = salary ? "Set up your salary" : "This month’s bonus";
  const Icon = salary ? Wallet : Gift;
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(amount: number) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await onSave(amount);
    } catch {
      setMessage("Could not save to Supabase. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save(Number(new FormData(event.currentTarget).get("amount")));
  }

  return <main className="tracker-main tracker-setup">
    <header className="tracker-header"><h1>{title}</h1></header>
    <div className="tracker-setup-intro">
      <span className="tracker-icon" data-category={salary ? "Transport" : "Shopping"}><Icon size={44} aria-hidden /></span>
      <p>{salary ? "Enter your monthly salary to track what you have left." : "Add a bonus for this month if you received one."}</p>
    </div>
    <form className="tracker-form" onSubmit={submit}>
      <label className="tracker-card tracker-pad tracker-amount">
        {salary ? "Monthly salary" : "Bonus amount"}
        <span><input name="amount" type="number" inputMode="decimal" min={salary ? "0" : "0.01"} step="0.01" placeholder="0.00" required /> DH</span>
      </label>
      <p className="tracker-setup-note">{salary ? <><RefreshCw size={19} aria-hidden />Repeats monthly</> :
        <><CalendarDays size={19} aria-hidden />{new Date(month + "-01T00:00:00").toLocaleDateString("en", { month: "long", year: "numeric" })}</>}</p>
      <button className="tracker-button" disabled={busy}>{salary ? "Continue" : "Add bonus"}</button>
      {!salary && <button type="button" className="tracker-button tracker-outline" disabled={busy} onClick={() => save(0)}>Skip for now</button>}
      {message && <p role="alert">{message}</p>}
    </form>
  </main>;
}
