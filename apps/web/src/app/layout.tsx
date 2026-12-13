import type { Metadata, Viewport } from "next";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://repo-preview.vercel.app";
const description = "Turn GitHub repositories into live cloud previews. Import, run, and explore projects in isolated browser-based development environments — no local setup required.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "Repo Preview",
  title: { default: "Repo Preview — Run GitHub repositories in the cloud", template: "%s | Repo Preview" },
  description,
  keywords: ["GitHub preview", "cloud development environment", "repository preview", "online code preview", "cloud sandbox", "run GitHub repository", "developer tools"],
  authors: [{ name: "Repo Preview" }],
  creator: "Repo Preview",
  publisher: "Repo Preview",
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: "/", siteName: "Repo Preview", title: "Repo Preview — Run GitHub repositories in the cloud", description, images: [{ url: "/logo.svg", width: 512, height: 512, alt: "Repo Preview logo" }] },
  twitter: { card: "summary", title: "Repo Preview — Run GitHub repositories in the cloud", description, images: ["/logo.svg"] },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }], shortcut: ["/icon.svg"], apple: [{ url: "/logo.svg" }] },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
  category: "technology",
};

export const viewport: Viewport = { themeColor: "#080d13", colorScheme: "dark", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
