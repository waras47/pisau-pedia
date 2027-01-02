import { readFileSync } from "node:fs";

const features = JSON.parse(
  readFileSync(new URL("./src/shared/config/features.json", import.meta.url), "utf8"),
);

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
      // Pengalihan sementara (307), supaya Google tetap menyimpan alamatnya
      // dan halaman asah bisa diaktifkan lagi kapan saja.
      ...(features.sharpeningService
        ? []
        : [
            {
              source: "/pages/sharpening-repairs",
              destination: "/pages/contact",
              permanent: false,
            },
          ]),
      {
        source: "/collections/sharpening",
        destination: features.sharpeningService
          ? "/pages/sharpening-repairs"
          : "/collections/sharpening-stones",
        permanent: false,
      },
      {
        source: "/en/collections/sharpening",
        destination: features.sharpeningService
          ? "/pages/sharpening-repairs"
          : "/en/collections/sharpening-stones",
        permanent: false,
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
