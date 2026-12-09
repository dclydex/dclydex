# Maintaining this profile

The public README lives in `README.md`. The banner and footer are self-contained SVG files in `assets/`.

## Validate a change

Use Node.js 20 or newer. No package installation or credentials are needed for the local checks:

```sh
node scripts/check-profile.mjs
node --test tests/public-languages.test.mjs
```

The checks also run on pushes and pull requests. Keep changes focused and wait for the checks to pass before merging.

## Refresh the language summary

```sh
PROFILE_USERNAME=dclydex node scripts/update-public-languages.mjs
```

PowerShell equivalent:

```powershell
$env:PROFILE_USERNAME = 'dclydex'
node scripts/update-public-languages.mjs
```

The updater calls the unauthenticated public repository API. It summarizes primary languages from public repositories owned by the profile account and excludes forks, archived repositories, and this profile repository. It publishes language names only. Keep both comment markers in the README so it can replace exactly that section.

The weekly refresh runs on Mondays at 09:00 Asia/Manila time. It creates a bot commit only when the displayed summary changes. You can also run **Actions → Refresh public languages → Run workflow**. A failed API request leaves the README unchanged.

## Keep workflow dependencies current

Checkout is pinned to a reviewed release commit. Dependabot checks GitHub Actions dependencies weekly and proposes updates through pull requests. Review the release notes and CI results before merging an update; dependency pull requests are never merged automatically.
