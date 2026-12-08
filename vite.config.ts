import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  if (command === "build" && mode === "production") {
    const apiBaseUrl = env.VITE_API_BASE_URL?.trim();
    if (!apiBaseUrl) {
      throw new Error("VITE_API_BASE_URL must be set for production builds.");
    }

    if (!apiBaseUrl.startsWith("/") || apiBaseUrl.startsWith("//")) {
      let parsedApiUrl: URL;
      try {
        parsedApiUrl = new URL(apiBaseUrl);
      } catch {
        throw new Error("VITE_API_BASE_URL must be an HTTPS URL or a same-origin path.");
      }
      if (parsedApiUrl.protocol !== "https:" || parsedApiUrl.username || parsedApiUrl.password) {
        throw new Error("VITE_API_BASE_URL must use HTTPS and must not contain credentials.");
      }
    }

    if (env.VITE_CASHFREE_MODE !== "production") {
      throw new Error("VITE_CASHFREE_MODE must be production for production builds.");
    }
  }

  return {
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "src")
      }
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom', 'react-router-dom'],
            ui: ['lucide-react', 'framer-motion'],
            utils: ['axios', 'zod', 'zustand', 'uuid'],
            pdf: ['pdf-lib'],
            compression: ['browser-image-compression']
          }
        }
      }
    },
    server: {
      proxy: {
        "/api": "http://127.0.0.1:8000",
      },
    },
  };
});

