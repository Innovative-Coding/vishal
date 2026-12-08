import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Building2, CircleDollarSign, MapPin, Phone } from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { getOwnerOnboardingStatus, type OwnerOnboardingStatus } from "@/api/authApi";
import { createPropertyBasics, getProperty, listMyPropertySummaries, MAX_PROPERTIES_PER_OWNER, PROPERTY_CITY_OPTIONS, updateProperty, type PropertyBasicsPayload, type PropertyCity } from "@/api/propertyApi";
import GoogleMapLocationPicker, { type PropertyCoordinates } from "@/components/location/GoogleMapLocationPicker";
import KYCForm from "@/components/owner/KYCForm";
import { useAuth } from "@/hooks/useAuth";
import OwnerOnboardingStepper from "@/features/owner/components/OwnerOnboardingStepper";
import OwnerOnboardingGuide from "@/features/owner/components/OwnerOnboardingGuide";
import { setStoredPanelSection } from "@/utils/browserCache";
import BrandLoader from "@/components/BrandLoader";

type Draft = {
  house_name: string;
  property_type: NonNullable<PropertyBasicsPayload["property_type"]>;
  house_number: string;
  total_floors: string;
  total_rooms: string;
  address: string;
  area: string;
  city: PropertyCity | "";
  state: "Uttarakhand";
  pincode: string;
  landmark: string;
  latitude: string;
  longitude: string;
  alternate_phone: string;
  bank_name: string;
  branch_name: string;
  account_holder: string;
  account_number: string;
  ifsc_code: string;
  upi_id: string;
};

const makeDraft = (ownerName = ""): Draft => ({
  house_name: "",
  property_type: "apartment",
  house_number: "",
  total_floors: "",
  total_rooms: "",
  address: "",
  area: "",
  city: "",
  state: "Uttarakhand",
  pincode: "",
  landmark: "",
  latitude: "",
  longitude: "",
  alternate_phone: "",
  bank_name: "",
  branch_name: "",
  account_holder: ownerName,
  account_number: "",
  ifsc_code: "",
  upi_id: "",
});

