import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Repo Preview — Your repositories, instantly runnable", description: "Import GitHub repositories and run them in isolated cloud workspaces." };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html>; }
