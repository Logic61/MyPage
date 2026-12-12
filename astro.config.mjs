// @ts-check
import { defineConfig } from 'astro/config';
import icon from 'astro-icon';
import tailwindcss from '@tailwindcss/vite';
import remarkMath from 'remark-math';
import rehypeMathjax from 'rehype-mathjax/svg';

// https://astro.build/config
export default defineConfig({
  site: 'https://logic61.github.io',
  base: '/MyPage',
  markdown: {
    remarkPlugins: [remarkMath],
    // MathJax's default TeX packages omit the closed surface integral.
    rehypePlugins: [[rehypeMathjax, { tex: { macros: { oiint: '\\mathop{∯}\\nolimits' } } }]],
  },
  integrations: [
    icon()
  ],
  vite: {
    plugins: [tailwindcss()]
  }
});
