import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToString } from "react-dom/server";
import { createServer } from "vite";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dist = path.join(root, "dist");
let viteClosed = false;
const vite = await createServer({
  configFile: path.join(root, "vite.config.ts"),
  root,
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  optimizeDeps: { noDiscovery: true, include: [] },
});

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeXml(value) {
  return escapeHtml(value);
}

function replaceMetaContent(html, attribute, value, content) {
  const pattern = new RegExp(`<meta\\s+${attribute}="${value}"\\s+content="[^"]*"\\s*\\/?>`);
  if (!pattern.test(html)) {
    throw new Error(`The built homepage is missing ${attribute}="${value}" metadata.`);
  }
  return html.replace(
    pattern,
    `<meta ${attribute}="${value}" content="${escapeHtml(content)}" />`,
  );
}

function withCapabilitiesMetadata(html, { pageUrl, stylesheetHref, title, description, siteUrl }) {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#page`,
        name: title,
        description,
        url: pageUrl,
        isPartOf: { "@id": `${siteUrl}#website` },
        about: { "@id": `${siteUrl}#person` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Portfolio", item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Capabilities", item: pageUrl },
        ],
      },
    ],
  };
  let page = html
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace(
      /<link rel="canonical" href="[^"]*"\s*\/?>/,
      `<link rel="canonical" href="${escapeHtml(pageUrl)}" />`,
    );
  page = replaceMetaContent(page, "name", "description", description);
  page = replaceMetaContent(page, "property", "og:title", title);
  page = replaceMetaContent(page, "property", "og:description", description);
  page = replaceMetaContent(page, "property", "og:url", pageUrl);
  page = replaceMetaContent(page, "name", "twitter:title", title);
  page = replaceMetaContent(page, "name", "twitter:description", description);
  page = page.replace(
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script type="application/ld+json">${JSON.stringify(schema).replaceAll("<", "\\u003c")}</script>`,
  );
  if (!page.includes(`href="${escapeHtml(stylesheetHref)}"`)) {
    throw new Error("The capabilities page is missing the built local stylesheet.");
  }
  return page;
}

function listItems(items) {
  return items.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
}

function fitDescription(project) {
  const raw = `${project.name}: ${project.summary} Source-linked design, evidence, and stated limitations.`
    .replace(/\s+/g, " ")
    .trim();
  if (raw.length <= 160) return raw;
  const shortened = raw.slice(0, 157);
  const wordEnd = shortened.lastIndexOf(" ");
  return `${shortened.slice(0, wordEnd > 110 ? wordEnd : shortened.length).trimEnd()}...`;
}

function fitTitle(project) {
  const suffix = " | Amardeep Singh";
  const maximumNameLength = 60 - suffix.length;
  const name =
    project.name.length > maximumNameLength
      ? `${project.name.slice(0, maximumNameLength - 3).trimEnd()}...`
      : project.name;
  return `${name}${suffix}`;
}

function projectPage(project, detail, { siteUrl, stylesheetHref, ogImage }) {
  const pageUrl = new URL(`projects/${encodeURIComponent(project.id)}/`, siteUrl).toString();
  const description = fitDescription(project);
  const title = fitTitle(project);
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareSourceCode",
        "@id": `${pageUrl}#software`,
        name: project.name,
        description: project.summary,
        url: pageUrl,
        codeRepository: project.url,
        inLanguage: "en-CA",
        author: {
          "@type": "Person",
          name: "Amardeep Singh",
          url: siteUrl,
        },
        ...(project.language ? { programmingLanguage: project.language } : {}),
        keywords: [project.category, project.maturity, project.scope, ...detail.technologies],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Portfolio",
            item: siteUrl,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: project.name,
            item: pageUrl,
          },
        ],
      },
    ],
  };

  const sourceLinks = detail.links
    .map(
      (link) =>
        `<li><a href="${escapeHtml(link.href)}" target="_blank" rel="noreferrer">${escapeHtml(link.label)} <span aria-hidden="true">↗</span></a></li>`,
    )
    .join("");
  const technologies = detail.technologies
    .map((technology) => `<li>${escapeHtml(technology)}</li>`)
    .join("");
  const command = `${detail.reproduction.command}`;

  return `<!doctype html>
<html lang="en-CA">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#0b1118" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap" />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap" media="print" onload="this.media='all'" />
    <noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap" /></noscript>
    <meta name="robots" content="index,follow" />
    <meta name="author" content="Amardeep Singh" />
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${escapeHtml(pageUrl)}" />
    <link rel="stylesheet" href="${escapeHtml(stylesheetHref)}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${escapeHtml(pageUrl)}" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="AmDeep — Engineering Portfolio" />
    <meta property="og:locale" content="en_CA" />
    <meta property="og:image" content="${escapeHtml(ogImage)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${escapeHtml(`${project.name} — source-linked engineering project by Amardeep Singh`)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
    <title>${escapeHtml(title)}</title>
    <script type="application/ld+json">${JSON.stringify(structuredData).replaceAll("<", "\\u003c")}</script>
  </head>
  <body>
    <div class="app-shell project-page-shell">
      <header class="site-header project-page-header">
        <a class="wordmark" href="${escapeHtml(siteUrl)}" aria-label="AmDeep portfolio home">
          <span class="wordmark__mark">A</span><span>AMDEEP<span class="wordmark__dot">.</span></span>
        </a>
        <nav class="main-nav" aria-label="Project page navigation">
          <a href="${escapeHtml(siteUrl)}#work">Selected work</a>
          <a href="${escapeHtml(siteUrl)}#research">Career &amp; research</a>
          <a href="${escapeHtml(siteUrl)}#labs">Interactive labs</a>
        </nav>
        <div class="header-actions">
          <a class="header-link" href="${escapeHtml(project.url)}" target="_blank" rel="noreferrer">Source repository <span aria-hidden="true">↗</span></a>
        </div>
      </header>
      <main>
        <nav class="project-breadcrumbs section-wrap" aria-label="Breadcrumb">
          <ol>
            <li><a href="${escapeHtml(siteUrl)}">Portfolio</a></li>
            <li aria-current="page">${escapeHtml(project.name)}</li>
          </ol>
        </nav>
        <article class="project-detail section-wrap">
          <header class="project-detail__hero">
            <p class="eyebrow">${escapeHtml(project.category)} · PROJECT DEEP DIVE</p>
            <h1>${escapeHtml(project.name)}</h1>
            <p class="project-detail__scope">${escapeHtml(project.scope)}</p>
            <p class="project-detail__maturity"><strong>Project maturity:</strong> ${escapeHtml(project.maturity)}${project.featured ? " · Selected work" : ""}</p>
            <p class="project-detail__summary">${escapeHtml(project.summary)}</p>
            <div class="project-detail__evidence">
              <strong>Evidence at a glance</strong>
              <p>${escapeHtml(project.evidence)}</p>
            </div>
            <a class="button button--primary" href="${escapeHtml(project.url)}" target="_blank" rel="noreferrer">
              Inspect the public repository <span aria-hidden="true">↗</span>
            </a>
          </header>
          <div class="project-detail__content">
            <section aria-labelledby="project-challenge-title">
              <h2 id="project-challenge-title">What problem does it address?</h2>
              <p>${escapeHtml(detail.challenge)}</p>
            </section>
            <section aria-labelledby="project-design-title">
              <h2 id="project-design-title">How is it designed?</h2>
              <ul>${listItems(detail.design)}</ul>
            </section>
            <section aria-labelledby="project-decisions-title">
              <h2 id="project-decisions-title">Engineering decisions and trade-offs</h2>
              <ul>${listItems(detail.decisions)}</ul>
            </section>
            <section aria-labelledby="project-methods-title">
              <h2 id="project-methods-title">Documented technologies and methods</h2>
              <ul class="project-detail__tags">${technologies}</ul>
            </section>
            <section aria-labelledby="project-evidence-title">
              <h2 id="project-evidence-title">What evidence is available?</h2>
              <ul>${listItems(detail.evidence)}</ul>
            </section>
            <section aria-labelledby="project-reproduce-title">
              <h2 id="project-reproduce-title">How can I reproduce the documented work?</h2>
              <p>Shell: <strong>${escapeHtml(detail.reproduction.shell)}</strong></p>
              <pre><code>${escapeHtml(command)}</code></pre>
              <p>${escapeHtml(detail.reproduction.note)}</p>
            </section>
            <section class="project-detail__boundary" aria-labelledby="project-boundary-title">
              <h2 id="project-boundary-title">Scope and limitations</h2>
              <p>${escapeHtml(detail.boundary)}</p>
            </section>
            <section aria-labelledby="project-sources-title">
              <h2 id="project-sources-title">Source links</h2>
              <ul class="project-detail__sources">${sourceLinks}</ul>
            </section>
          </div>
        </article>
      </main>
      <footer class="site-footer section-wrap project-page-footer">
        <div>
          <a class="wordmark wordmark--footer" href="${escapeHtml(siteUrl)}"><span class="wordmark__mark">A</span><span>AMDEEP<span class="wordmark__dot">.</span></span></a>
          <p>Applied AI · Systems engineering · Research · Robotics</p>
        </div>
        <div class="site-footer__meta">
          <a href="${escapeHtml(siteUrl)}#contact">Contact Amardeep</a>
          <a href="${escapeHtml(siteUrl)}#work">Browse selected work</a>
        </div>
      </footer>
    </div>
  </body>
</html>`;
}

