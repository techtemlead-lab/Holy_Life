import { redirect } from "next/navigation";

export default function CommercePaymentsRedirect() {
  redirect("/admin/commerce/payments/manual");
}
