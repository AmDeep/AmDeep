import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("motion controls persist and respect the reduced-motion setting", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Motion & visualizations" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Reduced motion is active" })).toBeVisible();

  const intensity = page.getByRole("slider", { name: "Ambient intensity percentage" });
  await intensity.fill("40");
  await expect(page.locator(".pv2-motion-control__value")).toHaveText("40%");
  await page.reload();
  await expect(page.getByRole("slider", { name: "Ambient intensity percentage" })).toHaveValue("40");
});

test("global motion pause restores native scrolling and resumes smooth scrolling", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains("lenis"))).toBe(true);
  await page.getByRole("button", { name: "Pause motion" }).first().click();
  await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains("lenis"))).toBe(false);
  await page.getByRole("button", { name: "Play motion" }).first().click();
  await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains("lenis"))).toBe(true);
});

test("responsive navigation stays in bounds and exposes secondary destinations", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  const desktopBounds = await page.evaluate(() => {
    const header = document.querySelector(".site-header")!.getBoundingClientRect();
    const actions = document.querySelector(".header-actions")!.getBoundingClientRect();
    return { headerRight: header.right, actionsRight: actions.right };
  });
  expect(desktopBounds.actionsRight).toBeLessThanOrEqual(desktopBounds.headerRight + 1);
  await page.locator(".nav-more > summary").click();
  const technicalLink = page.getByRole("link", { name: "Technical insights" });
  await expect(technicalLink).toBeVisible();
  await technicalLink.click();
  await expect.poll(() => page.locator('.main-nav a[href="#insights"]').getAttribute("aria-current")).toBe("location");

  await page.setViewportSize({ width: 390, height: 844 });
  const menuButton = page.getByRole("button", { name: "Open section navigation" });
  await expect(menuButton).toBeVisible();
  await menuButton.click();
  await page.locator(".nav-more > summary").click();
  const motionLink = page.getByRole("link", { name: "Motion settings" });
  await expect(motionLink).toBeVisible();
  await motionLink.click();
  await expect(page.getByRole("button", { name: "Open section navigation" })).toHaveAttribute("aria-expanded", "false");
  const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(mobileOverflow).toBe(false);
});

test("recruiter tour opens the relevant local lab", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("button-tour-path-applied-ai").click();
  await expect(page.getByTestId("tour-project-retrieval-labs")).toBeVisible();
  await page.getByTestId("button-open-demo-retrieval-labs").click();
  await expect(page.getByRole("heading", { name: "Change retrieval settings and inspect cited passages." })).toBeVisible();
  await expect(page.getByText("No external model calls")).toBeVisible();
});

