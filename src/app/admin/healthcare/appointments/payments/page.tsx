import { redirect } from "next/navigation";

export default function AppointmentPaymentsRedirect() {
  redirect("/admin/healthcare/appointments/payments/manual");
}
