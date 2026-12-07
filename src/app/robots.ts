import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

const PRIVATE = ["cart", "checkout", "order", "returns", "wishlist", "search"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", ...PRIVATE.flatMap((path) => [`/fr/${path}`, `/en/${path}`])] }],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
