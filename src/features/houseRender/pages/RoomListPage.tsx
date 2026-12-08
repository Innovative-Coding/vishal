import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { getPublicRooms, getUpcomingRooms } from "@/api/propertyApi";
import type { RoomDetailResponse } from "@/api/propertyApi";
import { ChevronLeft, ChevronRight, Filter, RotateCcw } from "lucide-react";
import { SaveRoomButton } from "@/components/rooms/SaveRoomButton";
import { isLocallySaved } from "@/features/houseRender/localSavedRooms";
import type { PublicRoomFilters } from "@/api/propertyApi";

const ROOMS_PER_PAGE = 12;
const DEFAULT_SORT: SortOption = "room_number_asc";

const formatRoomType = (roomType: string) =>
  roomType.replaceAll("_", " ").replace(/\b\w/g, (character) => character.toUpperCase());

const roomCountLabel = (count: number, scheduledOnly: boolean) => {
  if (scheduledOnly) return `${count} upcoming ${count === 1 ? "room" : "rooms"}`;
  return `${count} ${count === 1 ? "room" : "rooms"}`;
};

type RoomListItem = {
  propertyId: number;
  propertyName: string;
  city?: string;
  roomId: number;
  roomNumberText: string;
  roomType: string;
  capacity: number;
  monthlyRent?: number;
  deposit?: number | null;
  maintenanceFee?: number;
  images: string[];
  rating: number | null;
  isAvailable: boolean;
  isScheduled: boolean;
  scheduledMoveInAt: string | null;
  isSaved: boolean;
  remainingCapacity: number;
  sourceRoom: RoomDetailResponse;
};

type SortOption = NonNullable<PublicRoomFilters["ordering"]>;

