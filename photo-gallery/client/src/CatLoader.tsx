type CatLoaderProps = { label: string };

/** A page-level loading state. Individual photo loading stays with ResponsiveImage. */
export function CatLoader({ label }: CatLoaderProps) {
  return <div className="cat-page-loader" role="status" aria-live="polite">
    <svg className="cat-loader-art" viewBox="0 0 112 78" aria-hidden="true">
      <g className="cat-loader-tail" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="5">
        <path d="M29 57c-15 3-18-7-12-13 5-5 13-1 10 5" />
      </g>
      <path className="cat-loader-body" d="M31 57c0-12 10-20 25-20s25 8 25 20v8H31z" fill="currentColor" opacity=".2" />
      <path d="m37 30 2-17 14 10c2-.4 4-.4 6 0l14-10 2 17c5 4 8 10 8 17 0 12-11 21-25 21S33 59 33 47c0-7 1-13 4-17Z" fill="var(--bg-2)" stroke="currentColor" strokeLinejoin="round" strokeWidth="3" />
      <path d="m42 20 1 9 7-5m19-4-1 9-7-5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
      <g className="cat-loader-eyes" fill="currentColor"><ellipse cx="47" cy="42" rx="2.2" ry="3"/><ellipse cx="65" cy="42" rx="2.2" ry="3"/></g>
      <path d="m54 49 2 2 2-2m-2 2c-2 3-5 3-7 1m7-1c2 3 5 3 7 1M34 47l-14-3m14 8-14 1m58-6 14-3m-14 8 14 1" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
      <path className="cat-loader-paw" d="M39 67v4m14-4v4m14-4v4" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="3" />
    </svg>
    <span>{label}<span className="cat-loader-dots" aria-hidden="true">...</span></span>
  </div>;
}
