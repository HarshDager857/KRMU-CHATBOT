import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Compass,
  ExternalLink,
  Info,
  MapPin,
  MessageSquarePlus,
  Phone,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  CAMPUS_LOCATIONS,
  CAMPUS_OVERVIEW,
  PENDING_LOCATION_TEXT,
  UNVERIFIED_LOCATION_SEARCH_MESSAGE,
  formatLocationField,
  isCampusLocationVerified,
  searchCampusLocations,
} from '../data/campusLocations';

interface CampusGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEscalateLocationQuery: (querySeed: string) => void;
}

// Coming later: photo-based location recognition (not implemented yet).

function buildDefaultCampusEmbedUrl(apiKey?: string): string {
  const { lat, lng } = CAMPUS_OVERVIEW.coordinates;
  const trimmedKey = apiKey?.trim() || '';
  if (trimmedKey && trimmedKey.toUpperCase() !== 'NOT_SET') {
    const params = new URLSearchParams({
      key: trimmedKey,
      q: CAMPUS_OVERVIEW.address,
      center: `${lat},${lng}`,
      zoom: '15',
      solution_id: 'gmp_mcp_codeassist_v1_aistudio',
    });
    return `https://www.google.com/maps/embed/v1/place?${params.toString()}`;
  }

  return `https://maps.google.com/maps?q=${lat},${lng}+(${encodeURIComponent(
    CAMPUS_OVERVIEW.campusName,
  )})&z=15&output=embed`;
}

