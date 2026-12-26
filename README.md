# Mohammed Ali Sadek — Engineering & Research Portfolio

Personal portfolio hosted on GitHub Pages at [mohamedalisadek.github.io](https://mohamedalisadek.github.io).

## Stack
- **Astro** + **TypeScript** — fast static generation with Content Collections (`src/content/projects/*.mdx`) and KaTeX math rendering
- **React Islands** — interactive client-side engineering visualizers (`src/components/visualizers/`)
- **Tailwind CSS v4** with light and dark themes in `src/styles/theme.css` and locally hosted Newsreader and DM Sans fonts
- **GitHub Actions** (`.github/workflows/deploy.yml`) — automatic build & deploy on push to `main`

## Local Development
```powershell
npm install
npm run dev      # Local preview at http://localhost:4321
npm run build    # Production static build into dist/
npm run preview  # Serve built production site locally
```

## Updating Content
- Edit the homepage introduction, contact links and CV in `src/data/profile.ts`.
- Add a project in `src/content/projects/`. Use `shortTitle` and `preview` for the archive and `summary` for the case study.
- Choose the homepage projects in the `selected` array in `src/pages/index.astro`. Each entry uses the MDX filename without the extension. Add its corresponding drawing to `src/components/ProjectSketch.astro`.
- Add interactive labs in `src/components/visualizers/` and register them in `VisualizerWorkbench.tsx` and the search entries in `src/layouts/BaseLayout.astro`.
