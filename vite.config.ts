import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// Mantine targets React; Preact's compat layer stands in for it.
export default defineConfig({
  base: './',
  plugins: [preact()],
  resolve: {
    alias: {
      react: 'preact/compat',
      'react-dom': 'preact/compat',
      'react/jsx-runtime': 'preact/jsx-runtime',
    },
  },
});
