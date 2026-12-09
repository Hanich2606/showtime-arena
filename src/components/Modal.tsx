import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { create } from 'zustand';
import { Button, cx } from './ui';

export function Modal({
  open,
  onClose,
  title,
  icon,
  children,
  width = 'max-w-2xl',
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
  width?: string;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            className={cx('glass-strong flex max-h-[90vh] w-full flex-col overflow-hidden rounded-[28px]', width)}
            initial={{ y: 30, scale: 0.96, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 20, scale: 0.97, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          >
            <div className="flex items-center gap-3 border-b border-white/10 px-6 py-4">
              {icon && <div className="text-electric">{icon}</div>}
              <h2 className="flex-1 font-display text-lg font-bold">{title}</h2>
              <button onClick={onClose} className="grid h-9 w-9 cursor-pointer place-items-center rounded-xl text-white/60 hover:bg-white/10 hover:text-white" aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
            {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 px-6 py-4">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ── Promise-based confirmation dialog ───────────────────────

interface ConfirmReq {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary' | 'gold' | 'mystery' | 'success';
  resolve: (v: boolean) => void;
}

const useConfirmStore = create<{ req: ConfirmReq | null }>(() => ({ req: null }));

export function confirmDialog(opts: Omit<ConfirmReq, 'resolve'>): Promise<boolean> {
  return new Promise((resolve) => useConfirmStore.setState({ req: { ...opts, resolve } }));
}

export function ConfirmHost() {
  const req = useConfirmStore((s) => s.req);
  const close = (v: boolean) => {
    req?.resolve(v);
    useConfirmStore.setState({ req: null });
  };
  return (
    <Modal
      open={!!req}
      onClose={() => close(false)}
      title={req?.title ?? ''}
      icon={<AlertTriangle size={20} className={req?.tone === 'danger' ? 'text-red-400' : 'text-gold'} />}
      width="max-w-lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => close(false)}>
            {req?.cancelLabel ?? 'Cancel'}
          </Button>
          <Button variant={req?.tone ?? 'primary'} onClick={() => close(true)} autoFocus>
            {req?.confirmLabel ?? 'Confirm'}
          </Button>
        </>
      }
    >
      <div className="text-[15px] leading-relaxed text-white/75">{req?.message}</div>
    </Modal>
  );
}
