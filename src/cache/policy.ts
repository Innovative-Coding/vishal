export const CACHE_SCHEMA_VERSION = 3;
export const CACHE_DATABASE_NAME = "rooista-local-cache";
export const TEMPORARY_ROOM_CACHE_TTL_MS = 10 * 60 * 1000;

export type CacheResource =
  | "user-dashboard-page"
  | "owner-dashboard"
  | "admin-dashboard-stats"
  | "public-room-list"
  | "upcoming-room-list"
  | "room-detail"
  | "house-previews"
  | "house-rooms";

type CachePolicy = {
  store: "persistent" | "temporary";
  ttlMs: number | null;
  maxEntries: number;
  maxPayloadBytes: number;
};

export const CACHE_POLICIES: Record<CacheResource, CachePolicy> = {
  "user-dashboard-page": {
    store: "persistent",
    ttlMs: null,
    maxEntries: 1,
    maxPayloadBytes: 256 * 1024,
  },
  "owner-dashboard": {
    store: "persistent",
    ttlMs: null,
    maxEntries: 1,
    maxPayloadBytes: 256 * 1024,
  },
  "admin-dashboard-stats": {
    store: "persistent",
    ttlMs: null,
    maxEntries: 1,
    maxPayloadBytes: 16 * 1024,
  },
  "public-room-list": {
    store: "temporary",
    ttlMs: TEMPORARY_ROOM_CACHE_TTL_MS,
    maxEntries: 20,
    maxPayloadBytes: 512 * 1024,
  },
  "upcoming-room-list": {
    store: "temporary",
    ttlMs: TEMPORARY_ROOM_CACHE_TTL_MS,
    maxEntries: 20,
    maxPayloadBytes: 512 * 1024,
  },
  "room-detail": {
    store: "temporary",
    ttlMs: TEMPORARY_ROOM_CACHE_TTL_MS,
    maxEntries: 50,
    maxPayloadBytes: 512 * 1024,
  },
  "house-previews": {
    store: "temporary",
    ttlMs: TEMPORARY_ROOM_CACHE_TTL_MS,
    maxEntries: 1,
    maxPayloadBytes: 512 * 1024,
  },
  "house-rooms": {
    store: "temporary",
    ttlMs: TEMPORARY_ROOM_CACHE_TTL_MS,
    maxEntries: 20,
    maxPayloadBytes: 512 * 1024,
  },
};

export type CacheScope =
  | { role: "public" }
  | { role: "user" | "owner" | "admin"; accountId: number };
