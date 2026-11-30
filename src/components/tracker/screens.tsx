"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Bell, CalendarDays, CarFront, ChartNoAxesColumnIncreasing, ChevronLeft, ChevronRight, Ellipsis, Gift, House, LogOut, NotebookText, Plus, RefreshCw, ShoppingCart, Tag, Trash2, Wallet } from "lucide-react";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { DatePicker } from "@/components/ui/date-picker";
import { useTracker } from "./layout";
import { allCategories, categories, type Category, type Expense, type Ledger } from "./ledger";

const icons = { Food: MealIcon, Transport: CarFront, Shopping: ShoppingCart, Housing: House, Subscriptions: RefreshCw, Other: Ellipsis };

function MealIcon({ size }: { size: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M4 2a.75.75 0 0 1 .75.75V7a.75.75 0 0 0 1.5 0V2.75a.75.75 0 0 1 1.5 0V7a.75.75 0 0 0 1.5 0V2.75a.75.75 0 0 1 1.5 0v4.5a3.75 3.75 0 0 1-2.5 3.53V21a1.25 1.25 0 0 1-2.5 0V10.78a3.75 3.75 0 0 1-2.5-3.53v-4.5A.75.75 0 0 1 4 2Z" />
    <path d="M18.7 2.1c.87-.39 1.8.25 1.8 1.2V21a1.25 1.25 0 0 1-2.5 0v-7h-2.5a1 1 0 0 1-1-1v-2.5c0-3.8 1.55-7.2 4.2-8.4Z" />
  </svg>;
}
const money = (value: number) => new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(value) + " DH";
const dayKey = (date = new Date()) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
const currentMonth = () => dayKey().slice(0, 7);
const dateLabel = (date: string) => new Date(date + "T00:00:00").toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" });
const sum = (expenses: Expense[]) => expenses.reduce((total, expense) => total + expense.amount, 0);

function salaryAt(ledger: Ledger, month: string) {
  const effective = Object.keys(ledger.salaries).sort().reverse().find((date) => date <= month);
  return effective ? ledger.salaries[effective] : 0;
}

function Header({ title, back, action }: { title: string; back?: string; action?: ReactNode }) {
  const { user, fullName } = useTracker();
  const name = fullName || user.email || "Account";
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return <header className="tracker-header">
    {back ? <Link className="tracker-circle" href={back} aria-label="Go back"><ChevronLeft /></Link> :
      <Link className="tracker-avatar" href="/profile/" aria-label="Profile">{initials}</Link>}
    <h1>{title}</h1>
    {action}
  </header>;
}

function Month({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <DatePicker mode="month" label="Month" value={value} onChange={onChange} />;
}

function CategoryIcon({ category, size = 21 }: { category: Category; size?: number }) {
  const Icon = icons[category];
  return <span className="tracker-icon" data-category={category} aria-hidden="true"><Icon size={size} /></span>;
}

function ExpenseList({ expenses, showDate = true }: { expenses: Expense[]; showDate?: boolean }) {
  if (!expenses.length) return <p className="tracker-card tracker-empty">No expenses to show.</p>;
  return <ul className="tracker-card tracker-list">{expenses.map((expense) =>
    <li key={expense.id}><Link href={expenseHref(expense.id)} className="tracker-row tracker-expense-link">
      <CategoryIcon category={expense.category} />
      <div><strong>{expense.title}</strong><small>{expense.category}{showDate && <> · {dateLabel(expense.date)}</>}</small></div>
      <strong className="tracker-end">−{money(expense.amount)}</strong>
    </Link></li>)}</ul>;
}

function expenseHref(id: string, edit = false) {
  return "/expenses/details/?id=" + encodeURIComponent(id) + (edit ? "&edit=1" : "");
}

function sortedExpenses(expenses: Expense[]) {
  return [...expenses].sort((a, b) => b.date.localeCompare(a.date));
}

export function Home() {
  const { fullName, ledger } = useTracker();
  const [month, setMonth] = useState(currentMonth);
  const salary = salaryAt(ledger, month);
  const bonus = ledger.bonuses[month] ?? 0;
  const expenses = sortedExpenses(ledger.expenses.filter((expense) => expense.date.startsWith(month)));
  const spent = sum(expenses);
  const name = fullName.trim().split(/\s+/)[0];
  return <>
    <Header title={name ? "Welcome back, " + name : "Home"} />
    <section className="tracker-hero">
      <div className="tracker-split"><span>Left this month</span><Month value={month} onChange={setMonth} /></div>
      <p className="tracker-total">{money(salary + bonus - spent)}</p>
      <div className="tracker-hero-totals"><div>Income<strong>{money(salary + bonus)}</strong></div><div>Spent<strong>{money(spent)}</strong></div></div>
    </section>
    <div className="tracker-grid">
      <Link href="/income/" className="tracker-card tracker-row"><span className="tracker-icon"><Wallet size={21} /></span><div><small>Salary</small><strong>{money(salary)}</strong></div></Link>
      <Link href="/income/" className="tracker-card tracker-row"><span className="tracker-icon" data-category="Shopping"><Gift size={21} /></span><div><small>Bonus</small><strong>{money(bonus)}</strong></div></Link>
    </div>
    <div className="tracker-split"><h2>Recent expenses</h2><Link className="tracker-link" href="/expenses/">View all</Link></div>
    <ExpenseList expenses={expenses.slice(0, 4)} />
  </>;
}

export function Analytics() {
  const { ledger } = useTracker();
  const ranges = ["Week", "Month", "Year", "All"] as const;
  const [range, setRange] = useState<(typeof ranges)[number]>("Month");
  const [month, setMonth] = useState(currentMonth);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    return { date: dayKey(date), label: date.toLocaleDateString("en", { weekday: "short" }) };
  });
  const filtered = ledger.expenses.filter(({ date }) => {
    if (range === "Week") return date >= days[0].date && date <= days[6].date;
    if (range === "Month") return date.startsWith(month);
    if (range === "Year") return date.startsWith(month.slice(0, 4));
    return true;
  });
  const total = sum(filtered);
  const totals = days.map(({ date }) => sum(ledger.expenses.filter((expense) => expense.date === date)));
  const max = Math.max(1, ...totals);
  return <>
    <Header title="Analytics" />
    <div className="tracker-tabs tracker-period-tabs" role="group" aria-label="Spending period">
      <span className="tracker-period-indicator" aria-hidden="true" style={{ transform: `translateX(${ranges.indexOf(range) * 100}%)` }} />
      {ranges.map((option) =>
      <button key={option} type="button" aria-pressed={range === option} onClick={() => setRange(option)}>{option}</button>)}</div>
    <div className="tracker-split"><div><p className="tracker-muted">{range === "All" ? "Total spending" : { Week: "Weekly spending", Month: "Monthly spending", Year: "Yearly spending" }[range]}</p><p className="tracker-total">{money(total)}</p></div>
      {(range === "Month" || range === "Year") && <Month value={month} onChange={setMonth} />}</div>
    <section className="tracker-card tracker-pad">
      <h2>Last 7 days</h2>
      <ul className="tracker-chart">{days.map(({ date, label }, index) => <li key={date} aria-label={label + ", " + money(totals[index])}>
        <div className="tracker-chart-track"><span style={{ height: (totals[index] / max) * 100 + "%" }} /></div><small>{label}</small>
      </li>)}</ul>
    </section>
    <h2>Category breakdown</h2>
    <ul className="tracker-card tracker-list">{allCategories.filter((category) => categories.some((item) => item === category) || filtered.some((entry) => entry.category === category)).map((category) => {
      const amount = sum(filtered.filter((expense) => expense.category === category));
      const percent = total ? Math.round(amount / total * 100) : 0;
      return <li key={category} className="tracker-row"><CategoryIcon category={category} />
        <div className="tracker-grow"><div className="tracker-split"><strong>{category}</strong><small>{money(amount)} · {percent}%</small></div>
          <div className="tracker-meter" data-category={category}><span style={{ width: percent + "%" }} /></div>
        </div></li>;
    })}</ul>
  </>;
}

