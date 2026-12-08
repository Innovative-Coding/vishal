import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Bath,
  Building2,
  Car,
  Check,
  CheckCircle2,
  CircleDollarSign,
  Droplets,
  Home,
  MessageSquareText,
  PencilRuler,
  Phone,
  Shield,
  ShieldCheck,
  Sparkles,
  Users,
  Wifi,
  Wind,
  Zap,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { createBooking, createCashfreeOrder, getRoomDetail, getUpcomingRoomDetail } from "@/api/propertyApi";
import type { Review, RoomDetailResponse } from "@/api/propertyApi";
import { openCashfreeCheckout } from "@/services/cashfree";
import { ImageGallery } from "@/components/ImageGallery";
import { ReviewSection } from "@/components/ReviewSection";
import { SaveRoomButton } from "@/components/rooms/SaveRoomButton";
import PublicLocationMap from "@/components/location/PublicLocationMap";
import { isLocallySaved } from "@/features/houseRender/localSavedRooms";
import BrandLoader from "@/components/BrandLoader";

const roomTypeLabel = (type: string) => ({ single: "Single Room", double: "Double Room", shared: "Shared Room" }[type] || type);

const formatCurrency = (amount: number | string | null | undefined) => {
  const numeric = Number(amount ?? 0);
  return `₹${Number.isFinite(numeric) ? numeric.toLocaleString("en-IN") : "0"}`;
};

