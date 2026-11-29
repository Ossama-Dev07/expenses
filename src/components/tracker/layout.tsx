"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChartNoAxesColumnIncreasing, CircleUserRound, Coins, House, Plus } from "lucide-react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { Spinner } from "@/components/ui/spinner";
import { supabase } from "@/lib/supabase";
import { IncomeSetup } from "./income-setup";
import "./tracker.css";

export const categories = ["Food", "Transport", "Shopping", "Other"] as const;
export type Category = (typeof categories)[number];
export type Expense = { id: string; title: string; amount: number; category: Category; date: string };
export type Ledger = { expenses: Expense[]; salaries: Record<string, number>; bonuses: Record<string, number> };
const emptyLedger: Ledger = { expenses: [], salaries: {}, bonuses: {} };
const Context = createContext<{ user: User; ledger: Ledger; save: (ledger: Ledger) => void } | null>(null);

function currentMonth() {
  const now = new Date();
  return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
}

export function useTracker() {
  const tracker = useContext(Context);
  if (!tracker) throw new Error("Tracker layout is required.");
  return tracker;
}

const tabs = [
  { href: "/", label: "Home", icon: House },
  { href: "/analytics/", label: "Analytics", icon: ChartNoAxesColumnIncreasing },
  { href: "/expenses/new/", label: "Add expense", icon: Plus },
  { href: "/income/", label: "Income", icon: Coins },
  { href: "/profile/", label: "Profile", icon: CircleUserRound },
] as const;

export function TrackerLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname().replace(/\/$/, "") || "/";
  const [user, setUser] = useState<User | null>(null);
  const [loaded, setLoaded] = useState<{ key: string; ledger: Ledger } | null>(null);
  const [month, setMonth] = useState(currentMonth);
  const key = user ? "expenses.ledger." + user.id : "";

  useEffect(() => {
    const refresh = () => setMonth(currentMonth());
    const interval = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        setUser(null);
        router.replace("/new-password/");
        return;
      }
      setUser(session?.user ?? null);
      if (!session) router.replace("/login/");
    });
    return () => data.subscription.unsubscribe();
  }, [router]);

  useEffect(() => {
    if (!key) return;
    let ledger = emptyLedger;
    try {
      const stored = localStorage.getItem(key);
      if (stored) ledger = JSON.parse(stored);
    } catch {
      // The tracker can still show its empty state when storage is unavailable.
    }
    setLoaded({ key, ledger });
  }, [key]);

  if (!user || loaded?.key !== key) {
    return <main className="grid min-h-dvh place-items-center"><Spinner className="size-8 text-primary" aria-label="Loading account" /></main>;
  }

  function save(ledger: Ledger) {
    localStorage.setItem(key, JSON.stringify(ledger));
    setLoaded({ key, ledger });
  }

  const ledger = loaded.ledger;
  const setup = Object.keys(ledger.salaries).length === 0 ? "salary" :
    Object.hasOwn(ledger.bonuses, month) ? null : "bonus";
  if (setup) {
    return <div className="tracker"><IncomeSetup key={setup + month} kind={setup} month={month} onSave={(amount) => {
      const field = setup === "salary" ? "salaries" : "bonuses";
      save({ ...ledger, [field]: { ...ledger[field], [month]: amount } });
    }} /></div>;
  }

  return (
    <Context.Provider value={{ user, ledger: loaded.ledger, save }}>
      <div className="tracker">
        <main className="tracker-main">{children}</main>
        <nav className="tracker-nav" aria-label="Main navigation">
          {tabs.map(({ href, label, icon: Icon }) => {
            const active = path === (href.replace(/\/$/, "") || "/");
            const add = label === "Add expense";
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined} className={add ? "tracker-add" : undefined}>
                <Icon aria-hidden size={add ? 30 : 21} />
                <span className={add ? "sr-only" : undefined}>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </Context.Provider>
  );
}
