import { NextRequest, NextResponse } from "next/server";
import type { ExpenseCategory } from "@/generated/prisma/client";
import { assertSameOrigin, readForm } from "@/lib/auth/request";
import { getCurrentSession, hasPermission } from "@/lib/auth/session";
import { financeRedirect } from "@/lib/finance/api";
import { EXPENSE_CATEGORIES } from "@/lib/finance/clinic-rules";
import { createClinicExpense } from "@/lib/finance/clinic-service";
import { FinanceError } from "@/lib/finance/service";
import {
  manualPaymentMethod,
  optionalFinanceText,
  positiveMoney,
  requiredFinanceText,
} from "@/lib/finance/validation";

const VALID_CATEGORIES = new Set<string>(EXPENSE_CATEGORIES.map((c) => c.key));

export async function POST(request: NextRequest): Promise<NextResponse> {
  const back = "/admin/finance/expenses";
  try {
    assertSameOrigin(request);
    const session = await getCurrentSession();
    if (!session) return financeRedirect(request, "/admin-login", "error", "Sign in is required.");
    if (!hasPermission(session.user, "system.finance.expense.manage")) {
      return financeRedirect(request, back, "error", "Expense management permission is required.");
    }

    const form = await readForm(request);
    const categoryRaw = String(form.get("category") ?? "").trim();
    if (!VALID_CATEGORIES.has(categoryRaw)) {
      return financeRedirect(request, back, "error", "Select a valid expense category.");
    }
    const title = requiredFinanceText(form.get("title"), 160, "Expense title");
    const amount = positiveMoney(form.get("amount"), "Expense amount");
    const paymentMethod = manualPaymentMethod(form.get("paymentMethod"));
    const dateRaw = String(form.get("expenseDate") ?? "").trim();
    const expenseDate = /^\d{4}-\d{2}-\d{2}$/.test(dateRaw)
      ? new Date(`${dateRaw}T00:00:00.000Z`)
      : new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);

    await createClinicExpense({
      actorId: session.user.id,
      category: categoryRaw as ExpenseCategory,
      title,
      vendor: optionalFinanceText(form.get("vendor"), 120),
      amount,
      paymentMethod,
      expenseDate,
      referenceNo: optionalFinanceText(form.get("referenceNo"), 100),
      note: optionalFinanceText(form.get("note"), 400),
    });

    return financeRedirect(request, back, "success", "Clinic expense recorded.");
  } catch (error) {
    const message =
      error instanceof FinanceError || error instanceof Error
        ? error.message
        : "Could not save expense.";
    return financeRedirect(request, back, "error", message);
  }
}