const RoomShowcasePage = ({ upcomingOnly = false }: { upcomingOnly?: boolean }) => {
  const { propertyId, roomId } = useParams<{ propertyId: string; roomId: string }>();
  const navigate = useNavigate();
  const [room, setRoom] = useState<RoomDetailResponse | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!roomId || Number(roomId) < 1) {
      setError("Invalid room link");
      setLoading(false);
      return;
    }

    let cancelled = false;

    const loadRoom = upcomingOnly ? getUpcomingRoomDetail : getRoomDetail;
    void loadRoom(Number(roomId))
      .then((data) => {
        setRoom({ ...data, is_saved: isLocallySaved(data.id) });
        setReviews(data.reviews || []);
      })
      .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : "Unable to load this room."))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [roomId, upcomingOnly]);

  if (loading) {
    return <BrandLoader label="Loading room details..." fullScreen />;
  }

  if (!room) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8fafc]">
        <div className="text-center">
          <p className="text-rose-600">{error || "Room not found"}</p>
          <button onClick={() => navigate(-1)} className="mt-4 rounded-lg bg-[#172033] px-4 py-2 text-sm font-semibold text-white">
            Go back
          </button>
        </div>
      </div>
    );
  }

  const location = room.location;
  const locationText = [location?.address, location?.area, location?.city, location?.state].filter(Boolean).join(", ");

  const included = room.included_services?.length ? room.included_services : room.amenities || [];
  const whyLove = room.why_love || [];
  const rules = Array.isArray(room.rules)
    ? room.rules
    : Object.entries(room.rules || {}).map(([name, rule]) => `${name}: ${rule}`);
  const billableServices = room.billable_services || [];
  const averageRating = reviews.length ? reviews.reduce((total, review) => total + review.rating, 0) / reviews.length : null;

  const facts = [
    { icon: Users, label: "Room type", value: roomTypeLabel(room.room_type) },
    { icon: Users, label: "Capacity", value: `${room.capacity} people` },
    ...(room.deposit != null && Number(room.deposit) > 0
      ? [{ icon: CircleDollarSign, label: "Deposit", value: formatCurrency(Number(room.deposit)) }]
      : []),
  ];

  const monthlyRent = room.monthly_rent ?? 0;
  const startDate = new Date().toISOString().slice(0, 10);
  const end = new Date();
  end.setMonth(end.getMonth() + 1);
  const endDate = end.toISOString().slice(0, 10);

  const payForRoom = async () => {
    if (!propertyId || !roomId) return;
    if (upcomingOnly || room.is_scheduled) {
      setError("This room has a scheduled move-in and cannot be booked until that schedule is cancelled.");
      return;
    }
    if (!room.is_available) {
      setError("This room is currently full or has no active pricing.");
      return;
    }
    setCheckoutLoading(true);
    setError(null);

    try {
      const booking = await createBooking({ room_id: Number(roomId), start_date: startDate, end_date: endDate });
      const checkout = await createCashfreeOrder(booking.id);
      if (!checkout.payment_session_id) {
        throw new Error("Cashfree did not return a payment session. Please try again.");
      }
      await openCashfreeCheckout(checkout.payment_session_id);
    } catch (checkoutError) {
      setError(checkoutError instanceof Error ? checkoutError.message : "Unable to open secure checkout.");
    } finally {
      setCheckoutLoading(false);
    }
  };

  const amenityIcons: Record<string, typeof Wifi> = {
    WiFi: Wifi,
    Wifi: Wifi,
    "Power Backup": Zap,
    "Air Conditioning": Wind,
    Parking: Car,
    "Water Supply": Droplets,
    "Attached Bathroom": Bath,
    "Study Table": PencilRuler,
    Wardrobe: Building2,
    Furnished: Home,
    "Security Guard": Shield,
    CCTV: Sparkles,
    Laundry: Sparkles,
  };

  const renderAmenityBadge = (amenity: string) => {
    const Icon = amenityIcons[amenity] || Check;

    return (
      <div key={amenity} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
        <Icon size={16} className="text-[#4662e8]" />
        <span>{amenity}</span>
      </div>
    );
  };

  const getBillDisplay = (name: string) => {
    const match = billableServices.find((item) => item.name.toLowerCase().includes(name));
    if (match) return `${formatCurrency(match.amount)}${match.unit ? `/${match.unit}` : ""}`;
    return included.some((item) => item.toLowerCase().includes(name)) ? "Included" : "Not included";
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#172033]">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[76px] max-w-[1180px] items-center gap-4 px-5 sm:px-8">
          <button onClick={() => navigate(-1)} aria-label="Go back" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
            <ArrowLeft size={20} />
          </button>
          <div>
            <p className="text-lg font-bold">Rooista</p>
            <p className="text-xs text-slate-500">Stay. Monthly.</p>
          </div>
          <nav className="ml-auto hidden gap-7 text-sm text-slate-600 md:flex">
            <span>Home</span>
            <span>Rooms</span>
            <span>How It Works</span>
            <span>For Owners</span>
            <span>About Us</span>
            <span>Contact</span>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1180px] px-5 py-7 sm:px-8">
        <p className="mb-5 text-xs text-slate-400">
          Home <span className="px-1">›</span> Rooms <span className="px-1">›</span> Room Details
        </p>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_350px]">
          <div className="space-y-5">
            <ImageGallery images={room.images} title={`${room.property_name} - ${roomTypeLabel(room.room_type)}`} />

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                      <ShieldCheck size={14} /> Verified room
                    </div>
                    <SaveRoomButton room={room} saved={room.is_saved} onChange={(saved) => setRoom((current) => current ? { ...current, is_saved: saved } : current)} />
                  </div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Room No. {room.room_number}</p>
                  <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{roomTypeLabel(room.room_type)} in {location?.area || room.property_name}</h1>
                </div>

                {averageRating !== null && (
                  <p className="font-semibold">
                    ★ {averageRating.toFixed(1)} <span className="text-sm font-normal text-slate-500">({reviews.length})</span>
                  </p>
                )}
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {facts.map(({ icon: Icon, label, value }) => (
                  <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                      <Icon size={16} className="text-[#4662e8]" />
                      <span>{label}</span>
                    </div>
                    <p className="mt-2 text-base font-semibold text-[#172033]">{value}</p>
                  </div>
                ))}
              </div>

              <PublicLocationMap
                latitude={location?.latitude ?? null}
                longitude={location?.longitude ?? null}
                locationText={locationText}
              />

              <div className="mt-6">
                <h3 className="mb-4 text-xl font-bold text-[#172033]">Amenities</h3>
                <div className="flex flex-wrap gap-2">
                  {included.map(renderAmenityBadge)}
                </div>
              </div>

              {whyLove.length > 0 && (
                <div className="mt-8">
                  <h3 className="mb-4 text-xl font-bold text-[#172033]">Why you’ll love this room</h3>
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    {whyLove.map((item) => (
                      <div key={item} className="flex items-start gap-3">
                        <CheckCircle2 size={18} className="mt-0.5 text-emerald-600" />
                        <span className="text-slate-700">{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {rules.length > 0 && (
                <div className="mt-8">
                  <h3 className="mb-4 text-xl font-bold text-[#172033]">House rules</h3>
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    {rules.map((rule, index) => (
                      <div key={`${index}-${rule}`} className="flex items-start gap-3">
                        <CheckCircle2 size={18} className="mt-0.5 text-emerald-600" />
                        <p className="text-slate-700">{rule}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-8">
                <ReviewSection
                  roomId={room.id}
                  reviews={reviews}
                  averageRating={averageRating}
                />
              </div>
            </section>
          </div>

          <aside className="space-y-5">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="text-2xl font-bold text-[#172033]">
                  {formatCurrency(monthlyRent)}<span className="ml-1 text-base font-medium text-slate-500">/month</span>
                </div>
                <button className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  All Inclusive
                </button>
              </div>

              {room.deposit != null && Number(room.deposit) > 0 && <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="font-bold text-[#172033]">Security Deposit</h3>
                <div className="mt-3 flex items-center justify-between gap-2 text-sm text-slate-600">
                  <span>Refundable deposit</span>
                  <span className="font-semibold text-[#172033]">{formatCurrency(Number(room.deposit))}</span>
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-500">Payable directly to the owner when you collect the keys. It is not included in online rent payment.</p>
              </div>}

              <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="font-bold text-[#172033]">Other charges</h3>
                <div className="mt-3 space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-2 text-slate-600">
                    <span>Maintenance</span>
                    <span className="font-semibold text-[#172033]">{room.maintenance_fee ? formatCurrency(room.maintenance_fee) : "Included"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-slate-600">
                    <span>Wi-Fi</span>
                    <span className="font-semibold text-[#172033]">{included.some((item) => item.toLowerCase().includes("wifi")) ? "Included" : "Not available"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-slate-600">
                    <span>Electricity</span>
                    <span className="font-semibold text-[#172033]">{getBillDisplay("electric")}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-slate-600">
                    <span>Water</span>
                    <span className="font-semibold text-[#172033]">{getBillDisplay("water")}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-slate-600">
                    <span>Housekeeping</span>
                    <span className="font-semibold text-[#172033]">{getBillDisplay("house")}</span>
                  </div>
                </div>
                <p className="mt-3 text-xs leading-5 text-slate-500">Only monthly rent is collected through this checkout.</p>
              </div>

              {upcomingOnly || room.is_scheduled ? (
                <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                  This room is scheduled for a move-in{room.scheduled_move_in_at ? ` on ${new Date(room.scheduled_move_in_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}` : ""}. It will become bookable when the schedule is cancelled.
                </div>
              ) : !room.is_available ? (
                <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                  This room is currently full or unavailable for booking.
                </div>
              ) : (
                <button
                  onClick={() => void payForRoom()}
                  disabled={checkoutLoading || !room.is_available}
                  className="mt-6 w-full rounded-xl bg-[#f28d46] px-4 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-[#e67b2d] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {checkoutLoading ? "Processing..." : "Book This Room"}
                </button>
              )}

              {error && <p className="mt-3 text-sm text-rose-600">{error}</p>}

              <label className="mt-4 flex items-center gap-2 justify-center text-sm text-slate-600">
                <input type="checkbox" className="h-4 w-4 rounded border-slate-300" defaultChecked />
                <span>You won’t be charged yet</span>
              </label>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-slate-200 text-lg font-bold text-slate-600">
                  {(room.owner_name || "Owner").slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[#172033]">{room.owner_name || "Property Owner"}</h3>
                  <p className="text-sm text-slate-500">Member since Aug 2022</p>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 text-slate-700">
                  <Phone size={16} className="text-[#4662e8]" />
                  <span>{room.contact?.phone || "Phone not available"}</span>
                </div>
                <button className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700">
                  <MessageSquareText size={16} /> Contact Owner
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <ShieldCheck size={22} className="mt-0.5 shrink-0 text-emerald-600" />
                <div>
                  <h3 className="font-bold text-[#172033]">Secure payments</h3>
                  <p className="mt-1 text-sm leading-5 text-slate-600">Your payment is protected with secure checkout.</p>
                </div>
              </div>
              <p className="mt-3 text-xs font-semibold text-emerald-700">100% safe payment experience</p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
};

export default RoomShowcasePage;
