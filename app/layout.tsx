import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Calorias", icons: { icon: "/icon-192.png", apple: "/icon-192.png" } };
export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f9f9f9" }, { media: "(prefers-color-scheme: dark)", color: "#0b0b0b" }],
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
