import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/landing-page";
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3001"),
  title: "EzHealthcare — Cổng khám bệnh cho người bệnh",
  description:
    "Theo dõi hành trình khám tại viện, thời gian chờ dự kiến và hồ sơ theo lượt. Tạo tài khoản bệnh nhân và lấy số khi có mặt tại viện.",
  other: { "page-type": "software", "site-kind": "software" },
  openGraph: {
    title: "EzHealthcare — Hành trình khám và hồ sơ của bạn",
    description: "Theo dõi lượt khám tại viện, hàng đợi và hồ sơ theo từng lượt.",
    type: "website",
    images: [{ url: "/landing/share.jpg", width: 1440, height: 900 }],
  },
  twitter: { card: "summary_large_image" },
};
export default function Page() {
  return <LandingPage />;
}
