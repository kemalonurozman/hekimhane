/** Arama sonucunda kartın neden listelendiği (ör. "Hizmetler: İmplant"). Hook yok → server/client ortak. */
export default function AramaNedeni({ neden }: { neden?: string | null }) {
  if (!neden) return null;
  return (
    <p className="hk-doctor__neden" title={neden}>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
      </svg>
      <span>{neden}</span>
    </p>
  );
}
