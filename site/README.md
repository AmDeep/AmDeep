# Interactive portfolio site

This Vite + React site powers the interactive dashboard linked from the profile README. The production base path is read from `site-config.json`; keep it when adding routes or building static pages for GitHub Pages.

## Local development

```sh
npm install
npm run dev
npm test
npm run build
npm run check:site
```

Browser interaction checks use Playwright:

```sh
npx playwright install chromium
npm run test:e2e
```

## Interactive features

- **Animation and 3D packages:** React Three Fiber and Drei power the interactive portfolio map; GSAP, `@gsap/react`, Lenis, and SplitType drive scroll and heading motion; Motion and Three.js support the remaining interface and robotics scene. These library choices overlap packages listed in the public manifests for [Naresh Khatri's 3D portfolio](https://github.com/Naresh-Khatri/3d-portfolio/blob/main/package.json) and [Giatsidis's portfolio](https://github.com/Giats2498/giats-portfolio/blob/main/package.json). Vite remains the static build tool for GitHub Pages and its `/AmDeep/` base path.
- **Preview captures:** desktop, mobile, repository-map, RAG and agent architecture, simulator, robotics, and synthetic-signal screenshots are bundled in [`docs/portfolio-v2-previews.zip`](docs/portfolio-v2-previews.zip).
- **Repository universe:** deterministic D3 force layout, node drag, pan/zoom, reset, category/maturity/search filters, documented overlap weights, list and category-lane views, multi-select, connected-only isolation, shortest relationship path, SVG/PNG exports, shareable URL state, selected-node centering, and arrow-key node traversal. Category and technology choices are shared with selected work and repository activity filters. Edges mean only that linked case studies document the same technology.
- **Navigation:** primary sections stay visible on wide screens; secondary destinations group into an active “More” menu, with a compact menu on smaller screens.
- **Portfolio system map:** a lazy-loaded React Three Fiber/Drei scene connects domain nodes and stage controls to selected-work filters. Keyboard-operable domain/stage buttons remain the accessible controls; WebGL detection and a rendering error boundary provide a clear no-WebGL fallback.
- **Scroll and hero motion:** Lenis is connected to the GSAP ticker for anchor-aware smooth scrolling and stops while the document is hidden or the visitor pauses motion. ScrollTrigger narrative sequences use `@gsap/react` cleanup; reduced-motion and paused states retain native scrolling. SplitType animates the visual hero heading while an unsplit accessible heading remains available to assistive technology.
- **Recruiter tours:** source-backed Applied AI, Robotics, and Software/Data routes, with direct links into relevant local walkthroughs.
- **Architecture maps:** ten RAG stages show separate keyword and vector retrieval branches through grounding checks; nine agent stages show planning, policy, permissions, result validation, and a bounded recovery loop. Stage selection highlights related edges and respects reduced motion.
- **RAG sandbox:** local case-study fixtures, keyword and hashed-token ranking, reranking, context budget, extractive output, citations, source previews, and coverage. Hashed-token similarity is a deterministic approximation, not semantic embeddings or an LLM.
- **Agent simulator:** local-only tool selection, argument-contract validation, permission, failure, retry, and postcondition event replay. A mismatched tool is blocked before invocation. It makes no network, credential, filesystem, or real-world tool calls.
- **Robotics:** illustrative forward/inverse kinematics, joint limits, target dragging, trajectory preview, pose presets, eased pose/gripper movement, component camera focus, forward/backward stepping, camera controls, and a Three.js WebGL fallback. It is not calibrated to hardware or a dynamics simulation.
- **EEG and evaluation:** configurable synthetic waveforms and frequency filters, FFT and basic signal metrics, plus a seekable time-window cursor and generated data for subject-held-out versus random-row split comparison. Neither represents participant data, clinical performance, or validated model quality.
- **Career/research timeline and metrics:** source-date filters, record detail, related records by shared date/category, copyable record URLs, and chart controls that also work without pointer interaction.
- **Motion:** persisted display preferences only; reduced-motion support; pause, intensity, parallax, tab visibility suspension, and an explicit visualization reset.

## Validation notes

Unit tests cover retrieval ranking, agent event sequences, signal transforms, evaluation splits, kinematics, relationship paths, deterministic graph layout, and the existing dashboard. Playwright coverage includes mobile recruiter tours, browser history, keyboard traversal, chart/repository filters, and the WebGL-off fallback. Synthetic fixtures must remain explicitly labeled; never describe them as benchmark, participant, clinical, or hardware results.
