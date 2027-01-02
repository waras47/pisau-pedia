/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "standalone",
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "http://localhost:8080/api/:path*",
      },
    ];
  },
  async redirects() {
    return [
      // www dan non-www membuka situs yang sama; pakai satu alamat saja.
      // /api dan /_next dilewati supaya tab www yang masih terbuka tetap jalan.
      {
        source: "/:path((?!api/|_next/).*)",
        has: [{ type: "host", value: "www.pisaupedia.com" }],
        destination: "https://pisaupedia.com/:path",
        permanent: true,
      },
      {
        source: "/privacy",
        destination: "/policies/privacy",
        permanent: true,
      },
      {
        source: "/terms",
        destination: "/policies/terms",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
