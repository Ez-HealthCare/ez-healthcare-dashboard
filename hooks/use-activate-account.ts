"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { authService } from "@/services/auth.service";
import { ROUTES } from "@/lib/constants/routes";
import { WORKSPACES, workspaceForRole } from "@/lib/constants/workspaces";
import type { UserProfile } from "@/lib/auth";

export interface ActivateAccountFormValues {
  newPassword: string;
  confirmPassword: string;
}

export function useActivateAccount(user: UserProfile) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);

  const submit = async (values: ActivateAccountFormValues) => {
    if (submitting.current) return;
    if (values.newPassword !== values.confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }
    submitting.current = true;
    setLoading(true);
    setError("");
    try {
      await authService.changeInitialPassword({
        newPassword: values.newPassword,
      });
      const workspace = workspaceForRole(user.role);
      router.replace(workspace ? WORKSPACES[workspace].path : ROUTES.DASHBOARD);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể kích hoạt tài khoản.");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoggingOut(true);
    try {
      await authService.logout();
    } finally {
      router.replace(ROUTES.LOGIN);
      router.refresh();
    }
  };

  return { loading, loggingOut, error, submit, logout };
}
