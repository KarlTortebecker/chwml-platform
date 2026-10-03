import { BRAND } from '../theme/brand';

// Les logos sont des images sur fond blanc : à poser sur une surface blanche
// (ou dans une pastille blanche sur fond sombre).
interface Props {
  size?: number;
  small?: boolean;
}

const image = (src: string, alt: string, size: number): React.ReactElement => (
  <img
    src={src}
    alt={alt}
    height={size}
    style={{ height: size, width: 'auto', display: 'block', flexShrink: 0 }}
  />
);

/** Logo de la santé communautaire (les deux mains). */
export function LogoSanteCommunautaire({ size = 40, small = false }: Props) {
  return image(
    small ? '/brand/sante-communautaire-sm.png' : '/brand/sante-communautaire.png',
    'Santé communautaire',
    size,
  );
}

/** Armoiries du Cameroun, avec la mention MINSANTE. */
export function LogoMinsante({ size = 40 }: Props) {
  return image('/brand/armoiries-minsante.png', 'MINSANTE — République du Cameroun', size);
}

/** Logo de la Couverture Santé Universelle, avec la mention MINSANTE. */
export function LogoCsuMinsante({ size = 40, small = false }: Props) {
  return image(
    small ? '/brand/csu-minsante-sm.png' : '/brand/csu-minsante.png',
    'CSU / UHC — MINSANTE',
    size,
  );
}

export function TricoloreBar({ height = 4 }: { height?: number }) {
  return (
    <div
      aria-hidden
      style={{
        height,
        width: '100%',
        background: `linear-gradient(90deg, ${BRAND.vert} 0 33.33%, ${BRAND.rouge} 33.33% 66.66%, ${BRAND.primaire} 66.66% 100%)`,
      }}
    />
  );
}
