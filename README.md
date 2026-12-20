# Recipes

Open [the website](site/index.html) directly in a browser. No server or package installation is needed.

From this folder, run `./sandbox` for an offline shell inside site, or `./sandbox node --version` for one command. Type `exit` to leave. Edit the HTML, CSS and illustration in site. Keep secrets outside site and .local.

The launcher uses macOS sandbox-exec. Commands can modify site and .local (temporary files and home), read system and development tools, and see file metadata elsewhere. Direct network access is denied. This applies only to launched commands and their children. Opening the page in a browser, running a normal terminal, and working in T3 do not inherit this sandbox. Use a disposable VM for hostile code. Recheck restrictions after macOS updates.

The launcher uses the shared [Robot sandbox](../README.md). Keep this folder directly under robot.
