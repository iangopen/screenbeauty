import { defineConfig } from 'vite';

// GitHub Pages serves the site at https://<user>.github.io/screenbeauty/,
// so asset URLs must be prefixed with the repo name.
export default defineConfig({
  base: '/screenbeauty/',
});
