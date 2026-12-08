import { useEffect, useState } from "react";
import { Bookmark, Info } from "lucide-react";
import toast from "react-hot-toast";
import type { RoomDetailResponse } from "@/api/propertyApi";
import {
  isLocallySaved,
  removeLocalSavedRoom,
  toggleLocalSavedRoom,
} from "@/features/houseRender/localSavedRooms";

type SaveRoomButtonProps = {
  room: RoomDetailResponse;
  saved: boolean;
  onChange: (saved: boolean) => void;
};

export const SaveRoomButton = ({ room, saved, onChange }: SaveRoomButtonProps) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isBooked = room.status === "full" || (!room.is_scheduled && room.remaining_capacity === 0);

  useEffect(() => {
    if (!saved || !isBooked || !isLocallySaved(room.id)) return;
    removeLocalSavedRoom(room.id);
    onChange(false);
    toast("This room is fully booked and has been removed from Saved.", { icon: <Info size={18} /> });
  }, [isBooked, onChange, room.id, saved]);

  const toggle = async () => {
    if (!saved && isBooked) {
      toast("This room is fully booked and cannot be saved.", { icon: <Info size={18} /> });
      return;
    }
    setLoading(true);
    setError(null);
    try {
      toggleLocalSavedRoom(room, saved);
      onChange(!saved);
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : "Unable to update saved rooms.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      aria-label={saved ? "Remove saved room" : "Save room"}
      aria-pressed={saved}
      title={error || (saved ? "Remove saved room" : "Save room")}
      disabled={loading}
      onClick={() => void toggle()}
      className={`rounded-full p-2 disabled:cursor-wait disabled:opacity-60 ${saved ? "bg-orange-100 text-orange-600" : "bg-slate-100 text-slate-500 hover:text-orange-600"}`}
    >
      <Bookmark size={16} fill={saved ? "currentColor" : "none"} />
    </button>
  );
};