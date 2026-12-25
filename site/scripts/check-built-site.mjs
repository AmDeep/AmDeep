import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dist = path.join(root, "dist");
const html = await readFile(path.join(dist, "index.html"), "utf8");
const siteConfig = JSON.parse(await readFile(path.join(root, "site-config.json"), "utf8"));
const profileData = JSON.parse(
  await readFile(path.join(root, "src", "data", "profile.json"), "utf8"),
);
const siteUrl = siteConfig.siteUrl.endsWith("/") ? siteConfig.siteUrl : `${siteConfig.siteUrl}/`;
const sitemap = await readFile(path.join(dist, "sitemap.xml"), "utf8");
const robots = await readFile(path.join(dist, "robots.txt"), "utf8");
const llms = await readFile(path.join(dist, "llms.txt"), "utf8");
const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1] ?? "";
const localStylesheet = [...html.matchAll(/<link\b[^>]*href="([^"]+)"[^>]*>/g)]
  .map((match) => match[1])
  .find((href) => {
    const asset = new URL(href, siteUrl);
    return asset.origin === new URL(siteUrl).origin && asset.pathname.startsWith(new URL("assets/", siteUrl).pathname) && asset.pathname.endsWith(".css");
  });
const homeDescription = html.match(/<meta\s+name="description"\s+content="([^"]+)"/s)?.[1] ?? "";
const homeTitle = html.match(/<title>([^<]+)<\/title>/)?.[1] ?? "";
const homeH1Count = [...html.matchAll(/<h1\b/g)].length;
const homeJsonLd = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
let homeSchema = null;
try {
  homeSchema = homeJsonLd ? JSON.parse(homeJsonLd) : null;
} catch {
  homeSchema = null;
}
const homeGraph = homeSchema?.["@graph"] ?? [];
const projectTitles = new Set();
const checks = [
  ["server-rendered hero", /<h1[^>]*id="hero-title"/.test(html)],
  ["server-rendered project case studies", html.includes("Agent Systems Labs") && html.includes("RAG Systems Labs")],
  ["server-rendered career and research timeline", html.includes("A track record you can follow.") && html.includes("Neural Engineering Lead")],
  ["publisher-linked publication records", html.includes("10.3390/data11070163") && html.includes("10.1088/1742-6596/1276/1/012004")],
  ["canonical URL uses the configured portfolio domain", canonical === siteUrl],
  ["home title and description are present and concise", homeTitle.length >= 35 && homeTitle.length <= 65 && homeDescription.length >= 120 && homeDescription.length <= 160],
  ["home page has one H1", homeH1Count === 1],
  ["Open Graph and X card metadata", html.includes('property="og:locale" content="en_CA"') && html.includes('name="twitter:card" content="summary_large_image"')],
  ["Open Graph image is configured", html.includes(new URL("og-card.png", siteUrl).toString())],
  ["LinkedIn contact URL", html.includes("https://www.linkedin.com/in/a-s-70a471a3/")],
  ["direct email contact is server-rendered", html.includes("mailto:amardeeps5201@gmail.com")],
  ["direct résumé link is server-rendered", html.includes(new URL("resume.pdf", siteUrl).toString())],
  ["repository universe is server-rendered", html.includes("Repository universe") && html.includes("Category, maturity, language, and documented methods") && html.includes("Project maturity")],
  ["engineering walkthrough navigation is server-rendered", html.includes("Explore the system, not just the headline.") && html.includes("RAG systems") && html.includes("EEG signal") && html.includes("Robotics")],
  ["FAQ content is server-rendered", html.includes("What kinds of systems does Amardeep build?") && html.includes("How can I review the portfolio projects?") && html.includes("What opportunities is Amardeep open to?")],
  ["font loading is non-blocking", html.includes('rel="preconnect" href="https://fonts.googleapis.com"') && /media="print"[\s\S]{0,80}onload=/.test(html)],
];

checks.push([
  "valid Person, WebSite, ProfilePage, and FAQ structured data",
  homeGraph.some((item) => item["@type"] === "Person" && item.sameAs?.includes("https://www.linkedin.com/in/a-s-70a471a3/") && item.email === "amardeeps5201@gmail.com") &&
    homeGraph.some((item) => item["@type"] === "WebSite" && item.url === siteUrl) &&
    homeGraph.some((item) => item["@type"] === "ProfilePage" && item.mainEntity) &&
    homeGraph.some((item) => item["@type"] === "FAQPage" && item.mainEntity?.length === 5),
]);

