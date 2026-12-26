import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Umamusume Club Fan Tracker",
  description: "Pelacak progress fans anggota club Umamusume (3 bulan terakhir)",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-[#0a0a0a] antialiased">{children}</body>
    </html>
  );
}
