import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ScrollRevealObserver } from "@/components/scroll-reveal-observer";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://repo-preview.vercel.app";
const description = "Preview GitHub repositories in the cloud. Explore a project workspace, review setup details, and launch isolated development previews.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "Repo Preview",
  title: { default: "Repo Preview — GitHub repository previews in the cloud", template: "%s | Repo Preview" },
  description,
  keywords: ["GitHub repository preview", "cloud development environment", "online code preview", "repository sandbox", "developer tools"],
  authors: [{ name: "Repo Preview", url: "https://github.com/Fiandriananaprime/Repo_preview" }],
  creator: "Fiandriananaprime",
  publisher: "Repo Preview",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Repo Preview",
    title: "Repo Preview — GitHub repository previews in the cloud",
    description,
    images: [{ url: "/logo.svg", width: 512, height: 512, alt: "Repo Preview logo" }],
  },
  twitter: { card: "summary", title: "Repo Preview", description, images: ["/logo.svg"] },
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }, { url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: ["/favicon.svg"],
    apple: [{ url: "/apple-icon", type: "image/png" }],
  },
  manifest: "/manifest.webmanifest",
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
  category: "technology",
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><ScrollRevealObserver />{children}</body></html>;
}
