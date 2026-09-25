import { useState } from 'react';

// Le logo officiel du Ministère de la Santé Publique n'a pas encore été fourni :
// déposer le fichier dans frontend/public/brand/minsante.png (fond transparent)
// suffit à l'afficher partout, sans autre changement de code.
const MINSANTE_SRC = '/brand/minsante.png';

export function CsuLogo({ size = 40, small = false }: { size?: number; small?: boolean }) {
  return (
    <img
      src={small ? '/brand/csu-logo-sm.png' : '/brand/csu-logo.png'}
      alt="CSU — Couverture Santé Universelle"
      height={size}
      style={{ height: size, width: 'auto', display: 'block', flexShrink: 0 }}
    />
  );
}

export function MinsanteLogo({ size = 40 }: { size?: number }) {
  const [absent, setAbsent] = useState(false);
  if (absent) return null;
  return (
    <img
      src={MINSANTE_SRC}
      alt="Ministère de la Santé Publique — Cameroun"
      height={size}
      onError={() => setAbsent(true)}
      style={{ height: size, width: 'auto', display: 'block', flexShrink: 0 }}
    />
  );
}

export function BrandLockup({ size = 44 }: { size?: number }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
      <MinsanteLogo size={size} />
      <CsuLogo size={size} />
    </div>
  );
}

export function TricoloreBar({ height = 4 }: { height?: number }) {
  return (
    <div
      aria-hidden
      style={{
        height,
        width: '100%',
        background: 'linear-gradient(90deg, #0c7d41 0 33.33%, #c22127 33.33% 66.66%, #fddf1c 66.66% 100%)',
      }}
    />
  );
}
