import { useCallback, useEffect, useMemo, useState } from "react";
import { LoaderCircle, UserPlus } from "lucide-react";
import { allotRoomToUser, getAdminAllotmentData, type AdminAllotmentData } from "@/api/propertyApi";

const getApiMessage = (error: unknown) => {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (error as { response?: { data?: { detail?: string } } }).response;
    if (response?.data?.detail) return response.data.detail;
  }
  return error instanceof Error ? error.message : "Unable to complete room allotment.";
};

const AdminRoomAllotment = () => {
  const [data, setData] = useState<AdminAllotmentData>({ rooms: [], users: [] });
  const [query, setQuery] = useState("");
  const [roomId, setRoomId] = useState("");
  const [userId, setUserId] = useState("");
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() => { const value = new Date(); value.setDate(value.getDate() + 30); return value.toISOString().slice(0, 10); });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (search: string) => {
    setLoading(true);
    setError(null);
    try {
      setData(await getAdminAllotmentData(search));
    } catch (requestError) {
      setError(getApiMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(""); }, [load]);

  const selectedRoom = data.rooms.find((room) => String(room.id) === roomId);
  const visibleRooms = useMemo(() => data.rooms.filter((room) => room.remaining > 0), [data.rooms]);

  const allot = async () => {
    setMessage(null);
    setError(null);
    if (!roomId || !userId) {
      setError("Select one available room and one user.");
      return;
    }
    setSaving(true);
    try {
      const result = await allotRoomToUser({ room_id: Number(roomId), user_id: Number(userId), start_date: startDate, end_date: endDate });
      setMessage(`Room allotted successfully. ${result.occupancy.remaining} slot(s) remaining.`);
      setRoomId("");
      setUserId("");
      await load(query);
    } catch (requestError) {
      setError(getApiMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  return <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-5">
    <div><h2 className="text-base font-bold">Room allotment</h2><p className="mt-1 text-xs text-slate-500">Assign one available room to one verified user for a date range.</p></div>
    <div className="flex flex-col gap-2 sm:flex-row"><input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void load(query); }} placeholder="Search room, property, or user" className="flex-1 rounded-lg border border-slate-200 px-3 py-2.5 text-sm" /><button onClick={() => void load(query)} className="rounded-lg bg-[#172033] px-4 py-2.5 text-sm font-semibold text-white">Search</button></div>
    {message && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p>}
    {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
    {loading ? <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500"><LoaderCircle className="animate-spin" size={17} />Loading available rooms and users...</div> : <div className="grid gap-4 md:grid-cols-2">
      <label className="text-xs font-semibold text-slate-600">Available room<select value={roomId} onChange={(event) => setRoomId(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3 text-sm"><option value="">Select a room</option>{visibleRooms.map((room) => <option key={room.id} value={room.id}>{room.label} · {room.remaining} slot(s) left</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-600">User<select value={userId} onChange={(event) => setUserId(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3 text-sm"><option value="">Select a user</option>{data.users.map((user) => <option key={user.id} value={user.id}>{user.name} · {user.email}</option>)}</select></label>
    </div>}
    {selectedRoom && <p className="text-xs text-slate-500">{selectedRoom.label}: {selectedRoom.remaining} slot(s) currently available. Capacity is checked again for your selected dates.</p>}
    <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-600">Start date<input type="date" min={new Date().toISOString().slice(0, 10)} value={startDate} onChange={(event) => setStartDate(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-semibold text-slate-600">End date<input type="date" min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label></div>
    <button onClick={() => void allot()} disabled={saving || !roomId || !userId || !selectedRoom?.remaining} className="inline-flex items-center gap-2 rounded-lg bg-[#172033] px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"><UserPlus size={16} />{saving ? "Allotting..." : "Allot room"}</button>
  </section>;
};

export default AdminRoomAllotment;