export function AddExpense() {
  return <ExpenseForm />;
}

function ExpenseForm({ expense }: { expense?: Expense }) {
  const { saveExpense } = useTracker();
  const router = useRouter();
  const [category, setCategory] = useState<Category>(expense?.category ?? "Food");
  const [date, setDate] = useState(expense?.date ?? dayKey());
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const options: readonly Category[] = expense && !categories.some((item) => item === expense.category)
    ? [...categories, expense.category] : categories;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title")).trim();
    if (!title) { setMessage("Enter an expense title."); return; }
    setBusy(true);
    try {
      const entry = { id: expense?.id ?? crypto.randomUUID(), title, amount: Number(form.get("amount")), category, date };
      await saveExpense(entry, Boolean(expense));
      router.push(expense ? expenseHref(entry.id) : "/expenses/");
    } catch { setMessage("Could not save the expense to Supabase."); }
    finally { setBusy(false); }
  }
  return <>
    <Header title={expense ? "Edit expense" : "Add expense"} back={expense ? expenseHref(expense.id) : "/"} />
    <form className="tracker-form" onSubmit={submit}>
      <label className="tracker-card tracker-pad tracker-amount">Amount<span><input name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="0.00" defaultValue={expense?.amount} required /> DH</span></label>
      <fieldset><legend>Category</legend><div className="tracker-categories">{options.map((option) =>
        <label key={option}><input className="sr-only" type="radio" name="category" checked={category === option} onChange={() => setCategory(option)} />
          <CategoryIcon category={option} /><span>{option}</span></label>)}</div></fieldset>
      <label>Title<input name="title" placeholder="e.g., Lunch" maxLength={100} defaultValue={expense?.title} required /></label>
      <div className="tracker-date-field"><span>Date</span><DatePicker label="Expense date" value={date} onChange={setDate} /></div>
      <button className="tracker-button" disabled={busy}>{expense ? "Save changes" : "Save expense"}</button>
      {message && <p role="status">{message}</p>}
    </form>
  </>;
}

