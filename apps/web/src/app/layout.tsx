import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://repo-preview.vercel.app";
const description =
  "Turn any GitHub repository into a live, shareable preview. Isolated cloud sandboxes, automatic dependency detection, zero local setup.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "Repo Preview",
  title: { default: "Repo Preview — GitHub repository previews in the cloud", template: "%s | Repo Preview" },
  description,
  keywords: [
    "GitHub repository preview",
    "cloud development environment",
    "online code preview",
    "repository sandbox",
    "developer tools",
  ],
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
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  category: "technology",
};

export const viewport: Viewport = {
  themeColor: "#05080c",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrains.variable}`}>
      <body>
        <noscript>
          <style>{`.reveal{opacity:1!important;transform:none!important}`}</style>
        </noscript>
        {children}
      </body>
    </html>
  );
}
