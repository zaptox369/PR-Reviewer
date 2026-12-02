import React from 'react';

export type SpotlightGlowColor = 'ultra' | 'ember' | 'mint' | 'ice';

interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  glowColor?: SpotlightGlowColor;
}

const GLOW_RGBA: Record<SpotlightGlowColor, string> = {
  ultra: 'rgba(26, 47, 212, 0.22)',
  ember: 'rgba(255, 90, 44, 0.20)',
  mint: 'rgba(31, 169, 138, 0.20)',
  ice: 'rgba(212, 212, 216, 0.12)',
};

export const SpotlightCard: React.FC<SpotlightCardProps> = ({
  glowColor = 'ice',
  className = '',
  style,
  onPointerMove,
  children,
  ...rest
}) => {
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
    onPointerMove?.(e);
  };

  return (
    <div
      className={`spotlight-card ${className}`.trim()}
      style={{
        ['--spot-color' as string]: GLOW_RGBA[glowColor],
        ...style,
      }}
      onPointerMove={handlePointerMove}
      {...rest}
    >
      {children}
    </div>
  );
};
