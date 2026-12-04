import type { Metadata } from "next";
import AuthScreen from "@/components/auth/auth-screen";
export const metadata: Metadata = {
  title: "Đăng nhập | EzHealthcare",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <AuthScreen key="login" initialView="login" />;
}
