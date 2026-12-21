# Recipes

Recipe Box is a JavaScript Next.js app with Tailwind CSS, local [shadcn/ui](https://ui.shadcn.com/docs/installation/next) components and a private Supabase cookbook.

From this folder, use the project launcher. It starts inside `site/`. Dependency downloads must be prepared separately in the sandbox's npm cache.

```sh
./sandbox npm ci --offline --ignore-scripts --no-audit --no-fund
./sandbox npm test
./sandbox npm run build
```

Serve only the generated `site/out/` directory at the root of an HTTPS origin. The [Next.js static export](https://nextjs.org/docs/app/guides/static-exports) uses root-relative assets. Opening the HTML directly from disk is unsupported.

After a successful first visit and service worker installation, the app shell and fictional samples work offline. Signing in and loading private recipes require a connection. Remembered sign-in stores a refresh token on the device. Keep personal exports and credentials out of the site and repository.

The launcher uses macOS sandbox-exec. Commands can modify site and .local (temporary files and home), read system and development tools, and see file metadata elsewhere. Direct network access is denied. This applies only to launched commands and their children. Opening the page in a browser, running a normal terminal, and working in T3 do not inherit this sandbox. Use a disposable VM for hostile code. Recheck restrictions after macOS updates.

The launcher uses the shared [Robot sandbox](../README.md). Keep this folder directly under robot.
