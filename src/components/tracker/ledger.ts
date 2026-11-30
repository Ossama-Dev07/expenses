import { supabase } from "@/lib/supabase";

export const categories = ["Food", "Transport", "Shopping", "Other"] as const;
const categoryIds = { Food: 1, Transport: 2, Shopping: 3, Housing: 4, Subscriptions: 5, Other: 6 } as const;
export type Category = keyof typeof categoryIds;
export const allCategories = Object.keys(categoryIds) as Category[];
export type Expense = { id: string; title: string; amount: number; category: Category; date: string };
export type Ledger = { expenses: Expense[]; salaries: Record<string, number>; bonuses: Record<string, number> };

function expenseRow(userId: string, expense: Expense) {
  return { user_id: userId, id: expense.id, title: expense.title, amount: expense.amount,
    category_id: categoryIds[expense.category], spent_on: expense.date };
}

export async function writeExpense(userId: string, expense: Expense, editing: boolean) {
  const row = expenseRow(userId, expense);
  const query = editing
    ? supabase.from("expenses").update(row).eq("user_id", userId).eq("id", expense.id)
    : supabase.from("expenses").insert(row);
  const { error } = await query.select("id").single();
  if (error) throw error;
}

export async function removeExpense(userId: string, id: string) {
  const { error } = await supabase.from("expenses").delete().eq("user_id", userId).eq("id", id);
  if (error) throw error;
}

type IncomeField = "salaries" | "bonuses";

export async function writeIncome(userId: string, field: IncomeField, values: Record<string, number>, importing = false) {
  const salary = field === "salaries";
  const column = salary ? "effective_month" : "month";
  const rows = Object.entries(values).map(([month, amount]) => ({ user_id: userId, [column]: month + "-01", amount }));
  if (!rows.length) return;
  const { error } = await supabase.from(salary ? "salary_history" : "monthly_bonuses")
    .upsert(rows, { onConflict: "user_id," + column, ignoreDuplicates: importing });
  if (error) throw error;
}

async function importLocalLedger(userId: string) {
  const key = "expenses.ledger." + userId;
  const marker = key + ".imported";
  let stored: string | null;
  try {
    if (localStorage.getItem(marker)) return;
    stored = localStorage.getItem(key);
  } catch { return; }
  if (!stored) return;
  const ledger: Ledger = JSON.parse(stored);

  for (let index = 0; index < ledger.expenses.length; index += 500) {
    const rows = ledger.expenses.slice(index, index + 500).map((expense) => expenseRow(userId, expense));
    const { error } = await supabase.from("expenses").upsert(rows, { onConflict: "id", ignoreDuplicates: true });
    if (error) throw error;
  }
  await writeIncome(userId, "salaries", ledger.salaries, true);
  await writeIncome(userId, "bonuses", ledger.bonuses, true);
  try { localStorage.setItem(marker, "true"); } catch { /* A repeated import skips rows already in Supabase. */ }
}

async function readPages<T>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  const size = 500;
  for (let from = 0; ; from += size) {
    const { data, error } = await query(from, from + size - 1);
    if (error) throw error;
    if (!data) throw new Error("Missing tracker data.");
    rows.push(...data);
    if (data.length < size) return rows;
  }
}

export async function loadTracker(userId: string) {
  await importLocalLedger(userId);
  const [expenses, salaries, bonuses, profile] = await Promise.all([
    readPages((from, to) => supabase.from("expenses").select("id,title,amount,category_id,spent_on")
      .eq("user_id", userId).order("created_at", { ascending: false }).order("id").range(from, to)),
    readPages((from, to) => supabase.from("salary_history").select("effective_month,amount")
      .eq("user_id", userId).order("effective_month").range(from, to)),
    readPages((from, to) => supabase.from("monthly_bonuses").select("month,amount")
      .eq("user_id", userId).order("month").range(from, to)),
    supabase.from("profiles").select("full_name").eq("user_id", userId).maybeSingle(),
  ]);
  if (profile.error) throw profile.error;
  const ledger: Ledger = {
    expenses: expenses.map((row) => ({
      id: row.id, title: row.title, amount: Number(row.amount), date: row.spent_on,
      category: allCategories.find((name) => categoryIds[name] === row.category_id) ?? "Other",
    })),
    salaries: Object.fromEntries(salaries.map((row) => [row.effective_month.slice(0, 7), Number(row.amount)])),
    bonuses: Object.fromEntries(bonuses.map((row) => [row.month.slice(0, 7), Number(row.amount)])),
  };
  return { ledger, fullName: profile.data?.full_name || "" };
}

export async function writeProfile(userId: string, fullName: string) {
  const { error } = await supabase.from("profiles").upsert({ user_id: userId, full_name: fullName }, { onConflict: "user_id" });
  if (error) throw error;
}
