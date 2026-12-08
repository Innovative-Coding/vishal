import { useState } from "react";
import { ExternalLink, MapPin } from "lucide-react";

type PublicLocationMapProps = {
  latitude: number | string | null | undefined;
  longitude: number | string | null | undefined;
  locationText: string;
};

const isValidCoordinate = (latitude: number, longitude: number) =>
  Number.isFinite(latitude)
  && Number.isFinite(longitude)
  && latitude >= -90
  && latitude <= 90
  && longitude >= -180
  && longitude <= 180;

const parseCoordinate = (value: number | string | null | undefined) => {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim()) return Number(value);
  return null;
};

const PublicLocationMap = ({
  latitude,
  longitude,
  locationText,
}: PublicLocationMapProps) => {
  const [mapExpanded, setMapExpanded] = useState(false);
  const parsedLatitude = parseCoordinate(latitude);
  const parsedLongitude = parseCoordinate(longitude);
  const hasCoordinates = parsedLatitude !== null
    && parsedLongitude !== null
    && isValidCoordinate(parsedLatitude, parsedLongitude);
  const mapsUrl = hasCoordinates
    ? `https://www.google.com/maps/search/?api=1&query=${parsedLatitude},${parsedLongitude}`
    : locationText
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locationText)}`
      : null;

  return (
    <section className="mt-6 rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <h2 className="text-lg font-bold text-[#172033]">House location</h2>
          <p className="mt-1 flex items-start gap-2 text-sm text-slate-600">
            <MapPin size={16} className="mt-0.5 shrink-0 text-[#f45b1c]" />
            <span>{locationText || "Location details available on request"}</span>
          </p>
        </div>
        {mapsUrl && (
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-[#172033] px-3 py-2 text-sm font-semibold text-white hover:bg-slate-700"
          >
            <ExternalLink size={15} />
            {hasCoordinates ? "Open pin in Google Maps" : "Search in Google Maps"}
          </a>
        )}
      </div>
      {hasCoordinates && (
        <>
          <button
            type="button"
            aria-expanded={mapExpanded}
            onClick={() => setMapExpanded((expanded) => !expanded)}
            className="border-t border-slate-100 px-4 py-3 text-sm font-semibold text-blue-700 hover:text-blue-900 sm:px-5"
          >
            {mapExpanded ? "Hide map" : "Show map"}
          </button>
          {mapExpanded && (
            <iframe
              title={`Google Maps location for ${locationText || "property"}`}
              src={`https://www.google.com/maps?q=${parsedLatitude},${parsedLongitude}&z=16&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="h-64 w-full border-0 sm:h-80"
            />
          )}
        </>
      )}
      {!hasCoordinates && (
        <p className="border-t border-slate-100 px-4 py-4 text-sm text-slate-500">
          The owner has not added an exact map pin yet.
        </p>
      )}
    </section>
  );
};

export default PublicLocationMap;
