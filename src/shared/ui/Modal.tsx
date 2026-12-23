import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl';
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl' | string;
  className?: string;
}

// Widths as values, capped to the viewport inline. Two Tailwind max-w classes on one element do not combine:
// the one generated last wins, which made every modal as wide as the screen.
const maxWidths = {
  sm: '24rem',
  md: '28rem',
  lg: '32rem',
  xl: '36rem',
  '2xl': '42rem',
  '3xl': '48rem',
  '4xl': '56rem',
  '5xl': '64rem',
  '6xl': '72rem',
};

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'md',
  size,
  className = '',
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const effectiveMaxWidth = (size && size in maxWidths ? size : maxWidth) as keyof typeof maxWidths;

  return createPortal(
    <div
      className="fixed inset-0 z-[999999] flex items-center justify-center p-4 sm:p-6 bg-[#14263F]/70 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
    >
      <div
        style={{ maxWidth: `min(${maxWidths[effectiveMaxWidth] || maxWidths.xl}, calc(100vw - 1.5rem))` }}
        className={`w-full bg-white border border-[#DCE3EC] rounded-xl shadow-xl overflow-hidden flex flex-col max-h-[90dvh] my-auto ${className}`}
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-[#DCE3EC] shrink-0 bg-[#F8FAFC]">
            <h3 className="text-sm sm:text-base font-bold text-[#17263A] tracking-tight min-w-0">{title}</h3>
            <button
              onClick={onClose}
              className="text-[#8491A3] hover:text-[#17263A] p-1.5 rounded-md hover:bg-[#EEF1F6] transition-colors cursor-pointer shrink-0"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="p-4 sm:p-6 overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body
  );
};
export default Modal;

