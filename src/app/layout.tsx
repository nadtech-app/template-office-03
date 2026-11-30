import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Rog Bike", description: "Cửa hàng xe đạp & dịch vụ bảo dưỡng xưởng" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <script src="/demo-form.js" async />{children}</body>
    </html>
  );
}
