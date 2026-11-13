# FlowFix Plumbing & Heating (demo website)

Fictional UK plumbing company site for portfolio use. Static HTML, one CSS file, one small JS file. No build step.

## Run it
Open index.html in a browser, or serve the folder: python3 -m http.server 8000

## Structure
- index.html, about.html, services.html, portfolio.html, contact.html
- service-*.html (six service pages)
- privacy-policy.html, terms-and-conditions.html
- assets/css/style.css (design system, CSS variables at the top)
- assets/js/main.js (menu, accordion, filter, forms, back to top)
- assets/img (SVG illustrations)

## Before publishing
1. Replace the placeholder domain https://your-domain.example in canonical tags, Open Graph tags, sitemap.xml and robots.txt.
2. In robots.txt, remove the Disallow line if you want the demo indexed.
3. Swap SVG illustrations for licensed photos. Export WebP or AVIF at 2 sizes and use picture and srcset. Keep width and height attributes to prevent layout shift.
4. Use a PNG or JPG (1200x630) for the og:image. Most social platforms do not render SVG.
5. Clean URLs: the included _redirects file works on Netlify. On Apache, add rewrite rules or enable MultiViews.
6. Run Lighthouse on the live site and record your own results.

## Demo safeguards
All contact details, reviews, projects, hours and coverage are marked as demonstration content. Forms send nothing.