test("mobile recruiter tour remains touch-friendly and opens a source-backed demo", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const tour = page.locator("#recruiter-tour");
  await tour.scrollIntoViewIfNeeded();
  await tour.getByTestId("button-tour-path-robotics").click();
  await expect(tour.getByTestId("tour-project-ros2-navigation")).toBeVisible();
  await tour.getByTestId("button-open-demo-ros2-navigation").click();
  await expect(page.getByRole("heading", { name: "Adjust an interactive 3D arm" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("project detail URL state follows back and forward navigation", async ({ page }) => {
  await page.goto("/");
  const firstCaseStudy = page.getByRole("button", { name: /Open technical case study for/ }).first();
  await firstCaseStudy.click();
  await expect(page).toHaveURL(/case=/);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.goForward();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("repository explorer supports focus centering and arrow-key traversal", async ({ page }) => {
  await page.goto("/");
  const graph = page.locator(".ru-graph");
  await graph.scrollIntoViewIfNeeded();
  const first = graph.locator(".ru-graph__node").first();
  await first.focus();
  const previous = await page.locator(".ru-detail h3").textContent();
  await first.press("ArrowRight");
  await expect.poll(() => page.locator(".ru-detail h3").textContent()).not.toBe(previous);
  await page.getByRole("button", { name: "Focus selected node" }).click();
  await expect(page.getByRole("status").filter({ hasText: /centered and focused/ })).toBeVisible();
});

test("portfolio visual presents an explicit WebGL-off fallback", async ({ page }) => {
  await page.addInitScript(() => {
    const nativeGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
      if (type === "webgl2" || type === "webgl" || type === "experimental-webgl") return null;
      return nativeGetContext.call(this, type as never, ...(args as []));
    };
  });
  await page.goto("/");
  await expect(page.getByText(/WebGL is off in this browser/)).toBeVisible();
  await page.getByRole("button", { name: "Robotics", exact: true }).first().click();
  await expect(page.getByRole("button", { name: "Robotics", exact: true }).first()).toHaveAttribute("aria-pressed", "true");
});

test("domain and technology choices cross-filter work and public repositories", async ({ page }) => {
  await page.goto("/");
  const map = page.locator("#repository-universe");
  await map.scrollIntoViewIfNeeded();
  await page.getByTestId("visual-category-agent-systems").click();
  await expect(page.locator(".work-results-count")).toContainText("1 of");
  await expect(page.locator(".repo-list .repo-row")).toContainText("AIAgents");
  await expect(page.locator(".repo-list .repo-row")).toHaveCount(1);

  await map.locator(".ru-toolbox summary").click();
  await map.locator(".ru-toolbox__tags").getByRole("button", { name: "React", exact: true }).click();
  await expect(page.getByRole("button", { name: /Open technical case study for Interactive Engineering Portfolio/ })).toBeVisible();
  await expect(page.locator(".repo-list .repo-row").filter({ hasText: "AmDeep" })).toBeVisible();
});

test("RAG workbench updates local retrieval and previews source evidence", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("No external model calls")).toBeVisible();
  const architectureStages = page.getByRole("group", { name: "Select an architecture stage" });
  await expect(architectureStages.getByRole("button", { name: /Grounding validation/ })).toBeVisible();
  await expect(architectureStages.getByRole("button")).toHaveCount(10);
  await page.getByLabel("Example query").selectOption("What evidence is available for retrieval and reranking?");
  await expect(page.getByRole("heading", { name: "Answer from selected local context" })).toBeVisible();
  await expect(page.locator(".il-answer__metrics").getByText(/Cited passages/)).toBeVisible();
  await page.getByRole("button", { name: "Preview source" }).first().click();
  await expect(page.getByText("Fixture passage preview").first()).toBeVisible();
});

test("agent simulator replays permission denial and retry behavior", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Choose an engineering walkthrough").getByRole("button", { name: "Agent systems" }).click();
  const architectureStages = page.getByRole("group", { name: "Select an architecture stage" });
  await expect(architectureStages.getByRole("button", { name: /Task planning/ })).toBeVisible();
  await expect(architectureStages.getByRole("button")).toHaveCount(9);
  await page.getByLabel("Available tool").selectOption("validate_joint_limits");
  await page.getByRole("button", { name: "Run all" }).click();
  await expect(page.getByText("Tool argument validation failed")).toBeVisible();
  await page.getByLabel("Available tool").selectOption("search_local_corpus");
  await page.getByLabel("Permission granted").uncheck();
  await page.getByRole("button", { name: "Run all" }).click();
  await expect(page.getByText("Authorization denied")).toBeVisible();
  await page.getByLabel("Permission granted").check();
  await page.getByLabel("Inject one transient failure").check();
  await page.getByRole("slider", { name: /Retry limit/ }).fill("0");
  await page.getByRole("button", { name: "Run all" }).click();
  await expect(page.getByText("Simulated transient failure")).toBeVisible();
});

test("robotics controls update the illustrative pose and signal metrics", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Choose an engineering walkthrough").getByRole("button", { name: "Robotics" }).click();
  await expect(page.getByRole("group", { name: /Interactive 3D arm model/ })).toBeVisible();
  await page.getByRole("button", { name: "top", exact: true }).click();
  await expect(page.getByRole("button", { name: "top", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Step pose", exact: true }).click();
  const shoulder = page.getByRole("slider", { name: "Shoulder" });
  await expect(shoulder).toHaveValue("46");
  await page.getByRole("button", { name: "Step pose backward" }).click();
  await expect(shoulder).toHaveValue("42");
  await page.getByRole("button", { name: "Lift" }).click();
  await expect(shoulder).toHaveValue("78");
  await page.getByRole("button", { name: "Close gripper" }).click();
  await expect(page.getByRole("button", { name: "Open gripper" })).toBeVisible();

  await page.getByRole("button", { name: "EEG signal" }).click();
  const waveform = page.getByRole("img", { name: /Synthetic alpha frequency waveform/ });
  await expect(waveform).toBeVisible();
  await page.getByLabel("Frequency band").selectOption("Beta");
  await expect(page.getByRole("img", { name: /Synthetic beta frequency waveform/ })).toBeVisible();
  const rms = page.locator(".tl-signal__metrics div").filter({ hasText: "RMS · synthetic samples" }).locator("strong");
  const initialRms = await rms.textContent();
  const amplitude = page.getByRole("slider", { name: "Signal amplitude" });
  await amplitude.focus();
  await amplitude.press("ArrowRight");
  await expect.poll(() => rms.textContent()).not.toBe(initialRms);
  await page.getByRole("button", { name: "Play signal" }).click();
  await expect(page.getByText(/Cursor · 0\.\d+ s/)).toBeVisible();
  await page.getByRole("button", { name: "Reset window" }).click();
  await expect(page.getByText("Cursor · 0.00 s")).toBeVisible();
});

test("repository map supports multi-select, path finding, views, and share state", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("checkbox", { name: "Multi-select nodes" }).check();
  await page.getByRole("button", { name: "Reset layout and zoom" }).click();
  await page.getByRole("button", { name: "Find path" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Shortest documented path|No documented technology path/ })).toBeVisible();
  await page.getByRole("button", { name: "Relationship list" }).click();
  await expect(page.getByRole("heading", { name: "Repository universe" })).toBeVisible();
  await page.getByRole("button", { name: "Relationship map" }).click();
  await expect(page.getByRole("group", { name: /Relationship map with/ })).toBeVisible();
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy map link" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Shareable map URL copied." })).toBeVisible();
  const sharedUrl = await page.evaluate(() => navigator.clipboard.readText());
  expect(sharedUrl).toContain("mapView=map");
});

