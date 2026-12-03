import type { SVGProps } from 'react';

/** The PQN watchtower mark. */
export function TowerMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 64 64" width={24} height={24} fill="currentColor" aria-hidden {...props}>
      <path d="M10 18.6 32 10.5l22 8.1Z" />
      <path fillRule="evenodd" d="M16 20.6h32v13.8H16Zm4 3.4v6h24v-6Z" />
      <rect x="13" y="35.6" width="38" height="3.6" rx=".4" />
      <path d="M19.4 40.6h3.8l-5.4 22h-4Zm21.4 0h3.8l5.6 22h-4Z" />
      <path d="M20.8 46.2 46.6 60.4l1.1-2.2L22 44Zm22.4-2.2-25.6 14.2 1.1 2.2 25.6-14.2Z" />
    </svg>
  );
}
