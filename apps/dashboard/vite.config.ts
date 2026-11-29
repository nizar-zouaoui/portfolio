import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import fs from "fs";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  base: "/dashboard",

  // Environment: the source reads only import.meta.env.VITE_JWT_EXPIRES_IN.
  // Vite exposes VITE_-prefixed variables (from the shell and the .env files
  // in this folder) and inlines only the ones the code references, so no other
  // variable of the build machine reaches the bundle.

  resolve: {
    // Bare imports such as "contexts/AuthContext" resolve through the
    // tsconfig "paths" catch-all (replaces vite-tsconfig-paths).
    tsconfigPaths: true,
  },

  build: {
    outDir: "build",

    // Performance optimizations
    target: "esnext",
    // Vite 8 minifies JS with Oxc and CSS with Lightning CSS by default.
    cssMinify: true,

    // Bundle optimization (Rolldown)
    rolldownOptions: {
      output: {
        // Same chunks as the former Rollup manualChunks object, which Rolldown
        // no longer accepts. Each group also takes the modules its packages
        // depend on, as manualChunks did; the library groups take priority so
        // that the ui and sdk groups do not absorb them.
        codeSplitting: {
          groups: [
            {
              name: "vendor",
              priority: 2,
              test: /[\\/]node_modules[\\/](react|react-dom|react-router)[\\/]/,
            },
            {
              name: "ui",
              priority: 1,
              test: /[\\/]packages[\\/]browser[\\/]ui[\\/]/,
            },
            {
              name: "query",
              priority: 2,
              test: /[\\/]node_modules[\\/]@tanstack[\\/](react-query|query-core)[\\/]/,
            },
            {
              name: "forms",
              priority: 2,
              test: /[\\/]node_modules[\\/]react-hook-form[\\/]/,
            },
            {
              name: "icons",
              priority: 2,
              test: /[\\/]node_modules[\\/]react-icons[\\/]/,
            },
            {
              name: "sdk",
              priority: 1,
              test: /[\\/]packages[\\/]SDK[\\/](auth-sdk|patients-sdk|medical-histories-sdk)[\\/]/,
            },
          ],
        },
        // Optimized chunk file names
        chunkFileNames: (chunkInfo) => {
          const facadeModuleId = chunkInfo.facadeModuleId
            ? chunkInfo.facadeModuleId
                .split("/")
                .pop()
                ?.replace(".tsx", "")
                .replace(".ts", "")
            : "chunk";
          return `js/${facadeModuleId}-[hash].js`;
        },
        assetFileNames: (assetInfo) => {
          const name = assetInfo.names[0] || "asset";
          const info = name.split(".");
          const ext = info[info.length - 1];
          if (/png|jpe?g|svg|gif|tiff|bmp|ico/i.test(ext)) {
            return `img/[name]-[hash][extname]`;
          }
          if (/css/i.test(ext)) {
            return `css/[name]-[hash][extname]`;
          }
          return `assets/[name]-[hash][extname]`;
        },
        // Oxc minifier options, replacing the former terser options and
        // esbuild.drop: remove console.* calls and debugger statements from
        // production builds.
        minify: {
          compress: {
            dropConsole: mode === "production",
            dropDebugger: mode === "production",
          },
        },
      },
    },

    // Source maps only in development
    sourcemap: mode === "development",
  },

  // Tailwind CSS 4 runs as a Vite plugin (no PostCSS config).
  plugins: [react(), tailwindcss()],

  server: {
    port: 3002,

    // Performance settings
    fs: {
      strict: true,
    },

    // HTTPS configuration
    https:
      process.env.NODE_ENV === "production"
        ? undefined
        : {
            cert: fs.readFileSync("../../nginx/cert/localhost3000.crt"),
            key: fs.readFileSync("../../nginx/cert/localhost3000.key"),
          },
  },

  // Dependency optimization
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-router",
      "@tanstack/react-query",
      "react-hook-form",
      "date-fns",
    ],
    exclude: [
      // Exclude large dependencies that should be loaded on demand
    ],
  },

  define: {
    // Define global constants
    __DEV__: mode === "development",
  },
}));
