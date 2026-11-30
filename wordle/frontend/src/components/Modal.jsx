import { useEffect } from 'react';

export default function Modal({ title, children, onClose }) {
  useEffect(() => {
    if (!onClose) return undefined;
    const handle = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div role="dialog" aria-modal="true" aria-label={title} className="animate-rise w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-800">
        {title && <h2 className="mb-3 text-2xl font-bold">{title}</h2>}
        {children}
      </div>
    </div>
  );
}
