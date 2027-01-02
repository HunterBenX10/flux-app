import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [{ source: "/dashboard/budgets", destination: "/dashboard/plan", permanent: false }];
  },
};

export default nextConfig;