const RoomListPage = ({ scheduledOnly = false }: { scheduledOnly?: boolean }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [rooms, setRooms] = useState<RoomListItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [totalCount, setTotalCount] = useState<number>(0);

  const [filterRoomNo, setFilterRoomNo] = useState<string>("");
  const [filterLocation, setFilterLocation] = useState<string>(() => searchParams.get("location") ?? "");
  const [filterMoveInFrom, setFilterMoveInFrom] = useState("");
  const [filterMoveInTo, setFilterMoveInTo] = useState("");
  const [filterPriceMin, setFilterPriceMin] = useState<string>(() => {
    const value = searchParams.get("min_price");
    return value !== null && Number.isFinite(Number(value)) && Number(value) >= 0 ? value : "";
  });
  const [filterPriceMax, setFilterPriceMax] = useState<string>(() => {
    const value = searchParams.get("max_price");
    return value !== null && Number.isFinite(Number(value)) && Number(value) >= 0 ? value : "";
  });
  const [filterRating, setFilterRating] = useState<number>(0);
  const [sort, setSort] = useState<SortOption>(DEFAULT_SORT);
  const [currentPage, setCurrentPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [debouncedLocation, setDebouncedLocation] = useState(() => searchParams.get("location")?.trim() ?? "");
  const previousFilterKey = useRef("");

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(filterRoomNo.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [filterRoomNo]);
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedLocation(filterLocation.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [filterLocation]);

  const requestFilters = useMemo<PublicRoomFilters>(() => ({
    search: debouncedSearch || undefined,
    location: debouncedLocation || undefined,
    availability: scheduledOnly ? undefined : "available",
    min_price: filterPriceMin ? Number(filterPriceMin) : undefined,
    max_price: filterPriceMax ? Number(filterPriceMax) : undefined,
    min_rating: filterRating || undefined,
    ordering: sort,
    move_in_from: scheduledOnly ? filterMoveInFrom || undefined : undefined,
    move_in_to: scheduledOnly ? filterMoveInTo || undefined : undefined,
  }), [debouncedSearch, debouncedLocation, filterPriceMin, filterPriceMax, filterRating, sort, scheduledOnly, filterMoveInFrom, filterMoveInTo]);
  const requestFilterKey = JSON.stringify(requestFilters);

  useEffect(() => {
    if (previousFilterKey.current !== requestFilterKey) {
      previousFilterKey.current = requestFilterKey;
      if (currentPage !== 1) {
        setCurrentPage(1);
        return;
      }
    }
    let active = true;
    const loadRooms = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = scheduledOnly
          ? await getUpcomingRooms(currentPage, ROOMS_PER_PAGE, requestFilters)
          : await getPublicRooms(currentPage, ROOMS_PER_PAGE, requestFilters);

        const mappedRooms = response.results
          .filter((room: RoomDetailResponse) => scheduledOnly || (
            room.status === "available" && room.is_available && !room.is_scheduled
          ))
          .map((room: RoomDetailResponse) => ({
            propertyId: room.property_id ?? room.id,
            propertyName: room.property_name,
            city: room.location?.city || undefined,
            roomId: room.id,
            roomNumberText: room.room_number,
            roomType: room.room_type,
            capacity: room.capacity,
            monthlyRent: room.monthly_rent,
            deposit: room.deposit,
            maintenanceFee: room.maintenance_fee,
            images: room.images?.map((img) => img.image).filter(Boolean) as string[],
            rating: room.average_rating,
            isAvailable: room.is_available,
            isScheduled: room.is_scheduled,
            scheduledMoveInAt: room.scheduled_move_in_at,
            isSaved: isLocallySaved(room.id),
            remainingCapacity: room.remaining_capacity,
            sourceRoom: room,
          }));

        if (active) {
          setRooms(mappedRooms);
          setTotalCount(response.count);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Unable to load room list");
      } finally {
        if (active) setLoading(false);
      }
    };

    loadRooms();
    return () => {
      active = false;
    };
  }, [currentPage, requestFilters, requestFilterKey, scheduledOnly]);

  const totalPages = Math.max(1, Math.ceil(totalCount / ROOMS_PER_PAGE));
  const activeFilterCount = [
    debouncedSearch,
    debouncedLocation,
    scheduledOnly && filterMoveInFrom,
    scheduledOnly && filterMoveInTo,
    filterPriceMin,
    filterPriceMax,
    filterRating > 0,
  ].filter(Boolean).length;

  useEffect(() => {
    if (totalPages > 0 && currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  return (
    <div className="min-h-screen bg-[#f8fafc] px-4 py-6 text-[#172033] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-5 border-b border-slate-200 pb-4">
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{scheduledOnly ? "Upcoming rooms" : "Browse rooms"}</h1>
          <p className="mt-1 text-sm text-slate-600">{scheduledOnly ? "Browse upcoming rooms by room number or move-in date." : "Browse available rooms by room number, location, and monthly rent."}</p>
        </div>

        <div className="mb-3 flex items-center justify-between gap-3 xl:hidden">
          <p className="text-sm text-slate-600">{roomCountLabel(totalCount, scheduledOnly)}</p>
          <button type="button" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen} aria-controls="room-filters" className="inline-flex items-center gap-2 rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-sm font-semibold text-[#c2410c] shadow-sm hover:bg-orange-100">
            <Filter size={16} /> Filters{activeFilterCount > 0 ? ` · ${activeFilterCount}` : ""}
          </button>
        </div>

        <div className="grid items-start gap-5 xl:grid-cols-[260px_minmax(0,1fr)]">
          <aside id="room-filters" className={`${filtersOpen ? "block" : "hidden"} rounded-xl border border-slate-200 bg-white p-4 xl:sticky xl:top-4 xl:block`}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Filters</h2>
              <button type="button" onClick={() => { setFilterRoomNo(""); setFilterLocation(""); setFilterPriceMin(""); setFilterPriceMax(""); setFilterRating(0); setFilterMoveInFrom(""); setFilterMoveInTo(""); setSort(DEFAULT_SORT); setCurrentPage(1); }} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-orange-700"><RotateCcw size={13} />Reset</button>
            </div>

            <div className="space-y-3.5">
              <label className="block text-xs font-medium text-slate-700">Room, property, or ID
                <input value={filterRoomNo} onChange={(event) => setFilterRoomNo(event.target.value)} placeholder="Search rooms" className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100" />
              </label>
              <label className="block text-xs font-medium text-slate-700">Location
                <input value={filterLocation} onChange={(event) => setFilterLocation(event.target.value)} placeholder="City, area, or state" className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100" />
              </label>
              {scheduledOnly && <div className="grid grid-cols-2 gap-2">
                <label className="block text-xs font-medium text-slate-700">Move-in from<input type="date" value={filterMoveInFrom} onChange={(event) => setFilterMoveInFrom(event.target.value)} className="mt-1.5 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs text-slate-900" /></label>
                <label className="block text-xs font-medium text-slate-700">Move-in to<input type="date" value={filterMoveInTo} onChange={(event) => setFilterMoveInTo(event.target.value)} className="mt-1.5 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs text-slate-900" /></label>
              </div>}
              <div>
                <p className="text-xs font-medium text-slate-700">Rent range (₹)</p>
                <div className="mt-1.5 flex gap-2">
                  <input type="number" min="0" value={filterPriceMin} onChange={(event) => setFilterPriceMin(event.target.value)} className="w-1/2 min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400" placeholder="Min" aria-label="Minimum rent" />
                  <input type="number" min="0" value={filterPriceMax} onChange={(event) => setFilterPriceMax(event.target.value)} className="w-1/2 min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400" placeholder="Max" aria-label="Maximum rent" />
                </div>
              </div>
              <label className="block text-xs font-medium text-slate-700">Minimum rating
                <select value={filterRating} onChange={(event) => setFilterRating(Number(event.target.value))} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900">
                  <option value={0}>Any rating</option><option value={1}>1+ stars</option><option value={2}>2+ stars</option><option value={3}>3+ stars</option><option value={4}>4+ stars</option><option value={5}>5 stars</option>
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-700">Sort by
                <select value={sort} onChange={(event) => setSort(event.target.value as SortOption)} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900">
                  <option value="room_number_asc">Room number: ascending</option>
                  {scheduledOnly ? <option value="move_in_asc">Soonest move-in</option> : <><option value="rating_desc">Highest rated</option><option value="rating_asc">Lowest rated</option></>}
                  <option value="price_asc">Lowest rent</option><option value="price_desc">Highest rent</option>
                </select>
              </label>
            </div>
          </aside>

          <section aria-busy={loading}>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-700">
                {roomCountLabel(totalCount, scheduledOnly)} found
              </h2>
              {loading && <span role="status" className="text-xs text-slate-500">Updating results…</span>}
            </div>

            {loading && rooms.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading rooms...</div>
            ) : error ? (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-700">{error}</div>
            ) : rooms.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No rooms match these filters. Try changing or resetting your filters.</div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {rooms.map((room) => {
                  return (
                    <article
                      key={`${room.propertyId}-${room.roomId}`}
                      className="group rounded-xl border border-slate-200 bg-white p-4 transition hover:border-orange-300 hover:shadow-lg"
                    >
                      {room.images.length > 0 && room.images[0] ? (
                        <div className="h-44 w-full overflow-hidden rounded-lg bg-slate-100">
                          <img
                            src={room.images[0]}
                            alt={`${room.roomType} room image`} 
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="h-44 w-full overflow-hidden rounded-lg bg-slate-200 flex items-center justify-center">
                          <img
                            src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 160' preserveAspectRatio='none'%3E%3Crect width='240' height='160' fill='%23e2e8f0'/%3E%3Cpath d='M40 120h160a16 16 0 0 0 16-16V64a16 16 0 0 0-16-16H40a16 16 0 0 0-16 16v40a16 16 0 0 0 16 16Z' fill='%23cbd5e1'/%3E%3Cpath d='M60 76h40a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H60a4 4 0 0 1-4-4V80a4 4 0 0 1 4-4Zm0 34h24a4 4 0 1 1 0 8H60a4 4 0 1 1 0-8Zm58-5l12-16 22 30H76l18-22Z' fill='%239ca3af'/%3E%3C/svg%3E"
                            alt="No image available"
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover opacity-80"
                          />
                        </div>
                      )}
                      <div className="mt-3 flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-lg font-semibold text-slate-900">{room.propertyName}</h3>
                          <p className="text-sm text-slate-600">Room No. {room.roomNumberText} · {formatRoomType(room.roomType)}</p>
                          {room.city && <p className="text-sm text-slate-600">{room.city}</p>}
                          {room.isScheduled && room.scheduledMoveInAt && <p className="mt-1 text-xs font-semibold text-amber-700">Move-in: {new Date(room.scheduledMoveInAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>}
                        </div>
                        <div className="flex items-center gap-2">
                          <SaveRoomButton room={room.sourceRoom} saved={room.isSaved} onChange={(saved) => setRooms((current) => current.map((item) => item.roomId === room.roomId ? { ...item, isSaved: saved } : item))} />
                          <span className={`px-2 py-1 rounded text-xs font-semibold ${room.isScheduled ? "bg-amber-100 text-amber-700" : room.isAvailable ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                            {room.isScheduled ? "Scheduled" : room.isAvailable ? "Available" : "Unavailable"}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 text-sm text-slate-600">
                        <div>Capacity: {room.capacity} · {room.remainingCapacity} {room.remainingCapacity === 1 ? "spot" : "spots"} available</div>
                        <div>{room.rating !== null ? `Rating: ${room.rating.toFixed(1)}` : "No reviews yet"}</div>
                        <div>Monthly rent: {room.monthlyRent != null ? `₹${room.monthlyRent.toLocaleString("en-IN")}` : "Price not listed"}</div>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <button
                          onClick={() => navigate(scheduledOnly ? `/upcoming-rooms/${room.propertyId}/room/${room.roomId}` : `/room/${room.propertyId}/room/${room.roomId}`)}
                          className="rounded-lg border border-orange-200 bg-orange-50 px-3.5 py-2 text-sm font-semibold text-[#c2410c] transition hover:border-[#f45b1c] hover:bg-[#f45b1c] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f45b1c] focus-visible:ring-offset-2"
                        >
                          View room
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {!loading && !error && totalPages > 1 && (
              <nav className="mt-6 flex items-center justify-center gap-2" aria-label="Room pages">
                <button
                  type="button"
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                  disabled={currentPage === 1}
                  className="rounded-md border border-slate-300 bg-white p-2 text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    aria-current={currentPage === page ? "page" : undefined}
                    className={`min-w-9 rounded-md px-3 py-2 text-sm font-semibold transition ${
                      currentPage === page
                        ?                                                                         "bg-[#f45b1c] text-white"
                        : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {page}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                  disabled={currentPage === totalPages}
                  className="rounded-md border border-slate-300 bg-white p-2 text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </nav>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default RoomListPage;