export function ExpenseDetails() {
  const params = useSearchParams();
  const { ledger, deleteExpense } = useTracker();
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const confirmation = useRef<HTMLDialogElement>(null);
  const expense = ledger.expenses.find(({ id }) => id === params.get("id"));
  if (!expense) return <><Header title="Expense details" back="/expenses/" /><p className="tracker-card tracker-empty">Expense not found.</p></>;
  if (params.get("edit") === "1") return <ExpenseForm key={expense.id} expense={expense} />;

  async function confirmDelete() {
    if (!expense || busy) return;
    setBusy(true);
    try {
      await deleteExpense(expense.id);
      confirmation.current?.close();
      router.replace("/expenses/");
    } catch {
      confirmation.current?.close();
      setMessage("Could not delete the expense from Supabase.");
    } finally { setBusy(false); }
  }

  return <>
    <Header title="Expense details" back="/expenses/" />
    <section className="tracker-detail-heading">
      <CategoryIcon category={expense.category} size={34} />
      <h2>{expense.title}</h2>
      <p className="tracker-total">{money(expense.amount)}</p>
    </section>
    <dl className="tracker-card tracker-list">
      {[
        { label: "Date", value: dateLabel(expense.date), Icon: CalendarDays },
        { label: "Title", value: expense.title, Icon: NotebookText },
        { label: "Category", value: expense.category, Icon: Tag },
      ].map(({ label, value, Icon }) =>
        <div key={label} className="tracker-row tracker-split">
          <dt className="tracker-detail-label"><Icon size={19} aria-hidden />{label}</dt><dd>{value}</dd>
        </div>)}
    </dl>
    <Link className="tracker-button" href={expenseHref(expense.id, true)}>Edit expense</Link>
    <button type="button" className="tracker-button tracker-outline tracker-danger" onClick={() => confirmation.current?.showModal()}>Delete expense</button>
    <dialog ref={confirmation} className="tracker-confirm" aria-labelledby="delete-expense-title" aria-describedby="delete-expense-description">
      <div className="tracker-confirm-body">
        <span className="tracker-icon"><Trash2 size={22} aria-hidden /></span>
        <h2 id="delete-expense-title">Delete expense?</h2>
        <p id="delete-expense-description">This will permanently remove “{expense.title}” for {money(expense.amount)}.</p>
        <div className="tracker-grid">
          <button type="button" className="tracker-button tracker-outline" onClick={() => confirmation.current?.close()}>Cancel</button>
          <button type="button" className="tracker-button tracker-delete" disabled={busy} onClick={confirmDelete}>Delete expense</button>
        </div>
      </div>
    </dialog>
    {message && <p role="status">{message}</p>}
  </>;
}

