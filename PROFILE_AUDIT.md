# AmDeep profile audit and implementation notes

## What was checked

The public `AmDeep/AmDeep` repository, its profile README, generated SVGs, Python generators, tests, GitHub Actions workflows, and portfolio site were reviewed. Nine curated repositories were checked against their README descriptions so that project claims remain within the evidence those repositories publish.

## Confirmed discrepancies

1. **Three visuals literally displayed a waiting state.** `profile/activity.svg`, `profile/insights.svg`, and `profile/universe.svg` each said “Waiting for the first data refresh: run the Actions workflow.” The README embedded the activity and insights assets, so they could render as empty dashboards.
2. **The former contribution skyline presented an unsafe zero state.** `profile/skyline.svg` could show zero streak/activity values when its contribution data was unavailable. That graphic was removed; the new streak generator fails on missing GraphQL data and only publishes values from a successful public-calendar response.
3. **The former snake image had no active producer.** The README referenced output-branch images, but the workflow was at the repository root rather than `.github/workflows/`. The contribution workflow now generates light/dark SVGs and publishes them to a dedicated `output` branch.
4. **The visible stats path and the older updating workflow disagreed.** The older workflow generated an unused `assets/metrics.svg`, while the README used third-party stats, streak, activity-graph, and profile-view services. The activity-graph endpoint returned “This deployment is temporarily paused” during that audit. The current README uses self-hosted repository/language metrics and a public-contribution workflow instead of those stats endpoints.
5. **The generator and test files were duplicated.** Root-level and `scripts/` copies of `build_profile.py`, `render_metrics.py`, and the metrics tests were byte-for-byte identical. The existing test suite passed three tests, but none exercised the main profile generator or checked that every README image existed.
6. **The profile spent space on unreliable/low-signal widgets.** It repeated broad tool lists and multiple charts, while the most verifiable evidence was in the project repositories. The revised README leads with evidence-linked work and the engineering decisions those repositories demonstrate.
7. **The public profile lacked direct hiring links.** LinkedIn was already in the profile source; the refresh adds direct email and a public résumé link alongside GitHub, LinkedIn, Scholar, and the portfolio.

## What the replacement changes

- Rebuilds the profile as a proof-led review path: broader engineering positioning, 10 evidence-based project cards, maturity labels, engineering approach, live repository signals, CI/deployment links, and direct source links.
- Removes the old unsupported contribution-count graphic and third-party stats widgets. The contribution snake and streak cards now come from the public contribution calendar.
- Adds self-hosted light/dark repository and language cards, contribution streaks, and accessible descriptions; the contribution snake also switches with the viewer's theme. Focused stack badges sit below the bio. The interactive dashboard already provides reduced-motion support, a page-wide pause control, responsive project artwork, project search/filters/comparison, chart ranges, and a keyboard command palette.
- Adds a responsive dashboard with a searchable repository universe, a GSAP-animated relationship map derived from shared documented technologies, an accessible relationship list, category lanes, category/maturity filters, a searchable toolbox, interactive case studies, source-linked engineering decisions, command search, recent-push and language views, and project comparison.
- Adds a searchable technical-insights feed and a static `/capabilities/` page generated from curated repository evidence.
- Adds five interactive technical walkthroughs: RAG stages, agent controls, EEG evaluation, a synthetic signal with computed features, and an interactive 3D arm scene. The EEG and robot views state their research, synthetic, and illustrative limits. The 3D code is loaded only when a visitor opens that walkthrough.
- Adds a source-audited EEG model comparison using recorded notebook outputs. The panel flags that the historical notebook fits ANOVA-F feature selection before LOSO, so its scores may be label-leaked and are not presented as valid performance or clinical evidence.
- Adds static HTML deep-dives for each curated project and the capabilities page, with unique titles/descriptions/canonicals, Open Graph and X cards, structured data, readable evidence, methods, decisions, reproduction instructions, source links, and limitations.
- Adds configured canonical URLs, Person/WebSite/ProfilePage/FAQPage schema, `robots.txt`, a project sitemap, and experimental `llms.txt`. Crawler access remains open to all user agents; no AI-specific training policy was changed.
- Publishes the approved résumé as `resume.pdf` and adds direct email, LinkedIn, GitHub, Scholar, portfolio, and résumé links. No contact-form backend or visitor analytics were added.
- Keeps portfolio claims scoped to documented repository contents. The 12/15/12 figures are counts of documented labs/projects/stages, not deployment, usage, or business-impact metrics. Project maturity labels distinguish tested suites, replay-tested prototypes, and exploratory research.
- Adds Python data/SVG tests and 39 React interaction/accessibility tests, plus CI validation for the generated README, dashboard, static-rendered content, capabilities page, and production build.

## Live-data behavior and limits

