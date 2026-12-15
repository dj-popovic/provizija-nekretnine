import { defineConfig, configDefaults } from "vitest/config";

export default defineConfig({
  test: {
    env: {
      XML_FEED_URL: "https://test.example.com/feed.xml",
    },
    // `npm run build` compiles the tests into dist/ too — never run those copies
    exclude: [...configDefaults.exclude, "dist/**"],
  },
});
