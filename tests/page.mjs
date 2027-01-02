// The page under test: this repo's index.html, another one (--file x.html) or a live url, without analytics or fonts.
import path from "node:path";
const i = process.argv.indexOf("--file"), file = path.resolve(i > 0 ? process.argv[i + 1] : new URL("../index.html", import.meta.url).pathname);
export const url = process.argv.slice(2).find((a) => a.startsWith("http")) || "http://godsgambit.test/";
export const phone = async (browser, width, height) => {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
  await ctx.route(/cloudflareinsights|posthog|fonts\./, (r) => r.abort());
  await ctx.route("http://godsgambit.test/**", (r) => new URL(r.request().url()).pathname === "/" ? r.fulfill({ path: file, contentType: "text/html" }) : r.fulfill({ status: 404 }));
  return ctx;
};
