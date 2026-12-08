import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getPublicRooms } from "@/api/propertyApi";
import type { RoomDetailResponse } from "@/api/propertyApi";
import { Filter } from "lucide-react";

type RoomItem = {
  id: number;
  propertyId: number;
  propertyName: string;
  city: string;
  roomType: string;
  image?: string;
  price: number;
  amenities: string[];
  tag: string;
};

const roomTypeOptions = [
  "All Rooms",
  "Single Room",
  "Shared Room",
  "Studio",
  "Attached Bathroom",
  "Furnished",
];

const amenityOptions = ["Wi-Fi", "Attached Bathroom", "Air Conditioning", "Furnished", "Parking"];
const CARD_AMENITY_LIMIT = 4;

const RoomsPage = () => {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [selectedRoomType, setSelectedRoomType] = useState("All Rooms");
  const [selectedLocation, setSelectedLocation] = useState("Select Location");
  const [selectedBudget, setSelectedBudget] = useState(100000);
  const [sortBy, setSortBy] = useState("Sort by: Newest First");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    const loadRooms = async () => {
      try {
        const pageSize = 50;
        const firstPage = await getPublicRooms(1, pageSize);
        const totalPages = Math.ceil(firstPage.count / pageSize);
        const remainingPages = await Promise.all(
          Array.from({ length: Math.max(totalPages - 1, 0) }, (_, index) =>
            getPublicRooms(index + 2, pageSize),
          ),
        );
        const publicRooms = [firstPage, ...remainingPages]
          .flatMap((page) => page.results)
          .filter((room) => room.is_available);

        const collected: RoomItem[] = publicRooms.map((room: RoomDetailResponse) => ({
          id: room.id,
          propertyId: room.property_id,
          propertyName: room.property_name || "Room",
          city: room.location?.city || "Bangalore",
          roomType: room.room_type || "Single Room",
          image: room.images?.[0]?.image,
          price: Number(room.monthly_rent ?? 0),
          amenities: Array.from(new Set([
            ...(room.amenities || []),
            ...(room.included_services || []),
          ])),
          tag: room.monthly_rent ? "Monthly Only" : "Daily Stay",
        }));

        setRooms(collected);
        setLoadError(null);
      } catch (error) {
        setRooms([]);
        setLoadError(error instanceof Error ? error.message : "Unable to load rooms. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    void loadRooms();
  }, [loadAttempt]);

  const filteredRooms = useMemo(() => {
    return rooms
      .filter((room) => {
        const matchesType =
          selectedRoomType === "All Rooms" ||
          room.roomType.toLowerCase().includes(selectedRoomType.toLowerCase().replace(" ", "")) ||
          (selectedRoomType === "Attached Bathroom" && room.amenities.includes("Attached Bathroom")) ||
          (selectedRoomType === "Furnished" && room.amenities.includes("Furnished"));

        const matchesLocation =
          selectedLocation === "Select Location" || room.city.toLowerCase().includes(selectedLocation.toLowerCase());

        const matchesBudget = room.price <= selectedBudget;

        return matchesType && matchesLocation && matchesBudget;
      })
      .sort((a, b) => {
        if (sortBy.includes("Newest")) return b.price - a.price;
        return a.price - b.price;
      });
  }, [rooms, selectedRoomType, selectedLocation, selectedBudget, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredRooms.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRooms = filteredRooms.slice((safePage - 1) * pageSize, safePage * pageSize);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedRoomType, selectedLocation, selectedBudget, sortBy]);

  const formattedPrice = (price: number) => `₹${price.toLocaleString()}/month`;

  return (
    <div className="min-h-screen bg-[#f3f3f1] text-slate-800">
      <div className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center gap-2 text-sm text-slate-500">
          <span>Home</span>
          <span>›</span>
          <span className="font-medium text-slate-700">Rooms</span>
        </div>

        <div className="mb-8 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold tracking-[-0.04em] text-slate-900">Find Your Perfect Room</h1>
            <p className="mt-2 text-base text-slate-500">Explore verified rooms available for monthly rent.</p>
          </div>

          <div className="relative">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="appearance-none rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm outline-none focus:border-[#f97316]"
            >
              <option>Sort by: Newest First</option>
              <option>Sort by: Lowest Price</option>
            </select>
          </div>
        </div>

        <div className="mb-3 flex items-center justify-between gap-3 xl:hidden">
          <p className="text-sm text-slate-600">{filteredRooms.length} rooms</p>
          <button type="button" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen} aria-controls="room-render-filters" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm">
            <Filter size={16} /> Filters{selectedRoomType !== "All Rooms" || selectedLocation !== "Select Location" || selectedBudget < 100000 ? " · Active" : ""}
          </button>
        </div>

        <div className="grid items-start gap-6 xl:grid-cols-[280px_minmax(0,1fr)]">
          <aside id="room-render-filters" className={`${filtersOpen ? "block" : "hidden"} rounded-[22px] border border-slate-200 bg-white p-4 shadow-sm xl:sticky xl:top-4 xl:block`}>
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-[1.75rem] font-bold text-slate-900">Filter Rooms</h2>
              <button type="button" onClick={() => { setSelectedRoomType("All Rooms"); setSelectedLocation("Select Location"); setSelectedBudget(100000); setCurrentPage(1); }} className="text-sm font-medium text-[#f97316] hover:text-[#ea580c]">Reset</button>
            </div>

            <div className="mb-6">
              <label className="mb-2 block text-sm font-medium text-slate-700">Location</label>
              <select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-600 outline-none focus:border-[#f97316]"
              >
                <option>Select Location</option>
                <option>Srinagar Garhwal</option>
                <option>Tehri Garhwal / Kirtinagar side</option>
                <option>Pauri</option>
              </select>
            </div>

            <div className="mb-6">
              <div className="mb-2 flex items-center justify-between text-sm font-medium text-slate-700">
                <span>Budget</span>
                <span className="text-[#f97316]">₹{selectedBudget.toLocaleString()}</span>
              </div>
              <input
                type="range"
                min="5000"
                max="100000"
                step="500"
                value={selectedBudget}
                onChange={(e) => setSelectedBudget(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-[#f97316]"
              />
              <div className="mt-2 flex justify-between text-xs text-slate-500">
                <span>₹5,000</span>
                <span>₹1,00,000+</span>
              </div>
            </div>

            <div className="mb-6">
              <h3 className="mb-3 text-sm font-medium text-slate-700">Room Type</h3>
              <div className="space-y-2">
                {roomTypeOptions.map((option) => (
                  <label key={option} className="flex cursor-pointer items-center gap-3 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={selectedRoomType === option || (option === "All Rooms" && selectedRoomType === "All Rooms")}
                      onChange={() => setSelectedRoomType(option)}
                      className="h-4 w-4 rounded border-slate-300 accent-[#f97316]"
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="mb-6">
              <h3 className="mb-3 text-sm font-medium text-slate-700">Amenities</h3>
              <div className="space-y-2">
                {amenityOptions.map((option) => (
                  <label key={option} className="flex cursor-pointer items-center gap-3 text-sm text-slate-700">
                    <input type="checkbox" className="h-4 w-4 rounded border-slate-300 accent-[#f97316]" />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
            </div>

            <button type="button" onClick={() => setFiltersOpen(false)} className="w-full rounded-xl bg-[#f97316] px-4 py-3 font-semibold text-white shadow-sm transition hover:bg-[#ea580c] xl:hidden">
              Show {filteredRooms.length} rooms
            </button>
          </aside>

          <section className="min-w-0">
            <div className="mb-5 flex flex-wrap gap-3">
              {roomTypeOptions.map((option) => (
                <button
                  key={option}
                  onClick={() => setSelectedRoomType(option)}
                  className={[
                    "rounded-full border px-4 py-2 text-sm font-medium transition",
                    selectedRoomType === option
                      ? "border-[#f97316] bg-[#fff4ec] text-[#f97316]"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300",
                  ].join(" ")}
                >
                  {option}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
                Loading rooms...
              </div>
            ) : loadError ? (
              <div className="rounded-2xl border border-dashed border-rose-200 bg-white p-12 text-center text-slate-600">
                <p>{loadError}</p>
                <button
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setLoadAttempt((attempt) => attempt + 1);
                  }}
                  className="mt-4 rounded-lg bg-[#f97316] px-4 py-2 text-sm font-semibold text-white"
                >
                  Try again
                </button>
              </div>
            ) : rooms.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
                No rooms are currently available.
              </div>
            ) : filteredRooms.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
                No rooms match your current filters.
              </div>
            ) : (
              <>
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                  {paginatedRooms.map((room) => (
                    <div
                      key={room.id}
                      className="w-full overflow-hidden rounded-[22px] border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
                    >
                      <div className="relative">
                        {room.image ? (
                          <img src={room.image} alt={room.propertyName} className="h-56 w-full object-cover" />
                        ) : (
                          <div className="h-56 w-full bg-slate-100" role="img" aria-label={`${room.propertyName} image unavailable`} />
                        )}
                        <div className="absolute left-3 top-3 rounded-full bg-slate-900/75 px-3 py-1 text-[10px] font-medium text-white backdrop-blur-sm">
                          {room.tag}
                        </div>
                        <button className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-base text-slate-700 shadow-sm backdrop-blur-sm">
                          ♡
                        </button>
                      </div>

                      <div className="p-4">
                        <h3 className="min-h-[52px] text-lg font-semibold leading-tight text-slate-900">
                          {room.propertyName}
                        </h3>
                        <p className="mt-1 text-sm leading-5 text-slate-500">{room.city}</p>

                        <div className="mt-3 flex min-h-[26px] flex-wrap items-center gap-1.5 text-[10px] text-slate-600">
                          {Array.from(new Set(room.amenities)).slice(0, CARD_AMENITY_LIMIT).map((amenity) => (
                            <span key={`${room.id}-${amenity}`} className="rounded-full bg-slate-100 px-2 py-1">
                              {amenity}
                            </span>
                          ))}
                          {Array.from(new Set(room.amenities)).length > CARD_AMENITY_LIMIT && (
                            <span className="px-1 font-semibold text-slate-400">
                              +{Array.from(new Set(room.amenities)).length - CARD_AMENITY_LIMIT} more
                            </span>
                          )}
                        </div>

                        <div className="mt-4 space-y-3">
                          <div className="text-lg font-bold text-slate-900">{formattedPrice(room.price)}</div>

                          <button
                            onClick={() => navigate(`/room/${room.propertyId}/room/${room.id}`)}
                            className="w-full rounded-xl border border-[#f97316] bg-white px-3 py-2.5 text-sm font-medium text-[#f97316] transition hover:bg-[#fff4ec]"
                          >
                            View Details
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-8 flex items-center justify-center gap-2">
                  <button
                    onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                    disabled={safePage === 1}
                    className="h-10 w-10 rounded-lg border border-slate-200 bg-white text-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    ‹
                  </button>

                  {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={[
                        "h-10 w-10 rounded-lg border text-sm font-medium",
                        page === safePage
                          ? "border-[#f97316] bg-[#f97316] text-white"
                          : "border-slate-200 bg-white text-slate-700",
                      ].join(" ")}
                    >
                      {page}
                    </button>
                  ))}

                  <button
                    onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                    disabled={safePage === totalPages}
                    className="h-10 w-10 rounded-lg border border-slate-200 bg-white text-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    ›
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default RoomsPage;