function makeSitemap(siteUrl, projects) {
  const urls = [
    siteUrl,
    new URL("capabilities/", siteUrl).toString(),
    ...projects.map((project) =>
      new URL(`projects/${encodeURIComponent(project.id)}/`, siteUrl).toString(),
    ),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${escapeXml(url)}</loc></url>`).join("\n")}
</urlset>
`;
}

function makeLlmsFile(siteUrl, projects) {
  const rows = projects.map((project) => {
    const projectUrl = new URL(`projects/${encodeURIComponent(project.id)}/`, siteUrl).toString();
    return `- [${project.name}](${projectUrl}): ${project.summary} Maturity: ${project.maturity}. Source: ${project.url}`;
  });
  return `# Amardeep Singh — Engineering Portfolio

> Amardeep Singh is an applied AI and systems engineer in Toronto. This site links public projects, research, implementation evidence, reproduction notes, and stated limitations.

## Profile
- [Portfolio home](${siteUrl})
- [GitHub](https://github.com/AmDeep)
- [LinkedIn](https://www.linkedin.com/in/a-s-70a471a3/)
- [Email](mailto:amardeeps5201@gmail.com)
- [Google Scholar](https://scholar.google.ca/citations?user=GgK_hZEAAAAJ&hl=en)
- [Résumé (PDF)](${new URL("resume.pdf", siteUrl).toString()})

## Engineering areas
- Applied AI and machine learning, retrieval and agent systems
- Backend and full-stack product engineering, data systems, cloud delivery
- Robotics, research engineering, and technical evaluation

## Opportunities
- Senior/Staff engineering, applied AI/ML, systems architecture, forward-deployed and founding engineering
- Robotics, technical leadership, consulting, and fractional engineering

## Capabilities
- [Evidence-linked engineering capabilities](${new URL("capabilities/", siteUrl).toString()})

## Project pages
${rows.join("\n")}

## Reading notes
- Project pages separate repository evidence from simulations and do not imply production deployment or measured impact unless the linked source states it.
- The EEG demonstration uses synthetic samples; it is not clinical evidence.
- The robotics scene uses illustrative kinematics, not calibrated dimensions or a hardware result.
`;
}

try {
  const { default: App } = await vite.ssrLoadModule("/src/App.tsx");
  const { default: CapabilitiesPage } = await vite.ssrLoadModule("/src/CapabilitiesPage.tsx");
  const { default: profileData } = await vite.ssrLoadModule("/src/data/profile.json");
  const { caseStudies } = await vite.ssrLoadModule("/src/data/caseStudies.ts");
  const markup = renderToString(React.createElement(App));
  const capabilitiesMarkup = renderToString(React.createElement(CapabilitiesPage));
  const outputPath = path.join(dist, "index.html");
  const html = await readFile(outputPath, "utf8");
  const rootMarker = '<div id="root"></div>';
  const siteUrl = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  const assetPath = new URL("assets/", siteUrl).pathname;
  const stylesheetHref = [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)]
    .map((match) => match[1])
    .find((href) => {
      const assetUrl = new URL(href, siteUrl);
      return (
        assetUrl.origin === new URL(siteUrl).origin &&
        assetUrl.pathname.startsWith(assetPath) &&
        assetUrl.pathname.endsWith(".css")
      );
    });
  const ogImage = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];

  if (!html.includes(rootMarker)) {
    throw new Error("Expected the empty Vite root marker before prerendering.");
  }
  if (!markup.includes('id="hero-title"') || !markup.includes("Agent Systems Labs")) {
    throw new Error("The prerendered HTML is missing profile content.");
  }
  if (!siteUrl || !stylesheetHref || !ogImage) {
    throw new Error("The built HTML is missing a canonical URL, stylesheet, or social image.");
  }

  await vite.close();
  viteClosed = true;
  await writeFile(outputPath, html.replace(rootMarker, `<div id="root">${markup}</div>`));
  console.log(`Prerendered ${markup.length.toLocaleString()} HTML characters into dist/index.html.`);

  const projects = profileData.projects.filter((project) => caseStudies[project.id]);
  if (!projects.length) {
    throw new Error("No projects have source-linked case-study content for static generation.");
  }
  for (const project of projects) {
    const detail = caseStudies[project.id];
    const pageDirectory = path.join(dist, "projects", project.id);
    await mkdir(pageDirectory, { recursive: true });
    await writeFile(
      path.join(pageDirectory, "index.html"),
      projectPage(project, detail, { siteUrl, stylesheetHref, ogImage }),
    );
  }

  const capabilitiesUrl = new URL("capabilities/", siteUrl).toString();
  const capabilitiesDirectory = path.join(dist, "capabilities");
  await mkdir(capabilitiesDirectory, { recursive: true });
  const cleanCapabilitiesMarkup = capabilitiesMarkup
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/g, "")
    .replace(/<meta\b[^>]*\/?>/g, "")
    .replace(/<link\b[^>]*rel="canonical"[^>]*\/?>/g, "");
  const capabilitiesHtml = withCapabilitiesMetadata(
    html.replace(rootMarker, `<div id="root">${cleanCapabilitiesMarkup}</div>`),
    {
      pageUrl: capabilitiesUrl,
      stylesheetHref,
      title: "Capabilities — Amardeep Singh | Engineering Portfolio",
      description:
        "Source-linked engineering capabilities across applied AI, software systems, research, data engineering, and robotics.",
      siteUrl,
    },
  );
  await writeFile(path.join(capabilitiesDirectory, "index.html"), capabilitiesHtml);

  const sitemap = makeSitemap(siteUrl, projects);
  await writeFile(path.join(root, "public", "sitemap.xml"), sitemap);
  await writeFile(path.join(dist, "sitemap.xml"), sitemap);

  const robots = `User-agent: *\nAllow: /\n\nSitemap: ${new URL("sitemap.xml", siteUrl).toString()}\n`;
  await writeFile(path.join(root, "public", "robots.txt"), robots);
  await writeFile(path.join(dist, "robots.txt"), robots);

  const llms = makeLlmsFile(siteUrl, projects);
  await writeFile(path.join(root, "public", "llms.txt"), llms);
  await writeFile(path.join(dist, "llms.txt"), llms);
  console.log(`Generated ${projects.length} crawlable project pages, sitemap entries, and llms.txt.`);
} finally {
  if (!viteClosed) await vite.close();
}
