import type { Metadata } from "next";
import AuthScreen from "@/components/auth/auth-screen";
export const metadata: Metadata = {
  title: "Tạo tài khoản bệnh nhân | EzHealthcare",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <AuthScreen key="register" initialView="register" />;
}
