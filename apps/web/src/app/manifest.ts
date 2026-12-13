import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Repo Preview",
    short_name: "Repo Preview",
    description: "Launch and explore GitHub repositories in isolated cloud previews.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#080d13",
    theme_color: "#080d13",
    icons: [{ src: "/logo.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
