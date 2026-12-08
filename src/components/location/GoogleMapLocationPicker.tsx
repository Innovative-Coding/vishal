import { useEffect, useRef, useState } from "react";
import { LocateFixed, Map as MapIcon, MapPin, RotateCcw, Satellite } from "lucide-react";
import { PROPERTY_AREA_CENTER } from "./propertyArea";
import {
  loadGoogleMaps,
  type GoogleMap,
  type GoogleMapListener,
  type GoogleMarker,
  type GooglePlaceSelectionEvent,
} from "./googleMapsLoader";

export type PropertyCoordinates = {
  latitude: number;
  longitude: number;
};

type GoogleMapLocationPickerProps = {
  value: PropertyCoordinates | null;
  onChange: (coordinates: PropertyCoordinates | null) => void;
  onAddressSelect?: (address: string) => void;
};

type MapType = "roadmap" | "satellite";

const GoogleMapLocationPicker = ({
  value,
  onChange,
  onAddressSelect,
}: GoogleMapLocationPickerProps) => {
  const [mapOpen, setMapOpen] = useState(false);
  const [mapType, setMapType] = useState<MapType>("roadmap");
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const mapElementRef = useRef<HTMLDivElement>(null);
  const searchElementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<GoogleMap | null>(null);
  const markerRef = useRef<GoogleMarker | null>(null);
  const mapTypeRef = useRef(mapType);
  const onChangeRef = useRef(onChange);
  const onAddressSelectRef = useRef(onAddressSelect);
  const valueRef = useRef(value);
  const validValue = value
    && Number.isFinite(value.latitude)
    && Number.isFinite(value.longitude)
    && value.latitude >= -90
    && value.latitude <= 90
    && value.longitude >= -180
    && value.longitude <= 180
    ? value
    : null;
  const validLatitude = validValue?.latitude;
  const validLongitude = validValue?.longitude;

  useEffect(() => {
    mapTypeRef.current = mapType;
    onChangeRef.current = onChange;
    onAddressSelectRef.current = onAddressSelect;
    valueRef.current = validLatitude === undefined || validLongitude === undefined
      ? null
      : { latitude: validLatitude, longitude: validLongitude };
  }, [mapType, onChange, onAddressSelect, validLatitude, validLongitude]);

  useEffect(() => {
    const mapElement = mapElementRef.current;
    const searchElement = searchElementRef.current;
    if (!mapOpen || !mapElement || !searchElement) return;

    let active = true;
    let mapClickListener: GoogleMapListener | null = null;
    let markerDragListener: GoogleMapListener | null = null;
    let autocomplete: (HTMLElement & { placeholder: string }) | null = null;
    let selectedPlaceListener: ((event: Event) => void) | null = null;

    const initializeMap = async () => {
      const mapsApi = await loadGoogleMaps();
      if (!active) return;

      const map = new mapsApi.maps.Map(mapElement, {
        center: {
          lat: PROPERTY_AREA_CENTER.latitude,
          lng: PROPERTY_AREA_CENTER.longitude,
        },
        zoom: 9,
        mapTypeId: mapTypeRef.current,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
      });
      mapRef.current = map;


      const setPin = (coordinates: PropertyCoordinates, panToPin: boolean) => {
        const position = {
          lat: coordinates.latitude,
          lng: coordinates.longitude,
        };
        if (!markerRef.current) {
          markerRef.current = new mapsApi.maps.Marker({
            map,
            position,
            draggable: true,
          });
          markerDragListener = markerRef.current.addListener("dragend", () => {
            const draggedPosition = markerRef.current?.getPosition();
            if (!draggedPosition) return;
            const nextCoordinates = {
              latitude: draggedPosition.lat(),
              longitude: draggedPosition.lng(),
            };
            valueRef.current = nextCoordinates;
            onChangeRef.current(nextCoordinates);
            setLocationError(null);
          });
        } else {
          markerRef.current.setMap(map);
          markerRef.current.setPosition(position);
        }
        valueRef.current = coordinates;
        onChangeRef.current(coordinates);
        if (panToPin) map.panTo(position);
        setLocationError(null);
      };

      mapClickListener = map.addListener("click", (event) => {
        const point = event.latLng;
        if (!point) return;
        const coordinates = { latitude: point.lat(), longitude: point.lng() };
        setPin(coordinates, false);
      });

      if (valueRef.current) {
        setPin(valueRef.current, false);
      }

      const PlaceAutocompleteElement = mapsApi.maps.places?.PlaceAutocompleteElement;
      if (!PlaceAutocompleteElement) {
        throw new Error("Google Places is unavailable. Enable the Places API for this key.");
      }
      autocomplete = new PlaceAutocompleteElement({
        includedRegionCodes: ["in"],
      });
      autocomplete.placeholder = "Search for a property address";
      searchElement.replaceChildren(autocomplete);

      selectedPlaceListener = (event) => {
        void (async () => {
          try {
            const selection = event as GooglePlaceSelectionEvent;
            const place = selection.placePrediction?.toPlace();
            if (!place) {
              setLocationError("Choose a place from the Google Maps suggestions.");
              return;
            }
            await place.fetchFields({
              fields: ["displayName", "formattedAddress", "location"],
            });
            if (!active || !place.location) {
              setLocationError("Google Maps did not return coordinates for that place.");
              return;
            }
            const coordinates = {
              latitude: place.location.lat(),
              longitude: place.location.lng(),
            };
            setPin(coordinates, true);
            const address = place.formattedAddress
              || (typeof place.displayName === "string"
                ? place.displayName
                : place.displayName?.text);
            if (address) onAddressSelectRef.current?.(address);
          } catch {
            setLocationError("Google Maps could not find that place. Try another search.");
          }
        })();
      };
      autocomplete.addEventListener("gmp-select", selectedPlaceListener);
    };

    void initializeMap().catch((error: unknown) => {
      if (active) {
        setLocationError(
          error instanceof Error ? error.message : "Google Maps could not initialize.",
        );
      }
    });

    return () => {
      active = false;
      mapClickListener?.remove();
      markerDragListener?.remove();
      markerRef.current?.setMap(null);
      markerRef.current = null;
      if (autocomplete && selectedPlaceListener) {
        autocomplete.removeEventListener("gmp-select", selectedPlaceListener);
      }
      autocomplete?.remove();
      mapRef.current = null;
      searchElement.replaceChildren();
    };
  }, [mapOpen]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setMapTypeId(mapType);
  }, [mapType]);

  useEffect(() => {
    const latitude = validLatitude;
    const longitude = validLongitude;
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map) return;
    if (latitude === undefined || longitude === undefined) {
      marker?.setMap(null);
      return;
    }
    if (marker) {
      marker.setMap(map);
      marker.setPosition({ lat: latitude, lng: longitude });
    }
  }, [validLatitude, validLongitude]);

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationError("Location access is not supported by this browser.");
      return;
    }

    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coordinates = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        onChangeRef.current(coordinates);
        setMapOpen(true);
        setLocating(false);
      },
      (error) => {
        setLocationError(error.code === error.PERMISSION_DENIED
          ? "Location permission was denied. Search for the address or place the pin on the map."
          : "Unable to determine your location. Search for the address or place the pin on the map.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  };

  const clearPin = () => {
    onChangeRef.current(null);
    onAddressSelectRef.current?.("");
    valueRef.current = null;
    setLocationError(null);
  };

  const displayedLocationError = locationError;

  return (
    <section aria-label="Google Maps property location" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-700">Find property on Google Maps</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={useCurrentLocation}
            disabled={locating}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-blue-400 disabled:opacity-50"
          >
            <LocateFixed size={14} />{locating ? "Locating..." : "Use my location"}
          </button>
          {validValue && (
            <button
              type="button"
              onClick={clearPin}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-slate-400"
            >
              <RotateCcw size={14} />Clear pin
            </button>
          )}
          {mapOpen && (
            <button
              type="button"
              onClick={() => setMapOpen(false)}
              className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-slate-400"
            >
              Done
            </button>
          )}
        </div>
      </div>

      {!mapOpen ? (
        <button
          type="button"
          onClick={() => setMapOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-700 hover:border-blue-400"
        >
          <MapPin size={14} />{validValue ? "Change location on Google Maps" : "Search or pick a location"}
        </button>
      ) : (
        <div className="space-y-2">
          <div ref={searchElementRef} className="min-h-12" />
          <div className="flex gap-2">
            <button
              type="button"
              aria-pressed={mapType === "roadmap"}
              onClick={() => setMapType("roadmap")}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-semibold ${mapType === "roadmap" ? "border-blue-300 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-600"}`}
            >
              <MapIcon size={14} />Map
            </button>
            <button
              type="button"
              aria-pressed={mapType === "satellite"}
              onClick={() => setMapType("satellite")}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-semibold ${mapType === "satellite" ? "border-blue-300 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-600"}`}
            >
              <Satellite size={14} />Satellite
            </button>
          </div>
          <div ref={mapElementRef} className="h-[300px] w-full overflow-hidden rounded-md border border-slate-200 bg-slate-100" />
        </div>
      )}

      {validValue
        ? <p className="text-xs text-slate-600">Pinned at {validValue.latitude.toFixed(6)}, {validValue.longitude.toFixed(6)}. Drag the pin to adjust it.</p>
        : <p className="text-xs text-slate-500">Use your location or search and place the pin precisely. You can drag it afterward.</p>}
      {displayedLocationError && <p role="status" className="text-xs text-amber-700">{displayedLocationError}</p>}
    </section>
  );
};

export default GoogleMapLocationPicker;
