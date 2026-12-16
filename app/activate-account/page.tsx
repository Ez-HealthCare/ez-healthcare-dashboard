import { redirect } from "next/navigation";
import { getDashboardSession } from "@/services/auth-session.server";
import { ROUTES } from "@/lib/constants/routes";
import { WORKSPACES, workspaceForRole } from "@/lib/constants/workspaces";
import { SessionError, SessionRecovery } from "@/components/auth/workspace-state";
import { ActivateAccountScreen } from "@/components/auth/activate-account-screen";

export default async function ActivateAccountPage() {
  const session = await getDashboardSession();
  if (session.state === "unauthenticated") redirect(ROUTES.LOGIN);
  if (session.state === "refresh-required") return <SessionRecovery />;
  if (session.state === "unavailable") return <SessionError />;
  if (!session.user.mustChangePassword) {
    const workspace = workspaceForRole(session.user.role);
    redirect(workspace ? WORKSPACES[workspace].path : ROUTES.DASHBOARD);
  }
  return <ActivateAccountScreen user={session.user} />;
}
