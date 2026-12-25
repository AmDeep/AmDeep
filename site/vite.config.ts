import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";

const siteConfig = JSON.parse(
  readFileSync(new URL("./site-config.json", import.meta.url), "utf8"),
) as { siteUrl: string };

function normalizeSiteUrl(rawUrl: string) {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "https:") {
    throw new Error("PORTFOLIO_SITE_URL must use HTTPS.");
  }
  parsed.pathname = `${parsed.pathname.replace(/\/+$/, "")}/`;
  parsed.search = "";
  parsed.hash = "";
  return parsed.toString();
}

const siteUrl = normalizeSiteUrl(process.env.PORTFOLIO_SITE_URL ?? siteConfig.siteUrl);
const basePath = new URL(siteUrl).pathname;

export default defineConfig({
  base: basePath,
  define: {
    __PORTFOLIO_SITE_URL__: JSON.stringify(siteUrl),
  },
  plugins: [
    react(),
    {
      name: "portfolio-site-metadata",
      transformIndexHtml(html) {
        return html
          .replaceAll("__PORTFOLIO_SITE_URL__", siteUrl)
          .replaceAll("__PORTFOLIO_OG_IMAGE__", new URL("og-card.png", siteUrl).toString());
      },
    },
  ],
  build: {
    sourcemap: false,
    cssMinify: true,
  },
  test: {
    environment: "jsdom",
    testTimeout: 15_000,
    setupFiles: "./src/test/setup.ts",
    restoreMocks: true,
    include: ["src/**/*.{test,spec}.{js,ts,jsx,tsx}"],
  },
});
