import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "@electric-sql/pglite",
    "pglite-prisma-adapter",
    "@prisma/adapter-pg",
    "pg",
    "unpdf",
    "mammoth",
    "bcryptjs",
  ],
  outputFileTracingIncludes: {
    "/**": [
      "./prisma/init.sql",
      "./node_modules/@electric-sql/pglite/dist/**",
    ],
  },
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