const capabilitiesUrl = new URL("capabilities/", siteUrl).toString();
const expectedUrls = new Set([siteUrl, capabilitiesUrl]);
let projectPagesValid = profileData.projects.length > 0;
for (const project of profileData.projects) {
  const pageUrl = new URL(`projects/${encodeURIComponent(project.id)}/`, siteUrl).toString();
  expectedUrls.add(pageUrl);
  try {
    const pagePath = path.join(dist, "projects", project.id, "index.html");
    const page = await readFile(pagePath, "utf8");
    const title = page.match(/<title>([^<]+)<\/title>/)?.[1] ?? "";
    const description = page.match(/<meta name="description" content="([^"]+)"/)?.[1] ?? "";
    const pageCanonical = page.match(/<link rel="canonical" href="([^"]+)"/)?.[1] ?? "";
    const pageStylesheet = [...page.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)]
      .map((match) => match[1])
      .find((href) => href === localStylesheet);
    const pageH1Count = [...page.matchAll(/<h1\b/g)].length;
    const schemaText = page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
    const schema = schemaText ? JSON.parse(schemaText) : null;
    const graph = schema?.["@graph"] ?? [];
    projectTitles.add(title);
    projectPagesValid =
      projectPagesValid &&
      title.length <= 60 &&
      description.length > 0 &&
      description.length <= 160 &&
      pageCanonical === pageUrl &&
      pageStylesheet === localStylesheet &&
      pageH1Count === 1 &&
      page.includes("Scope and limitations") &&
      page.includes("Engineering decisions and trade-offs") &&
      page.includes(project.maturity) &&
      page.includes(project.url) &&
      graph.some((item) => item["@type"] === "SoftwareSourceCode" && item.codeRepository === project.url) &&
      graph.some((item) => item["@type"] === "BreadcrumbList");
  } catch {
    projectPagesValid = false;
  }
}
checks.push(["unique static project pages have metadata, schema, evidence, stylesheet, and limits", projectPagesValid && Boolean(localStylesheet) && projectTitles.size === profileData.projects.length]);

let capabilitiesPageValid = false;
try {
  const page = await readFile(path.join(dist, "capabilities", "index.html"), "utf8");
  const title = page.match(/<title>([^<]+)<\/title>/)?.[1] ?? "";
  const description = page.match(/<meta\s+name="description"\s+content="([^"]+)"/s)?.[1] ?? "";
  const pageCanonical = page.match(/<link rel="canonical" href="([^"]+)"/)?.[1] ?? "";
  const stylesheet = [...page.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)]
    .map((match) => match[1])
    .some((href) => href === localStylesheet);
  const h1Count = [...page.matchAll(/<h1\b/g)].length;
  const schemaText = page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  const schema = schemaText ? JSON.parse(schemaText) : null;
  const graph = schema?.["@graph"] ?? [];
  capabilitiesPageValid =
    title === "Capabilities — Amardeep Singh | Engineering Portfolio" &&
    description.length >= 100 &&
    description.length <= 160 &&
    pageCanonical === capabilitiesUrl &&
    stylesheet &&
    h1Count === 1 &&
    page.includes("A capability is only as useful as its evidence.") &&
    page.includes("Scope note") &&
    profileData.projects.every((project) => page.includes(project.name.replaceAll("&", "&amp;"))) &&
    graph.some((item) => item["@type"] === "CollectionPage" && item.url === capabilitiesUrl) &&
    graph.some((item) => item["@type"] === "BreadcrumbList");
} catch {
  capabilitiesPageValid = false;
}
checks.push([
  "static capabilities page has unique metadata, local styles, evidence, and schema",
  capabilitiesPageValid,
]);

checks.push([
  "sitemap includes homepage, capabilities, and every project page",
  [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]).length === expectedUrls.size &&
    [...expectedUrls].every((url) => sitemap.includes(url)),
]);
checks.push(["robots.txt allows crawling and references the sitemap", robots.startsWith("User-agent: *\nAllow: /\n") && robots.includes(new URL("sitemap.xml", siteUrl).toString())]);
checks.push(["llms.txt links to every project and résumé", [...expectedUrls].every((url) => url === siteUrl || llms.includes(url)) && llms.includes(new URL("resume.pdf", siteUrl).toString())]);

for (const file of ["robots.txt", "sitemap.xml", "llms.txt", "og-card.png", "resume.pdf"]) {
  try {
    const result = await stat(path.join(dist, file));
    checks.push([`public asset ${file}`, result.size > 0]);
  } catch {
    checks.push([`public asset ${file}`, false]);
  }
}

const imageTags = [...html.matchAll(/<img\b[^>]*>/g)].map((match) => match[0]);
checks.push([
  "server-rendered images have descriptive alt text",
  imageTags.every((tag) => /\balt="[^"]+"/.test(tag)),
]);

for (const [name, passed] of checks) {
  console.log(`${passed ? "PASS" : "FAIL"} ${name}`);
}
if (checks.some(([, passed]) => !passed)) {
  process.exitCode = 1;
}
