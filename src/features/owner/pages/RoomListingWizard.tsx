import { useEffect, useState } from "react";
import {
  AirVent,
  ArrowLeft,
  ArrowRight,
  Armchair,
  BedDouble,
  Building2,
  CalendarDays,
  Car,
  Check,
  CircleDollarSign,
  DoorOpen,
  Droplets,
  Fan,
  Flame,
  House,
  KeyRound,
  Lightbulb,
  Monitor,
  Plus,
  ShieldCheck,
  ShowerHead,
  Sparkles,
  UserRound,
  UsersRound,
  WashingMachine,
  Wifi,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import toast from "react-hot-toast";
import { getOwnerOnboardingStatus } from "@/api/authApi";
import {
  addRoomToProperty,
  getOwnerRooms,
  listImagePlans,
  listMyPropertySummaries,
  MAX_PROPERTIES_PER_OWNER,
  type ImagePlan,
  type OwnerRoom,
  type OwnedPropertySummary,
  type RoomPayload,
  updateOwnerRoom,
} from "@/api/propertyApi";
import { compressImage } from "@/utils/imageCompressor";
import { useAuth } from "@/hooks/useAuth";
import OwnerOnboardingStepper, { OWNER_ONBOARDING_STEPS } from "@/features/owner/components/OwnerOnboardingStepper";
import OwnerOnboardingGuide from "@/features/owner/components/OwnerOnboardingGuide";
import BrandLoader from "@/components/BrandLoader";
import PublicLocationMap from "@/components/location/PublicLocationMap";

type RoomType = RoomPayload["room_type"];
type GenderPreference = NonNullable<RoomPayload["gender_preference"]>;
const MAX_HOUSE_RULES_BYTES = 50 * 1024;

type RoomDraft = {
  room_number: string;
  room_name: string;
  room_type: RoomType;
  capacity: string;
  current_tenants: string;
  monthly_rent: string;
  deposit: string;
  maintenance_fee: string;
  gender_preference: GenderPreference;
  floor: string;
  availability: "immediately" | "scheduled";
  available_from: string;
  house_rules: string;
  image_plan: ImagePlan["name"];
  electricity_included: boolean;
  electricity_rate: string;
  water_included: boolean;
  water_rate: string;
  internet: "included" | "billable" | "not_included";
  internet_rate: string;
  cleaning: "included" | "billable" | "not_included";
  cleaning_rate: string;
};

const initialDraft: RoomDraft = {
  room_number: "",
  room_name: "",
  room_type: "single",
  capacity: "1",
  current_tenants: "0",
  monthly_rent: "",
  deposit: "",
  maintenance_fee: "",
  gender_preference: "anyone",
  floor: "",
  availability: "immediately",
  available_from: "",
  house_rules: "",
  image_plan: "free",
  electricity_included: false,
  electricity_rate: "",
  water_included: false,
  water_rate: "",
  internet: "not_included",
  internet_rate: "",
  cleaning: "not_included",
  cleaning_rate: "",
};

const roomTypes: Array<[RoomType, string, LucideIcon]> = [
  ["single", "Single Room", BedDouble],
  ["shared", "Shared Room", UsersRound],
  ["studio", "Studio", Building2],
  ["1rk", "1 RK", House],
  ["private", "Private Room", KeyRound],
  ["twin", "Twin Sharing", UsersRound],
  ["triple", "Triple Sharing", UsersRound],
  ["double", "Double Room", BedDouble],
];

const amenities: Array<[string, LucideIcon]> = [
  ["WiFi", Wifi],
  ["Power Backup", Zap],
  ["Air Conditioning", AirVent],
  ["Heater", Flame],
  ["Attached Bathroom", ShowerHead],
  ["Parking", Car],
  ["Water Supply", Droplets],
  ["Laundry", WashingMachine],
  ["Bed", BedDouble],
  ["Wardrobe", DoorOpen],
  ["Study Table", Monitor],
  ["Chair", Armchair],
  ["Fan", Fan],
  ["Light", Lightbulb],
  ["Mirror", Sparkles],
];

const extraFeatures: Array<[string, LucideIcon]> = [
  ["Balcony", House],
  ["Private Entrance", DoorOpen],
  ["Intercom", Monitor],
  ["Visitor Parking", Car],
  ["Elevator / Lift", Building2],
  ["Pet Friendly", UserRound],
  ["Newly Built", Sparkles],
  ["Wheelchair Accessible", Armchair],
];

const money = (value: string) => value ? `₹${Number(value).toLocaleString("en-IN")}` : "Not set";
const ROOM_TOAST_ID = "owner-room-feedback";

const notifyRoom = (message: string, kind: "error" | "success" = "error") => {
  toast.custom((toastItem) => (
    <div role={kind === "error" ? "alert" : "status"} className={`flex max-w-md items-start gap-3 rounded-md border px-4 py-3 text-sm shadow-lg ${kind === "error" ? "border-rose-200 bg-white text-rose-800" : "border-emerald-200 bg-white text-emerald-800"}`}>
      <span className="min-w-0 flex-1">{message}</span>
      <button type="button" onClick={() => toast.dismiss(toastItem.id)} aria-label="Dismiss notification" className="-mr-1 -mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900">
        <X size={16} />
      </button>
    </div>
  ), { id: ROOM_TOAST_ID, duration: 10000, position: "top-right" });
};

const dismissRoomToast = () => toast.dismiss(ROOM_TOAST_ID);

const RoomListingWizard = () => {
  const auth = useAuth();
  const navigate = useNavigate();
  const { roomId: roomIdParam } = useParams<{ roomId: string }>();
  const [searchParams] = useSearchParams();
  const prefersReducedMotion = useReducedMotion();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState(initialDraft);
  const [properties, setProperties] = useState<OwnedPropertySummary[]>([]);
  const [propertyId, setPropertyId] = useState<number | null>(null);
  const [showPropertySelector, setShowPropertySelector] = useState(() => !searchParams.get("propertyId") && !roomIdParam);
  const [editingRoom, setEditingRoom] = useState<OwnerRoom | null>(null);
  const [existingImages, setExistingImages] = useState<OwnerRoom["images"]>([]);
  const [extraIncludedServices, setExtraIncludedServices] = useState<string[]>([]);
  const [extraBillableServices, setExtraBillableServices] = useState<NonNullable<RoomPayload["billable_services"]>>([]);
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftNeedsImages, setDraftNeedsImages] = useState(false);
  const [published, setPublished] = useState(false);
  const [returnToPreview, setReturnToPreview] = useState(false);
  const [plans, setPlans] = useState<ImagePlan[]>([]);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [otherAmenities, setOtherAmenities] = useState<string[]>([]);
  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [coverReplacementId, setCoverReplacementId] = useState<number | null>(null);
  const [additionalImages, setAdditionalImages] = useState<File[]>([]);
  const [additionalReplacementIds, setAdditionalReplacementIds] = useState<Array<number | null>>([]);
  const imageFiles = coverImage ? [coverImage, ...additionalImages] : additionalImages;
  const imageReplacementIds = coverImage
    ? [coverReplacementId, ...additionalReplacementIds]
    : additionalReplacementIds;
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [processingImages, setProcessingImages] = useState(false);
  const [canAddRooms, setCanAddRooms] = useState(false);
  const [kycLoading, setKycLoading] = useState(true);
  const [kycCheckFailed, setKycCheckFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [propertyLoadError, setPropertyLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const draftStorageKey = auth?.user?.id ? `rooista:owner-room-draft:${auth.user.id}` : null;
  const selectedPlan = plans.find((plan) => plan.name === draft.image_plan);
  const originalPlan = plans.find((plan) => plan.name === editingRoom?.image_plan);
  const maxImages = selectedPlan?.max_images ?? 0;
  const existingImageUrls = existingImages.map((image) => image.image);

  useEffect(() => {
    let active = true;
    const loadOwnedProperties = async () => {
      try {
        setPropertyLoadError(null);
        const ownedProperties = await listMyPropertySummaries({ suppressGlobalErrorToast: true });
        if (!active) return;
        setProperties(ownedProperties);
        if (roomIdParam) {
          const roomId = Number(roomIdParam);
          if (!Number.isInteger(roomId) || roomId < 1) {
            throw new Error("This room could not be found under your owner account.");
          }
          const ownerRooms = await getOwnerRooms();
          if (!active) return;
          const room = ownerRooms.find((item) => item.id === roomId);
          const roomProperty = room && ownedProperties.find((item) => item.id === room.property_id);
          if (!room || !roomProperty) {
            throw new Error("This room could not be found under your owner account.");
          }

          const included = room.included_services ?? [];
          const billable = room.billable_services ?? [];
          const hasIncluded = (name: string) => included.some((item) => item.toLowerCase() === name.toLowerCase());
          const serviceRate = (name: string) => billable.find(
            (item) => item.name.toLowerCase() === name.toLowerCase(),
          )?.amount;
          const knownServices = ["Electricity", "Water", "Internet", "Cleaning"];
          const featureNames = new Set(extraFeatures.map(([name]) => name));
          const amenityNames = new Set([
            ...amenities.map(([name]) => name),
            "CCTV",
            "Security Guard",
            "Secure Door Lock",
          ]);

          setEditingRoom(room);
          setPropertyId(room.property_id);
          setShowPropertySelector(false);
          setExistingImages(room.images);
          setDraft({
            ...initialDraft,
            room_number: room.room_number,
            room_name: room.room_name ?? "",
            room_type: room.room_type,
            capacity: String(room.capacity),
            current_tenants: String(room.current_tenants),
            monthly_rent: String(room.monthly_rent ?? ""),
            deposit: room.deposit == null ? "" : String(room.deposit),
            maintenance_fee: room.maintenance_fee == null ? "" : String(room.maintenance_fee),
            gender_preference: room.gender_preference as GenderPreference,
            floor: room.floor,
            availability: room.available_from ? "scheduled" : "immediately",
            available_from: room.available_from ?? "",
            house_rules: room.rules.join("\n"),
            image_plan: room.image_plan as ImagePlan["name"],
            electricity_included: hasIncluded("Electricity"),
            electricity_rate: serviceRate("Electricity") == null ? "" : String(serviceRate("Electricity")),
            water_included: hasIncluded("Water"),
            water_rate: serviceRate("Water") == null ? "" : String(serviceRate("Water")),
            internet: hasIncluded("Internet") ? "included" : serviceRate("Internet") == null ? "not_included" : "billable",
            internet_rate: serviceRate("Internet") == null ? "" : String(serviceRate("Internet")),
            cleaning: hasIncluded("Cleaning") ? "included" : serviceRate("Cleaning") == null ? "not_included" : "billable",
            cleaning_rate: serviceRate("Cleaning") == null ? "" : String(serviceRate("Cleaning")),
          });
          setSelectedAmenities(room.amenities.filter((item) => amenityNames.has(item)));
          setSelectedFeatures(room.amenities.filter((item) => featureNames.has(item)));
          setOtherAmenities(room.amenities.filter((item) => !amenityNames.has(item) && !featureNames.has(item)));
          setExtraIncludedServices(included.filter(
            (item) => !knownServices.some((name) => name.toLowerCase() === item.toLowerCase()),
          ));
          setExtraBillableServices(billable.filter(
            (item) => !knownServices.some((name) => name.toLowerCase() === item.name.toLowerCase()),
          ));
          return;
        }
        const requestedPropertyId = Number(searchParams.get("propertyId"));
        const requestedProperty = ownedProperties.find((item) => item.id === requestedPropertyId);
        let restored = false;
        if (draftStorageKey && !roomIdParam) {
          try {
            const storedDraft = localStorage.getItem(draftStorageKey);
            const saved = storedDraft ? JSON.parse(storedDraft) as {
              propertyId?: number;
              step?: number;
              draft?: Partial<RoomDraft>;
              selectedAmenities?: string[];
              selectedFeatures?: string[];
              imageCount?: number;
            } : null;
            const savedProperty = ownedProperties.find((item) => item.id === saved?.propertyId);
            const matchesRequestedProperty = !requestedPropertyId || requestedPropertyId === savedProperty?.id;
            if (saved && savedProperty && matchesRequestedProperty) {
              setDraft({ ...initialDraft, ...saved.draft });
              setSelectedAmenities(Array.isArray(saved.selectedAmenities) ? saved.selectedAmenities : []);
              setSelectedFeatures(Array.isArray(saved.selectedFeatures) ? saved.selectedFeatures : []);
              setPropertyId(requestedPropertyId ? savedProperty.id : null);
              setShowPropertySelector(!requestedPropertyId);
              const savedImageCount = saved.imageCount ?? 0;
              setStep(requestedPropertyId && savedImageCount === 0 ? Math.min(2, Math.max(0, Number(saved.step) || 0)) : 0);
              setDraftNeedsImages(savedImageCount > 0);
              restored = true;
            }
          } catch {
            localStorage.removeItem(draftStorageKey);
          }
        }
        if (!restored && requestedProperty) {
          setPropertyId(requestedProperty.id);
          setShowPropertySelector(false);
          setPublished(searchParams.get("published") === "1");
        } else if (!restored) {
          setPropertyId(null);
          setShowPropertySelector(true);
          setPublished(false);
          if (requestedPropertyId) notifyRoom("That property was not found under your owner account. Choose one of your properties.");
        }
      } catch (loadError: unknown) {
        if (active) {
          const message = loadError instanceof Error ? loadError.message : "Request failed.";
          setPropertyLoadError(message);
          notifyRoom(`Could not load your properties: ${message}`);
        }
      } finally {
        if (active) {
          setDraftRestored(true);
          setLoading(false);
        }
      }
    };
    const loadPlans = async () => {
      try {
        const imagePlans = await listImagePlans({ suppressGlobalErrorToast: true });
        if (!active) return;
        setPlans(imagePlans);
        if (!imagePlans.length) notifyRoom("No active image plans are available. Room publishing is unavailable until a plan is enabled.");
        setDraft((current) => imagePlans.some((plan) => plan.name === current.image_plan)
          ? current
          : { ...current, image_plan: imagePlans[0]?.name ?? "free" });
      } catch {
        if (active) notifyRoom("Unable to load image plans. Room publishing is unavailable until plans load.");
      }
    };
    const loadOwnerVerification = async () => {
      setKycLoading(true);
      setKycCheckFailed(false);
      try {
        const status = await getOwnerOnboardingStatus();
        if (active) setCanAddRooms(status.can_add_rooms);
      } catch {
        if (active) {
          setCanAddRooms(false);
          setKycCheckFailed(true);
        }
      } finally {
        if (active) setKycLoading(false);
      }
    };
    void loadOwnedProperties();
    void loadPlans();
    void loadOwnerVerification();
    return () => { active = false; };
  }, [auth?.user?.id, draftStorageKey, loadAttempt, roomIdParam, searchParams]);

  useEffect(() => {
    const files = coverImage ? [coverImage, ...additionalImages] : additionalImages;
    const previews = files.map((file) => URL.createObjectURL(file));
    setImagePreviews(previews);
    return () => previews.forEach((preview) => URL.revokeObjectURL(preview));
  }, [coverImage, additionalImages]);

  const setField = <K extends keyof RoomDraft>(field: K, value: RoomDraft[K]) => {
    setDraft((current) => ({ ...current, [field]: value }));
  };

  useEffect(() => {
    if (!draftRestored || !draftStorageKey || !propertyId || published || editingRoom) return;
    try {
      localStorage.setItem(draftStorageKey, JSON.stringify({
        propertyId,
        step,
        draft,
        selectedAmenities,
        selectedFeatures,
        imageCount: imageFiles.length,
        lastUpdated: new Date().toISOString(),
      }));
    } catch {
      notifyRoom("This draft could not be saved in browser storage.");
    }
  }, [draft, draftRestored, draftStorageKey, editingRoom, imageFiles.length, propertyId, published, selectedAmenities, selectedFeatures, step]);

  const toggleSelection = (setValues: (update: (current: string[]) => string[]) => void, value: string) => {
    setValues((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  };

  const handleImages = async (
    files: File[],
    kind: "cover" | "additional",
    replacementId: number | null = null,
  ) => {
    dismissRoomToast();
    if (!files.length) return;
    if (!selectedPlan) {
      notifyRoom("Room image plans are still loading. Please try selecting your photos again in a moment.");
      return;
    }
    if (kind === "additional" && !coverImage && existingImageUrls.length === 0) {
      notifyRoom("Choose a cover photo before adding additional photos.");
      return;
    }
    const imagesToAdd = kind === "cover" ? files.slice(0, 1) : files;
    const targetImageId = kind === "cover"
      ? existingImages[0]?.id ?? null
      : replacementId;
    const nextAppendCount =
      (kind !== "cover" && coverImage && coverReplacementId === null ? 1 : 0)
      + additionalReplacementIds.filter((id) => id === null).length
      + (targetImageId === null
        ? kind === "cover" ? 1 : imagesToAdd.length
        : 0);
    const nextImageCount = existingImages.length + nextAppendCount;
    if (nextImageCount > maxImages) {
      notifyRoom(`The ${draft.image_plan} plan allows up to ${maxImages} image(s).`);
      return;
    }
    setProcessingImages(true);
    try {
      const compressed = await Promise.all(imagesToAdd.map(async (file) => {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error(`${file.name} must be JPEG, PNG, or WebP.`);
        if (file.size > 10 * 1024 * 1024) throw new Error(`${file.name} exceeds the 10 MB input limit.`);
        return (await compressImage(file)).file;
      }));
      if (kind === "cover") {
        setCoverImage(compressed[0] ?? null);
        setCoverReplacementId(targetImageId);
      } else {
        const pendingReplacementIndex = targetImageId === null
          ? -1
          : additionalReplacementIds.indexOf(targetImageId);
        if (pendingReplacementIndex >= 0) {
          setAdditionalImages((current) =>
            current.map((image, index) =>
              index === pendingReplacementIndex ? compressed[0] ?? image : image,
            ),
          );
        } else {
          setAdditionalImages((current) => [...current, ...compressed]);
          setAdditionalReplacementIds((current) => [
            ...current,
            ...compressed.map(() => targetImageId),
          ]);
        }
      }
      setDraftNeedsImages(false);
    } catch (imageError) {
      notifyRoom(imageError instanceof Error ? imageError.message : "Unable to process this image.");
    } finally {
      setProcessingImages(false);
    }
  };

  const validateDetails = () => {
    if (!propertyId) return "Choose the property that owns this room.";
    if (!draft.room_number.trim()) return "Enter a room number before continuing.";
    if (!selectedPlan) return "No active image plan is available. Contact support before creating a room.";
    if (!draft.capacity || Number(draft.capacity) < 1 || !Number.isInteger(Number(draft.capacity))) return "Maximum tenants must be a positive whole number.";
    if ((editingRoom || Number(draft.capacity) > 1) && (!Number.isInteger(Number(draft.current_tenants)) || Number(draft.current_tenants) < 0 || Number(draft.current_tenants) > Number(draft.capacity))) return "Current tenants must be a whole number between 0 and maximum tenants.";
    if (!draft.monthly_rent || !Number.isFinite(Number(draft.monthly_rent)) || Number(draft.monthly_rent) <= 0) return "Enter a monthly rent greater than zero.";
    if (draft.deposit.trim() && (!Number.isFinite(Number(draft.deposit)) || Number(draft.deposit) < 0)) return "Enter a valid non-negative security deposit or leave it blank.";
    if (draft.maintenance_fee && Number(draft.maintenance_fee) < 0) return "Maintenance fee cannot be negative.";
    if (draft.internet === "billable" && Number(draft.internet_rate) <= 0) return "Enter the monthly internet rate.";
    if (draft.cleaning === "billable" && Number(draft.cleaning_rate) <= 0) return "Enter the monthly cleaning rate.";
    if (draft.availability === "scheduled" && (!draft.available_from || draft.available_from < new Date().toISOString().slice(0, 10))) return "Choose an available-from date that is today or later.";
    if (new TextEncoder().encode(draft.house_rules).byteLength > MAX_HOUSE_RULES_BYTES) return "House rules must be 50 KB or smaller.";
    if (!coverImage && existingImageUrls.length === 0) return "Please select a cover photo for this room.";
    if (editingRoom && originalPlan && selectedPlan && selectedPlan.max_images < originalPlan.max_images) return "Image plan capacity cannot be downgraded because it contributes to the owner leaderboard rules.";
    if (imageFiles.length && existingImages.length + imageReplacementIds.filter((id) => id === null).length > maxImages) return `The selected plan allows up to ${maxImages} image(s).`;
    return null;
  };

  const buildPayload = (): RoomPayload => {
    const includedServices: string[] = [];
    const billableServices: NonNullable<RoomPayload["billable_services"]> = [];
    if (draft.electricity_included) includedServices.push("Electricity");
    else if (Number(draft.electricity_rate) > 0) billableServices.push({ name: "Electricity", amount: Number(draft.electricity_rate), unit: "unit" });
    if (draft.water_included) includedServices.push("Water");
    else if (Number(draft.water_rate) > 0) billableServices.push({ name: "Water", amount: Number(draft.water_rate), unit: "month" });
    if (draft.internet === "included") includedServices.push("Internet");
    if (draft.internet === "billable" && Number(draft.internet_rate) > 0) billableServices.push({ name: "Internet", amount: Number(draft.internet_rate), unit: "month" });
    if (draft.cleaning === "included") includedServices.push("Cleaning");
    if (draft.cleaning === "billable" && Number(draft.cleaning_rate) > 0) billableServices.push({ name: "Cleaning", amount: Number(draft.cleaning_rate), unit: "month" });

    const rules = draft.house_rules
      .split(/\r?\n/)
      .map((rule) => rule.trim())
      .filter(Boolean);

    return {
      room_number: draft.room_number.trim(),
      room_name: draft.room_name.trim() || undefined,
      room_type: draft.room_type,
      capacity: Number(draft.capacity),
      current_tenants: editingRoom || Number(draft.capacity) > 1 ? Number(draft.current_tenants) : 0,
      status: "available",
      monthly_rent: Number(draft.monthly_rent),
      deposit: draft.deposit.trim() ? Number(draft.deposit) : undefined,
      maintenance_fee: draft.maintenance_fee ? Number(draft.maintenance_fee) : undefined,
      image_plan: draft.image_plan,
      amenities: [...new Set([...selectedAmenities, ...selectedFeatures, ...otherAmenities])],
      included_services: [...includedServices, ...extraIncludedServices],
      billable_services: [...billableServices, ...extraBillableServices],
      rules,
      floor: draft.floor.trim(),
      available_from: draft.availability === "scheduled" ? draft.available_from : null,
      gender_preference: draft.gender_preference,
      imageFiles,
      ...(editingRoom ? { imageReplacementIds } : {}),
    };
  };

  const publish = async () => {
    const detailsError = validateDetails();
    if (detailsError) {
      notifyRoom(detailsError);
      setStep(0);
      return;
    }
    if (!propertyId || !selectedPlan) return;
    setSaving(true);
    dismissRoomToast();
    try {
      const payload = buildPayload();
      if (editingRoom) {
        await updateOwnerRoom(editingRoom.id, payload);
        notifyRoom("Room updated successfully.", "success");
        navigate(`/owner/rooms?propertyId=${propertyId}`);
      } else {
        await addRoomToProperty(propertyId, payload, { suppressGlobalErrorToast: true });
        if (draftStorageKey) localStorage.removeItem(draftStorageKey);
        notifyRoom("Room published successfully.", "success");
        setPublished(true);
        navigate(`/owner/rooms/new?propertyId=${propertyId}&published=1`, { replace: true });
      }
    } catch (saveError) {
      notifyRoom(saveError instanceof Error ? saveError.message : "Unable to save this room.");
      setStep(2);
    } finally {
      setSaving(false);
    }
  };

  if (!auth || auth.isLoading || loading || (!editingRoom && kycLoading)) return <BrandLoader label={kycLoading && !loading ? "Checking owner verification..." : "Loading room setup..."} />;
  if (!auth.user || auth.user.role !== "owner") return null;
  if (kycCheckFailed && !editingRoom) return <main className="mx-auto max-w-3xl p-8"><section className="rounded-lg border border-rose-200 bg-white p-5"><h1 className="font-bold text-slate-900">Unable to check owner verification</h1><p className="mt-2 text-sm text-slate-600">Check your connection and retry. Room setup will continue after your verification status loads.</p><button type="button" onClick={() => { setLoading(true); setLoadAttempt((attempt) => attempt + 1); }} className="rooista-primary-button mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold">Retry check<ArrowRight size={15} /></button></section></main>;
  if (!canAddRooms && !editingRoom) return <div className="mx-auto max-w-3xl p-8"><div className="rounded-xl border border-amber-200 bg-amber-50 p-5"><h1 className="font-bold text-slate-900">Owner verification required</h1><p className="mt-2 text-sm text-slate-600">Complete owner verification before creating room listings.</p><button type="button" onClick={() => navigate("/owner/onboarding")} className="rooista-primary-button mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold">Continue to KYC<ArrowRight size={15} /></button></div></div>;
  const chosenProperty = properties.find((property) => property.id === propertyId);
  const saveDraft = () => {
    if (!propertyId || !draftStorageKey) {
      notifyRoom("Select a property before saving this room draft.");
      return;
    }
    try {
      localStorage.setItem(draftStorageKey, JSON.stringify({ propertyId, step, draft, selectedAmenities, selectedFeatures, imageCount: imageFiles.length, lastUpdated: new Date().toISOString() }));
      notifyRoom("Draft saved on this device.", "success");
    } catch {
      notifyRoom("This draft could not be saved in browser storage.");
    }
  };
  const addAnotherRoom = () => {
    setDraft(initialDraft);
    setSelectedAmenities([]);
    setSelectedFeatures([]);
    setCoverImage(null);
    setAdditionalImages([]);
    setDraftNeedsImages(false);
    setStep(0);
    dismissRoomToast();
    setPublished(false);
    navigate(`/owner/rooms/new?propertyId=${propertyId}`, { replace: true });
  };
  const openProperty = (selectedPropertyId: number) => {
    setPropertyId(selectedPropertyId);
    setShowPropertySelector(false);
    setStep(0);
    dismissRoomToast();
    navigate(`/owner/rooms/new?propertyId=${selectedPropertyId}`, { replace: true });
  };

  if (showPropertySelector) {
    const canAddProperty = properties.length < MAX_PROPERTIES_PER_OWNER;
    return (
      <div className="rooista-app rooista-onboarding min-h-[calc(100vh-4rem)]">
        <div className="mx-auto max-w-[1440px] space-y-5 px-5 py-7 sm:px-8">
          <OwnerOnboardingGuide />
          <div className="grid gap-5 lg:grid-cols-[250px_minmax(0,1fr)]">
            <OwnerOnboardingStepper activeStep={1} completedSteps={[0]} canNavigateTo={(targetStep) => targetStep === 1} onNavigate={() => undefined} />
            <main className="rooista-surface overflow-hidden">
              <header className="border-b border-slate-200 px-5 py-5 sm:px-7">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#f45b1c]">Add room</p>
                <h1 className="mt-1 text-xl font-bold text-[#172033]">Select a Property</h1>
                <p className="mt-1 text-sm text-slate-500">Choose where you want to add this room.</p>
              </header>
              <div className="space-y-5 p-5 sm:p-7">
                {propertyLoadError && <button type="button" onClick={() => { setLoading(true); setLoadAttempt((attempt) => attempt + 1); }} className="text-sm font-semibold text-[#c2410c] underline">Retry loading your properties</button>}
                <div className="grid gap-3 md:grid-cols-2">
                  <section className="flex min-h-44 flex-col rounded-lg border border-slate-200 bg-white p-4">
                    <div className="mb-4 flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-orange-50 text-[#f45b1c]"><Building2 size={19} /></div>
                      <div><h2 className="text-sm font-bold text-slate-900">Add room to a property</h2><p className="mt-1 text-xs leading-5 text-slate-600">Choose which property this room belongs to.</p></div>
                    </div>
                    <label className="mt-auto block text-xs font-semibold text-slate-700">Property
                      <select value={propertyId ?? ""} onChange={(event) => setPropertyId(event.target.value ? Number(event.target.value) : null)} disabled={!properties.length} className="rooista-input mt-1.5 block w-full px-3 py-2.5 text-sm disabled:bg-slate-50">
                        <option value="">{properties.length ? "Choose a property" : "No properties available"}</option>
                        {properties.map((property) => <option key={property.id} value={property.id}>{property.house_name} · {property.house_number || "No number"} · {property.city || "Location pending"} · {property.room_count} {property.room_count === 1 ? "room" : "rooms"}</option>)}
                      </select>
                    </label>
                    <button type="button" disabled={!propertyId} onClick={() => { if (propertyId) openProperty(propertyId); }} className="rooista-primary-button mt-3 inline-flex w-full items-center justify-center gap-2 px-3 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50">Add Room<ArrowRight size={14} /></button>
                  </section>
                  <article className={`flex min-h-44 flex-col rounded-lg border border-dashed p-4 transition-colors duration-200 ${canAddProperty ? "border-orange-200 bg-[#fffaf6] hover:border-[#f45b1c]" : "border-slate-200 bg-slate-50"}`}>
                    <div className="flex flex-1 items-start gap-3">
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md ${canAddProperty ? "bg-orange-100 text-[#c2410c]" : "bg-slate-200 text-slate-500"}`}><Plus size={19} /></div>
                      <div className="min-w-0 flex-1">
                        <h2 className="text-sm font-bold text-slate-900">Create a new property</h2>
                        <p className="mt-1 text-xs leading-5 text-slate-600">Add a property first, then select it to create its rooms.</p>
                        {!canAddProperty && <p className="mt-2 text-xs font-medium text-amber-800">Maximum of {MAX_PROPERTIES_PER_OWNER} properties reached.</p>}
                      </div>
                    </div>
                    <button type="button" disabled={!canAddProperty} onClick={() => navigate("/owner/properties/new")} className={`mt-4 inline-flex w-full items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${canAddProperty ? "border border-orange-200 bg-white text-[#c2410c] hover:bg-orange-50" : "border border-slate-200 bg-slate-100 text-slate-500"}`}><Building2 size={15} />Create Property<ArrowRight size={14} /></button>
                  </article>
                </div>
                {properties.length >= MAX_PROPERTIES_PER_OWNER && <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">You've reached the maximum of 5 properties. You can still add rooms to any existing property.</p>}
              </div>
            </main>
          </div>
        </div>
      </div>
    );
  }

  if (published) {
    const canAddProperty = properties.length < MAX_PROPERTIES_PER_OWNER;
    return <div className="rooista-app min-h-[calc(100vh-4rem)] px-5 py-12"><main className="rooista-surface mx-auto max-w-2xl p-6 text-center sm:p-10"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><Check size={28} /></div><h1 className="mt-4 text-2xl font-bold text-slate-900">Room published successfully</h1><p className="mt-2 text-sm text-slate-600">Your room is now listed under {chosenProperty?.house_name || "your property"}.</p><div className="mt-7 flex flex-wrap justify-center gap-3"><button type="button" onClick={addAnotherRoom} className="rooista-primary-button inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold">Add Another Room<ArrowRight size={15} /></button><button type="button" disabled={!canAddProperty} onClick={() => navigate("/owner/properties/new")} className="rooista-input inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50">Add New Property</button><button type="button" onClick={() => navigate("/owner-panel")} className="rooista-input inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold">Go to Dashboard</button></div>{!canAddProperty && <p className="mt-4 text-sm text-amber-800">You've reached the maximum of 5 properties. You can still add another room to this property.</p>}</main></div>;
  }

  return (
    <div className="rooista-app rooista-onboarding min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-[1440px] space-y-5 px-5 py-7 sm:px-8">
        <OwnerOnboardingGuide />
        <div className="grid gap-5 lg:grid-cols-[250px_minmax(0,1fr)]">
          <OwnerOnboardingStepper
            activeStep={step + 2}
            completedSteps={[0, 1, ...(step >= 1 ? [2] : []), ...(step >= 2 ? [3] : [])]}
            canNavigateTo={(targetStep) => targetStep >= 2}
            onNavigate={(targetStep) => {
              dismissRoomToast();
              setReturnToPreview(false);
              setStep(targetStep - 2);
            }}
          />

          <main className="rooista-surface overflow-hidden">
            <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 px-5 py-5 sm:px-7">
              <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#f45b1c]">{editingRoom ? "Edit room" : `Step ${step + 3} of ${OWNER_ONBOARDING_STEPS.length}`}</p><h1 className="mt-1 text-xl font-bold text-[#172033]">{editingRoom ? `Edit ${draft.room_name || `Room ${draft.room_number}`}` : `Step ${step + 3} — ${OWNER_ONBOARDING_STEPS[step + 2][0]}`}</h1><p className="mt-1 text-sm text-slate-600">{editingRoom ? "Update room details, pricing, services, amenities, and house rules." : OWNER_ONBOARDING_STEPS[step + 2][1]}</p><p className="mt-1 text-xs text-slate-500">Property: {chosenProperty?.house_name || "Select an owned property"}</p></div>
              {!editingRoom && <label className="min-w-56 text-xs font-semibold text-slate-600">Property<select value={propertyId ?? ""} onChange={(event) => openProperty(Number(event.target.value))} className="rooista-input mt-1 block w-full px-3 py-2"><option value="">Choose property</option>{properties.map((property) => <option key={property.id} value={property.id}>{property.house_name} · {property.house_number}</option>)}</select></label>}
            </header>
            {propertyLoadError && <div role="alert" className="mx-5 mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"><p>{propertyLoadError}</p><button type="button" onClick={() => { setLoading(true); setLoadAttempt((attempt) => attempt + 1); }} className="mt-2 font-semibold underline">Retry loading room details</button></div>}
            {draftNeedsImages && <div role="status" className="mx-5 mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Your room draft was restored. Please reselect its photos to continue; browsers do not save local file selections in drafts.</div>}
            <motion.div key={step} initial={prefersReducedMotion ? false : { opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: "easeOut" }} className="space-y-6 p-5 sm:p-7">
              {step === 0 && chosenProperty && (
                <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">Property location</h2>
                    <p className="mt-1 text-xs text-slate-600">
                      This room uses its property&apos;s saved location. To change the pin, update the property details.
                    </p>
                  </div>
                  <PublicLocationMap
                    latitude={chosenProperty.latitude}
                    longitude={chosenProperty.longitude}
                    locationText={[chosenProperty.house_name, chosenProperty.city].filter(Boolean).join(", ")}
                  />
                  <button
                    type="button"
                    onClick={() => navigate(
                      `/owner/properties/${chosenProperty.id}/edit?returnTo=${encodeURIComponent(`/owner/rooms/new?propertyId=${chosenProperty.id}`)}`,
                    )}
                    className="text-sm font-semibold text-[#c2410c] underline"
                  >
                    Edit property location
                  </button>
                </section>
              )}
              {step === 0 && <RoomDetailsStep draft={draft} setField={setField} plans={plans} coverImage={coverImage} additionalImages={additionalImages} previews={imagePreviews} existingImages={existingImages} showCurrentTenants={Boolean(editingRoom)} maxImages={maxImages} originalMaxImages={originalPlan?.max_images ?? 0} pendingAppendCount={imageReplacementIds.filter((id) => id === null).length} isEditing={Boolean(editingRoom)} processingImages={processingImages} onCoverImage={(file) => void handleImages([file], "cover")} onReplaceAdditionalImage={(imageId, file) => void handleImages([file], "additional", imageId)} onAdditionalImages={(files) => void handleImages(files, "additional")} removeImage={(index) => { if (index === 0) { setCoverImage(null); setCoverReplacementId(null); } else { setAdditionalImages((current) => current.filter((_, itemIndex) => itemIndex !== index - 1)); setAdditionalReplacementIds((current) => current.filter((_, itemIndex) => itemIndex !== index - 1)); } }} selectedAmenities={selectedAmenities} />}
              {step === 1 && <AmenitiesFeaturesStep draft={draft} setField={setField} amenities={selectedAmenities} toggleAmenity={(value) => toggleSelection(setSelectedAmenities, value)} features={selectedFeatures} toggleFeature={(value) => toggleSelection(setSelectedFeatures, value)} />}
              {step === 2 && <ReviewStep draft={draft} property={chosenProperty} amenities={[...selectedAmenities, ...selectedFeatures, ...otherAmenities]} imageCount={existingImageUrls.length + imageFiles.length} onEditRoom={() => { setReturnToPreview(true); setStep(0); }} onEditAmenities={() => { setReturnToPreview(true); setStep(1); }} onEditProperty={() => navigate(`/owner/properties/${propertyId}/edit?returnTo=${encodeURIComponent(`/owner/rooms/new?propertyId=${propertyId}&step=2`)}`)} />}
            </motion.div>
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-4 sm:px-7">
              <button type="button" disabled={saving || processingImages} onClick={() => step === 0 ? editingRoom ? navigate(`/owner/rooms?propertyId=${propertyId}`) : navigate("/owner-panel") : setStep((current) => current - 1)} className="rooista-input inline-flex items-center gap-2 px-4 py-2 text-sm font-medium disabled:opacity-50"><ArrowLeft size={15} />{step === 0 ? "Cancel" : "Previous"}</button>
              <div className="flex flex-wrap justify-end gap-2">
              {!editingRoom && <button type="button" disabled={processingImages} onClick={saveDraft} className="rooista-input px-4 py-2 text-sm font-medium disabled:opacity-50">Save as Draft</button>}
              {step < 2 ? <button type="button" disabled={saving || processingImages || (step === 0 && !propertyId)} onClick={() => {
                const detailsError = step === 0 ? validateDetails() : null;
                if (detailsError) notifyRoom(detailsError);
                else {
                  dismissRoomToast();
                  if (returnToPreview) {
                    setStep(2);
                    setReturnToPreview(false);
                  } else setStep((current) => current + 1);
                }
              }} className="rooista-primary-button inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold disabled:opacity-50">{processingImages ? "Processing photos..." : step === 0 ? "Continue to Amenities" : "Continue to Preview"}<ArrowRight size={15} /></button> : <button type="button" disabled={saving || processingImages || !propertyId} onClick={() => void publish()} className="rooista-primary-button inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold disabled:opacity-50">{saving ? editingRoom ? "Saving changes..." : "Publishing..." : editingRoom ? "Save Changes" : "Save & Publish"}<ArrowRight size={15} /></button>}
              </div>
            </footer>
          </main>
        </div>
      </div>
    </div>
  );
};

const RoomDetailsStep = ({ draft, setField, plans, coverImage, additionalImages, previews, existingImages, showCurrentTenants, maxImages, originalMaxImages, pendingAppendCount, isEditing, processingImages, onCoverImage, onReplaceAdditionalImage, onAdditionalImages, removeImage, selectedAmenities }: {
  draft: RoomDraft;
  setField: <K extends keyof RoomDraft>(field: K, value: RoomDraft[K]) => void;
  plans: ImagePlan[];
  coverImage: File | null;
  additionalImages: File[];
  previews: string[];
  existingImages: OwnerRoom["images"];
  showCurrentTenants: boolean;
  maxImages: number;
  originalMaxImages: number;
  pendingAppendCount: number;
  isEditing: boolean;
  processingImages: boolean;
  onCoverImage: (file: File) => void;
  onReplaceAdditionalImage: (imageId: number, file: File) => void;
  onAdditionalImages: (files: File[]) => void;
  removeImage: (index: number) => void;
  selectedAmenities: string[];
}) => <div className="space-y-6">
  <Section title="Room Information" icon={House}>
    <div className="grid gap-4 sm:grid-cols-2"><TextField label="Room Number" value={draft.room_number} onChange={(value) => setField("room_number", value)} placeholder="e.g. 101, 1A, Ground-1" maxLength={40} required /><TextField label="Room Name (Optional)" value={draft.room_name} onChange={(value) => setField("room_name", value)} placeholder="e.g. Master Bedroom, Corner Room" /></div>
    <div><p className="mb-3 text-sm font-semibold text-slate-700">Room Type <Required /></p><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{roomTypes.map(([value, label, Icon]) => <ChoiceCard key={value} label={label} icon={Icon} selected={draft.room_type === value} onClick={() => setField("room_type", value)} />)}</div></div>
    <ChoiceRow label="Gender Preference" values={[["male", "Male"], ["female", "Female"], ["family", "Family"], ["anyone", "Anyone"]]} selected={draft.gender_preference} onSelect={(value) => setField("gender_preference", value as GenderPreference)} />
    <div><p className="mb-3 text-sm font-semibold text-slate-700">Maximum Tenants <Required /></p><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[1, 2, 3, 4].map((capacity) => <button key={capacity} type="button" onClick={() => setField("capacity", String(capacity))} className={`rounded-md border px-3 py-2 text-sm font-semibold ${Number(draft.capacity) === capacity ? "border-[#f45b1c] bg-[#fff7f2] text-[#c2410c]" : "border-slate-200 text-slate-600 hover:border-slate-400"}`}>{capacity}</button>)}</div>{(Number(draft.capacity) > 1 || showCurrentTenants) && <TextField label="Currently Occupied Tenants" value={draft.current_tenants} onChange={(value) => setField("current_tenants", value)} type="number" min="0" max={draft.capacity} required />}</div>
  </Section>

  <Section title="Availability" icon={CalendarDays}>
    <ChoiceRow label="When can a tenant move in?" values={[["immediately", "Available now"], ["scheduled", "Available from a future date"]]} selected={draft.availability} onSelect={(value) => setField("availability", value as RoomDraft["availability"])} />
    {draft.availability === "scheduled" && <TextField label="Available from date" value={draft.available_from} onChange={(value) => setField("available_from", value)} type="date" required />}
  </Section>

  <Section title="Pricing" icon={CircleDollarSign}>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><TextField label="Monthly rent (₹ per month)" value={draft.monthly_rent} onChange={(value) => setField("monthly_rent", value)} type="number" min="1" placeholder="e.g. 12000" required /><TextField label="Security deposit (Optional)" value={draft.deposit} onChange={(value) => setField("deposit", value)} type="number" min="0" placeholder="e.g. 24000" /><TextField label="Maintenance fee (Optional, per month)" value={draft.maintenance_fee} onChange={(value) => setField("maintenance_fee", value)} type="number" min="0" placeholder="e.g. 500" /></div>
    <div className="grid gap-4 md:grid-cols-2">
      <UtilityPrice title="Electricity" included={draft.electricity_included} onIncluded={(value) => setField("electricity_included", value)} amount={draft.electricity_rate} onAmount={(value) => setField("electricity_rate", value)} unit="Per unit" icon={Zap} />
      <UtilityPrice title="Water" included={draft.water_included} onIncluded={(value) => setField("water_included", value)} amount={draft.water_rate} onAmount={(value) => setField("water_rate", value)} unit="Per month" icon={Droplets} />
      <ServicePrice title="Internet" value={draft.internet} onChange={(value) => setField("internet", value)} amount={draft.internet_rate} onAmount={(value) => setField("internet_rate", value)} icon={Wifi} />
      <ServicePrice title="Cleaning" value={draft.cleaning} onChange={(value) => setField("cleaning", value)} amount={draft.cleaning_rate} onAmount={(value) => setField("cleaning_rate", value)} icon={Sparkles} />
    </div>
  </Section>

  <Section title="Images" icon={Sparkles}>
    <label className="block text-sm font-semibold text-slate-700">Image Plan<select value={draft.image_plan} onChange={(event) => setField("image_plan", event.target.value as ImagePlan["name"])} className="rooista-input mt-2 w-full px-3 py-2.5">{plans.map((plan) => <option key={plan.name} value={plan.name} disabled={isEditing && originalMaxImages > 0 && plan.max_images < originalMaxImages}>{plan.name[0].toUpperCase() + plan.name.slice(1)} · {plan.max_images} images · ₹{plan.monthly_fixed}</option>)}</select></label>
    <p className="text-xs leading-5 text-slate-500">Your plan includes {maxImages} photo slot(s): one cover photo{maxImages > 1 ? ` and up to ${maxImages - 1} additional ${maxImages === 2 ? "photo" : "photos"}` : ""}. Replacing a photo keeps its slot. {existingImages.length > 0 && "Choose Replace on any photo to update it."}</p>
    {isEditing && <p className="text-xs font-medium text-amber-800">Leaderboard protection: this room's image-plan capacity cannot be downgraded. Upgrades and photo replacements are allowed.</p>}
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="space-y-3 rounded-lg border border-orange-200 bg-[#fffaf6] p-4 sm:p-5" aria-labelledby="cover-image-heading">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-orange-100 text-[#c2410c]"><House size={18} /></div>
          <div>
            <h3 id="cover-image-heading" className="text-sm font-bold text-slate-900">{existingImages.length > 0 ? "Current cover image" : <>Cover image <Required /></>}</h3>
            <p className="mt-1 text-xs leading-5 text-slate-600">This is the first photo people see on your room listing.</p>
          </div>
        </div>
        {coverImage ? (
          <div className="overflow-hidden rounded-md border border-orange-200 bg-white">
            <img src={previews[0]} alt="Room cover preview" className="aspect-[16/9] w-full object-cover" />
            <div className="flex items-center justify-between gap-2 p-2">
              <span className="min-w-0 truncate text-xs font-medium">{coverImage.name}</span>
              <button type="button" disabled={processingImages} onClick={() => removeImage(0)} className="shrink-0 text-xs font-semibold text-rose-700 disabled:opacity-50">Remove cover</button>
            </div>
          </div>
        ) : existingImages.length > 0 ? (
          <img src={existingImages[0].image} alt="Current room cover" className="aspect-[16/9] w-full rounded-md border border-orange-200 object-cover" />
        ) : (
          <div className="flex aspect-[16/9] flex-col items-center justify-center gap-2 rounded-md border border-dashed border-orange-300 bg-white/70 text-center text-xs text-slate-600"><Sparkles size={22} className="text-[#c2410c]" /><span className="font-semibold text-slate-800">Choose your room's best photo</span><span>JPEG, PNG, or WebP</span></div>
        )}
        <label className={`inline-flex items-center gap-2 rounded-md bg-[#c2410c] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#9a3412] ${processingImages || !plans.length ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}>
          <Sparkles size={15} />{processingImages ? "Processing photo..." : existingImages.length > 0 ? "Replace cover photo" : coverImage ? "Replace cover photo" : "Choose cover photo"}
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={processingImages || !plans.length} onChange={(event) => { const file = event.currentTarget.files?.[0]; if (file) onCoverImage(file); event.currentTarget.value = ""; }} className="sr-only" />
        </label>
      </section>

      <section className={`space-y-3 rounded-lg border p-4 sm:p-5 ${coverImage ? "border-slate-200 bg-white" : "border-dashed border-slate-200 bg-slate-50"}`} aria-labelledby="additional-images-heading">
        <div className="flex items-start gap-3">
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${coverImage ? "bg-orange-50 text-[#c2410c]" : "bg-slate-200 text-slate-500"}`}><Plus size={18} /></div>
          <div>
            <h3 id="additional-images-heading" className="text-sm font-bold text-slate-800">Additional photos <span className="font-normal text-slate-500">(Optional)</span></h3>
            <p className="mt-1 text-xs leading-5 text-slate-500">{coverImage || existingImages.length > 0 ? `${additionalImages.length} additional photo(s) selected.` : "Select a cover image before adding more photos."}</p>
          </div>
        </div>
        {existingImages.slice(1).length > 0 && <div className="grid grid-cols-2 gap-3">
          {existingImages.slice(1).map((image, index) => (
            <div key={image.id} className="overflow-hidden rounded-md border border-slate-200 bg-white">
              <img src={image.image} alt={`Current additional room photo ${index + 1}`} className="aspect-[4/3] w-full object-cover" />
              <label className="block cursor-pointer px-2 py-2 text-center text-xs font-semibold text-[#c2410c]">
                Replace photo
                <input type="file" accept="image/jpeg,image/png,image/webp" disabled={processingImages} onChange={(event) => { const file = event.currentTarget.files?.[0]; if (file) onReplaceAdditionalImage(image.id, file); event.currentTarget.value = ""; }} className="sr-only" />
              </label>
            </div>
          ))}
        </div>}
        {additionalImages.length > 0 && <div className="grid grid-cols-2 gap-3">
          {additionalImages.map((file, index) => (
            <div key={`${file.name}-${index}`} className="overflow-hidden rounded-md border border-slate-200 bg-white">
              <img src={previews[index + (coverImage ? 1 : 0)]} alt={`Additional room photo ${index + 1}`} loading="lazy" className="aspect-[4/3] w-full object-cover" />
              <div className="flex items-center justify-between gap-2 p-2"><span className="min-w-0 truncate text-[10px] font-medium">{file.name}</span><button type="button" disabled={processingImages} onClick={() => removeImage(index + 1)} className="shrink-0 text-[10px] font-semibold text-rose-700 disabled:opacity-50">Remove</button></div>
            </div>
          ))}
        </div>}
        <label className={`rooista-input inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold ${processingImages || (!coverImage && existingImages.length === 0) || existingImages.length + pendingAppendCount >= maxImages ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}>
          <Plus size={15} />{processingImages ? "Processing photos..." : "Add photos"}
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={processingImages || (!coverImage && existingImages.length === 0) || existingImages.length + pendingAppendCount >= maxImages} onChange={(event) => { onAdditionalImages(Array.from(event.currentTarget.files ?? [])); event.currentTarget.value = ""; }} className="sr-only" />
        </label>
      </section>
    </div>
    <p className="text-xs text-slate-500">Selected amenities: {selectedAmenities.length || 0}</p>
  </Section>
</div>;

const AmenitiesFeaturesStep = ({ draft, setField, amenities: selected, toggleAmenity, features, toggleFeature }: {
  draft: RoomDraft;
  setField: <K extends keyof RoomDraft>(field: K, value: RoomDraft[K]) => void;
  amenities: string[];
  toggleAmenity: (value: string) => void;
  features: string[];
  toggleFeature: (value: string) => void;
}) => <div className="space-y-6">
  <Section title="Essential Amenities"><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{amenities.map(([name, Icon]) => <ToggleCard key={name} label={name} icon={Icon} selected={selected.includes(name)} onClick={() => toggleAmenity(name)} />)}</div></Section>
  <Section title="Safety & Security"><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{["CCTV", "Security Guard", "Secure Door Lock"].map((name) => <ToggleCard key={name} label={name} icon={ShieldCheck} selected={selected.includes(name)} onClick={() => toggleAmenity(name)} />)}</div></Section>
  <Section title="Room Features">
    <TextField label="Floor (Optional)" value={draft.floor} onChange={(value) => setField("floor", value)} placeholder="e.g. Ground, 2" />
  </Section>
  <Section title="Additional Features"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{extraFeatures.map(([name, Icon]) => <ToggleRow key={name} label={name} icon={Icon} selected={features.includes(name)} onClick={() => toggleFeature(name)} />)}</div></Section>
  <Section title="House Rules">
    <label className="block text-xs font-semibold text-slate-700" htmlFor="room-house-rules">Write your house rules
      <textarea id="room-house-rules" value={draft.house_rules} onChange={(event) => setField("house_rules", event.target.value)} rows={6} placeholder={"Enter one rule per line.\nExample: Keep shared spaces clean."} className="rooista-input mt-2 w-full resize-y px-3 py-3 text-sm font-normal leading-6" />
    </label>
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      <p className="text-slate-500">Each line will appear as a separate rule on your listing.</p>
      <output htmlFor="room-house-rules" className={new TextEncoder().encode(draft.house_rules).byteLength > MAX_HOUSE_RULES_BYTES ? "font-semibold text-rose-700" : "text-slate-500"} aria-live="polite">{(new TextEncoder().encode(draft.house_rules).byteLength / 1024).toFixed(1)} / 50 KB</output>
    </div>
  </Section>
</div>;

const ReviewStep = ({ draft, property, amenities: selected, imageCount, onEditRoom, onEditAmenities, onEditProperty }: { draft: RoomDraft; property?: OwnedPropertySummary; amenities: string[]; imageCount: number; onEditRoom: () => void; onEditAmenities: () => void; onEditProperty: () => void }) => <div className="space-y-6">
  <div className="flex flex-wrap gap-2"><button type="button" onClick={onEditProperty} className="rooista-input px-3 py-1.5 text-xs font-semibold">Edit Property</button><button type="button" onClick={onEditRoom} className="rooista-input px-3 py-1.5 text-xs font-semibold">Edit Room</button><button type="button" onClick={onEditAmenities} className="rooista-input px-3 py-1.5 text-xs font-semibold">Edit Amenities</button></div>
  <Section title="Review Your Room"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><Summary label="Property" value={property?.house_name || "Not selected"} /><Summary label="Room number" value={draft.room_number} /><Summary label="Room name" value={draft.room_name || "Not provided"} /><Summary label="Room Type" value={roomTypes.find(([value]) => value === draft.room_type)?.[1] || draft.room_type} /><Summary label="Maximum Tenants" value={draft.capacity} />{Number(draft.capacity) > 1 && <Summary label="Currently Occupied" value={draft.current_tenants} />}<Summary label="Monthly Rent" value={money(draft.monthly_rent)} />{Number(draft.deposit) > 0 && <Summary label="Security Deposit" value={money(draft.deposit)} />}<Summary label="Available From" value={draft.availability === "immediately" ? "Immediately" : draft.available_from} /><Summary label="Images" value={`${imageCount} of ${draft.image_plan} plan`} /></div></Section>
  {draft.house_rules.trim() && <Section title="House Rules"><ul className="list-inside list-disc space-y-1 text-sm leading-6 text-slate-600">{draft.house_rules.split(/\r?\n/).map((rule) => rule.trim()).filter(Boolean).map((rule, index) => <li key={`${rule}-${index}`}>{rule}</li>)}</ul></Section>}
  <Section title="Amenities & Features"><p className="text-sm leading-6 text-slate-600">{selected.length ? selected.join(" · ") : "No optional amenities selected"}</p></Section>
  <Section title="Utilities and services"><p className="text-sm leading-6 text-slate-600">Included in rent: {[draft.electricity_included && "Electricity", draft.water_included && "Water", draft.internet === "included" && "Internet", draft.cleaning === "included" && "Cleaning"].filter(Boolean).join(" · ") || "None"}</p><p className="text-sm leading-6 text-slate-600">Charged separately: {[!draft.electricity_included && Number(draft.electricity_rate) > 0 && `Electricity ₹${draft.electricity_rate}/unit`, !draft.water_included && Number(draft.water_rate) > 0 && `Water ₹${draft.water_rate}/month`, draft.internet === "billable" && `Internet ₹${draft.internet_rate}/month`, draft.cleaning === "billable" && `Cleaning ₹${draft.cleaning_rate}/month`].filter(Boolean).join(" · ") || "None"}</p><p className="text-sm leading-6 text-slate-600">Not provided: {[!draft.electricity_included && Number(draft.electricity_rate) <= 0 && "Electricity", !draft.water_included && Number(draft.water_rate) <= 0 && "Water", draft.internet === "not_included" && "Internet", draft.cleaning === "not_included" && "Cleaning"].filter(Boolean).join(" · ") || "None"}</p></Section>
  <div className="rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900"><p className="font-semibold">Ready to publish?</p><p className="mt-1">The room and image files will be submitted together. You can go back to make changes before saving.</p></div>
</div>;

const Section = ({ title, icon: Icon, children }: { title: string; icon?: LucideIcon; children: React.ReactNode }) => <section className="space-y-4 border-b border-slate-200 pb-6 last:border-0"><h2 className="flex items-center gap-2 text-sm font-bold text-[#172033]">{Icon && <Icon size={16} className="text-[#f45b1c]" />}{title}</h2>{children}</section>;
const Required = () => <span className="text-[#f45b1c]">*</span>;

const TextField = ({ label, value, onChange, type = "text", placeholder, min, max, maxLength, required = false }: { label: string; value: string; onChange: (value: string) => void; type?: string; placeholder?: string; min?: string; max?: string; maxLength?: number; required?: boolean }) => <label className="block text-xs font-semibold text-slate-600">{label}{required && <Required />}<input type={type} min={min} max={max} maxLength={maxLength} required={required} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="rooista-input mt-2 w-full px-3 py-2.5 text-sm" /></label>;
const SelectField = ({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: Array<[string, string]> }) => <label className="block text-xs font-semibold text-slate-600">{label}<select value={value} onChange={(event) => onChange(event.target.value)} className="rooista-input mt-2 w-full px-3 py-2.5 text-sm">{options.map(([option, title]) => <option key={option} value={option}>{title}</option>)}</select></label>;

const ChoiceCard = ({ label, icon: Icon, selected, onClick }: { label: string; icon: LucideIcon; selected: boolean; onClick: () => void }) => <button type="button" onClick={onClick} className={`relative flex min-h-20 flex-col items-center justify-center gap-2 rounded-md border p-3 text-center text-xs font-semibold transition ${selected ? "border-[#f45b1c] bg-[#fff7f2] text-[#c2410c]" : "border-slate-200 text-slate-600 hover:border-slate-400"}`}><Icon size={21} strokeWidth={1.8} />{label}{selected && <Check size={13} className="absolute right-2 top-2" />}</button>;
const ChoiceRow = ({ label, values, selected, onSelect }: { label: string; values: Array<[string, string]>; selected: string; onSelect: (value: string) => void }) => <div className="space-y-2">{label && <p className="text-xs font-semibold text-slate-700">{label}</p>}<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{values.map(([value, title]) => <button key={value} type="button" onClick={() => onSelect(value)} className={`rounded-md border px-2 py-2 text-xs font-medium ${selected === value ? "border-[#f45b1c] bg-[#fff7f2] text-[#c2410c]" : "border-slate-200 text-slate-600 hover:border-slate-400"}`}>{title}</button>)}</div></div>;
const ToggleCard = ({ label, icon: Icon, selected, onClick }: { label: string; icon: LucideIcon; selected: boolean; onClick: () => void }) => <button type="button" onClick={onClick} aria-pressed={selected} className={`relative flex min-h-20 flex-col items-center justify-center gap-2 rounded-md border p-3 text-center text-xs font-semibold ${selected ? "border-[#f45b1c] bg-[#fff7f2] text-[#c2410c]" : "border-slate-200 text-slate-600 hover:border-slate-400"}`}><Icon size={21} strokeWidth={1.8} /><span>{label}</span><span className={`absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded border ${selected ? "border-[#f45b1c] bg-[#f45b1c]" : "border-slate-300"}`}>{selected && <Check size={11} className="text-white" />}</span></button>;
const ToggleRow = ({ label, icon: Icon, selected, onClick }: { label: string; icon: LucideIcon; selected: boolean; onClick: () => void }) => <button type="button" onClick={onClick} aria-pressed={selected} className={`flex items-center gap-2 rounded-md border px-3 py-2.5 text-left text-xs ${selected ? "border-[#f45b1c] bg-[#fff7f2] text-[#c2410c]" : "border-slate-200 text-slate-600 hover:border-slate-400"}`}><Icon size={16} /><span>{label}</span><span className="ml-auto">{selected && <Check size={14} />}</span></button>;
const UtilityPrice = ({ title, included, onIncluded, amount, onAmount, unit, icon: Icon }: { title: string; included: boolean; onIncluded: (value: boolean) => void; amount: string; onAmount: (value: string) => void; unit: string; icon: LucideIcon }) => <div className="grid gap-3 rounded-md border border-slate-200 p-3 sm:grid-cols-2"><div><p className="flex items-center gap-2 text-xs font-semibold text-slate-700"><Icon size={15} />Is {title.toLowerCase()} included in the rent?</p><div className="mt-2 grid grid-cols-2 gap-2"><button type="button" aria-pressed={included} onClick={() => { onIncluded(true); onAmount(""); }} className={`rounded-md border px-3 py-2 text-xs font-semibold ${included ? "border-[#f45b1c] bg-[#fff7f2] text-[#c2410c]" : "border-slate-200 text-slate-600"}`}>Yes</button><button type="button" aria-pressed={!included} onClick={() => onIncluded(false)} className={`rounded-md border px-3 py-2 text-xs font-semibold ${!included ? "border-[#f45b1c] bg-[#fff7f2] text-[#c2410c]" : "border-slate-200 text-slate-600"}`}>No</button></div></div>{!included && <TextField label={`${title} charge (${unit.toLowerCase()})`} value={amount} onChange={onAmount} type="number" min="0" placeholder="Enter amount if known" />}</div>;
const ServicePrice = ({ title, value, onChange, amount, onAmount, icon: Icon }: { title: string; value: RoomDraft["internet"]; onChange: (value: RoomDraft["internet"]) => void; amount: string; onAmount: (value: string) => void; icon: LucideIcon }) => <div className="grid gap-3 rounded-md border border-slate-200 p-3 sm:grid-cols-2"><div><p className="flex items-center gap-2 text-xs font-semibold text-slate-700"><Icon size={15} />How is {title.toLowerCase()} provided?</p><SelectField label="Choose one" value={value} onChange={(next) => onChange(next as RoomDraft["internet"])} options={[["included", "Included in rent"], ["billable", "Charged separately"], ["not_included", "Not provided"]]} /></div>{value === "billable" && <TextField label={`${title} charge per month`} value={amount} onChange={onAmount} type="number" min="0" placeholder="Enter monthly amount" />}</div>;
const Summary = ({ label, value }: { label: string; value: string }) => <div className="rounded-md bg-slate-50 p-3"><p className="text-[11px] text-slate-500">{label}</p><p className="mt-1 text-sm font-semibold capitalize text-slate-900">{value}</p></div>;

export default RoomListingWizard;