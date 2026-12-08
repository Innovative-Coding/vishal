import axios from "axios";
import axiosClient from "@/api/axiosClient";

export type GoogleLatLngLiteral = { lat: number; lng: number };
export type GoogleBounds = { north: number; south: number; east: number; west: number };
export type GoogleLatLng = { lat: () => number; lng: () => number };
export type GoogleMapMouseEvent = { latLng?: GoogleLatLng | null };
export type GoogleMapListener = { remove: () => void };

export type GoogleMarker = {
  getPosition: () => GoogleLatLng | null;
  setMap: (map: GoogleMap | null) => void;
  setPosition: (position: GoogleLatLngLiteral) => void;
  addListener: (event: string, handler: () => void) => GoogleMapListener;
};

export type GoogleMap = {
  addListener: (
    event: string,
    handler: (event: GoogleMapMouseEvent) => void,
  ) => GoogleMapListener;
  panTo: (position: GoogleLatLngLiteral) => void;
  setMapTypeId: (mapTypeId: string) => void;
};

export type GooglePlace = {
  displayName?: string | { text: string };
  formattedAddress?: string;
  fetchFields: (options: { fields: string[] }) => Promise<void>;
  location?: GoogleLatLng;
};

export type GooglePlaceSelectionEvent = Event & {
  placePrediction?: { toPlace: () => GooglePlace };
};

export type GoogleMapsApi = {
  maps: {
    Map: new (
      element: HTMLElement,
      options: {
        center: GoogleLatLngLiteral;
        zoom: number;
        mapTypeId: string;
        mapTypeControl: boolean;
        streetViewControl: boolean;
        fullscreenControl: boolean;
        restriction?: { latLngBounds: GoogleBounds; strictBounds: boolean };
      },
    ) => GoogleMap;
    Marker: new (options: {
      map: GoogleMap;
      position: GoogleLatLngLiteral;
      draggable: boolean;
    }) => GoogleMarker;
    Polygon: new (options: {
      map: GoogleMap;
      paths: GoogleLatLngLiteral[];
      strokeColor: string;
      strokeOpacity: number;
      strokeWeight: number;
      fillColor: string;
      fillOpacity: number;
    }) => { setMap: (map: GoogleMap | null) => void };
    places?: {
      PlaceAutocompleteElement: new (options: {
        includedRegionCodes: string[];
      }) => HTMLElement & { placeholder: string };
    };
  };
};

declare global {
  interface Window {
    google?: GoogleMapsApi;
  }
}

let mapsPromise: Promise<GoogleMapsApi> | null = null;
let apiKeyPromise: Promise<string> | null = null;

const loadApiKey = (): Promise<string> => {
  const viteApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim();
  if (viteApiKey) return Promise.resolve(viteApiKey);

  if (!apiKeyPromise) {
    apiKeyPromise = axiosClient
      .get<{ google_maps_api_key?: string }>("properties/maps-config/", {
        suppressGlobalErrorToast: true,
      })
      .then(({ data }) => {
        const apiKey = data.google_maps_api_key?.trim();
        if (!apiKey) {
          throw new Error("Google Maps is not configured on this server.");
        }
        return apiKey;
      })
      .catch((error: unknown) => {
        apiKeyPromise = null;
        if (axios.isAxiosError<{ detail?: string }>(error)) {
          const detail = error.response?.data?.detail;
          if (typeof detail === "string" && detail.trim()) {
            throw new Error(detail);
          }
        }
        throw error;
      });
  }
  return apiKeyPromise;
};

const getLoadedMaps = (): GoogleMapsApi => {
  const maps = window.google;
  if (!maps?.maps?.places?.PlaceAutocompleteElement) {
    throw new Error("Google Maps could not load. Check the Maps JavaScript and Places API settings.");
  }
  return maps;
};

export const loadGoogleMaps = async (): Promise<GoogleMapsApi> => {
  if (window.google?.maps?.places?.PlaceAutocompleteElement) {
    return window.google;
  }
  if (mapsPromise) return mapsPromise;
  const apiKey = await loadApiKey();
  if (mapsPromise) return mapsPromise;

  mapsPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const scriptUrl = new URL("https://maps.googleapis.com/maps/api/js");
    scriptUrl.searchParams.set("key", apiKey);
    scriptUrl.searchParams.set("v", "weekly");
    scriptUrl.searchParams.set("libraries", "places");
    scriptUrl.searchParams.set("language", "en");
    scriptUrl.searchParams.set("region", "IN");
    script.src = scriptUrl.toString();
    script.async = true;
    script.defer = true;
    script.dataset.googleMapsApi = "true";
    script.addEventListener("load", () => {
      try {
        resolve(getLoadedMaps());
      } catch (error) {
        mapsPromise = null;
        script.remove();
        reject(error);
      }
    }, { once: true });
    script.addEventListener("error", () => {
      mapsPromise = null;
      script.remove();
      reject(new Error("Google Maps failed to load. Check the API key and network access."));
    }, { once: true });
    document.head.appendChild(script);
  });

  return mapsPromise;
};
