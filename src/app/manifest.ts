import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  const portal = process.env.NEXT_PUBLIC_FIXHUB_PORTAL;

  if (portal === "PARTNER") {
    return {
      name: "FixHub Mitra — Partner & B2B Workspace",
      short_name: "FixHub Mitra",
      description:
        "Portal resmi bengkel mitra FixHub untuk antrean servis, Digital Component Seal, B2B Sparepart Hub, dan Dompet Mitra.",
      start_url: "/partner/login",
      display: "standalone",
      background_color: "#057d5e",
      theme_color: "#057d5e",
      orientation: "portrait-primary",
      icons: [
        { src: "/icons/partner-192.png?v=2", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icons/partner-512.png?v=2", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    };
  }

  if (portal === "ADMIN") {
    return {
      name: "FixHub Admin — Curation & Governance",
      short_name: "FixHub Admin",
      description:
        "Portal tata kelola, kurasi mitra bengkel, dan pengawasan rekening Escrow FixHub.",
      start_url: "/admin/login",
      display: "standalone",
      background_color: "#141f35",
      theme_color: "#141f35",
      orientation: "portrait-primary",
      icons: [
        { src: "/icons/admin-192.png?v=2", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icons/admin-512.png?v=2", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    };
  }

  return {
    id: "/fixhub-customer-v2",
    name: "FixHub — Smart Repair Ecosystem",
    short_name: "FixHub",
    description:
      "Platform servis gadget & laptop terpercaya dengan AI Smart Pre-Diagnostics, Digital Component Seal, Pembayaran Escrow, dan E-Warranty.",
    start_url: "/login",
    display: "standalone",
    background_color: "#095bff",
    theme_color: "#095bff",
    orientation: "portrait-primary",
    icons: [
      { src: "/icons/customer-192.png?v=2", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/customer-512.png?v=2", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
