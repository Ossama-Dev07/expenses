import { Suspense } from "react";
import { ExpenseDetails } from "@/components/tracker/screens";
import { Spinner } from "@/components/ui/spinner";

export default function Page() {
  return <Suspense fallback={<Spinner aria-label="Loading expense" />}><ExpenseDetails /></Suspense>;
}