export function CampusGuideModal({
  isOpen,
  onClose,
  onEscalateLocationQuery,
}: CampusGuideModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const clientMapsKey =
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY &&
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY.trim().toUpperCase() !== 'NOT_SET'
      ? import.meta.env.VITE_GOOGLE_MAPS_API_KEY.trim()
      : '';
  const [embedUrl, setEmbedUrl] = useState<string>(() =>
    buildDefaultCampusEmbedUrl(clientMapsKey),
  );

  useEffect(() => {
    if (!isOpen) return;

    // If client env doesn't carry the Maps Embed key, ask backend config endpoint cleanly
    if (!clientMapsKey) {
      fetch('/api/campus-map-config')
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { embedUrl?: string } | null) => {
          if (data?.embedUrl && data.embedUrl.startsWith('https://www.google.com/maps/embed/')) {
            setEmbedUrl(data.embedUrl);
          }
        })
        .catch(() => {
          // Keep standard campus map embed URL
        });
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const matchingLocations = useMemo(
    () => searchCampusLocations(searchQuery),
    [searchQuery],
  );

  const verifiedMatches = useMemo(
    () => matchingLocations.filter((loc) => isCampusLocationVerified(loc)),
    [matchingLocations],
  );

  if (!isOpen) return null;

  const trimmedQuery = searchQuery.trim();
  const hasSearched = trimmedQuery.length > 0;
  const searchHasVerifiedResults = verifiedMatches.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="campus-guide-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <Compass className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="campus-guide-title"
                className="font-display text-base sm:text-lg font-semibold text-krmu-navy dark:text-white"
              >
                Campus guide
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Search verified campus offices &amp; buildings, view the campus map, or open the
                official 360° virtual tour.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Campus guide"
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto chat-scroll p-5 space-y-5">
          {/* Campus Location Search Box */}
          <section aria-label="Search campus locations" className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search departments, library, accounts, admission office, classrooms, hostels..."
                aria-label="Search campus locations"
                className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs text-slate-800 focus:border-krmu-gold focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            {/* Category Quick Selectors */}
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Campus location categories">
              {CAMPUS_LOCATIONS.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSearchQuery(entry.categoryLabel)}
                  className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    trimmedQuery.toLowerCase() === entry.categoryLabel.toLowerCase()
                      ? 'border-krmu-navy bg-krmu-navy text-white dark:border-krmu-gold dark:bg-krmu-gold dark:text-slate-950'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {entry.categoryLabel}
                </button>
              ))}
              {hasSearched && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-500 hover:text-krmu-navy dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Search Result Area */}
            {hasSearched ? (
              searchHasVerifiedResults ? (
                <div className="space-y-3">
                  {verifiedMatches.map((loc) => (
                    <article
                      key={loc.id}
                      className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-2.5 dark:border-emerald-800/60 dark:bg-emerald-950/25"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                            {formatLocationField(loc.name)}
                          </h3>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {loc.categoryLabel}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>Verified by {loc.verifiedBy}</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                        <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900/70">
                          <span className="block text-[10px] font-semibold uppercase text-slate-400">
                            Building
                          </span>
                          <span className="font-medium text-slate-800 dark:text-slate-100">
                            {formatLocationField(loc.building)}
                          </span>
                        </div>
                        <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900/70">
                          <span className="block text-[10px] font-semibold uppercase text-slate-400">
                            Floor
                          </span>
                          <span className="font-medium text-slate-800 dark:text-slate-100">
                            {formatLocationField(loc.floor)}
                          </span>
                        </div>
                        <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900/70">
                          <span className="block text-[10px] font-semibold uppercase text-slate-400">
                            Hours
                          </span>
                          <span className="font-medium text-slate-800 dark:text-slate-100">
                            {formatLocationField(loc.hours)}
                          </span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-700 leading-relaxed dark:text-slate-200">
                        <strong className="text-krmu-navy dark:text-amber-300">
                          Directions:{' '}
                        </strong>
                        {formatLocationField(loc.directions)}
                      </p>

                      <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        Last verified: {loc.lastVerified}
                      </p>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-amber-300 bg-amber-50/85 p-4 space-y-3 dark:border-amber-700/60 dark:bg-amber-950/40">
                  <div className="flex items-start gap-2.5">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                    <div className="space-y-1 text-xs text-amber-950 dark:text-amber-100">
                      <p className="font-semibold">
                        {UNVERIFIED_LOCATION_SEARCH_MESSAGE} (&ldquo;{trimmedQuery}&rdquo;).
                      </p>
                      <p className="leading-relaxed">
                        {PENDING_LOCATION_TEXT}. You can request verified directions from university
                        staff below or explore the campus in the official 360° virtual tour.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onEscalateLocationQuery(
                          `Campus location request: Looking for verified building, floor, hours, or directions for "${trimmedQuery}".`,
                        );
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                      <span>Ask university team (Escalation form)</span>
                    </button>

                    <a
                      href={CAMPUS_OVERVIEW.virtualTourUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-krmu-navy/25 bg-white px-3.5 py-1.5 text-xs font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-900 dark:text-amber-200"
                    >
                      <span>360° Virtual Tour</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              )
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {CAMPUS_LOCATIONS.map((loc) => {
                  const verified = isCampusLocationVerified(loc);
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => setSearchQuery(loc.categoryLabel)}
                      className="flex flex-col items-start justify-between rounded-xl border border-slate-200 bg-white p-3 text-left transition-colors hover:border-krmu-gold hover:bg-krmu-gold-soft/30 dark:border-slate-800 dark:bg-slate-900/70"
                    >
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 shrink-0 text-krmu-navy dark:text-amber-300" />
                        <span className="font-display text-xs font-semibold text-krmu-navy dark:text-white">
                          {verified ? loc.name : loc.categoryLabel}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {verified
                          ? `${formatLocationField(loc.building)} · ${formatLocationField(loc.hours)}`
                          : PENDING_LOCATION_TEXT}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Campus Overview, Verified Links & Embedded Campus Google Map */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-50/80 p-4 flex flex-col justify-between space-y-4 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-krmu-navy dark:text-amber-300" />
                  <div className="text-xs">
                    <p className="font-display font-semibold text-krmu-navy dark:text-white">
                      {CAMPUS_OVERVIEW.campusName}
                    </p>
                    <p className="mt-0.5 text-slate-600 leading-relaxed dark:text-slate-300">
                      {CAMPUS_OVERVIEW.address}
                    </p>
                    <p className="mt-1 font-mono text-[10px] text-slate-400 tabular-nums dark:text-slate-500">
                      {CAMPUS_OVERVIEW.coordinates.lat}° N, {CAMPUS_OVERVIEW.coordinates.lng}° E
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900">
                  <span className="font-medium text-slate-600 dark:text-slate-300">Helpline</span>
                  <a
                    href={`tel:${CAMPUS_OVERVIEW.helpline.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1 font-mono font-semibold text-krmu-navy hover:underline tabular-nums dark:text-amber-300"
                  >
                    <Phone className="h-3 w-3" />
                    <span>{CAMPUS_OVERVIEW.helpline}</span>
                  </a>
                </div>
              </div>

              <div className="space-y-2">
                <a
                  href={CAMPUS_OVERVIEW.virtualTourUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full min-h-[38px] items-center justify-between rounded-xl bg-krmu-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                >
                  <span>360° Virtual Campus Tour</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>

                <a
                  href={CAMPUS_OVERVIEW.campusTourUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full min-h-[38px] items-center justify-between rounded-xl border border-krmu-navy/25 bg-white px-3.5 py-2 text-xs font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-900 dark:text-amber-200"
                >
                  <span>Schedule a Campus Tour</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>

                <a
                  href={CAMPUS_OVERVIEW.transportRoutesPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full min-h-[38px] items-center justify-between rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <span>Transport Bus Routes (PDF)</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-7 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800">
              <iframe
                title="K.R. Mangalam University Campus Map"
                src={embedUrl}
                width="100%"
                height="280"
                style={{ border: 0 }}
                loading="lazy"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                className="h-[280px] sm:h-full min-h-[260px] w-full block"
              />
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Map shows the main campus only. Indoor building details appear here only once verified
            by KRMU staff.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[40px] items-center rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
