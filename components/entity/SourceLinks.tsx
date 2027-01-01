import type { Provenance, Source } from "@/lib/domain/types";

const SOURCE_TYPE_LABEL: Record<Source["sourceType"], string> = {
  bibliographic: "Book or publication",
  archival: "Archival source",
  archaeological: "Archaeological source",
  epigraphic: "Inscription or epigraphic source",
  numismatic: "Numismatic source",
  cartographic: "Cartographic source",
  digital: "Digital reference",
};

function safeExternalUrl(value?: string) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

/** Shows only sources explicitly associated with this record in the database. */
export function SourceLinks({
  provenance,
  sources,
}: {
  provenance: Provenance[];
  sources: Source[];
}) {
  const byId = new Map(sources.map((source) => [source.id, source]));
  const linkedSources = provenance
    .map((entry) => ({ entry, source: byId.get(entry.sourceId) }))
    .filter((item): item is { entry: Provenance; source: Source } => Boolean(item.source))
    .filter((item, index, all) => all.findIndex((candidate) => candidate.source.id === item.source.id) === index);

  if (linkedSources.length === 0) return null;

  return (
    <section className="mt-14 border-t border-border pt-8" aria-labelledby="source-links-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="source-links-heading" className="font-display text-2xl text-ink">Sources &amp; further reading</h2>
        <span className="font-sans text-xs text-ink-muted">
          {linkedSources.length} {linkedSources.length === 1 ? "reference" : "references"}
        </span>
      </div>
      <p className="mt-1 max-w-prose font-sans text-sm text-ink-muted">
        References associated with this record. Follow the links to explore the material in more detail.
      </p>
      <ul className="mt-5 divide-y divide-border border-y border-border">
        {linkedSources.map(({ entry, source }) => {
          const url = safeExternalUrl(source.url);
          return (
            <li key={source.id} className="py-4">
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
                <div className="min-w-0 flex-1">
                  <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                    {SOURCE_TYPE_LABEL[source.sourceType]}
                  </p>
                  <h3 className="mt-1 font-display text-lg text-ink">{source.title}</h3>
                  <p className="mt-1 max-w-prose font-sans text-sm leading-relaxed text-ink-muted">{source.citation}</p>
                  {entry.note && <p className="mt-2 font-sans text-xs text-ink-muted">Relevant to this record: {entry.note}</p>}
                </div>
                {url ? (
                  <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1.5 border-b border-ink/40 pb-0.5 font-sans text-xs font-medium text-ink transition-colors hover:border-territory-selected hover:text-territory-selected">
                    Open source <span aria-hidden>↗</span>
                  </a>
                ) : (
                  <span className="shrink-0 font-sans text-xs text-ink-muted">No online link available</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
