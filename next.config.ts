import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Loads the i18n request config from ./i18n/request.ts (the default path).
const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  turbopack: { root: __dirname },
  async redirects() {
    return [
      { source: "/:locale(en|ar)/purchases/:path*", destination: "/:locale/products", permanent: true },
      { source: "/purchases/:path*", destination: "/products", permanent: true },
    ];
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com", port: "", pathname: "/**" }],
  },
};

export default withNextIntl(nextConfig);
