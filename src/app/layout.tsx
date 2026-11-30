import type { Metadata } from "next";
import Header from "@/components/sites/rog/Header";
import Footer from "@/components/sites/rog/Footer";
import "./globals.css";

export const metadata: Metadata = { title: {default:"Rog Bikes",template:"%s | Rog Bikes"}, description: "Hệ sinh thái xe đạp thể thao và xưởng kỹ thuật chuẩn hóa phục vụ cộng đồng đạp xe chuyên nghiệp tại Việt Nam." };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Oswald:wght@500;600;700&family=Space+Mono:wght@400;700&display=swap" />
      </head>
      <body suppressHydrationWarning><Header/><main>{children}</main><Footer/></body>
    </html>
  );
}
