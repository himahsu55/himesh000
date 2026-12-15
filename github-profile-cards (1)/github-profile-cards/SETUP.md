# GitHub profile cards

## Edit one file

Edit `profile/config.json` for your name, GitHub handle, role, city/country, commit-style about lines, stack, four repository details, and social links. Replace every `sample: true` project/about entry and every placeholder URL before publishing. Put your portrait at `profile/photo.webp` (or change `photo` in the config).

The screenshot supplied with the request provided the current starter values: Himesh Sharma, `himahsu55`, and the Full Stack Developer / JavaScript / Node.js / React bio. City, repository names/URLs, LinkedIn, and email were not supplied, so those remain placeholders. Sample metrics and sample project descriptions are explicitly labelled in their cards.

## Install and build

Requires Node.js 22+. Run `npm install` once (the exact direct dependency versions are pinned in `package.json` and `package-lock.json`), then:

```sh
npm run fetch
npm run render
npm run preview
```

Open `http://localhost:4173`. `fetch` exits successfully with an explanatory message if `GITHUB_TOKEN` is absent; the renderer then uses labelled sample values. To fetch live public GitHub data, set a token with read access to public profile/repository data.

`render.mjs` embeds the JetBrains Mono subset, icon paths, and photo mosaic directly into every SVG. If the font/icon packages are unavailable, it uses a system monospace font and simple line-icon fallbacks. The generated GitHub cards themselves have no JavaScript, external assets, or clickable SVG elements; README links wrap each image.

## GitHub Actions

`.github/workflows/profile-cards.yml` updates daily, on manual dispatch, and on profile changes (excluding `profile/cards/**`). It uses the built-in `GITHUB_TOKEN`, has `contents: write`, and commits only generated README/cards and any lockfile resolution change. It does not push anything from this local build.