test("repository map supports dragging nodes, panning, and wheel zoom", async ({ page }) => {
  await page.goto("/");
  const graph = page.locator(".ru-graph");
  const viewport = graph.locator(".ru-graph__viewport");
  const node = graph.locator('[data-project-id="agent-systems"]');
  await node.scrollIntoViewIfNeeded();
  const beforeLeft = await node.evaluate((element) => (element as HTMLElement).style.left);
  const box = await node.boundingBox();
  if (!box) throw new Error("Expected an on-screen repository node.");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(node).toHaveClass(/is-dragging/);
  await page.mouse.move(box.x + box.width / 2 + 55, box.y + box.height / 2 + 28, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => node.evaluate((element) => (element as HTMLElement).style.left)).not.toBe(beforeLeft);

  const graphBox = await graph.boundingBox();
  if (!graphBox) throw new Error("Expected a visible repository map.");
  const panX = graphBox.x + graphBox.width - 3;
  const panY = graphBox.y + graphBox.height / 2;
  const beforeZoom = await viewport.evaluate((element) => (element as HTMLElement).style.transform);
  await page.mouse.move(panX, panY);
  await page.mouse.wheel(0, -220);
  await expect.poll(() => viewport.evaluate((element) => (element as HTMLElement).style.transform)).not.toBe(beforeZoom);

  const beforePan = await viewport.evaluate((element) => (element as HTMLElement).style.transform);
  await page.mouse.move(panX, panY);
  await page.mouse.down();
  await page.mouse.move(panX - 45, panY + 32, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => viewport.evaluate((element) => (element as HTMLElement).style.transform)).not.toBe(beforePan);
});

test("repository map labels remain readable without overlapping on desktop and mobile", async ({ page }) => {
  for (const viewport of [{ width: 1440, height: 960 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await page.locator(".ru-graph__node").first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(1100);
    const overlaps = await page.locator(".ru-graph__node").evaluateAll((elements) => {
      const boxes = elements.map((element) => {
        const { left, right, top, bottom } = element.getBoundingClientRect();
        return { left, right, top, bottom };
      });
      const pairs: string[] = [];
      for (let left = 0; left < boxes.length; left += 1) {
        for (let right = left + 1; right < boxes.length; right += 1) {
          const a = boxes[left];
          const b = boxes[right];
          if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) {
            pairs.push(`${left}-${right}`);
          }
        }
      }
      return pairs;
    });
    expect(overlaps, `${viewport.width}px viewport`).toEqual([]);
  }
});

test("career timeline selection updates shareable state and shows sources", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Filter career and research records by year").selectOption("2024");
  await page.getByRole("button", { name: "Timeline view" }).click();
  await page.getByRole("button", { name: "Inspect this record" }).first().click();
  await expect(page.getByRole("complementary", { name: "Selected career and research record" })).toBeVisible();
  await expect(page).toHaveURL(/timelineRecord=/);
  await page.getByText("Preview source records and citations").click();
  await expect(page.getByRole("link", { name: /LinkedIn|GitHub|publication|project/i }).first()).toBeVisible();
});

test("chart controls filter repositories without pointer-only SVG interaction", async ({ page }) => {
  await page.goto("/");
  const languageButton = page.locator(".language-footer button").first();
  const ariaLabel = await languageButton.getAttribute("aria-label");
  const language = ariaLabel?.match(/^Filter repositories by (.*): \d+$/)?.[1] ?? "";
  expect(language).not.toBe("");
  await languageButton.click();
  await expect(page.getByLabel("Filter by primary language")).toHaveValue(language);
  const monthButton = page.locator(".chart-period-buttons button").first();
  await monthButton.click();
  await expect(page.getByLabel("Filter by latest-push month")).toHaveValue(/^\d{4}-\d{2}$/);
});

test("portfolio page has no critical or serious accessibility violations", async ({ page }) => {
  await page.goto("/");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations.filter((violation) => ["critical", "serious"].includes(violation.impact ?? ""))).toEqual([]);
});
