import { redirect } from "next/navigation";

// Consolidated into /dashboard/reports (report generator + tax estimate).
export default function ReportPage() {
  redirect("/dashboard/reports");
}
