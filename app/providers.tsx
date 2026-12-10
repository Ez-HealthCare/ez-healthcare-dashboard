"use client";

import { App, ConfigProvider } from "antd";
import viVN from "antd/locale/vi_VN";
import { useEffect, type PropsWithChildren } from "react";

import { APP_THEME } from "@/lib/constants/theme";

// A new protected interaction replaces feedback from the preceding action.
// Keep this at the shared provider so every role and confirmation uses one policy.
function DialogFeedbackBoundary() {
  const { message } = App.useApp();
  useEffect(() => {
    let previous = new Set<Element>();
    const sync = () => {
      const current = new Set(
        Array.from(
          document.querySelectorAll(".ant-modal, .ant-popconfirm, .ant-drawer-content")
        ).filter(
          (element) =>
            element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden"
        )
      );
      if (Array.from(current).some((element) => !previous.has(element))) message.destroy();
      previous = current;
    };
    const observer = new MutationObserver(sync);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "hidden"],
    });
    sync();
    return () => observer.disconnect();
  }, [message]);
  return null;
}

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <ConfigProvider locale={viVN} theme={APP_THEME}>
      <App message={{ maxCount: 1 }}>
        <DialogFeedbackBoundary />
        {children}
      </App>
    </ConfigProvider>
  );
}
