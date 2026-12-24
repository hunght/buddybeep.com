import type { KnipConfig } from 'knip'

const config: KnipConfig = {
  entry: [
    'src/app/main.tsx',
    'src/app/sidepanel.tsx',
    'src/app/theme.ts',
    'src/background/index.ts',
    'src/content-script/chatgpt-inpage-proxy.ts',
    'src/content-script/linkedin-comment/index.tsx',
    'src/content-script/youtube-caption/index.tsx',
  ],
  project: ['src/**/*.{ts,tsx}'],
  ignore: [
    'src/lib/supabase/schema.ts', // auto-generated
  ],
  ignoreDependencies: [
    'highlight.js', // imported in SCSS (base.scss)
    'inter-ui', // imported in SCSS (base.scss)
    'postcss-nesting',
    'process',
  ],
}

export default config
