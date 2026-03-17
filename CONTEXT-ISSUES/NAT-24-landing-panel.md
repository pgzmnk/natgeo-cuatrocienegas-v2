# CONTEXT-NAT-24 — Map: Google Maps-style landing panel

> Read CONTEXT.md before this file.
> This file scopes the work for Linear issue NAT-24 only.

See `docs/NAT-24-rpi-context.md` for the full implementation context.

**Summary:** Replace `ArticleSidebar` with a new `LandingPanel` that greets users on `/map` with weather, ecosystem facts, and the article list. Uses the same glassmorphism shell as `ArticleDrawer`. Deep-link to `?article=slug` skips landing panel and opens the article directly.
