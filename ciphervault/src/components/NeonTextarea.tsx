import { useEffect, useRef } from 'react';
import { useTheme } from '../lib/theme-context';

interface Props {
  value: string;
  onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  readOnly?: boolean;
  placeholder?: string;
  className?: string;
  spellCheck?: boolean;
  style?: React.CSSProperties;
}

export default function NeonTextarea({ className = '', style = {}, ...props }: Props) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { neonGlow, neonIntensity, neonBorderPulse, neonCorners, mode } = useTheme();

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const i = neonIntensity / 100;
    const isDark = mode === 'dark';

    if (!neonGlow) {
      wrapper.style.boxShadow = 'none';
      wrapper.style.borderColor = isDark ? '#1f1f1f' : '#e5e5e5';
      // Remove corners
      wrapper.querySelectorAll('.neon-corner-dot').forEach(el => el.remove());
      return;
    }

    // Border color
    wrapper.style.borderColor = `rgba(var(--accent-rgb), ${0.3 + i * 0.6})`;

    // Glow
    const glowSpread1 = Math.round(4 + i * 16);
    const glowSpread2 = Math.round(2 + i * 30);
    wrapper.style.boxShadow = [
      `0 0 ${glowSpread1}px rgba(var(--accent-rgb), ${0.15 + i * 0.4})`,
      `0 0 ${glowSpread2}px rgba(var(--accent-rgb), ${0.05 + i * 0.15})`,
      `inset 0 0 ${Math.round(2 + i * 8)}px rgba(var(--accent-rgb), ${0.02 + i * 0.08})`,
    ].join(', ');

    // Pulse animation
    if (neonBorderPulse) {
      wrapper.style.animation = `neonPulse ${2.5 - i * 1.2}s ease-in-out infinite`;
    } else {
      wrapper.style.animation = 'none';
    }

    // Corner dots
    wrapper.querySelectorAll('.neon-corner-dot').forEach(el => el.remove());
    if (neonCorners && neonIntensity > 20) {
      const positions = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
      positions.forEach((pos, idx) => {
        const dot = document.createElement('div');
        dot.className = 'neon-corner-dot';
        dot.style.cssText = `
          position: absolute; width: 8px; height: 8px; border-radius: 50%;
          background: var(--accent-glow);
          box-shadow: 0 0 ${4 + i * 8}px var(--accent-glow), 0 0 ${8 + i * 16}px rgba(var(--accent-rgb), 0.4);
          pointer-events: none; z-index: 5;
          animation: cornerPulse 2s ease-in-out ${idx * 0.4}s infinite;
          ${pos.includes('top') ? 'top: -4px;' : 'bottom: -4px;'}
          ${pos.includes('left') ? 'left: -4px;' : 'right: -4px;'}
        `;
        wrapper.appendChild(dot);
      });
    }
  }, [neonGlow, neonIntensity, neonBorderPulse, neonCorners, mode]);

  return (
    <div ref={wrapperRef} className={`relative rounded-lg transition-colors ${className}`} style={{ ...style, border: '1px solid' }}>
      <textarea
        ref={textareaRef}
        className="w-full h-full bg-transparent rounded-lg p-3 text-xs font-mono resize-none outline-none"
        style={{ color: 'inherit', border: 'none', minHeight: '100%' }}
        {...props}
      />
    </div>
  );
}
