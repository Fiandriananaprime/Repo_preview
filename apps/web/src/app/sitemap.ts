import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://repo-preview.vercel.app";
  const lastModified = new Date();
  return [
    { url: base, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/login`, lastModified, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/signup`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/help`, lastModified, changeFrequency: "monthly", priority: 0.5 },
  ];
}
