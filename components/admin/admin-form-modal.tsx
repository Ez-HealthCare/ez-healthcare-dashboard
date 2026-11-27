"use client";
import { App, Button, Form, Modal } from "antd";
import type { ModalProps } from "antd";
import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useState,
  type ReactNode,
  type ReactElement,
} from "react";

type EditableChild = {
  children?: ReactNode;
  disabled?: boolean;
  form?: { resetFields: () => void };
  onValuesChange?: (...args: unknown[]) => void;
  onClick?: (event: unknown) => void;
  htmlType?: string;
  loading?: boolean;
};
type Props = ModalProps & { pending: boolean; isPending: () => boolean };
export function AdminFormModal({
  pending,
  isPending,
  children,
  onCancel,
  afterClose,
  ...props
}: Props) {
  const { modal } = App.useApp();
  const [dirty, setDirty] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const resetters: Array<() => void> = [];
  const discard = (close: () => void) => {
    if (isPending() || confirming) return;
    const finish = () => {
      for (const reset of resetters) reset();
      setDirty(false);
      close();
    };
    if (!dirty) {
      finish();
      return;
    }
    setConfirming(true);
    modal.confirm({
      title: "Bỏ thay đổi chưa lưu?",
      content: "Các thay đổi trên phiếu này chưa được lưu.",
      okText: "Bỏ thay đổi",
      okButtonProps: { danger: true },
      autoFocusButton: "cancel",
      cancelText: "Tiếp tục chỉnh sửa",
      onOk: finish,
      afterClose: () => {
        setConfirming(false);
      },
    });
  };
  useEffect(() => {
    if (!props.open) return;
    const unload = (event: BeforeUnloadEvent) => {
      if (dirty || isPending()) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    const navigate = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const link = target.closest?.("a[href]") as HTMLAnchorElement | null;
      if (
        !link ||
        (!dirty && !isPending()) ||
        link.target === "_blank" ||
        event.ctrlKey ||
        event.metaKey
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      if (!isPending())
        discard(() => {
          window.location.assign(link.href);
        });
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", navigate, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", navigate, true);
    };
  });
  const enhance = (nodes: ReactNode): ReactNode =>
    Children.map(nodes, (child) => {
      if (!isValidElement<EditableChild>(child)) return child;
      const p = child.props;
      if (child.type === Form) {
        return (
          <TrackedForm
            key={child.key}
            element={child}
            pending={pending}
            onDirty={() => setDirty(true)}
            registerReset={(reset) => {
              resetters.push(reset);
            }}
          >
            {enhance(p.children)}
          </TrackedForm>
        );
      }
      if (child.type === Button) {
        const label = typeof p.children === "string" ? p.children.trim() : "";
        return cloneElement(child, {
          disabled: pending || p.disabled,
          loading: p.htmlType === "submit" ? pending || p.loading : p.loading,
          onClick:
            label === "Hủy" || label === "Quay lại"
              ? (event: unknown) => discard(() => p.onClick?.(event))
              : p.onClick,
          children: enhance(p.children),
        });
      }
      return p.children ? cloneElement(child, { children: enhance(p.children) }) : child;
    });
  return (
    <Modal
      {...props}
      closable={!pending && props.closable !== false}
      keyboard={!pending && props.keyboard !== false}
      mask={{ ...(typeof props.mask === "object" ? props.mask : {}), closable: !pending }}
      onCancel={(event) => discard(() => onCancel?.(event))}
      afterClose={() => {
        setDirty(false);
        afterClose?.();
      }}
    >
      {enhance(children)}
    </Modal>
  );
}

function TrackedForm({
  element,
  pending,
  onDirty,
  registerReset,
  children,
}: {
  element: ReactElement<EditableChild>;
  pending: boolean;
  onDirty: () => void;
  registerReset: (reset: () => void) => void;
  children: ReactNode;
}) {
  const [ownedForm] = Form.useForm();
  const form = element.props.form || ownedForm;
  useEffect(() => {
    registerReset(() => form.resetFields());
  }, [form, registerReset]);
  return cloneElement(element, {
    form,
    disabled: pending || element.props.disabled,
    onValuesChange: (...args: unknown[]) => {
      onDirty();
      element.props.onValuesChange?.(...args);
    },
    children,
  });
}
