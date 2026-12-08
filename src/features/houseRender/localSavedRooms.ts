import type { RoomDetailResponse } from "@/api/propertyApi";

const STORAGE_KEY = "rooista.savedRoomIds";
const LEGACY_STORAGE_KEY = "rooista.savedRooms";
const SNAPSHOTS_STORAGE_KEY = "rooista.savedRoomSnapshots";

const readSnapshots = (): Record<number, RoomDetailResponse> => {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(SNAPSHOTS_STORAGE_KEY) || "{}");
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) return {};
    return Object.fromEntries(
      Object.entries(stored).filter(([, room]) => room && typeof room === "object" && Number.isInteger((room as RoomDetailResponse).id)),
    ) as Record<number, RoomDetailResponse>;
  } catch {
    return {};
  }
};

export const getLocalSavedRoomIds = (): number[] => {
  try {
    const storedIds = localStorage.getItem(STORAGE_KEY);
    const ids: number[] = storedIds ? JSON.parse(storedIds) : [];
    const legacyRooms: unknown = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) || "[]");
    if (Array.isArray(legacyRooms)) {
      for (const room of legacyRooms) {
        if (room && typeof room.id === "number") ids.push(room.id);
      }
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
    const uniqueIds = [...new Set(ids.filter((id) => Number.isInteger(id) && id > 0))];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(uniqueIds));
    return uniqueIds;
  } catch {
    return [];
  }
};

export const isLocallySaved = (roomId: number) =>
  getLocalSavedRoomIds().includes(roomId);

export const getLocalSavedRoomSnapshots = (): RoomDetailResponse[] => {
  const snapshots = readSnapshots();
  return getLocalSavedRoomIds().flatMap((roomId) => snapshots[roomId] ? [snapshots[roomId]] : []);
};

export const cacheLocalSavedRoom = (room: RoomDetailResponse) => {
  if (!isLocallySaved(room.id)) return;
  const snapshots = readSnapshots();
  snapshots[room.id] = room;
  try {
    localStorage.setItem(SNAPSHOTS_STORAGE_KEY, JSON.stringify(snapshots));
  } catch {
    // Saved IDs remain usable if the browser cannot store the optional snapshot.
  }
};

export const removeLocalSavedRoom = (roomId: number) => {
  const ids = getLocalSavedRoomIds().filter((id) => id !== roomId);
  const snapshots = readSnapshots();
  delete snapshots[roomId];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  try {
    localStorage.setItem(SNAPSHOTS_STORAGE_KEY, JSON.stringify(snapshots));
  } catch {
    // The ID list is the source of truth; stale snapshots are ignored.
  }
  window.dispatchEvent(new Event("rooista:saved-rooms-changed"));
};

export const toggleLocalSavedRoom = (room: RoomDetailResponse, saved: boolean) => {
  const ids = getLocalSavedRoomIds();
  const nextIds = saved
    ? ids.filter((id) => id !== room.id)
    : [...new Set([...ids, room.id])];
  const snapshots = readSnapshots();
  if (saved) delete snapshots[room.id];
  else snapshots[room.id] = room;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextIds));
  try {
    localStorage.setItem(SNAPSHOTS_STORAGE_KEY, JSON.stringify(snapshots));
  } catch {
    // Saved IDs remain usable if the browser cannot store the optional snapshot.
  }
  window.dispatchEvent(new Event("rooista:saved-rooms-changed"));
};