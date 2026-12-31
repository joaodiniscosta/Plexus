import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// GitHub Pages can't send headers, so the build carries its content security policy in the page.
function contentSecurityPolicy(api) {
  const policy = [
    "default-src 'self'",
    `connect-src 'self' ${api}`.trim(),
    "img-src 'self' data: blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
  return {
    name: "content-security-policy",
    apply: "build",
    transformIndexHtml: () => [
      { tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: policy }, injectTo: "head-prepend" },
    ],
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  return {
    base: "./",
    build: {
      assetsInlineLimit: 0,
      modulePreload: { polyfill: false },
      chunkSizeWarningLimit: 700,
      rolldownOptions: { input: ["index.html", "deploy.html"] },
    },
    plugins: [react(), contentSecurityPolicy(env.VITE_RPC_URL ? new URL(env.VITE_RPC_URL).origin : "")],
    test: { include: ["tests/**/*.test.js"], testTimeout: 30000 },
  };
});
