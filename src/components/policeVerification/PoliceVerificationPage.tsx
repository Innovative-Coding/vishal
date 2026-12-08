import { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { FileText, LoaderCircle, ShieldCheck, Upload } from "lucide-react";
import {
  applyForPoliceVerification,
  createPoliceVerificationCheckout,
  getPoliceVerificationBookings,
  getPoliceVerificationDocument,
  getPoliceVerificationForm,
  savePoliceVerificationForm,
  saveStandalonePoliceVerificationForm,
  uploadPoliceVerificationDocument,
  type PoliceVerificationBooking,
  type PoliceVerificationForm,
  type PoliceVerificationFormData,
  type PoliceVerificationStandaloneForm,
} from "@/api/achievementsApi";
import { getApiErrorMessage } from "@/api/axiosClient";
import { openCashfreeCheckout } from "@/services/cashfree";
import {
  PoliceOwnerFields,
  PoliceTenantFields,
  PoliceVerificationStepProgress,
} from "./PoliceVerificationFields";

const cardClass = "rounded-xl border border-slate-200 bg-white p-5 shadow-sm";
const MAX_ADDRESS_DOCUMENT_SIZE = 10 * 1024 * 1024;
const ADDRESS_DOCUMENT_TYPES: Record<string, string[]> = {
  "application/pdf": [".pdf"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
};
const formSteps = [
  "Owner details",
  "Owner address",
  "Renter",
  "Addresses",
  "Family",
  "Documents",
  "Declaration",
] as const;

const newStandaloneForm = (amount: string): PoliceVerificationForm => ({
  booking: null,
  tenant_data: {},
  owner_data: {
    mobile_country_code: "91",
    landline_country_code: "91",
    address: { country: "India" },
  },
  address_document: null,
  owner_data_exists: false,
  owner_data_editable: true,
  amount,
  payment_status: null,
  paid_at: null,
  verification_id: null,
  standalone: true,
});

const prepareTenantDataForSave = (data: PoliceVerificationFormData) => {
  const prepared = { ...data };
  delete prepared.other_details;
  for (const key of [
    "mobile_country_code",
    "landline_country_code",
    "family_mobile_country_code",
    "family_landline_country_code",
  ]) {
    if (typeof prepared[key] !== "string" || !prepared[key]) prepared[key] = "91";
  }
  for (const key of ["present_address", "previous_address", "permanent_address"]) {
    const value = prepared[key];
    const address = value && typeof value === "object" && !Array.isArray(value)
      ? value
      : {};
    prepared[key] = {
      ...address,
      country: address.country || "India",
    };
  }
  if (!prepared.application_submission_date) {
    const now = new Date();
    prepared.application_submission_date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }
  return prepared;
};

const missingFieldsFrom = (error: unknown) => {
  if (!axios.isAxiosError<{ missing_fields?: string[] }>(error)) return [];
  const fields = error.response?.data?.missing_fields;
  return Array.isArray(fields) ? fields : [];
};

const addressDocumentFileError = (file: File) => {
  if (file.size <= 0) return "The selected file is empty.";
  if (file.size > MAX_ADDRESS_DOCUMENT_SIZE) return "Choose a file that is 10 MB or smaller.";
  const allowedExtensions = ADDRESS_DOCUMENT_TYPES[file.type];
  if (!allowedExtensions) return "Choose a PDF, JPEG, or PNG file.";
  const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  if (!allowedExtensions.includes(extension)) {
    return "The file extension does not match its document type.";
  }
  return null;
};

const PoliceVerificationPage = () => {
  const [bookings, setBookings] = useState<PoliceVerificationBooking[]>([]);
  const [standaloneForms, setStandaloneForms] = useState<PoliceVerificationStandaloneForm[]>([]);
  const [bookedFee, setBookedFee] = useState("89.00");
  const [standaloneFee, setStandaloneFee] = useState("109.00");
  const [selectedKey, setSelectedKey] = useState("");
  const [form, setForm] = useState<PoliceVerificationForm | null>(null);
  const [tenantData, setTenantData] = useState<PoliceVerificationFormData>(
    () => prepareTenantDataForSave({}),
  );
  const [ownerData, setOwnerData] = useState<PoliceVerificationFormData>({});
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [loadingForm, setLoadingForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [paying, setPaying] = useState(false);
  const [uploadingDocument, setUploadingDocument] = useState(false);
  const [loadingDocumentLink, setLoadingDocumentLink] = useState(false);
  const [selectedDocumentFile, setSelectedDocumentFile] = useState<File | null>(null);
  const [documentDownloadUrl, setDocumentDownloadUrl] = useState<string | null>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const skipLoadForKey = useRef<string | null>(null);
  const documentFileInput = useRef<HTMLInputElement>(null);

  const hasConfirmedBooking = useMemo(
    () => bookings.some((booking) => booking.status === "confirmed"),
    [bookings],
  );

  useEffect(() => {
    let active = true;
    void getPoliceVerificationBookings()
      .then((result) => {
        if (!active) return;
        setBookings(result.bookings);
        setStandaloneForms(result.standalone_forms);
        setBookedFee(result.booked_fee);
        setStandaloneFee(result.standalone_fee);
        const confirmedBooking = result.bookings.find((booking) => booking.status === "confirmed");
        const firstStandalone = result.standalone_forms[0];
        setSelectedKey(
          confirmedBooking
            ? `booking:${confirmedBooking.id}`
            : firstStandalone
              ? `standalone:${firstStandalone.verification_id}`
              : result.bookings[0]
                ? `booking:${result.bookings[0].id}`
                : "standalone:new",
        );
      })
      .catch((requestError: unknown) => {
        if (active) setError(getApiErrorMessage(requestError, "Unable to load your verification forms."));
      })
      .finally(() => {
        if (active) setLoadingBookings(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (selectedKey && selectedKey === skipLoadForKey.current) {
      skipLoadForKey.current = null;
      return;
    }
    if (!selectedKey) {
      setForm(null);
      return;
    }
    if (selectedKey === "standalone:new") {
      setForm(newStandaloneForm(standaloneFee));
      setTenantData(prepareTenantDataForSave({}));
      setOwnerData(newStandaloneForm(standaloneFee).owner_data);
      setError(null);
      setNotice(null);
      return;
    }
    const [kind, rawId] = selectedKey.split(":");
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) return;
    let active = true;
    setLoadingForm(true);
    setForm(null);
    setError(null);
    setNotice(null);
    const request = kind === "booking"
      ? getPoliceVerificationForm(id)
      : getPoliceVerificationForm(undefined, id);
    void request
      .then((response) => {
        if (!active) return;
        setForm(response);
        setTenantData(prepareTenantDataForSave(response.tenant_data));
        setOwnerData(response.owner_data);
      })
      .catch((requestError: unknown) => {
        if (active) setError(getApiErrorMessage(requestError, "Unable to load the police verification form."));
      })
      .finally(() => {
        if (active) setLoadingForm(false);
      });
    return () => { active = false; };
  }, [selectedKey, standaloneFee]);

  const persistForm = async () => {
    if (!form) return null;
    const tenantDataToSave = prepareTenantDataForSave(tenantData);
    if (form.standalone) {
      const saved = await saveStandalonePoliceVerificationForm(
        form.verification_id,
        tenantDataToSave,
        ownerData,
      );
      setForm(saved);
      setTenantData(prepareTenantDataForSave(saved.tenant_data));
      setOwnerData(saved.owner_data);
      const verificationId = saved.verification_id;
      if (verificationId !== null) {
        const standaloneSaved: PoliceVerificationStandaloneForm = {
          ...saved,
          booking: null,
          verification_id: verificationId,
        };
        const selectedFormKey = `standalone:${verificationId}`;
        if (selectedKey !== selectedFormKey) {
          skipLoadForKey.current = selectedFormKey;
          setSelectedKey(selectedFormKey);
        }
        setStandaloneForms((current) => {
          const exists = current.some((item) => item.verification_id === verificationId);
          if (exists) return current.map((item) => item.verification_id === verificationId
            ? { ...item, ...standaloneSaved }
            : item);
          return [standaloneSaved, ...current];
        });
      }
      return saved;
    }
    if (!form.booking) return null;
    const saved = await savePoliceVerificationForm(
      form.booking.id,
      tenantDataToSave,
      form.owner_data_editable ? ownerData : undefined,
    );
    setForm(saved);
    setTenantData(prepareTenantDataForSave(saved.tenant_data));
    setOwnerData(saved.owner_data);
    return saved;
  };

  const save = async () => {
    if (!form) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await persistForm();
      setNotice("Your form has been saved.");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to save the form."));
    } finally {
      setSaving(false);
    }
  };

  const uploadAddressDocument = async () => {
    if (!form || !selectedDocumentFile) return;
    setUploadingDocument(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await persistForm();
      if (!saved?.verification_id) {
        throw new Error("Save the form before uploading its address-proof document.");
      }
      const document = await uploadPoliceVerificationDocument(
        saved.verification_id,
        selectedDocumentFile,
      );
      setForm((current) => current ? { ...current, address_document: document } : current);
      setSelectedDocumentFile(null);
      setDocumentDownloadUrl(null);
      if (documentFileInput.current) documentFileInput.current.value = "";
      setNotice("Address-proof document uploaded securely.");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to upload the address-proof document."));
    } finally {
      setUploadingDocument(false);
    }
  };

  const loadDocumentDownloadUrl = async () => {
    if (!form?.verification_id) return;
    setLoadingDocumentLink(true);
    setError(null);
    try {
      const document = await getPoliceVerificationDocument(form.verification_id);
      setDocumentDownloadUrl(document.download_url);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to open the uploaded document."));
    } finally {
      setLoadingDocumentLink(false);
    }
  };

  const moveStep = (direction: -1 | 1) => {
    setActiveStep((current) => Math.min(
      formSteps.length - 1,
      Math.max(0, current + direction),
    ));
    setError(null);
  };

  const pay = async () => {
    if (!form) return;
    setPaying(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await persistForm();
      if (!saved) throw new Error("Save the form before applying.");
      const application = saved.standalone
        ? await applyForPoliceVerification(undefined, saved.verification_id ?? undefined)
        : saved.booking
          ? await applyForPoliceVerification(saved.booking.id)
          : null;
      if (!application) throw new Error("A verification form is required.");
      if (application.status === "paid") {
        setNotice("This police verification has already been paid.");
        return;
      }
      const checkout = await createPoliceVerificationCheckout(application.id);
      await openCashfreeCheckout(checkout.payment_session_id);
    } catch (requestError) {
      const missingFields = missingFieldsFrom(requestError);
      const message = getApiErrorMessage(requestError, "Unable to start police verification payment.");
      setError(missingFields.length ? `${message} Missing: ${missingFields.join(", ")}` : message);
    } finally {
      setPaying(false);
    }
  };

  const fee = Number(form?.amount || 0);
  const formCanBePaid = Boolean(
    form
    && form.payment_status !== "paid"
    && fee > 0
    && Boolean(form.address_document)
    && (form.standalone
      ? !hasConfirmedBooking && form.verification_id !== null
      : form.booking?.status === "confirmed"),
  );
  const selectionLabel = (booking: PoliceVerificationBooking) =>
    `${booking.property_name} · ${booking.room_name} · Booking #${booking.id}`;

  return (
    <div className="mx-auto max-w-[1100px] space-y-5">
      <header className="rounded-2xl bg-slate-900 p-6 text-white">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-1 shrink-0 text-emerald-300" size={24} />
          <div>
            <h2 className="text-xl font-bold">Police verification</h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-300">
              A renter with a current confirmed booking pays ₹{Number(bookedFee).toLocaleString("en-IN")}. An applicant without a current booking can save a standalone form and pays ₹{Number(standaloneFee).toLocaleString("en-IN")}. Your form is private to your account. Visit steps in any order and save drafts; final application and payment are blocked until all required details and the address-proof file are present.
            </p>
          </div>
        </div>
      </header>

      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}

      {loadingBookings ? (
        <div role="status" className="flex items-center gap-2 p-6 text-sm text-slate-500">
          <LoaderCircle className="animate-spin" size={17} /> Loading verification forms…
        </div>
      ) : (
        <>
          <label className={`${cardClass} block text-sm font-semibold text-slate-700`}>
            Choose a saved or new form
            <select
              value={selectedKey}
              onChange={(event) => {
                setActiveStep(0);
                setSelectedDocumentFile(null);
                setDocumentDownloadUrl(null);
                setSelectedKey(event.target.value);
              }}
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
            >
              {bookings.length > 0 && (
                <optgroup label="Room bookings">
                  {bookings.map((booking) => (
                    <option key={booking.id} value={`booking:${booking.id}`}>
                      {selectionLabel(booking)}{booking.status !== "confirmed" ? " · inactive" : ""}
                    </option>
                  ))}
                </optgroup>
              )}
              {standaloneForms.length > 0 && (
                <optgroup label="Standalone applications">
                  {standaloneForms.map((saved) => (
                    <option key={saved.verification_id} value={`standalone:${saved.verification_id}`}>
                      Application #{saved.verification_id} · {saved.payment_status}
                    </option>
                  ))}
                </optgroup>
              )}
              {!hasConfirmedBooking && <option value="standalone:new">New standalone application · ₹{Number(standaloneFee).toLocaleString("en-IN")}</option>}
            </select>
            <span className="mt-2 block text-xs font-normal text-slate-500">
              {hasConfirmedBooking
                ? `Your confirmed booking qualifies for the ₹${Number(bookedFee).toLocaleString("en-IN")} renter fee. Standalone forms cannot be paid while a confirmed booking is active.`
                : `Without a current confirmed booking, standalone applications cost ₹${Number(standaloneFee).toLocaleString("en-IN")}. A new room booking may qualify for the ₹${Number(bookedFee).toLocaleString("en-IN")} renter fee.`}
            </span>
          </label>

          {loadingForm ? (
            <div role="status" className="flex items-center gap-2 p-6 text-sm text-slate-500">
              <LoaderCircle className="animate-spin" size={17} /> Loading form…
            </div>
          ) : form ? (
            <div className="space-y-5">
              <section className={cardClass}>
                <PoliceVerificationStepProgress
                  steps={formSteps}
                  activeStep={activeStep}
                  onStepChange={(step) => {
                    setActiveStep(step);
                    setError(null);
                  }}
                />
                <form
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    moveStep(1);
                  }}
                  className="space-y-5"
                >
                  {activeStep < 2 ? (
                    <>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="text-base font-bold">
                            {activeStep === 0 ? "Owner details" : "Owner address"}
                          </h3>
                          <p className="mt-1 text-xs text-slate-500">
                            {form.booking
                              ? `${form.booking.owner_name || "Property owner"} · ${form.booking.property_name}`
                              : "Standalone form · not linked to a property"}
                          </p>
                        </div>
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                          {form.owner_data_editable ? "Editable" : "Shared and read-only"}
                        </span>
                      </div>
                      <PoliceOwnerFields
                        data={ownerData}
                        onChange={setOwnerData}
                        disabled={!form.owner_data_editable}
                        section={activeStep === 0 ? "details" : "address"}
                      />
                      {activeStep === 0 && form.standalone ? (
                        <p className="text-xs leading-5 text-slate-500">
                          These contact details are saved only with your standalone form and are not shared with a property or other users.
                        </p>
                      ) : activeStep === 0 && form.owner_data_editable ? (
                        <p className="text-xs leading-5 text-amber-700">
                          If you enter the owner details first, they will be shared with other renters of this property. After the first save, only the property owner or an administrator can edit them.
                        </p>
                      ) : null}
                    </>
                  ) : activeStep === 2 ? (
                    <PoliceTenantFields
                      data={tenantData}
                      onChange={setTenantData}
                      heading={form.standalone ? "Applicant information" : "Renter information"}
                      section="personal"
                    />
                  ) : activeStep === 3 ? (
                    <PoliceTenantFields data={tenantData} onChange={setTenantData} section="addresses" />
                  ) : activeStep === 4 ? (
                    <PoliceTenantFields data={tenantData} onChange={setTenantData} section="family" />
                  ) : activeStep === 5 ? (
                    <div className="space-y-5">
                      <PoliceTenantFields data={tenantData} onChange={setTenantData} section="documents" />
                      <section
                        aria-labelledby="address-proof-heading"
                        className="space-y-4 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <h3 id="address-proof-heading" className="text-sm font-bold text-slate-800">
                              Address-proof document <span className="text-rose-700">*</span>
                            </h3>
                            <p className="mt-1 text-xs leading-5 text-slate-600">
                              Upload one file that matches the address document selected above. PDF, JPEG, or PNG; maximum 10 MB.
                            </p>
                          </div>
                          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            form.address_document
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}>
                            {form.address_document ? "1 of 1 uploaded" : "0 of 1 uploaded"}
                          </span>
                        </div>

                        {form.address_document && (
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-white p-3">
                            <div className="flex min-w-0 items-center gap-2 text-sm text-slate-700">
                              <FileText size={17} className="shrink-0 text-emerald-700" />
                              <span className="truncate">{form.address_document.name}</span>
                              <span className="shrink-0 text-xs text-slate-500">
                                ({(form.address_document.size / (1024 * 1024)).toFixed(2)} MB)
                              </span>
                            </div>
                            {documentDownloadUrl ? (
                              <a
                                href={documentDownloadUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs font-semibold text-indigo-700 underline"
                              >
                                View uploaded file
                              </a>
                            ) : (
                              <button
                                type="button"
                                disabled={loadingDocumentLink || !form.verification_id}
                                onClick={() => void loadDocumentDownloadUrl()}
                                className="text-xs font-semibold text-indigo-700 underline disabled:opacity-50"
                              >
                                {loadingDocumentLink ? "Preparing secure link…" : "View uploaded file"}
                              </button>
                            )}
                          </div>
                        )}

                        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                          <label className="block min-w-0 flex-1 text-xs font-semibold text-slate-700">
                            {form.address_document ? "Replace address-proof file" : "Choose address-proof file"}
                            <input
                              ref={documentFileInput}
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                              disabled={uploadingDocument || saving || paying}
                              onChange={(event) => {
                                const file = event.target.files?.[0] || null;
                                setSelectedDocumentFile(null);
                                setError(null);
                                if (!file) return;
                                const validationError = addressDocumentFileError(file);
                                if (validationError) {
                                  setError(validationError);
                                  event.target.value = "";
                                  return;
                                }
                                setSelectedDocumentFile(file);
                              }}
                              className="mt-2 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold"
                            />
                          </label>
                          <button
                            type="button"
                            disabled={!selectedDocumentFile || uploadingDocument || saving || paying}
                            onClick={() => void uploadAddressDocument()}
                            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-700 px-4 py-2.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {uploadingDocument
                              ? <LoaderCircle size={15} className="animate-spin" />
                              : <Upload size={15} />}
                            {uploadingDocument ? "Uploading…" : "Upload document"}
                          </button>
                        </div>
                      </section>
                    </div>
                  ) : (
                    <PoliceTenantFields data={tenantData} onChange={setTenantData} section="declaration" />
                  )}
                  <div className="flex justify-between gap-3 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      disabled={activeStep === 0}
                      onClick={() => moveStep(-1)}
                      className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={activeStep === formSteps.length - 1}
                      className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
                    >
                      Continue
                    </button>
                  </div>
                </form>
              </section>

              <section className={`${cardClass} flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between`}>
                <div>
                  <p className="text-sm font-bold">
                    Payment status: <span className="capitalize">{form.payment_status || "Not submitted"}</span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {!form.address_document && form.payment_status !== "paid"
                      ? "Upload the required address-proof file in the Documents step before submitting for payment."
                      : form.standalone && hasConfirmedBooking
                      ? `A confirmed booking is active. Select that booking to apply at the ₹${Number(bookedFee).toLocaleString("en-IN")} renter rate.`
                      : form.booking && form.booking.status !== "confirmed"
                        ? "This booking is no longer active. You may edit saved renter details, but need a current confirmed booking to pay."
                        : form.payment_status === "paid"
                          ? `Paid ${form.paid_at ? new Date(form.paid_at).toLocaleString("en-IN") : "successfully"}. You can still update your own form data.`
                          : `Application fee: ₹${fee.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={saving || paying || uploadingDocument}
                    onClick={() => void save()}
                    className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50"
                  >
                    {saving ? "Saving…" : "Save draft"}
                  </button>
                  <button
                    type="button"
                    disabled={saving || paying || uploadingDocument || !formCanBePaid}
                    onClick={() => void pay()}
                    className="rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {paying ? "Starting payment…" : fee > 0 ? `Submit & pay ₹${fee.toLocaleString("en-IN")}` : "Payment unavailable"}
                  </button>
                </div>
              </section>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
};

export default PoliceVerificationPage;
