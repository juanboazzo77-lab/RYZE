import type { ImgHTMLAttributes } from 'react';
import logo from '../../../public/brand/logo.png';

/** En la app reemplaza a `next/image` en las pantallas compartidas: las imágenes propias van dentro de la app. */
const BUNDLED: Record<string, string> = { '/brand/logo.png': logo };

export default function Image({ src, alt, ...rest }: ImgHTMLAttributes<HTMLImageElement> & { src: string }) {
  return <img {...rest} src={BUNDLED[src] ?? src} alt={alt ?? ''} />;
}
