import { useCallback, useEffect, useState } from "react";
import { Check, Eye, EyeOff, LoaderCircle, MessageSquare, Star, Trash2 } from "lucide-react";
import {
  createReview,
  deleteModeratedRoomReview,
  deleteReview,
  getAdminReviewModeration,
  getPanelReviews,
  moderateRoomReview,
  replyToRoomReview,
  updateReview,
  type Review,
  type ReviewPanelData,
} from "@/api/propertyApi";

type ReviewManagementMode = "user" | "owner" | "admin";

const emptyPanel: ReviewPanelData = { reviews: [], reviewable_rooms: [] };
const roomLabel = (review: Review) =>
  `${review.property_name || "Property"} · Room No. ${review.room_number || review.room_id}`;

const ReviewManagementPage = ({ mode }: { mode: ReviewManagementMode }) => {
  const [data, setData] = useState<ReviewPanelData>(emptyPanel);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | number | null>(null);
  const [drafts, setDrafts] = useState<Record<string, { rating: number; title: string; comment: string }>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [moderationNotes, setModerationNotes] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (mode === "admin") {
        const reviews = await getAdminReviewModeration();
        setData({ reviews, reviewable_rooms: [] });
      } else {
        setData(await getPanelReviews());
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load reviews.");
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => { void load(); }, [load]);

  const saveReview = async (roomId: number, key: string, reviewId?: number) => {
    const draft = drafts[key];
    if (!draft || draft.rating < 1 || !draft.title.trim() || !draft.comment.trim()) {
      setError("Choose a rating and enter a title and review.");
      return;
    }
    setSavingId(key);
    setError(null);
    try {
      const payload = {
        rating: draft.rating as 1 | 2 | 3 | 4 | 5,
        title: draft.title.trim(),
        comment: draft.comment.trim(),
      };
      const savedReview = reviewId
        ? await updateReview(roomId, reviewId, payload)
        : await createReview(roomId, payload);
      setData((current) => ({
        reviews: reviewId
          ? current.reviews.map((review) => review.id === savedReview.id ? savedReview : review)
          : [savedReview, ...current.reviews],
        reviewable_rooms: reviewId
          ? current.reviewable_rooms
          : current.reviewable_rooms.filter((room) => room.id !== roomId),
      }));
      setDrafts((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to save review.");
    } finally {
      setSavingId(null);
    }
  };

  const submitOwnerReply = async (reviewId: number) => {
    setSavingId(reviewId);
    setError(null);
    try {
      const updated = await replyToRoomReview(reviewId, replyDrafts[reviewId] ?? "");
      setData((current) => ({
        ...current,
        reviews: current.reviews.map((review) => review.id === reviewId ? updated : review),
      }));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to save owner reply.");
    } finally {
      setSavingId(null);
    }
  };

  const moderate = async (reviewId: number, isVisible: boolean) => {
    setSavingId(reviewId);
    setError(null);
    try {
      const updated = await moderateRoomReview(reviewId, {
        is_visible: isVisible,
        moderation_note: moderationNotes[reviewId] ?? "",
      });
      setData((current) => ({
        ...current,
        reviews: current.reviews.map((review) => review.id === reviewId ? updated : review),
      }));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to update moderation status.");
    } finally {
      setSavingId(null);
    }
  };

  const deleteAdminReview = async (reviewId: number) => {
    if (!window.confirm("Permanently delete this review and its owner reply?")) return;
    setSavingId(reviewId);
    setError(null);
    try {
      await deleteModeratedRoomReview(reviewId);
      setData((current) => ({ ...current, reviews: current.reviews.filter((review) => review.id !== reviewId) }));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to delete review.");
    } finally {
      setSavingId(null);
    }
  };

  const deleteUserReview = async (review: Review) => {
    if (!review.room_id || !window.confirm("Delete your review?")) return;
    setSavingId(review.id);
    setError(null);
    try {
      await deleteReview(review.room_id, review.id);
      await load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to delete review.");
    } finally {
      setSavingId(null);
    }
  };

  const startEdit = (review: Review) => {
    if (!review.room_id) return;
    setDrafts((current) => ({
      ...current,
      [`review-${review.id}`]: { rating: review.rating, title: review.title, comment: review.comment },
    }));
  };

  const updateDraft = (key: string, field: "rating" | "title" | "comment", value: string | number) => {
    setDrafts((current) => {
      const existing = current[key] ?? { rating: 0, title: "", comment: "" };
      return {
        ...current,
        [key]: { ...existing, [field]: value },
      };
    });
  };

  const title = mode === "user" ? "My room reviews" : mode === "owner" ? "Room reviews & replies" : "Reviews & comments";

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-[#172033]">{title}</h2>
        <p className="mt-1 text-sm text-slate-500">
          {mode === "user"
            ? "Review rooms you have booked and manage your reviews."
            : mode === "owner"
              ? "Read reviews for your rooms and respond to renters."
              : "Review, hide, restore, or remove room reviews and owner replies."}
        </p>
      </div>
      {error && <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
      {loading ? (
        <p role="status" className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          <LoaderCircle size={16} className="animate-spin" />Loading reviews...
        </p>
      ) : (
        <>
          {mode === "user" && data.reviewable_rooms.map((room) => {
            const key = `room-${room.id}`;
            return (
              <article key={room.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="font-semibold">{room.property_name} · Room No. {room.room_number}</h3>
                <p className="mt-1 text-sm capitalize text-slate-500">{room.room_type.replaceAll("_", " ")}</p>
                <ReviewForm
                  draft={drafts[key] ?? { rating: 0, title: "", comment: "" }}
                  onChange={(field, value) => updateDraft(key, field, value)}
                  onSave={() => void saveReview(room.id, key)}
                  saving={savingId === key}
                />
              </article>
            );
          })}
          {data.reviews.map((review) => {
            const key = `review-${review.id}`;
            const draft = drafts[key];
            return (
              <article key={review.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{roomLabel(review)}</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {mode === "owner" ? `Review by ${review.reviewer_name}` : `Rated ${review.rating} out of 5`}
                      {mode === "admin" ? ` · ${review.reviewer_name} · ${review.owner_name || "Owner"}` : ""}
                    </p>
                  </div>
                  {mode === "admin" && <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${review.is_visible ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{review.is_visible ? "Visible" : "Hidden"}</span>}
                </div>
                {mode !== "admin" && review.is_visible === false && (
                  <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                    This review is hidden from public room pages.
                  </p>
                )}
                {draft ? (
                  <ReviewForm
                    draft={draft}
                    onChange={(field, value) => updateDraft(key, field, value)}
                    onSave={() => review.room_id && void saveReview(review.room_id, key, review.id)}
                    onCancel={() => setDrafts((current) => {
                      const next = { ...current };
                      delete next[key];
                      return next;
                    })}
                    saving={savingId === key}
                  />
                ) : (
                  <div className="mt-4">
                    <p className="font-semibold">{review.title}</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{review.comment}</p>
                  </div>
                )}

                {review.owner_reply && (
                  <div className="mt-4 rounded-lg bg-orange-50 p-4">
                    <p className="text-xs font-semibold text-orange-800">Owner reply</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{review.owner_reply}</p>
                  </div>
                )}

                {mode === "owner" && review.is_visible !== false && (
                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <label className="block text-sm font-semibold text-slate-700" htmlFor={`owner-reply-${review.id}`}>{review.owner_reply ? "Edit your reply" : "Reply to renter"}</label>
                    <textarea
                      id={`owner-reply-${review.id}`}
                      maxLength={5000}
                      rows={3}
                      value={replyDrafts[review.id] ?? review.owner_reply ?? ""}
                      onChange={(event) => setReplyDrafts((current) => ({ ...current, [review.id]: event.target.value }))}
                      className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      placeholder="Write one response to this review."
                    />
                    <button type="button" disabled={savingId === review.id} onClick={() => void submitOwnerReply(review.id)} className="mt-2 inline-flex items-center gap-2 rounded-lg bg-[#172033] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
                      {savingId === review.id ? <LoaderCircle size={15} className="animate-spin" /> : <MessageSquare size={15} />}
                      {review.owner_reply ? "Update reply" : "Post reply"}
                    </button>
                  </div>
                )}

                {mode === "user" && (
                  <div className="mt-4 flex gap-2">
                    <button type="button" onClick={() => startEdit(review)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Edit review</button>
                    <button type="button" disabled={savingId === review.id} onClick={() => void deleteUserReview(review)} className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"><Trash2 size={14} />Delete</button>
                  </div>
                )}

                {mode === "admin" && (
                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <label className="block text-xs font-semibold text-slate-600" htmlFor={`moderation-note-${review.id}`}>Admin note</label>
                    <input id={`moderation-note-${review.id}`} value={moderationNotes[review.id] ?? review.moderation_note ?? ""} onChange={(event) => setModerationNotes((current) => ({ ...current, [review.id]: event.target.value }))} maxLength={500} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" disabled={savingId === review.id} onClick={() => void moderate(review.id, !review.is_visible)} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                        {review.is_visible ? <EyeOff size={14} /> : <Eye size={14} />}{review.is_visible ? "Hide" : "Restore"}
                      </button>
                      <button type="button" disabled={savingId === review.id} onClick={() => void deleteAdminReview(review.id)} className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"><Trash2 size={14} />Delete review and reply</button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
          {!data.reviewable_rooms.length && !data.reviews.length && (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              {mode === "user" ? "No eligible rooms or reviews yet." : mode === "owner" ? "Your rooms do not have reviews yet." : "No room reviews to moderate."}
            </p>
          )}
        </>
      )}
    </section>
  );
};

const ReviewForm = ({
  draft,
  onChange,
  onSave,
  onCancel,
  saving,
}: {
  draft: { rating: number; title: string; comment: string };
  onChange: (field: "rating" | "title" | "comment", value: string | number) => void;
  onSave: () => void;
  onCancel?: () => void;
  saving: boolean;
}) => (
  <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
    <div>
      <span className="block text-sm font-semibold text-slate-700">Rating</span>
      <div className="mt-1 flex gap-1" role="group" aria-label="Choose a rating">
        {[1, 2, 3, 4, 5].map((rating) => (
          <button key={rating} type="button" onClick={() => onChange("rating", rating)} aria-label={`${rating} stars`} aria-pressed={draft.rating === rating}>
            <Star size={19} className={rating <= draft.rating ? "fill-amber-400 text-amber-400" : "text-slate-300"} />
          </button>
        ))}
      </div>
    </div>
    <label className="block text-sm font-semibold text-slate-700">Title
      <input value={draft.title} onChange={(event) => onChange("title", event.target.value)} maxLength={200} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal" />
    </label>
    <label className="block text-sm font-semibold text-slate-700">Review
      <textarea value={draft.comment} onChange={(event) => onChange("comment", event.target.value)} rows={4} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal" />
    </label>
    <div className="flex gap-2">
      <button type="button" disabled={saving} onClick={onSave} className="inline-flex items-center gap-2 rounded-lg bg-[#172033] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
        {saving ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}Save review
      </button>
      {onCancel && <button type="button" onClick={onCancel} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700">Cancel</button>}
    </div>
  </div>
);

export default ReviewManagementPage;
