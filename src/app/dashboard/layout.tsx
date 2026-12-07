import DashboardLayout from "@/components/Layout/DashboardLayout";
import CurrencyProvider from "@/components/providers/CurrencyProvider";

export default function Layout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <CurrencyProvider>
      <DashboardLayout>{children}</DashboardLayout>
    </CurrencyProvider>
  );
}
