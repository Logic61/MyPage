// @ts-check
import { defineConfig } from 'astro/config';
import icon from 'astro-icon';
import tailwindcss from '@tailwindcss/vite';
import remarkMath from 'remark-math';
import rehypeMathjax from 'rehype-mathjax/svg';
import { inkNotes, mathOriginals, mathLabels } from './src/utils/ink-notes.mjs';

// https://astro.build/config
export default defineConfig({
  site: 'https://logic61.github.io',
  base: '/MyPage',
  markdown: {
    remarkPlugins: [remarkMath, inkNotes],
    // MathJax's default TeX packages omit the closed surface integral.
    rehypePlugins: [mathOriginals, [rehypeMathjax, { tex: { macros: { oiint: '\\mathop{∯}\\nolimits' } } }], mathLabels],
  },
  integrations: [
    icon()
  ],
  vite: {
    plugins: [tailwindcss()]
  }
});