const PropertyInformationPage = () => {
  const auth = useAuth();
  const navigate = useNavigate();
  const { propertyId: propertyIdParam } = useParams<{ propertyId?: string }>();
  const [searchParams] = useSearchParams();
  const returnTo = searchParams.get("returnTo");
  const propertyId = propertyIdParam ? Number(propertyIdParam) : null;
  const [draft, setDraft] = useState(() => makeDraft(auth?.user?.name || ""));
  const [kycStatus, setKycStatus] = useState<OwnerOnboardingStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [propertyLimitReached, setPropertyLimitReached] = useState(false);
  const [propertyDraftRestored, setPropertyDraftRestored] = useState(false);
  const submitInFlight = useRef(false);
  const isEdit = Boolean(propertyId);
  const propertyDraftKey = auth?.user?.id ? `rooista:owner-property-draft:${auth.user.id}` : null;

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const status = await getOwnerOnboardingStatus();
        if (!active) return;
        setKycStatus(status);
        if (!propertyId) {
          try {
            const properties = await listMyPropertySummaries();
            if (active) setPropertyLimitReached(properties.length >= MAX_PROPERTIES_PER_OWNER);
          } catch {
            if (active) setPropertyLimitReached(false);
          }
        }
        if (propertyId) {
          const property = await getProperty(propertyId);
          if (!active) return;
          setDraft({
            ...makeDraft(auth?.user?.name || ""),
            house_name: property.house_name,
            property_type: property.property_type ?? "apartment",
            house_number: property.house_number ?? "",
            total_floors: property.total_floors?.toString() ?? "",
            total_rooms: property.total_rooms?.toString() ?? "",
            address: property.location?.address ?? "",
            area: property.location?.area ?? "",
            city: property.location?.city ?? "",
            state: "Uttarakhand",
            pincode: property.location?.pincode ?? "",
            landmark: property.location?.landmark ?? "",
            latitude: property.location?.latitude == null ? "" : String(property.location.latitude),
            longitude: property.location?.longitude == null ? "" : String(property.location.longitude),
            alternate_phone: property.contact?.alternate_phone ?? "",
            bank_name: property.payment?.bank_name ?? "",
            branch_name: property.payment?.branch_name ?? "",
            account_holder: property.payment?.account_holder ?? auth?.user?.name ?? "",
            account_number: property.payment?.account_number ?? "",
            ifsc_code: property.payment?.ifsc_code ?? "",
            upi_id: property.payment?.upi_id ?? "",
          });
        }
      } catch (loadError) {
        if (active) toast.error(loadError instanceof Error ? loadError.message : "Unable to load property information.", { duration: 8000 });
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [auth?.user?.name, auth?.user?.phone, propertyId]);

  useEffect(() => {
    if (!auth?.user?.id || propertyId) {
      setPropertyDraftRestored(true);
      return;
    }
    try {
      const storedDraft = propertyDraftKey ? localStorage.getItem(propertyDraftKey) : null;
      if (storedDraft) setDraft({ ...makeDraft(auth.user.name || ""), ...JSON.parse(storedDraft) as Draft });
    } catch {
      if (propertyDraftKey) localStorage.removeItem(propertyDraftKey);
    } finally {
      setPropertyDraftRestored(true);
    }
  }, [auth?.user?.id, auth?.user?.name, auth?.user?.phone, propertyDraftKey, propertyId]);

  useEffect(() => {
    if (!propertyDraftRestored || !propertyDraftKey || isEdit) return;
    try {
      localStorage.setItem(propertyDraftKey, JSON.stringify(draft));
    } catch {
      toast.error("This property draft could not be saved in browser storage.");
    }
  }, [draft, isEdit, propertyDraftKey, propertyDraftRestored]);

  const update = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const mapValue: PropertyCoordinates | null = draft.latitude && draft.longitude
    ? { latitude: Number(draft.latitude), longitude: Number(draft.longitude) }
    : null;

  const setMapValue = (coordinates: PropertyCoordinates | null) => {
    setDraft((current) => ({
      ...current,
      latitude: coordinates ? coordinates.latitude.toFixed(6) : "",
      longitude: coordinates ? coordinates.longitude.toFixed(6) : "",
    }));
  };

  const notifyValidationError = (message: string) => {
    toast.error(message, { id: "property-information-error", duration: 8000 });
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitInFlight.current) return;
    if (!isEdit && propertyLimitReached) {
      notifyValidationError("You've reached the maximum of 5 properties. You can still add rooms to existing properties.");
      return;
    }
    if (kycStatus?.kyc_status !== "verified") {
      notifyValidationError("Owner verification must be complete before saving a property.");
      return;
    }
    if (!draft.total_floors.trim() || !Number.isInteger(Number(draft.total_floors)) || Number(draft.total_floors) < 1) {
      notifyValidationError("Enter a valid total floors count of at least 1.");
      return;
    }
    if (!PROPERTY_CITY_OPTIONS.includes(draft.city as PropertyCity)) {
      notifyValidationError("Choose one of the supported property cities.");
      return;
    }
    const numericLatitude = draft.latitude ? Number(draft.latitude) : null;
    const numericLongitude = draft.longitude ? Number(draft.longitude) : null;
    if ((numericLatitude === null) !== (numericLongitude === null)) {
      notifyValidationError("Choose a map location or clear the pin.");
      return;
    }
    if (numericLatitude === null || numericLongitude === null) {
      notifyValidationError("Choose a property location on the map before saving.");
      return;
    }
    if ([draft.bank_name, draft.branch_name, draft.account_holder, draft.account_number, draft.ifsc_code].some((value) => !value.trim())) {
      notifyValidationError("Complete all required bank transfer details.");
      return;
    }
    if (!/^[A-Za-z0-9._-]{2,100}@[A-Za-z][A-Za-z0-9.-]{1,49}$/.test(draft.upi_id.trim()) && draft.upi_id.trim()) {
      notifyValidationError("Enter a valid UPI ID, such as name@bank.");
      return;
    }

    const payload: PropertyBasicsPayload = {
      house_name: draft.house_name.trim(),
      house_number: draft.house_number.trim() || null,
      property_type: draft.property_type,
      total_floors: Number(draft.total_floors),
      total_rooms: draft.total_rooms ? Number(draft.total_rooms) : null,
      preferred_payment_method: "bank_transfer",
      location: {
        address: draft.address.trim(),
        landmark: draft.landmark.trim(),
        area: draft.area.trim(),
        city: draft.city as PropertyCity,
        state: "Uttarakhand",
        pincode: draft.pincode.trim(),
        latitude: numericLatitude,
        longitude: numericLongitude,
      },
      contact: {
        alternate_phone: draft.alternate_phone.trim() || undefined,
      },
      payment: {
            bank_name: draft.bank_name.trim(),
            branch_name: draft.branch_name.trim(),
            account_holder: draft.account_holder.trim(),
            account_number: draft.account_number.trim(),
            ifsc_code: draft.ifsc_code.trim().toUpperCase(),
            upi_id: draft.upi_id.trim() || undefined,
          },
    };

    submitInFlight.current = true;
    setSaving(true);
    setError(null);
    try {
      const property = isEdit && propertyId
        ? await updateProperty(propertyId, payload, { suppressGlobalErrorToast: true })
        : await createPropertyBasics(payload, { suppressGlobalErrorToast: true });
      if (!isEdit && propertyDraftKey) localStorage.removeItem(propertyDraftKey);
      toast.success(isEdit ? "Property updated." : "Property created.");
      const safeReturnTo = returnTo?.startsWith("/owner/rooms/new?propertyId=") ? returnTo : null;
      navigate(isEdit ? safeReturnTo ?? "/owner-panel" : `/owner/rooms/new?propertyId=${property.id}`);
    } catch (saveError) {
      notifyValidationError(saveError instanceof Error ? saveError.message : "Unable to save property.");
    } finally {
      submitInFlight.current = false;
      setSaving(false);
    }
  };

  const savePropertyDraft = () => {
    if (!propertyDraftKey) return;
    try {
      localStorage.setItem(propertyDraftKey, JSON.stringify(draft));
      toast.success("Property draft saved on this device.");
    } catch {
      toast.error("This property draft could not be saved in browser storage.");
    }
  };

  if (!auth || auth.isLoading || loading) return <BrandLoader label="Loading property form..." />;
  if (!auth.user || auth.user.role !== "owner") return null;
  if (kycStatus?.kyc_status !== "verified") {
    return <div className="rooista-app min-h-[calc(100vh-4rem)]"><div className="mx-auto max-w-[1440px] space-y-5 px-5 py-7 sm:px-8"><OwnerOnboardingGuide /><div className="grid gap-5 lg:grid-cols-[250px_minmax(0,1fr)]"><OwnerOnboardingStepper activeStep={0} completedSteps={[]} canNavigateTo={(step) => step === 0} onNavigate={() => undefined} /><main className="rooista-surface p-5 sm:p-7"><p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#f45b1c]">Step 1 of 5</p><h1 className="mb-2 mt-1 text-xl font-bold text-slate-900">Step 1 — KYC Verification</h1><p className="mb-6 text-sm text-slate-600">Verify your identity and ownership details to unlock property and room listings.</p><KYCForm kycType="owner" currentKycStatus={auth.user.kyc?.status} onSuccess={(user) => { auth.setUser(user); setKycStatus((current) => current ? { ...current, kyc_status: "pending" } : current); }} onError={setError} />{error && <p role="alert" className="mt-4 text-sm text-rose-700">{error}</p>}</main></div></div></div>;
  }

  return <main className="rooista-app rooista-onboarding min-h-[calc(100vh-4rem)]"><div className="mx-auto max-w-[1440px] space-y-5 px-5 py-7 sm:px-8"><OwnerOnboardingGuide /><div className={`grid gap-5 ${!isEdit ? "lg:grid-cols-[250px_minmax(0,1fr)]" : ""}`}>{!isEdit && <OwnerOnboardingStepper activeStep={1} completedSteps={[0]} canNavigateTo={(step) => step === 1} onNavigate={() => undefined} />}<form onSubmit={(event) => void submit(event)} onInvalidCapture={(event) => { event.preventDefault(); notifyValidationError("Complete all required fields before continuing."); }} className="space-y-5">
    <header className="rooista-surface border-b border-slate-200 px-5 py-5 sm:px-7"><p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#f45b1c]">Step 2 of 5</p><h1 className="mt-1 text-xl font-bold text-slate-900">{isEdit ? "Edit Property" : "Step 2 — Property Information"}</h1><p className="mt-1 text-sm text-slate-600">Tell us about the property where your room is located. You can add multiple rooms to this property later.</p></header>
    {!isEdit && propertyLimitReached && <p role="status" className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">You've reached the maximum of 5 properties. You can still add rooms to existing properties.</p>}
    <Section title="Basic Information" icon={Building2}>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Property Name / House Name" required value={draft.house_name} onChange={(value) => update("house_name", value)} placeholder="e.g. Green Valley Apartment" /><Select label="Property Type" required value={draft.property_type} onChange={(value) => update("property_type", value as Draft["property_type"])} options={[["apartment", "Apartment"], ["independent_house", "Independent House"], ["hostel", "Hostel"], ["pg", "PG"], ["building", "Building"]]} /><Field label="House Number (Optional)" value={draft.house_number} onChange={(value) => update("house_number", value)} placeholder="e.g. 101, 1A, 22B" helperText="Optional — helps identify your property and makes verification easier." full /><Field label="Total Floors" type="number" min="1" value={draft.total_floors} onChange={(value) => update("total_floors", value)} placeholder="e.g. 4" required /><Field label="Total Rooms Available for Rent" type="number" min="1" value={draft.total_rooms} onChange={(value) => update("total_rooms", value)} placeholder="e.g. 10" required /></div>
    </Section>
    <Section title="Location" icon={MapPin}>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Full Address" required value={draft.address} onChange={(value) => update("address", value)} placeholder="Street, layout, district" full /><Field label="Area / Locality" required value={draft.area} onChange={(value) => update("area", value)} placeholder="e.g. Srikot" /><Select label="City" required value={draft.city} onChange={(value) => update("city", value as Draft["city"])} options={[["", "Select City"], ...PROPERTY_CITY_OPTIONS.map((city) => [city, city] as [string, string])]} /><label className="block text-xs font-semibold text-slate-700">State *<input value="Uttarakhand" readOnly className="rooista-input mt-2 w-full px-3 py-2.5 text-sm" /></label><Field label="Pincode" required value={draft.pincode} onChange={(value) => update("pincode", value)} placeholder="e.g. 246174" /><label className="block text-xs font-semibold text-slate-700 sm:col-span-2">Nearest Landmark (Optional)<span className="mt-1 block text-[11px] font-normal leading-4 text-slate-500">Add a nearby landmark or mention the approximate distance from a known point.</span><textarea value={draft.landmark} onChange={(event) => { const value = event.target.value; if (value.trim().split(/\s+/).filter(Boolean).length <= 15) update("landmark", value); }} rows={2} className="rooista-input mt-2 w-full px-3 py-2.5 text-sm" placeholder="e.g. 1.2 km from HNBGU Campus, 500 m from Pauri Road" /><span className="mt-1 block text-right text-[10px] font-normal text-slate-500">{draft.landmark.trim() ? draft.landmark.trim().split(/\s+/).filter(Boolean).length : 0}/15 words</span></label></div>
      <p className="text-xs leading-5 text-amber-800">
        Selecting a Google Maps result fills the address and coordinates
        automatically. Save the property to store them and show the pin on the
        public listing. Use a nearby landmark if you do not want to show the
        exact entrance.
      </p>
      <GoogleMapLocationPicker
        value={mapValue}
        onChange={setMapValue}
        onAddressSelect={(address) => update("address", address)}
      />
    </Section>
    <Section title="Contact Details" icon={Phone}>
      <div className="grid gap-4 sm:grid-cols-2"><ProfileValue label="Owner Name *" value={auth.user.name || ""} required /><ProfileValue label="Phone Number *" value={auth.user.phone || ""} required /><Field label="Alternate Phone (Optional)" value={draft.alternate_phone} onChange={(value) => update("alternate_phone", value)} placeholder="10-digit alternate number" type="tel" /><ProfileValue label="Email Address (Optional)" value={auth.user.email || ""} full /><div className="sm:col-span-2 rounded-md bg-blue-50 px-3 py-2 text-xs text-blue-800">Owner name and phone come from your account. To change them, update Profile Settings in your owner panel. Your registration email is shown here for reference.<button type="button" onClick={() => { setStoredPanelSection("owner", "profile"); navigate("/owner-panel"); }} className="ml-1 font-semibold underline">Open Profile Settings</button></div></div>
    </Section>
    <Section title="Payment Details" icon={CircleDollarSign}>
      <div className="flex items-center gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-3"><span className="flex h-8 w-8 items-center justify-center rounded-md bg-white text-[#f45b1c]"><CircleDollarSign size={17} /></span><span><span className="block text-xs font-semibold text-slate-700">Payment Method</span><span className="mt-0.5 block text-sm font-medium text-slate-900">Bank Transfer</span></span></div>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Bank Name" required value={draft.bank_name} onChange={(value) => update("bank_name", value)} /><Field label="Branch Name" required value={draft.branch_name} onChange={(value) => update("branch_name", value)} /><Field label="Account Holder Name" required helperText="As per bank account name" value={draft.account_holder} onChange={(value) => update("account_holder", value)} /><Field label="Account Number" required value={draft.account_number} onChange={(value) => update("account_number", value)} /><Field label="IFSC Code" required value={draft.ifsc_code} onChange={(value) => update("ifsc_code", value.toUpperCase())} /><Field label="UPI ID (Optional)" value={draft.upi_id} onChange={(value) => update("upi_id", value)} placeholder="name@bank" helperText="Optional. Add your UPI ID if you want to keep it associated with your payment details." /></div>
    </Section>
    <footer className="flex flex-wrap justify-between gap-2"><button type="button" onClick={() => navigate("/owner-panel")} className="rooista-input inline-flex items-center gap-2 px-4 py-2 text-sm font-medium"><ArrowLeft size={15} />Cancel</button><div className="flex flex-wrap gap-2"><button type="button" onClick={savePropertyDraft} disabled={isEdit} className="rooista-input px-4 py-2 text-sm font-medium disabled:opacity-50">Save as Draft</button><button type="submit" disabled={saving || (!isEdit && propertyLimitReached)} className="rooista-primary-button inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold disabled:opacity-50">{saving ? "Saving..." : isEdit ? "Save Property" : "Save & Continue"}<ArrowRight size={15} /></button></div></footer>
  </form></div></div></main>;
};

