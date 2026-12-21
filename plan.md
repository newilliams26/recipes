# Recipe Box

**Status — Cookbook browsing.** The public repository and Supabase database are set up. The Next.js app includes sign-in, search, collections, sorting, recipe details and offline samples.

**Resume here.** Verify the new build on desktop and mobile, including live sign-in and offline samples. Review the design before deployment.

## Product decisions

Recipe Box is a private cookbook for one person, synchronized between phone and computer. The source code will be public. Personal recipes and notes stay private. Use NYT Cooking as inspiration for a focused cooking experience.

- **Visual direction** — Warm ivory, charcoal and deep red. Use Zalando Sans on a responsive modular grid. Show linked recipe photos when available and use a text layout otherwise. Keep photo links in private recipe metadata.
- **Home** — Open to a browsable grid of all recipes. Make titles, time and yield easy to scan. Offer search, filters, sorting, collections and an obvious Add Recipe action.
- **Entry** — Paste recipe text or enter it manually. A rule-based parser identifies the title, servings, times, ingredient groups, quantities, units and ordered steps. Show an editable preview before saving. Preserve unrecognized text for review. No AI service or automatic URL import required.
- **Sources** — An optional link or free-text credit can identify a website, cookbook, page number or personal source. Recipes must save without attribution.
- **Recipe detail** — Show title, timing, original yield, ingredient groups, numbered steps, source, personal notes and collections. Support editing and deletion.
- **Recipe layout** — Keep ingredients and numbered instructions together on the recipe page. Show ingredients as plain text. Use side-by-side columns on desktop and a stacked layout on phones.
- **Scaling** — Preserve original units and quantities. Scale numeric amounts by selected servings divided by original servings. Support fractions and ranges. Leave ambiguous amounts such as “to taste” alone. Disable scaling when the original yield is unknown. Never overwrite the saved recipe when scaling. No unit conversion.
- **Access** — One email-and-password account with password recovery and remembered login. Disable public registration. No household accounts or public sharing.

## Finding recipes

Search titles and ingredients. Combine filters. For multiple ingredient selections, offer **Match all** and **Match any**. Allow sorting by title, date added and cooking time, plus prep and total time filters.

Collections are manually curated groups such as “Thanksgiving Dinner” or “Summer Favorites”. A recipe can belong to several collections. Removing a collection must preserve its recipes.

## Engineering plan

Use **Next.js and JavaScript** in `site/` with Tailwind CSS, shadcn/ui and Node tests. Supabase provides PostgreSQL and authentication. Cloudflare Pages is proposed for static hosting. Aim for $0 per month. Review [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/) before deployment.

### Data and privacy

| Table | Purpose |
| --- | --- |
| recipes | Owner, title, servings, times, source URL or credit, notes, timestamps |
| ingredients | Recipe, section, position, original line, parsed quantity, unit and ingredient name |
| instructions | Recipe, section, position and step text |
| collections, recipe_collections | Named collections and membership |

- Use database row-level security for all private tables, including child and join records. Verify that signed-out and unrelated accounts cannot read or modify private data.
- Publish application code, schema migrations, fictional fixtures, tests and documentation in a public GitHub repo named `recipes`. Keep personal content, exports, credentials and privileged keys out of Git and public builds. Keep secrets outside the Robot workspace.
- Provide private data export in Settings. Verify that a saved edit appears on the other device after refresh.
- Preserve offline usability for the local demo and tests. Full offline access to the synced catalog remains undecided. Avoid caching private recipes on devices until that decision is made.

### Workspace constraints

Preserve the shared Robot sandbox, project launcher, project instructions and Git history. From the Robot root use `./sandbox recipes COMMAND [ARGS...]` for project commands, builds and tests. It starts in `recipes/site/`. Node and npm were available in the sandbox. Networking is denied by default. Plan dependency acquisition, local preview, GitHub publishing and deployment separately without bypassing or weakening the shared policy.

## Delivery checklist

- [ ] **Design review.** Prototype the grid and recipe detail with fictional data. Check long titles, long ingredient lists and narrow screens. Get design feedback before implementation.
- [x] **Foundation.** Configure Next.js, JavaScript, shadcn/ui and offline tests. Keep private content out of the public repository.
- [ ] **Interface.** Build responsive routes for login, grid, detail, add/edit, collections and settings. Include empty, loading and error states.
- [ ] **Private storage.** Add migrations, authentication, recovery, access policies, recipe editing and cross-device persistence.
- [ ] **Entry and discovery.** Test pasted and manual recipes, missing sources, section headings, fractions, collections and both ingredient match modes.
- [ ] **Recipe detail.** Test scaling and mobile readability.
- [ ] **Launch.** Verify privacy, export, build and sandbox behavior. Deploy after review and document account recovery, backup and maintenance.
