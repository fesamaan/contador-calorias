import type { NextConfig } from "next";

const config: NextConfig = {
  // PGlite só é usado localmente, quando não há DATABASE_URL.
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingIncludes: { "/*": ["./supabase/migrations/*.sql"] },
};
export default config;
