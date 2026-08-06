import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppShell } from "@/components/layout/app-shell";
import { HomologacaoBadge } from "@/components/layout/homologacao-badge";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Discovery Organizacional | Foursys",
  description:
    "Sistema de mapeamento e gestão de processos organizacionais — Foursys",
  icons: {
    icon: [{ url: "/brand/foursys-mark.png", type: "image/png" }],
    apple: [{ url: "/brand/foursys-mark.png", type: "image/png" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <body className="h-full">
        <HomologacaoBadge />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
