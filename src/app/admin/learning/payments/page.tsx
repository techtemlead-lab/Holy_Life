import { redirect } from "next/navigation";

export default function LearningPaymentsRedirect() {
  redirect("/admin/learning/payments/manual");
}
