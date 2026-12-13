import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Repo Preview — Run any GitHub repository in the cloud",
  description: "Import GitHub repositories, launch isolated cloud previews, and explore your projects instantly.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
