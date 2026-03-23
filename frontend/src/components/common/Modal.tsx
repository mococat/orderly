import { useEffect, useRef, useState } from 'react';
import type { ReactNode, MouseEvent } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

export function Modal({ isOpen, onClose, title, children }: ModalProps) {
  const [visible, setVisible] = useState(false);
  const [animate, setAnimate] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setVisible(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setAnimate(true);
        });
      });
    } else {
      setAnimate(false);
      const timer = setTimeout(() => setVisible(false), 250);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', handleEsc);
      return () => document.removeEventListener('keydown', handleEsc);
    }
  }, [isOpen, onClose]);

  if (!visible) return null;

  const handleOverlayClick = (e: MouseEvent) => {
    if (e.target === overlayRef.current) onClose();
  };

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 transition-all duration-250"
      style={{
        background: animate ? 'rgba(5,5,10,0.7)' : 'rgba(5,5,10,0)',
        backdropFilter: animate ? 'blur(8px)' : 'blur(0px)',
      }}
    >
      <div
        className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl transition-all duration-250"
        style={{
          background: 'linear-gradient(180deg, #151520 0%, #111118 100%)',
          border: '1px solid rgba(255,255,255,0.06)',
          boxShadow: '0 32px 64px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.02) inset',
          opacity: animate ? 1 : 0,
          transform: animate ? 'scale(1) translateY(0)' : 'scale(0.97) translateY(8px)',
        }}
      >
        {title && (
          <div
            className="flex items-center justify-between px-6 py-4"
            style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}
          >
            <h2 className="text-[15px] font-semibold font-display tracking-[-0.01em]" style={{ color: '#e8e8f0' }}>
              {title}
            </h2>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg transition-all duration-150"
              style={{ color: '#3a3a52' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = '#F6AD55';
                e.currentTarget.style.background = 'rgba(246,173,85,0.08)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = '#3a3a52';
                e.currentTarget.style.background = 'transparent';
              }}
            >
              <X size={18} />
            </button>
          </div>
        )}
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
