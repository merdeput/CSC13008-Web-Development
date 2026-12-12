import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({plugins:[react()],root:'client',build:{ssr:'src/entry-server.jsx',outDir:'../dist/server',emptyOutDir:false,rollupOptions:{output:{format:'es'}}}});