export function Expenses() {
  const { ledger } = useTracker();
  const filters = ["All", ...categories] as const;
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<(typeof filters)[number]>("All");
  const [month, setMonth] = useState("");
  const expenses = sortedExpenses(ledger.expenses.filter((expense) =>
    (!month || expense.date.startsWith(month)) && (category === "All" || expense.category === category) && expense.title.toLowerCase().includes(search.trim().toLowerCase())));
  const byDate = new Map<string, Expense[]>();
  for (const expense of expenses) {
    const group = byDate.get(expense.date);
    if (group) group.push(expense);
    else byDate.set(expense.date, [expense]);
  }
  return <>
    <Header title="All expenses" back="/" />
    <input className="tracker-input" type="search" aria-label="Search expenses" placeholder="Search expenses" value={search} onChange={(event) => setSearch(event.target.value)} />
    <div className="tracker-split"><DatePicker mode="month" label="Filter by month" placeholder="All months" value={month} onChange={setMonth} />
      {month && <button type="button" className="tracker-link" onClick={() => setMonth("")}>Clear month</button>}</div>
    <div className="tracker-tabs tracker-period-tabs tracker-filters" role="group" aria-label="Filter by category">
      <span className="tracker-period-indicator" aria-hidden="true" style={{ transform: `translateX(${filters.indexOf(category) * 100}%)` }} />
      {filters.map((option) =>
      <button key={option} type="button" aria-pressed={category === option} onClick={() => setCategory(option)}>{option}</button>)}</div>
    {byDate.size === 0 ? <ExpenseList expenses={expenses} /> :
      [...byDate].map(([date, entries]) => <section key={date} className="tracker-date-group">
        <h2><time dateTime={date}>{dateLabel(date)}</time></h2>
        <ExpenseList expenses={entries} showDate={false} />
      </section>)}
  </>;
}