const Section = ({ title, icon: Icon, children }: { title: string; icon: typeof Building2; children: React.ReactNode }) => <section className="rooista-surface space-y-4 p-5 sm:p-6"><h2 className="flex items-center gap-2 text-sm font-bold text-slate-900"><Icon size={16} className="text-orange-600" />{title}</h2>{children}</section>;
const Field = ({ label, value, onChange, placeholder, type = "text", required = false, full = false, min, helperText }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; type?: string; required?: boolean; full?: boolean; min?: string; helperText?: string }) => <label className={`block text-xs font-semibold text-slate-700 ${full ? "sm:col-span-2" : ""}`}>{label}{required && <span className="text-orange-600"> *</span>}{helperText && <span className="mt-1 block text-[11px] font-normal leading-4 text-slate-500">{helperText}</span>}<input type={type} min={min} required={required} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="rooista-input mt-2 w-full px-3 py-2.5 text-sm" /></label>;
const ProfileValue = ({ label, value, full = false, required = false }: { label: string; value: string; full?: boolean; required?: boolean }) => <label className={`block text-xs font-semibold text-slate-700 ${full ? "sm:col-span-2" : ""}`}>{label}<input value={value} readOnly aria-required={required} aria-invalid={required && !value.trim()} className="rooista-input mt-2 w-full bg-slate-50 px-3 py-2.5 text-sm text-slate-600" /></label>;
const Select = ({ label, value, onChange, options, required = false }: { label: string; value: string; onChange: (value: string) => void; options: Array<[string, string]>; required?: boolean }) => <label className="block text-xs font-semibold text-slate-700">{label}{required && <span className="text-orange-600"> *</span>}<select required={required} value={value} onChange={(event) => onChange(event.target.value)} className="rooista-input mt-2 w-full px-3 py-2.5 text-sm">{options.map(([option, title]) => <option key={option} value={option}>{title}</option>)}</select></label>;

export default PropertyInformationPage;