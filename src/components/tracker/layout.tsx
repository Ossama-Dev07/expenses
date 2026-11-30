"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChartNoAxesColumnIncreasing, CircleUserRound, Coins, House, Plus } from "lucide-react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { Spinner } from "@/components/ui/spinner";
import { supabase } from "@/lib/supabase";
import { IncomeSetup } from "./income-setup";
import { loadTracker, removeExpense, writeExpense, writeIncome, writeProfile, type Expense, type Ledger } from "./ledger";
import "./tracker.css";

type Tracker = {
  user: User;
  fullName: string;
  ledger: Ledger;
  saveExpense: (expense: Expense, editing: boolean) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  saveIncome: (field: "salaries" | "bonuses", month: string, amount: number) => Promise<void>;
  saveProfile: (name: string) => Promise<void>;
};
const Context = createContext<Tracker | null>(null);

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
  const [loaded, setLoaded] = useState<({ userId: string } & Awaited<ReturnType<typeof loadTracker>>) | null>(null);
  const [failedUser, setFailedUser] = useState("");
  const [retry, setRetry] = useState(0);
  const [month, setMonth] = useState(currentMonth);
  const userId = user?.id ?? "";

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
    if (!userId) return;
    let cancelled = false;
    loadTracker(userId).then(
      (result) => { if (!cancelled) setLoaded({ userId, ...result }); },
      () => { if (!cancelled) setFailedUser(userId); },
    );
    return () => { cancelled = true; };
  }, [userId, retry]);

  if (userId && failedUser === userId) {
    return <main className="tracker"><div className="tracker-main">
      <p role="alert">Could not load your tracker from Supabase.</p>
      <button type="button" className="tracker-button" onClick={() => { setFailedUser(""); setRetry((value) => value + 1); }}>Try again</button>
    </div></main>;
  }
  if (!user || loaded?.userId !== userId) {
    return <main className="grid min-h-dvh place-items-center"><Spinner className="size-8 text-primary" aria-label="Loading account" /></main>;
  }

  function updateLedger(update: (ledger: Ledger) => Ledger) {
    setLoaded((current) => current?.userId === userId ? { ...current, ledger: update(current.ledger) } : current);
  }

  const ledger = loaded.ledger;
  const setup = Object.keys(ledger.salaries).length === 0 ? "salary" :
    Object.hasOwn(ledger.bonuses, month) ? null : "bonus";
  if (setup) {
    return <div className="tracker"><IncomeSetup key={setup + month} kind={setup} month={month} onSave={async (amount) => {
      const field = setup === "salary" ? "salaries" : "bonuses";
      await writeIncome(userId, field, { [month]: amount }, true);
      const result = await loadTracker(userId);
      setLoaded((current) => current?.userId === userId ? { userId, ...result } : current);
    }} /></div>;
  }

  return (
    <Context.Provider value={{
      user, ledger, fullName: loaded.fullName || String(user.user_metadata.full_name || ""),
      saveExpense: async (expense, editing) => {
        await writeExpense(userId, expense, editing);
        updateLedger((current) => ({ ...current, expenses: editing
          ? current.expenses.map((entry) => entry.id === expense.id ? expense : entry)
          : [expense, ...current.expenses] }));
      },
      deleteExpense: async (id) => {
        await removeExpense(userId, id);
        updateLedger((current) => ({ ...current, expenses: current.expenses.filter((entry) => entry.id !== id) }));
      },
      saveIncome: async (field, date, amount) => {
        await writeIncome(userId, field, { [date]: amount });
        updateLedger((current) => ({ ...current, [field]: { ...current[field], [date]: amount } }));
      },
      saveProfile: async (fullName) => {
        await writeProfile(userId, fullName);
        setLoaded((current) => current?.userId === userId ? { ...current, fullName } : current);
      },
    }}>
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
