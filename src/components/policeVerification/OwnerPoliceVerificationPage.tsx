import { useContext, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { LoaderCircle, Search, ShieldCheck } from "lucide-react";
import {
  getOwnerPoliceVerificationProperties,
  linkOwnerPoliceVerificationProfile,
  saveOwnerPoliceVerificationProfile,
  searchOwnerPoliceVerificationProfiles,
  type OwnerPoliceVerificationProfile,
  type OwnerPoliceVerificationProperty,
  type PoliceVerificationFormData,
} from "@/api/achievementsApi";
import { getApiErrorMessage } from "@/api/axiosClient";
import { AuthContext } from "@/auth/AuthContext";
import {
  PoliceOwnerFields,
  PoliceVerificationStepProgress,
} from "./PoliceVerificationFields";

const emptyForm = (): PoliceVerificationFormData => ({
  mobile_country_code: "91",
  landline_country_code: "91",
  address: { country: "India" },
});
const ownerSteps = ["Owner details", "Owner address"] as const;
const ownerText = (data: PoliceVerificationFormData, key: string) => {
  const value = data[key];
  return typeof value === "string" ? value : "";
};

type LocalOwnerDraft = {
  formData: PoliceVerificationFormData;
  updatedAt: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const isOwnerFormData = (value: unknown): value is PoliceVerificationFormData =>
  isRecord(value)
  && Object.entries(value).every(([key, fieldValue]) =>
    fieldValue === undefined
    || typeof fieldValue === "string"
    || typeof fieldValue === "boolean"
    || (
      key === "address"
      && isRecord(fieldValue)
      && Object.values(fieldValue).every((addressValue) => typeof addressValue === "string")
    ));

const parseLocalOwnerDraft = (rawValue: string): LocalOwnerDraft => {
  const parsed: unknown = JSON.parse(rawValue);
  if (
    !isRecord(parsed)
    || !isOwnerFormData(parsed.formData)
    || typeof parsed.updatedAt !== "string"
  ) throw new Error("Saved owner draft has an invalid format.");
  return { formData: parsed.formData, updatedAt: parsed.updatedAt };
};

const OwnerPoliceVerificationPage = () => {
  const auth = useContext(AuthContext);
  const localDraftKey = auth?.user?.id
    ? `rooista:police-verification-owner-draft:${auth.user.id}`
    : null;
  const [properties, setProperties] = useState<OwnerPoliceVerificationProperty[]>([]);
  const [selectedPropertyId, setSelectedPropertyId] = useState<number | null>(null);
  const [formData, setFormData] = useState<PoliceVerificationFormData>(emptyForm());
  const [searchQuery, setSearchQuery] = useState("");
  const [profiles, setProfiles] = useState<OwnerPoliceVerificationProfile[]>([]);
  const [localDraft, setLocalDraft] = useState<LocalOwnerDraft | null>(null);
  const [editingLocalDraft, setEditingLocalDraft] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [linking, setLinking] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const selectedProperty = properties.find((item) => item.property_id === selectedPropertyId);

  useEffect(() => {
    let active = true;
    void getOwnerPoliceVerificationProperties()
      .then((result) => {
        if (!active) return;
        setProperties(result);
        if (result.length) {
          setSelectedPropertyId(result[0].property_id);
          setFormData(Object.keys(result[0].form_data).length
            ? result[0].form_data
            : emptyForm());
          setEditingLocalDraft(false);
        }
      })
      .catch((requestError: unknown) => {
        if (active) setError(getApiErrorMessage(requestError, "Unable to load your properties."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!localDraftKey) {
      setLocalDraft(null);
      setEditingLocalDraft(false);
      return;
    }
    try {
      const saved = localStorage.getItem(localDraftKey);
      if (!saved) {
        setLocalDraft(null);
        return;
      }
      const parsed = parseLocalOwnerDraft(saved);
      setLocalDraft(parsed);
      if (!properties.length) {
        setFormData(parsed.formData);
        setEditingLocalDraft(true);
      }
    } catch {
      try {
        localStorage.removeItem(localDraftKey);
      } catch {
        setError("The saved owner draft could not be read or removed from this browser.");
        return;
      }
      setError("The saved owner draft could not be read and was removed from this browser.");
    }
  }, [localDraftKey, properties.length]);

  const selectProperty = (propertyId: number) => {
    const property = properties.find((item) => item.property_id === propertyId);
    setSelectedPropertyId(propertyId);
    setFormData(property?.form_data && Object.keys(property.form_data).length
      ? property.form_data
      : emptyForm());
    setEditingLocalDraft(false);
    setActiveStep(0);
    setNotice(null);
  };

  const saveForm = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      if (selectedProperty) {
        const saved = await saveOwnerPoliceVerificationProfile(
          selectedProperty.property_id,
          formData,
        );
        setProperties((current) => current.map((property) =>
          property.property_id === saved.property_id ? { ...property, ...saved } : property,
        ));
        setFormData(saved.form_data);
        if (editingLocalDraft && localDraftKey) {
          try {
            localStorage.removeItem(localDraftKey);
            setLocalDraft(null);
            setEditingLocalDraft(false);
          } catch {
            setError("Owner details were saved to the property, but the local draft could not be removed from this browser.");
            return;
          }
        }
        setNotice("Shared owner details saved. Renters of this property will see the updated information.");
        return;
      }
      if (!localDraftKey) throw new Error("Sign in again before saving this local draft.");
      const savedDraft: LocalOwnerDraft = {
        formData,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(localDraftKey, JSON.stringify(savedDraft));
      setLocalDraft(savedDraft);
      setEditingLocalDraft(true);
      setNotice("Draft saved in this browser only. It is not on the server until connected to a property.");
    } catch (requestError) {
      setError(requestError instanceof Error
        ? requestError.message
        : getApiErrorMessage(requestError, "Unable to save owner details."));
    } finally {
      setSaving(false);
    }
  };

  const searchProfiles = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSearching(true);
    setError(null);
    setNotice(null);
    try {
      const result = await searchOwnerPoliceVerificationProfiles(searchQuery);
      setProfiles(result);
      if (!result.length) setNotice("No matching owner form was found.");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to search owner forms."));
    } finally {
      setSearching(false);
    }
  };

  const linkProfile = async (profile: OwnerPoliceVerificationProfile) => {
    if (profile.connected) {
      if (profile.property_id === null) {
        setError("This saved owner form is marked connected but has no property. Refresh the page and try again.");
        return;
      }
      if (!properties.some((property) => property.property_id === profile.property_id)) {
        setError("This form is not connected to one of your current properties.");
        return;
      }
      selectProperty(profile.property_id);
      setNotice(`Showing owner details for ${profile.property_name || "this property"}.`);
      return;
    }
    if (!selectedProperty || selectedProperty.connected) return;
    setLinking(true);
    setError(null);
    setNotice(null);
    try {
      const linked = await linkOwnerPoliceVerificationProfile(
        profile.id,
        selectedProperty.property_id,
      );
      setProfiles((current) => current.map((item) => item.id === linked.id ? linked : item));
      setProperties((current) => current.map((item) => item.property_id === linked.property_id
        ? {
          ...item,
          exists: true,
          connected: true,
          profile_id: linked.id,
          phone_number: linked.phone_number,
          form_data: linked.form_data,
        }
        : item));
      setFormData(linked.form_data);
      setEditingLocalDraft(false);
      setNotice(`Owner form connected to ${linked.property_name || "the selected property"}.`);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to connect this form to the property."));
    } finally {
      setLinking(false);
    }
  };

  const integrateLocalDraft = async () => {
    if (!selectedProperty || selectedProperty.connected || !localDraft) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await saveOwnerPoliceVerificationProfile(
        selectedProperty.property_id,
        localDraft.formData,
      );
      setProperties((current) => current.map((property) =>
        property.property_id === saved.property_id ? { ...property, ...saved } : property,
      ));
      setFormData(saved.form_data);
      let localDraftRemoved = true;
      if (localDraftKey) {
        try {
          localStorage.removeItem(localDraftKey);
        } catch {
          localDraftRemoved = false;
        }
      }
      if (localDraftRemoved) setLocalDraft(null);
      setEditingLocalDraft(false);
      if (localDraftRemoved) {
        setNotice(`Owner details are now saved to ${saved.property_name}.`);
      } else {
        setError(`Owner details were saved to ${saved.property_name}, but the local draft could not be removed from this browser.`);
      }
    } catch (requestError) {
      setError(requestError instanceof Error
        ? requestError.message
        : getApiErrorMessage(requestError, "Unable to connect the local draft to this property."));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div role="status" className="flex items-center gap-2 p-6 text-sm text-slate-500"><LoaderCircle className="animate-spin" size={17} /> Loading properties…</div>;
  }

  return (
    <div className="mx-auto max-w-[1000px] space-y-5">
      <header className="rounded-2xl bg-slate-900 p-6 text-white">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-1 shrink-0 text-emerald-300" size={24} />
          <div>
            <h2 className="text-xl font-bold">Police verification owner details</h2>
            <p className="mt-1 text-sm leading-6 text-slate-300">
              Each property has its own owner form. Details renters enter are saved for that property, and you can find them by phone, email, owner name, or property and update them here.
            </p>
          </div>
        </div>
      </header>

      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      {localDraft && (
        <p className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
          <span>Local draft saved {new Date(localDraft.updatedAt).toLocaleString()} on this browser.</span>
          <button
            type="button"
            onClick={() => {
              if (!localDraftKey) return;
              try {
                localStorage.removeItem(localDraftKey);
                setLocalDraft(null);
                if (!selectedProperty) {
                  setFormData(emptyForm());
                  setEditingLocalDraft(false);
                }
                setNotice("Local owner draft removed from this browser.");
              } catch {
                setError("The local owner draft could not be removed from this browser.");
              }
            }}
            className="font-semibold text-rose-700 underline"
          >
            Delete local draft
          </button>
        </p>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-base font-bold">Find an owner form</h3>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          Search by phone, email, owner name, or property name. Select a connected result to open its property form.
        </p>
        <form className="mt-4 flex flex-col gap-2 sm:flex-row" onSubmit={(event) => void searchProfiles(event)}>
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Phone, email, owner, or property"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
          />
          <button type="submit" disabled={searching} className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50">
            {searching ? <LoaderCircle size={15} className="animate-spin" /> : <Search size={15} />}Search
          </button>
        </form>

        {profiles.length > 0 && (
          <div className="mt-4 space-y-2">
            {profiles.map((profile) => (
              <div key={profile.id} className="flex flex-col gap-3 rounded-lg border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    {ownerText(profile.form_data, "first_name") || "Owner"} {ownerText(profile.form_data, "last_name")}
                    <span className={`ml-2 rounded-full px-2 py-1 text-[10px] font-semibold ${profile.connected ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                      {profile.connected ? "Connected" : "Unlinked"}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {profile.phone_number}{profile.property_name ? ` · ${profile.property_name}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={linking
                    || (profile.connected
                      && !properties.some((property) => property.property_id === profile.property_id))
                    || (!profile.connected && (!selectedProperty || selectedProperty.connected))}
                  onClick={() => void linkProfile(profile)}
                  className="rounded-lg border border-indigo-300 px-3 py-2 text-xs font-semibold text-indigo-700 disabled:opacity-50"
                >
                  {linking
                    ? "Opening…"
                    : profile.connected
                      ? properties.some((property) => property.property_id === profile.property_id)
                        ? "Open property form"
                        : "Property not in this account"
                      : selectedProperty
                        ? `Connect to ${selectedProperty.property_name}`
                        : "Select a property first"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold">
              {selectedProperty ? "Property owner form" : "Local owner draft"}
            </h3>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              {selectedProperty
                ? "Fill the owner details for the selected property. Each property has its own form."
                : "No property is available yet. This draft is stored in this browser only."}
            </p>
          </div>
          {!properties.length && localDraft && (
            <button
              type="button"
              onClick={() => {
                setFormData(localDraft.formData);
                setEditingLocalDraft(true);
                setActiveStep(0);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
            >
              Edit local draft
            </button>
          )}
        </div>

        {properties.length > 1 && (
          <label className="mt-4 block text-sm font-semibold text-slate-700">
            Property
            <select
              value={selectedPropertyId ?? ""}
              onChange={(event) => selectProperty(Number(event.target.value))}
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
            >
              {properties.map((property) => (
                <option key={property.property_id} value={property.property_id}>
                  {property.property_name} {property.house_number ? `· ${property.house_number}` : ""}
                  {property.connected ? " · form saved" : " · form not saved"}
                </option>
              ))}
            </select>
          </label>
        )}

        {selectedProperty && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-4">
            <div>
              <p className="text-sm font-semibold text-slate-800">{selectedProperty.property_name}</p>
              <p className="mt-1 text-xs text-slate-500">
                {selectedProperty.connected
                  ? `Form saved${selectedProperty.phone_number ? ` · ${selectedProperty.phone_number}` : ""}`
                  : "No owner form is saved for this property yet"}
              </p>
            </div>
            {!selectedProperty.connected && localDraft && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void integrateLocalDraft()}
                className="rounded-lg border border-indigo-300 px-3 py-2 text-xs font-semibold text-indigo-700 disabled:opacity-50"
              >
                {saving ? "Saving…" : "Use local draft for this property"}
              </button>
            )}
          </div>
        )}

        {!selectedProperty && properties.length === 0 && (
          <button
            type="button"
            onClick={() => {
              setFormData(localDraft?.formData || emptyForm());
              setEditingLocalDraft(true);
              setActiveStep(0);
              setNotice(null);
            }}
            className="mt-4 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
          >
            New local draft
          </button>
        )}

        <div className="mt-5 border-t border-slate-100 pt-5">
          <PoliceVerificationStepProgress
            steps={ownerSteps}
            activeStep={activeStep}
            onStepChange={setActiveStep}
          />
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              setActiveStep(1);
            }}
            className="space-y-5"
          >
            <PoliceOwnerFields
              data={formData}
              onChange={setFormData}
              section={activeStep === 0 ? "details" : "address"}
            />
            <div className="flex flex-wrap justify-between gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={activeStep === 0}
                onClick={() => setActiveStep(0)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40"
              >
                Back
              </button>
              <div className="flex gap-2">
                {activeStep === 0 && (
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Continue
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving || (!selectedProperty && !localDraftKey)}
                  onClick={() => void saveForm()}
                  className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving
                    ? "Saving…"
                    : selectedProperty
                      ? "Save property owner details"
                      : "Save local draft"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
};

export default OwnerPoliceVerificationPage;
