import { useState } from "react";
import { Star, Send, Trash2, Edit2, X } from "lucide-react";
import toast from "react-hot-toast";
import axios from "axios";
import { getApiErrorMessage } from "@/api/axiosClient";
import type { Review, CreateReviewPayload } from "@/api/propertyApi";
import { createReview, deleteReview, updateReview } from "@/api/propertyApi";

const MAX_TITLE_WORDS = 20;
const MAX_COMMENT_WORDS = 200;

const countWords = (value: string) => value.trim() ? value.trim().split(/\s+/).length : 0;

type ReviewFormData = Omit<CreateReviewPayload, "rating"> & {
  rating: 0 | 1 | 2 | 3 | 4 | 5;
};

const getReviewMessage = (error: unknown, fallback: string) => {
  const message = axios.isAxiosError(error) ? getApiErrorMessage(error, fallback) : error instanceof Error ? error.message : "";
  const normalized = message.toLowerCase();

  if (normalized.includes("owners") || normalized.includes("administrators")) {
    return "Owners and administrators cannot write reviews for rooms.";
  }
  if (normalized.includes("only after purchasing") || normalized.includes("confirmed booking")) {
    return "You can write a review after completing a booking for this room.";
  }
  if (normalized.includes("only one review") || normalized.includes("already reviewed")) {
    return "You have already reviewed this room. You can edit your existing review.";
  }
  if (normalized.includes("title must") || normalized.includes("review must")) {
    return message;
  }
  return message || fallback;
};

interface ReviewSectionProps {
  roomId: number;
  reviews: Review[];
  averageRating: number | null;
  onReviewAdded?: (review: Review) => void;
  onReviewDeleted?: (reviewId: number) => void;
  currentUserId?: number;
}

