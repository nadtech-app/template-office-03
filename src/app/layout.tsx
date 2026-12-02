import Script from "next/script";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Rog Bike", description: "Cửa hàng xe đạp & dịch vụ bảo dưỡng xưởng" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/all.min.css" /><link rel="stylesheet" href="/fa-icon-size.css" /></head>
      <body suppressHydrationWarning>
        <script src="/demo-form.js" async />{children}  <Script src="/gsap-fx.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
