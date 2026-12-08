import { useEffect, useState } from 'react';
import { BedDouble } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { getPublicRooms } from '@/api/propertyApi';
import type { RoomDetailResponse } from '@/api/propertyApi';

const formatRoomType = (roomType: string) =>
  roomType.replaceAll('_', ' ').replace(/\b\w/g, (character) => character.toUpperCase());

const formatRent = (rent?: number) =>
  rent == null
    ? 'Price not listed'
    : new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0,
      }).format(rent);

export default function FeaturedRooms() {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState<RoomDetailResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadRooms = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await getPublicRooms(1, 4, {
          availability: 'available',
          ordering: 'price_asc',
        });
        if (active) {
          setRooms(response.results.filter((room) =>
            room.status === 'available' && room.is_available && !room.is_scheduled,
          ));
        }
      } catch (requestError) {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : 'Unable to load available rooms.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadRooms();
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="px-4 py-12 md:px-8" aria-labelledby="featured-rooms-heading">
      <div className="mx-auto max-w-7xl">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="featured-rooms-heading" className="text-3xl font-bold tracking-[-0.04em] text-[#1e2a39]">Available rooms</h2>
            <p className="mt-2 text-base text-[#64748b]">Current listings and monthly rent from owners on Rooista.</p>
          </div>
          <Link to="/room-list" className="text-base font-semibold text-[#2c6ae4] hover:text-[#1d4fd0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2c6ae4]">
            Browse all rooms →
          </Link>
        </div>

        {loading ? (
          <div role="status" className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="h-72 animate-pulse rounded-[22px] border border-[#edf1f5] bg-white" />
            ))}
            <span className="sr-only">Loading available rooms</span>
          </div>
        ) : error ? (
          <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
            <p>Available rooms could not be loaded: {error}</p>
            <Link to="/room-list" className="mt-3 inline-block font-semibold underline">Open room search</Link>
          </div>
        ) : rooms.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
            <p className="text-lg font-semibold text-[#1e2a39]">No available rooms to feature right now</p>
            <p className="mt-2 text-sm text-[#64748b]">Try browsing all listings or check back later.</p>
            <Link to="/room-list" className="mt-4 inline-flex rounded-xl bg-[#f28a3b] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#e77c2b]">
              Browse rooms
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {rooms.map((room) => {
              const image = room.images?.find((item) => item.image)?.image;
              const roomHref = `/room/${room.property_id}/room/${room.id}`;
              const location = [room.location?.area, room.location?.city].filter(Boolean).join(', ');
              return (
                <article key={room.id} className="overflow-hidden rounded-[22px] border border-[#edf1f5] bg-white shadow-[0_18px_40px_rgba(15,23,42,0.07)] transition hover:-translate-y-1 hover:shadow-[0_24px_48px_rgba(15,23,42,0.12)]">
                  {image ? (
                    <img src={image} alt={`${room.property_name} room`} loading="lazy" decoding="async" className="h-52 w-full object-cover" />
                  ) : (
                    <div role="img" aria-label="No room photo available" className="flex h-52 items-center justify-center bg-gradient-to-br from-orange-50 to-slate-100 text-[#cbd5e1]">
                      <BedDouble size={52} strokeWidth={1.2} aria-hidden="true" />
                    </div>
                  )}
                  <div className="p-5">
                    <p className="text-xs font-semibold uppercase tracking-[0.08em] text-emerald-700">Available</p>
                    <h3 className="mt-2 line-clamp-1 text-lg font-bold text-[#1e2a39]">{room.property_name}</h3>
                    <p className="mt-1 text-sm text-[#64748b]">Room {room.room_number} · {formatRoomType(room.room_type)}</p>
                    {location && <p className="mt-2 text-sm text-[#64748b]">{location}</p>}
                    <div className="mt-5 flex items-end justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#7a88a0]">Monthly rent</p>
                        <p className="mt-1 text-xl font-bold text-[#1e2a39]">{formatRent(room.monthly_rent)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(roomHref)}
                        className="shrink-0 rounded-xl border border-[#dae3ee] px-3 py-2 text-sm font-semibold text-[#1e2a39] hover:bg-[#f5f7fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f28a3b] focus-visible:ring-offset-2"
                      >
                        View room
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
