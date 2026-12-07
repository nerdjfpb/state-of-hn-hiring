import type { NextConfig } from "next";

/*
 * The label review tool (src/app/dev/labels) edits a file of the repository,
 * so it is a page on a development server only. Its file is page.dev.tsx, and
 * that ending names a page only there: a production build has no such route
 * and carries none of its code.
 */
const pageExtensions = [...(process.env.NODE_ENV === "development" ? ["dev.tsx"] : []), "tsx", "ts", "jsx", "js"];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  pageExtensions,
  // No "X-Powered-By: Next.js" on every answer: a reader does not need it.
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
