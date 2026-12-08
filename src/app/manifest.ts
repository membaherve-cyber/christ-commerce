import type { MetadataRoute } from "next";

/** PWA manifest (French-first: start page, language and name). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CHRIST COMMERCE — Mode, perruques, bijoux et montres",
    short_name: "CHRIST COMMERCE",
    description:
      "Vêtements, chaussures, bijoux, montres, perruques et sacs. Vente en gros et au détail à Douala, livraison partout au Cameroun.",
    lang: "fr",
    dir: "ltr",
    start_url: "/fr",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    categories: ["shopping", "fashion"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