export function Income() {
  const { ledger, saveIncome } = useTracker();
  const [month, setMonth] = useState(currentMonth);
  const [editing, setEditing] = useState<"salaries" | "bonuses" | null>(null);
  const [editMonth, setEditMonth] = useState(currentMonth);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const salary = salaryAt(ledger, month);
  const bonus = ledger.bonuses[month] ?? 0;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || busy) return;
    const form = new FormData(event.currentTarget);
    const date = editMonth;
    const amount = Number(form.get("amount"));
    setBusy(true);
    try {
      await saveIncome(editing, date, amount);
      setMonth(date);
      setEditing(null);
      setMessage("Income saved.");
    } catch { setMessage("Could not save income to Supabase."); }
    finally { setBusy(false); }
  }
  return <>
    <Header title="Income" action={<Link className="tracker-circle tracker-end" href="/analytics/" aria-label="Analytics"><ChartNoAxesColumnIncreasing size={21} aria-hidden /></Link>} />
    <div className="tracker-split"><h2>Monthly income</h2><Month value={month} onChange={setMonth} /></div>
    <section className="tracker-income">
      <div><Wallet size={22} /> Salary <strong>{money(salary)}</strong></div>
      <div><Gift size={22} /> Bonus <strong>{money(bonus)}</strong></div>
      <div>Total income<strong className="tracker-total">{money(salary + bonus)}</strong></div>
    </section>
    <div className="tracker-income-rows">
      <button type="button" className="tracker-card tracker-row tracker-row-button" onClick={() => { setEditing("salaries"); setEditMonth(month); setMessage(""); }}>
        <span className="tracker-icon" data-category="Transport"><Wallet size={21} aria-hidden /></span>
        <span><strong>Salary</strong><small><RefreshCw size={14} aria-hidden />Recurs monthly</small></span>
        <strong className="tracker-end tracker-income-amount">{money(salary)}</strong>
      </button>
      <button type="button" className="tracker-card tracker-row tracker-row-button" onClick={() => { setEditing("bonuses"); setEditMonth(month); setMessage(""); }}>
        <span className="tracker-icon" data-category="Shopping"><Gift size={21} aria-hidden /></span>
        <span><strong>Bonus</strong><small><CalendarDays size={14} aria-hidden />This month only</small></span>
        <strong className="tracker-end tracker-income-amount">{money(bonus)}</strong>
      </button>
    </div>
    {!bonus && !editing && <button type="button" className="tracker-button tracker-outline tracker-add-bonus" onClick={() => { setEditing("bonuses"); setEditMonth(month); setMessage(""); }}><Plus size={20} aria-hidden />Add bonus</button>}
    {editing && <form className="tracker-form tracker-card tracker-pad" key={editing} onSubmit={submit}>
      <h2>{editing === "salaries" ? "Edit salary" : "Monthly bonus"}</h2>
      <label>Amount (DH)<input name="amount" type="number" min="0" step="0.01" defaultValue={editing === "salaries" ? salary : bonus} required /></label>
      <div className="tracker-date-field"><span>{editing === "salaries" ? "Effective from" : "Month"}</span><DatePicker mode="month" label={editing === "salaries" ? "Effective from" : "Bonus month"} value={editMonth} onChange={setEditMonth} /></div>
      <div className="tracker-grid"><button type="button" className="tracker-button tracker-outline" disabled={busy} onClick={() => setEditing(null)}>Cancel</button><button className="tracker-button" disabled={busy}>Save</button></div>
    </form>}
    {message && <p role="status">{message}</p>}
  </>;
}

export function Profile() {
  const { user, fullName, saveProfile } = useTracker();
  const name = fullName || user.email || "Account";
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  async function updateName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fullName = String(new FormData(event.currentTarget).get("name")).trim();
    if (!fullName) { setMessage("Enter your full name."); return; }
    setBusy(true);
    try {
      await saveProfile(fullName);
      setEditing(false);
      setMessage("Profile saved.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save your profile."); }
    finally { setBusy(false); }
  }
  return <>
    <Header title="Profile" />
    <section className="tracker-hero tracker-profile">
      <div className="tracker-profile-avatar">{name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</div>
      <h2>{name}</h2>{user.email && user.email !== name && <p>{user.email}</p>}
    </section>
    <div className="tracker-card tracker-list">
      <button type="button" className="tracker-row tracker-row-button" onClick={() => { setEditing(!editing); setMessage(""); }} aria-expanded={editing}>
        <span className="tracker-icon"><Wallet size={20} /></span><strong>Edit profile</strong><ChevronRight size={18} className="tracker-end" />
      </button>
      <Link className="tracker-row" href="/forgot-password/"><span className="tracker-icon"><Bell size={20} /></span><strong>Reset password</strong><ChevronRight size={18} className="tracker-end" /></Link>
    </div>
    {editing && <form className="tracker-form tracker-card tracker-pad" onSubmit={updateName}>
      <label>Full name<input name="name" defaultValue={fullName} autoComplete="name" required /></label>
      <button className="tracker-button" disabled={busy}>Save changes</button>
    </form>}
    <button type="button" className="tracker-card tracker-row tracker-row-button tracker-danger" disabled={busy} onClick={async () => {
      setBusy(true);
      try {
        const { error } = await supabase.auth.signOut({ scope: "local" });
        if (error) throw error;
      } catch (error) { setMessage(error instanceof Error ? error.message : "Could not sign out."); }
      finally { setBusy(false); }
    }}><span className="tracker-icon"><LogOut size={20} /></span><strong>Sign out</strong></button>
    {message && <p role="status">{message}</p>}
  </>;
}
