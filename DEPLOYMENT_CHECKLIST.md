# Website Pre-Deployment Checklist & Guidelines

## 1. Logo & Favicon Guidelines (Search Engines & Browsers)
- [ ] Use a **square 1:1** logo for favicons (`favicon.ico`, `16x16`, `32x32`, `180x180`, `512x512`, and optional `.svg`)
- [ ] Ensure icon dimensions are **multiples of 48px** (e.g., `48x48`, `96x96`, `144x144`, `512x512`) for search engines
- [ ] Use `.ico`, `.png`, or `.svg` formats and add a cache-busting query string (e.g., `?v=2`) when updating
- [ ] Keep all favicon files **unblocked** in `robots.txt`

## 2. SEO Setup Guidelines
- [ ] Set your canonical HTTPS production URL (`https://yourdomain.com`)
- [ ] Give every public page a unique `<title>`, `<meta name="description">`, canonical link, and Open Graph tags
- [ ] Include target keywords naturally in `<h1>`, headings, body copy, and image `alt` text (no unverified claims)
- [ ] Add valid Schema.org JSON-LD (`Organization` / `LocalBusiness`, `BreadcrumbList`, etc.) using verified details only
- [ ] Add `noindex, nofollow` on private/auth/dashboard routes (`/admin`, `/staff`, `/dashboard`, `/reset-password`)

## 3. Sitemap & Robots Guidelines
- [ ] Generate `/sitemap.xml` dynamically using your production domain
- [ ] Include **only** canonical public URLs with accurate `lastmod`, `changefreq`, and `priority`
- [ ] Never list private, auth, or API routes in `sitemap.xml`
- [ ] Disallow private/API routes in `/robots.txt` and reference `Sitemap: https://yourdomain.com/sitemap.xml`
- [ ] Submit `sitemap.xml` and request indexing in **Google Search Console** after deploy

## 4. Build & Code Quality
- [ ] Run type-checking and linting with 0 errors
- [ ] Run the production build and verify it succeeds cleanly
- [ ] Remove unused dependencies, dead code, and leftover debug logs

## 5. Security & Access Control
- [ ] Enforce server-side authentication and role-based access control on all private APIs and routes
- [ ] Add `Cache-Control: no-store` on private/sensitive API responses
- [ ] Add rate limiting on public forms and endpoints
- [ ] Configure HTTP security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`)
- [ ] Verify `.env*` files, private keys, and credentials are gitignored and never committed

## 6. Performance & Mobile Responsiveness
- [ ] Compress images (`.webp` / `.avif`) and lazy-load below-the-fold media
- [ ] Set long-term `Cache-Control` headers for static assets (images, fonts, scripts)
- [ ] Verify mobile responsiveness across small screens (360px+) with no horizontal overflow

## 7. Footer, Trust & Legal Guidelines
- [ ] Include brand logo, short description, and verified business hours (with live Open/Closed status if applicable)
- [ ] Add Quick Links and Popular Services/Products links
- [ ] Add verified contact details, map/directions, and customer review links
- [ ] Add a dedicated `/privacy` page and link it in the footer alongside copyright
- [ ] Include a clear disclaimer if applicable (e.g., medical/legal/educational)

## 8. Database & Go-Live
- [ ] Clear test/dummy data and reset ID counters before client handover
- [ ] Add all production environment variables in your hosting dashboard
- [ ] Add your live domain to your auth provider's **Authorized domains**

## 9. Caching Guidelines
- [ ] **Static Assets (Images, Fonts, Models, Hashed JS/CSS):** Set `Cache-Control: public, max-age=31536000, immutable` (use `?v=` or hashed filenames when updating)
- [ ] **Public HTML Pages:** Set `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400` for fast CDN caching with background refresh
- [ ] **Private / Sensitive APIs (Auth, User/Patient Data, Admin):** Set `Cache-Control: no-store` so sensitive data is never cached
- [ ] **CDN / Proxy (e.g., Cloudflare):** Enable edge caching for static assets to reduce origin server bandwidth
