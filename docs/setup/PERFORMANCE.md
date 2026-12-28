# Performance Guidelines

- Prefer WebP photos, SVG icons, and WOFF2 fonts.
- Use responsive image sizes and lazy-load below-fold images.
- Load only the entry screen's critical assets initially.
- Load audio per active section; never preload all tracks.
- Load video on demand, with `preload="none"`.
- Use CSS `transform`/`opacity` and respect reduced motion.
- Keep dependencies minimal; use vanilla JavaScript.

Do not convert or invent media files yet.
