import { defineConfig } from "@playwright/test";
const port = Number(process.env.TEST_PORT || 4189);
const baseURL = "http://127.0.0.1:" + port;
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.js",
  workers: 1,
  timeout: 60000,
  use: {
    baseURL,
    acceptDownloads: true,
    launchOptions: {
      executablePath: process.env.CHROME_PATH || undefined,
      args: ["--enable-unsafe-swiftshader"],
    },
  },
  webServer: {
    command:
      "node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port " +
      port +
      " --strictPort",
    url: baseURL,
    timeout: 20000,
  },
});
