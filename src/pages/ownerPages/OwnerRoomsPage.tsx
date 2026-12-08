import { useEffect, useState } from "react";
import { ArrowLeft, Building2, Check, CirclePower, Pencil } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { getOwnerRooms, getProperty, updateOwnerRoom, type OwnerRoom } from "@/api/propertyApi";
import Button from "@/components/Button";
import { useAuth } from "@/hooks/useAuth";

const roomNumberCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

type RoomStatusFeedback = {
  state: "updating" | "success" | "failure";
  message: string;
};

const OwnerRoomsPage = () => {
  const navigate = useNavigate();
  const auth = useAuth();
  const [searchParams] = useSearchParams();
  const propertyIdParam = searchParams.get("propertyId");
  const propertyId = propertyIdParam ? Number(propertyIdParam) : undefined;
  const ownerId = auth?.user?.role === "owner" ? auth.user.id : null;
  const isOwnerReady = Boolean(auth && !auth.isLoading && auth.accessToken && ownerId);
  const [rooms, setRooms] = useState<OwnerRoom[]>([]);
  const [propertyName, setPropertyName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingRoomId, setUpdatingRoomId] = useState<number | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<Record<number, RoomStatusFeedback>>({});
  const sortedRooms = [...rooms].sort((first, second) =>
    roomNumberCollator.compare(first.room_number, second.room_number)
    || first.property_name.localeCompare(second.property_name)
    || first.id - second.id,
  );

  useEffect(() => {
    if (!isOwnerReady) return;
    let active = true;
    setLoading(true);
    setError(null);
    setRooms([]);
    setPropertyName(null);

    if (propertyIdParam && (!Number.isInteger(propertyId) || !propertyId || propertyId < 1)) {
      setError("This property could not be found or you do not have access to it.");
      setLoading(false);
      return () => { active = false; };
    }

    const loadRooms = async () => {
      try {
        const [ownerRooms, property] = await Promise.all([
          getOwnerRooms(propertyId),
          propertyId ? getProperty(propertyId) : Promise.resolve(null),
        ]);
        if (!active) return;
        setRooms(ownerRooms);
        setPropertyName(property?.house_name ?? null);
      } catch (reason: unknown) {
        if (active) setError(reason instanceof Error ? reason.message : "Unable to load rooms.");
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadRooms();
    return () => { active = false; };
  }, [propertyId, propertyIdParam, ownerId, isOwnerReady]);

  const toggle = async (room: OwnerRoom) => {
    const nextIsActive = !room.is_active;
    setUpdatingRoomId(room.id);
    setStatusFeedback((current) => ({
      ...current,
      [room.id]: {
        state: "updating",
        message: `Updating Room No. ${room.room_number} status...`,
      },
    }));
    try {
      const updated = await updateOwnerRoom(room.id, { is_active: nextIsActive });
      setRooms((current) => current.map((item) => item.id === room.id ? { ...item, ...updated } : item));
      setStatusFeedback((current) => ({
        ...current,
        [room.id]: {
          state: "success",
          message: `Room No. ${room.room_number} is now ${updated.is_active ? "active" : "inactive"}.`,
        },
      }));
    } catch (reason) {
      const detail = reason instanceof Error ? reason.message : "Unable to update room status.";
      setStatusFeedback((current) => ({
        ...current,
        [room.id]: {
          state: "failure",
          message: `Room No. ${room.room_number} status was not changed. ${detail}`,
        },
      }));
    } finally {
      setUpdatingRoomId(null);
    }
  };

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[#f8fafc] px-5 py-8 text-[#172033] sm:px-8">
      <div className="mx-auto max-w-[1180px]">
        <button onClick={() => navigate("/owner-panel")} className="mb-5 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-800">
          <ArrowLeft size={16} /> Owner panel
        </button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{propertyName ? `${propertyName} rooms` : "Rooms"}</h1>
            <p className="mt-1 text-sm text-slate-500">{propertyId ? "Rooms in this property." : "Manage rooms across your properties."}</p>
          </div>
          {propertyId && <Button variant="secondary" icon={<Building2 size={15} />} onClick={() => navigate(`/owner/properties/${propertyId}/edit`)}>Edit property</Button>}
        </div>
        {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

        {loading ? <p className="mt-6 rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading rooms...</p> : <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500">
              <tr><th className="px-4 py-3">Room</th><th className="px-4 py-3">Image plan</th><th className="px-4 py-3">Capacity</th><th className="px-4 py-3">Monthly rent</th><th className="px-4 py-3">Occupancy</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr>
            </thead>
            <tbody>
              {sortedRooms.map((room) => (
                <tr key={room.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-4"><p className="font-semibold">Room No. {room.room_number}</p><p className="mt-1 text-xs capitalize text-slate-500">{room.property_name} · {room.room_type}</p></td>
                  <td className="px-4 py-4 capitalize">{room.image_plan} · {room.image_count} images</td>
                  <td className="px-4 py-4">{room.capacity}</td>
                  <td className="px-4 py-4">{`₹${Number(room.monthly_rent ?? 0).toLocaleString("en-IN")}`}</td>
                  <td className="px-4 py-4"><span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${room.current_tenants >= room.capacity ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700"}`}>{room.current_tenants >= room.capacity ? "Full" : "Available"} · {room.current_tenants}/{room.capacity}</span></td>
                  <td className="px-4 py-4">
                    <span
                      className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
                        room.is_active
                          ? "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200"
                          : "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-300"
                      }`}
                    >
                      <span className={`h-2 w-2 rounded-full ${room.is_active ? "bg-emerald-500" : "bg-slate-400"}`} aria-hidden="true" />
                      {room.is_active ? "Active" : "Inactive"}
                    </span>
                    {statusFeedback[room.id] && (
                      <p
                        role={statusFeedback[room.id].state === "failure" ? "alert" : "status"}
                        className={`mt-1.5 max-w-56 text-xs ${
                          statusFeedback[room.id].state === "failure"
                            ? "text-rose-700"
                            : statusFeedback[room.id].state === "success"
                              ? "text-emerald-700"
                              : "text-slate-500"
                        }`}
                      >
                        {statusFeedback[room.id].message}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant={room.is_active ? "danger" : "success"}
                        icon={room.is_active ? <CirclePower size={15} /> : <Check size={15} />}
                        loading={updatingRoomId === room.id}
                        loadingText="Updating..."
                        disabled={updatingRoomId !== null && updatingRoomId !== room.id}
                        onClick={() => void toggle(room)}
                        aria-label={`${room.is_active ? "Deactivate" : "Activate"} Room No. ${room.room_number}`}
                        title={`${room.is_active ? "Deactivate" : "Activate"} Room No. ${room.room_number}`}
                      >
                        {room.is_active ? "Deactivate" : "Activate"}
                      </Button>
                      <Button variant="secondary" icon={<Pencil size={15} />} onClick={() => navigate(`/owner/rooms/${room.id}/edit`)} aria-label={`Edit Room No. ${room.room_number}`}>Edit</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rooms.length === 0 && !error && <p className="p-10 text-center text-sm text-slate-500">{propertyId ? "This property has no rooms yet." : "No rooms found."}</p>}
        </div>}
      </div>
    </main>
  );
};

export default OwnerRoomsPage;
