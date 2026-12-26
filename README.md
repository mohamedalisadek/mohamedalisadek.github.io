# Mohammed Ali Sadek — Engineering & Research Portfolio

Personal portfolio hosted on GitHub Pages at [mohamedalisadek.github.io](https://mohamedalisadek.github.io).

## Stack
- **Astro** + **TypeScript** — fast static generation with Content Collections (`src/content/projects/*.mdx`) and KaTeX math rendering
- **React Islands** — interactive client-side engineering visualizers (`src/components/visualizers/`)
- **Tailwind CSS v4** + **Swappable CSS Theme Layer** (`src/styles/theme.css`) — responsive PC / tablet / mobile layout with Light & Dark modes and a dedicated custom theme extension slot (`[data-theme-pack="..."]`)
- **GitHub Actions** (`.github/workflows/deploy.yml`) — automatic build & deploy on push to `main`

## Local Development
```powershell
npm install
npm run dev      # Local preview at http://localhost:4321
npm run build    # Production static build into dist/
npm run preview  # Serve built production site locally
```

## Updating Content
- **Profile & CV:** edit `src/data/profile.ts`
- **Add a Project:** drop a new `.mdx` file in `src/content/projects/`
- **Add a Visualizer:** create a React component in `src/components/visualizers/` and mount it in `src/pages/visualizers/index.astro`
- **Customize Theme:** update semantic CSS variables in `src/styles/theme.css`
