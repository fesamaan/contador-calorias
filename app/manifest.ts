import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  const icons = [
    { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" as const },
  ];
  return {
    name: "Contador de calorias", short_name: "Calorias", lang: "pt-BR", start_url: "/", display: "standalone",
    background_color: "#e6eaef", theme_color: "#e6eaef", icons,
    shortcuts: [{ name: "Falar registro", short_name: "Falar", url: "/?falar=1", icons: [icons[0]] }],
  };
}