export const ReviewSection = ({
  roomId,
  reviews,
  averageRating,
  onReviewAdded,
  onReviewDeleted,
  currentUserId,
}: ReviewSectionProps) => {
  const [showForm, setShowForm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [formData, setFormData] = useState<ReviewFormData>({
    rating: 0,
    title: "",
    comment: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (!formData.title.trim() || !formData.comment.trim()) {
        throw new Error("Please fill in all fields");
      }
      if (!formData.rating) {
        throw new Error("Please select a rating from 1 to 5 stars.");
      }
      if (countWords(formData.title) > MAX_TITLE_WORDS) {
        throw new Error(`Title must be ${MAX_TITLE_WORDS} words or fewer.`);
      }
      if (countWords(formData.comment) > MAX_COMMENT_WORDS) {
        throw new Error(`Review must be ${MAX_COMMENT_WORDS} words or fewer.`);
      }

      const reviewPayload: CreateReviewPayload = {
        ...formData,
        rating: formData.rating as 1 | 2 | 3 | 4 | 5,
      };

      let review: Review;

      if (editingId) {
        review = await updateReview(roomId, editingId, reviewPayload);
      } else {
        review = await createReview(roomId, reviewPayload);
      }

      onReviewAdded?.(review);
      setFormData({ rating: 0, title: "", comment: "" });
      setEditingId(null);
      setShowForm(false);
      toast.success(editingId ? "Review updated successfully." : "Review submitted successfully.");
    } catch (err) {
      if (!axios.isAxiosError(err)) {
        const message = getReviewMessage(err, "Unable to submit your review.");
        toast.error(message, { id: `api-error:${message}` });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = (review: Review) => {
    setFormData({
      rating: review.rating,
      title: review.title,
      comment: review.comment,
    });
    setEditingId(review.id);
    setShowForm(true);
  };

  const handleDelete = async (reviewId: number) => {
    if (!window.confirm("Delete this review?")) return;

    setIsLoading(true);
    try {
      await deleteReview(roomId, reviewId);
      onReviewDeleted?.(reviewId);
      toast.success("Review deleted successfully.");
    } catch (err) {
      if (!axios.isAxiosError(err)) {
        const message = getReviewMessage(err, "Unable to delete your review.");
        toast.error(message, { id: `api-error:${message}` });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const StarRating = ({ value, onChange, readOnly = false }: {
    value: number;
    onChange?: (val: number) => void;
    readOnly?: boolean;
  }) => (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type={readOnly ? "button" : "button"}
          onClick={() => !readOnly && onChange?.(star)}
          className={`transition-transform ${!readOnly && "hover:scale-110 cursor-pointer"}`}
          disabled={readOnly}
        >
          <Star
            className={`w-5 h-5 ${
              star <= value
                ? "fill-yellow-400 text-yellow-400"
                : "text-gray-400"
            }`}
          />
        </button>
      ))}
    </div>
  );

  const sortedReviews = [...reviews].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  return (
    <div className="w-full space-y-5">
      {/* Header with Rating */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-[#172033]">Reviews & Ratings</h3>
          {averageRating !== null && (
            <div className="mt-2 flex items-center gap-2">
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`w-4 h-4 ${
                      star <= Math.round(averageRating)
                        ? "fill-yellow-400 text-yellow-400"
                        : "text-gray-400"
                    }`}
                  />
                ))}
              </div>
              <span className="text-lg font-semibold text-[#172033]">
                {averageRating.toFixed(1)}
              </span>
              <span className="text-sm text-slate-500">
                ({reviews.length} {reviews.length === 1 ? "review" : "reviews"})
              </span>
            </div>
          )}
        </div>

        {!showForm && (
          <button
            onClick={() => {
              setShowForm(true);
              setEditingId(null);
              setFormData({ rating: 0, title: "", comment: "" });
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-[#f28d46] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#e67b2d]"
          >
            Write Review
          </button>
        )}
      </div>

      {/* Review Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          {/* Rating */}
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-[#172033]">
              Rating
            </label>
            <StarRating
              value={formData.rating}
              onChange={(val) => setFormData({ ...formData, rating: val as 1 | 2 | 3 | 4 | 5 })}
            />
          </div>

          {/* Title */}
          <div>
            <label className="block text-sm font-semibold text-[#172033]">
              Title
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
              placeholder="Brief title for your review"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-[#172033] placeholder-slate-400 outline-none transition focus:border-[#f28d46] focus:ring-2 focus:ring-orange-100"
              disabled={isLoading}
            />
            <p className="mt-1 text-xs text-slate-500">
              {countWords(formData.title)}/{MAX_TITLE_WORDS} words
            </p>
          </div>

          {/* Comment */}
          <div>
            <label className="block text-sm font-semibold text-[#172033]">
              Your Review
            </label>
            <textarea
              value={formData.comment}
              onChange={(e) =>
                setFormData({ ...formData, comment: e.target.value })
              }
              placeholder="Share your experience..."
              rows={4}
              className="w-full resize-none rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-[#172033] placeholder-slate-400 outline-none transition focus:border-[#f28d46] focus:ring-2 focus:ring-orange-100"
              disabled={isLoading}
            />
            <p className="mt-1 text-xs text-slate-500">
              {countWords(formData.comment)}/{MAX_COMMENT_WORDS} words
            </p>
          </div>

          {/* Actions */}
          <div className="flex gap-3 justify-end">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
                setFormData({ rating: 0, title: "", comment: "" });
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
              disabled={isLoading}
            >
              <X className="h-4 w-4" />
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-[#f28d46] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#e67b2d] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  {editingId ? "Update Review" : "Submit Review"}
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Reviews List */}
      <div className="space-y-4">
        {sortedReviews.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center">
            <p className="text-sm text-slate-500">No reviews yet. Be the first to share your stay.</p>
          </div>
        ) : (
          sortedReviews.map((review) => (
            <div
              key={review.id}
              className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-orange-200"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  {/* Reviewer Info */}
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 bg-blue-500/30 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-semibold text-blue-300">
                        {review.reviewer_name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-[#172033]">
                        {review.reviewer_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {new Date(review.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  {/* Rating */}
                  <div className="mb-2">
                    <StarRating value={review.rating} readOnly />
                  </div>

                  {/* Title & Comment */}
                  <h4 className="mb-1 font-semibold text-[#172033]">
                    {review.title}
                  </h4>
                  <p className="text-sm leading-6 text-slate-600">{review.comment}</p>
                  {review.owner_reply && (
                    <div className="mt-4 rounded-lg bg-orange-50 p-3">
                      <p className="text-xs font-semibold text-orange-800">Owner reply</p>
                      <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">{review.owner_reply}</p>
                    </div>
                  )}
                </div>

                {/* Edit/Delete Actions */}
                {currentUserId === review.reviewer_id && (
                  <div className="flex gap-2 flex-shrink-0">
                    <button
                      onClick={() => handleEdit(review)}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-orange-50 hover:text-[#f28d46]"
                      disabled={isLoading}
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(review.id)}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-500"
                      disabled={isLoading}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
