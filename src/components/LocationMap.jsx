import { LOCATION, mapsDirectionsUrl, mapsEmbedUrl, mapsOpenUrl } from '../data/locationData';
import { ArrowRightIcon, MapPinIcon } from './icons';

/**
 * Google Maps location block: map preview + "Get directions" / "Open in Maps".
 * Edit the location itself in src/data/locationData.js.
 */
export default function LocationMap() {
  return (
    <div className="space-y-3">
      {LOCATION.showMap && (
        <div className="relative overflow-hidden rounded-2xl border border-stone-200 bg-stone-100">
          <iframe
            title={`Map showing ${LOCATION.address}`}
            src={mapsEmbedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="block h-48 w-full border-0"
            allowFullScreen
          />
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <a
          href={mapsDirectionsUrl}
          target="_blank"
          rel="noreferrer"
          className="tap-target flex h-12 items-center justify-center gap-2 rounded-2xl bg-blue-600 text-fluid-sm font-bold text-white shadow-lg shadow-blue-600/15 transition hover:bg-blue-700 active:scale-[0.97]"
        >
          <MapPinIcon className="h-4 w-4" />
          Get directions
        </a>
        <a
          href={mapsOpenUrl}
          target="_blank"
          rel="noreferrer"
          className="tap-target flex h-12 items-center justify-center gap-2 rounded-2xl border border-stone-300 bg-white text-fluid-sm font-bold text-slate-700 transition active:scale-[0.97]"
        >
          Open in Maps
          <ArrowRightIcon className="h-4 w-4" />
        </a>
      </div>
    </div>
  );
}