- The scheduled workflow polls GitHub every five minutes for owned, public, non-fork repositories. A source-repository push is reflected after the next successful poll; a repository-dispatch event can start a refresh sooner when the optional notifier is installed.
- GitHub Actions schedule times are not guaranteed to start exactly on the cron minute, and queues/CDN propagation add latency. This is near-real-time, not an instantaneous guarantee.
- Only commits pushed to GitHub are visible. Local, unpushed edits are not observable.
- The refresh script filters private repositories and forks, requests public repository metadata only, and fails closed on API errors or missing featured repositories instead of publishing fake zero values.
- It compares the new snapshot with the previous snapshot. When neither the data nor generated files changed, it does not write a commit or rebuild/deploy the dashboard.
- The README’s raw SVG URL receives a snapshot version query when data changes. The React dashboard consumes the generated JSON snapshot and is deployed to GitHub Pages after a successful change.
- `.github/workflows/update-contribution-graph.yml` runs daily, on profile README changes, or manually. It generates the contribution snake plus light/dark streak cards and publishes those assets to the `output` branch. It uses the built-in repository `GITHUB_TOKEN`; no personal access token or private contribution scope is configured.
- To publish the dashboard, enable **Settings → Pages → Build and deployment → GitHub Actions** in the profile repository once. The deployment workflow then builds `site/` and publishes the static artifact.
- For a faster push-triggered refresh, copy `integrations/notify-profile.yml` to `.github/workflows/notify-profile.yml` in each source repository that should notify the profile. Add an Actions secret named `PROFILE_UPDATE_TOKEN` in that source repository. The fine-grained token should be limited to `AmDeep/AmDeep` with the `Contents: write` permission required by GitHub’s repository-dispatch endpoint. The payload contains only the generic event type, not the source repository name or commit.
- The optional notifier is not required for automatic updates; the five-minute poll covers all public repositories. The profile workflow uses its repository-scoped `GITHUB_TOKEN` to update generated files and publish Pages.

## Dashboard stack and interaction

The portfolio uses React 19.3.0, TypeScript 7.0.2, Vite 8.4.0, Recharts 3.11.1, Motion 14.14.0, GSAP 3.15.1, Lucide React 1.81.0, and Three.js 0.188.0. The 3D scene is a dynamic import and uses a low-power WebGL renderer; GSAP is dynamically loaded for the relationship-map animation. Vitest 5.1.0, Testing Library, and axe-core cover interactions, kinematics, page structure, and the capabilities route. Versions are locked in `site/package-lock.json`.

The layout is original, not copied from another developer. It applies broad portfolio guidance—clear positioning, a curated set of projects, direct evidence links, and accessible motion—while using a distinct visual system. Motion respects `prefers-reduced-motion`, and the page-level pause control also stops looping project artwork; the one-time GSAP map animation is skipped for reduced-motion users, and charts remain code-split from the main bundle.

## Repository discoverability metadata

Descriptions and GitHub topics were added or refined for the profile repository and its nine curated project repositories: `AmDeep`, `AIAgents`, `RAGSystemLabs`, `inference-serving-portfolio`, `EEG-Analysis-Review`, `ros2-vllm-navigation-bridge`, `manipulation-vllm-safety-gateway`, `edge-vision-vllm-inspector`, `fleet-telemetry-vllm-ops`, and `edge-imu-anomaly`. Repository names and links were not changed.

## Evidence used for project descriptions

- `AIAgents`: README describes 12 independently packaged Python labs with tests, architecture notes, and demo evidence.
- `RAGSystemLabs`: README describes 15 focused projects, local fixtures, tests, and injectable hosted/model dependencies.
- `inference-serving-portfolio`: README describes a 12-stage portfolio with reproducible experiments, serving patterns, benchmark evidence, assumptions, and limitations.
- `ros2-vllm-navigation-bridge`: README describes vLLM mission interpretation into structured waypoints and a deterministic local controller with bounded `Twist` output and replay checks.
- `manipulation-vllm-safety-gateway`: README describes validating proposed joint targets and rejecting invalid targets while keeping actuator limits deterministic.
- `edge-vision-vllm-inspector`: README describes capture metadata, robot state, optional semantic interpretation, and offline replay.

## Suggested GitHub account bio and website

`Applied AI & systems engineer | Software, data, research & robotics | Toronto`

Website: https://amdeep.github.io/AmDeep/

The repository README, description, topics, and homepage URL use this broader positioning. The account-level bio and profile website are separate GitHub profile settings and were not changed with the repository updates.

## References

- GitHub Docs, “Using your GitHub profile to enhance your resume”: https://docs.github.com/en/account-and-profile/tutorials/using-your-github-profile-to-enhance-your-resume
- GitHub Docs, “Managing your profile README”: https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-github-profile/customizing-your-profile/managing-your-profile-readme
- GreatFrontEnd, “Frontend Developer GitHub Profile: How to Stand Out to Recruiters (2026)”: https://www.greatfrontend.com/blog/frontend-developer-github-profile
- MDN, `prefers-reduced-motion`: https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion

### Additional implementation sources

- GitHub Docs, `repository_dispatch` events and schedule behavior: https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows
- GitHub Docs, repository dispatch REST API and fine-grained token permissions: https://docs.github.com/en/rest/repos/repos#create-a-repository-dispatch-event
- GitHub Docs, custom workflows for GitHub Pages: https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
- Brittany Chiang’s portfolio, used as a hierarchy/clarity reference (not a visual template): https://brittanychiang.com/
- GreatFrontEnd portfolio guidance: https://www.greatfrontend.com/blog/frontend-developer-github-profile
- Josh Comeau, “Building an Effective Dev Portfolio”: https://www.joshwcomeau.com/effective-portfolio
- Motion for React accessibility guidance: https://motion.dev/docs/react-accessibility
- W3C WCAG 2.2 SC 2.2.2, Pause, Stop, Hide: https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html
- React static prerendering and hydration: https://react.dev/reference/react-dom/static/prerender
- Playwright accessibility testing (automated checks do not replace manual review): https://playwright.dev/docs/accessibility-testing
- React documentation, versions: https://react.dev/versions
