export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
      <rect width="512" height="512" rx="112" className="fill-primary" />
      <g className="fill-primary-fg">
        <rect x="96" y="226" width="320" height="60" rx="14" />
        <rect x="112" y="170" width="44" height="172" rx="14" />
        <rect x="356" y="170" width="44" height="172" rx="14" />
        <rect x="72" y="200" width="32" height="112" rx="12" />
        <rect x="408" y="200" width="32" height="112" rx="12" />
        <path d="M256 76c0 0-46 54-46 88a46 46 0 0 0 92 0c0-34-46-88-46-88z" />
      </g>
    </svg>
  );
}
