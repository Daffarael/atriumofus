import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  assetsInclude: ['**/*.hdr', '**/*.glb', '**/*.gltf'],
  build: {
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/three/')) return 'three-core';
          if (
            id.includes('@react-three/') ||
            id.includes('node_modules/postprocessing') ||
            id.includes('node_modules/n8ao')
          ) {
            return 'r3f-stack';
          }
          if (id.includes('@supabase/')) return 'supabase';
          return undefined;
        },
      },
    },
  },
});
