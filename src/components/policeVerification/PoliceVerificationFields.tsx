import { useEffect, useState } from "react";
import type { PoliceVerificationFormData } from "@/api/achievementsApi";
import policeVerificationOptions from "@/assets/police-verification-options.json";
import policeLocationsUrl from "@/assets/police-verification-locations.json?url";

type Props = {
  data: PoliceVerificationFormData;
  onChange: (data: PoliceVerificationFormData) => void;
  disabled?: boolean;
  heading?: string;
};

type OwnerSection = "all" | "details" | "address";
type TenantSection = "all" | "personal" | "addresses" | "family" | "documents" | "declaration";

type SourceChoice = {
  id: string;
  name: string;
  english: string;
};

const requiredOwnerFields = new Set(["first_name"]);
const requiredTenantFields = new Set(["first_name", "relative_name"]);
const requiredAddressFields = new Set([
  "country",
  "state",
  "district",
  "village",
  "police_station",
]);
const numericFields = new Set([
  "mobile_country_code",
  "mobile",
  "landline_country_code",
  "landline_std_code",
  "landline",
  "family_mobile_country_code",
  "family_mobile",
  "family_landline_country_code",
  "family_landline_std_code",
  "family_landline",
  "family_alt_mobile_country_code",
  "family_alt_mobile",
]);
const defaultCountryCodeFields = new Set([
  "mobile_country_code",
  "landline_country_code",
  "family_mobile_country_code",
  "family_landline_country_code",
]);
const addressDocumentChoices: SourceChoice[] = policeVerificationOptions.addressDocuments;

const addressFields = [
  ["house_number", "House / building number", 10],
  ["street", "Street", 30],
  ["colony", "Colony / locality", 30],
  ["village", "Village / town / city", 30],
  ["tehsil", "Tehsil / block / mandal", 30],
  ["country", "Country"],
  ["state", "State"],
  ["district", "District"],
  ["police_station", "Police station"],
  ["pincode", "PIN code", 6],
] as const;

type PoliceLocationName = {
  id: string;
  name: string;
  english: string;
};
type PoliceLocationDistrict = PoliceLocationName & {
  policeStations: PoliceLocationName[];
};
type PoliceLocationState = PoliceLocationName & {
  districts: PoliceLocationDistrict[];
};

let policeLocationsPromise: Promise<PoliceLocationState[]> | undefined;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const isPoliceLocationName = (value: unknown): value is PoliceLocationName =>
  isRecord(value)
  && typeof value.id === "string"
  && typeof value.name === "string"
  && typeof value.english === "string";

const isPoliceLocationDistrict = (value: unknown): value is PoliceLocationDistrict => {
  if (
    !isRecord(value)
    || typeof value.id !== "string"
    || typeof value.name !== "string"
    || typeof value.english !== "string"
    || !Array.isArray(value.policeStations)
  ) return false;
  return value.policeStations.every(isPoliceLocationName);
};

const isPoliceLocationState = (value: unknown): value is PoliceLocationState => {
  if (
    !isRecord(value)
    || typeof value.id !== "string"
    || typeof value.name !== "string"
    || typeof value.english !== "string"
    || !Array.isArray(value.districts)
  ) return false;
  return value.districts.every(isPoliceLocationDistrict);
};

const todayDate = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
};

const loadPoliceLocations = () => {
  if (!policeLocationsPromise) {
    policeLocationsPromise = fetch(policeLocationsUrl)
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load police station choices.");
        const parsed: unknown = await response.json();
        if (!Array.isArray(parsed)) throw new Error("Police station choices have an invalid format.");
        const locations = parsed.filter(isPoliceLocationState);
        if (locations.length !== parsed.length) {
          throw new Error("Police station choices have an invalid format.");
        }
        return locations;
      })
      .catch((error: unknown) => {
        policeLocationsPromise = undefined;
        throw error;
      });
  }
  return policeLocationsPromise;
};

const ownerFields = [
  ["first_name", "First name", "text", 30],
  ["middle_name", "Middle name", "text", 30],
  ["last_name", "Last name", "text", 30],
  ["email", "Email", "email", 100],
  ["mobile_country_code", "Mobile country code", "text", 3],
  ["mobile", "Mobile number", "tel", 10],
  ["landline_country_code", "Landline country code", "text", 3],
  ["landline_std_code", "Landline STD code", "text", 5],
  ["landline", "Landline number", "tel", 8],
] as const;

const tenantFields = [
  ["first_name", "First name", "text", 30],
  ["middle_name", "Middle name", "text", 30],
  ["last_name", "Last name", "text", 30],
  ["mobile_country_code", "Mobile country code", "text", 2],
  ["mobile", "Mobile number", "tel", 10],
  ["landline_country_code", "Landline country code", "text", 2],
  ["landline_std_code", "Landline STD code", "text", 5],
  ["landline", "Landline number", "tel", 8],
  ["relative_name", "Relative's name", "text", 30],
] as const;

const familyFields = [
  ["family_first_name", "First name", "text", 30],
  ["family_middle_name", "Middle name", "text", 30],
  ["family_last_name", "Last name", "text", 30],
  ["family_landline_country_code", "Landline country code", "text", 3],
  ["family_landline_std_code", "Landline STD code", "text", 5],
  ["family_landline", "Landline number", "tel", 8],
  ["family_mobile_country_code", "Mobile country code", "text", 3],
  ["family_mobile", "Mobile number", "tel", 10],
  ["family_alt_mobile_country_code", "Other mobile country code", "text", 3],
  ["family_alt_mobile", "Other mobile number", "tel", 10],
] as const;

const textValue = (value: unknown) => typeof value === "string" ? value : "";
const inputClass = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-100";

const RequiredIndicator = () => (
  <span className="ml-1 font-normal text-rose-700">
    * <span className="text-[10px]">[required]</span>
  </span>
);

const TextFields = ({
  data,
  fields,
  onChange,
  disabled,
  requiredFields,
}: Props & {
  fields: ReadonlyArray<
    readonly [string, string]
    | readonly [string, string, string]
    | readonly [string, string, string, number]
  >;
  requiredFields?: ReadonlySet<string>;
}) => (
  <div className="grid gap-4 sm:grid-cols-2">
    {fields.map(([key, label, type, maxLength]) => (
      <label key={key} className="block text-xs font-semibold text-slate-600">
        {label}{requiredFields?.has(key) && <RequiredIndicator />}
        <input
          type={type || "text"}
          value={textValue(data[key]) || (defaultCountryCodeFields.has(key) ? "91" : "")}
          maxLength={maxLength || 200}
          disabled={disabled}
          required={requiredFields?.has(key)}
          minLength={requiredFields?.has(key) ? 2 : undefined}
          aria-required={requiredFields?.has(key)}
          inputMode={numericFields.has(key) ? "numeric" : undefined}
          onChange={(event) => onChange({
            ...data,
            [key]: numericFields.has(key)
              ? event.target.value.replace(/\D/g, "")
              : event.target.value,
          })}
          className={inputClass}
        />
      </label>
    ))}
  </div>
);

const ChoiceField = ({
  label,
  field,
  choices,
  data,
  onChange,
  disabled,
  required = false,
}: Props & { label: string; field: string; choices: readonly SourceChoice[]; required?: boolean }) => {
  const value = textValue(data[field]);
  const selectedChoice = choices.find((choice) =>
    choice.id === value || choice.english === value || choice.name === value,
  );
  const selectedValue = selectedChoice?.english || value;
  return (
    <label className="block text-xs font-semibold text-slate-600">
      {label}{required && <RequiredIndicator />}
      <select
        value={selectedValue}
        disabled={disabled}
        required={required}
        aria-required={required}
        onChange={(event) => onChange({ ...data, [field]: event.target.value })}
        className={inputClass}
      >
        <option value="">Choose one</option>
        {value && !selectedChoice && (
          <option value={value}>Saved selection (replace to update)</option>
        )}
        {choices.map((choice) => (
          <option key={choice.id} value={choice.english}>{choice.english}</option>
        ))}
      </select>
    </label>
  );
};

const AddressFields = ({
  title,
  data,
  addressKey,
  onChange,
  disabled,
  requiredFields = new Set<string>(),
}: Props & {
  title: string;
  addressKey: string;
  requiredFields?: ReadonlySet<string>;
}) => {
  const addressValue = data[addressKey];
  const address = addressValue && typeof addressValue === "object" && !Array.isArray(addressValue)
    ? addressValue as Record<string, string>
    : {};
  const [states, setStates] = useState<PoliceLocationState[]>([]);
  const [locationsError, setLocationsError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void loadPoliceLocations()
      .then((locations) => {
        if (active) setStates(locations);
      })
      .catch(() => {
        if (active) setLocationsError("Location choices could not be loaded. Refresh and try again.");
      });
    return () => { active = false; };
  }, []);

  const countryValue = address.country || policeVerificationOptions.indiaCountry;
  const selectedCountry = policeVerificationOptions.countries.find(
    (country) => country.name === countryValue
      || country.english === countryValue
      || country.id === countryValue,
  );
  const selectedCountryValue = selectedCountry?.english || countryValue;
  const isIndia = selectedCountry?.id === "80"
    || countryValue === policeVerificationOptions.indiaCountry
    || countryValue === "80"
    || countryValue.toLowerCase() === "india";
  const state = states.find((item) =>
    item.id === address.state || item.name === address.state || item.english === address.state,
  );
  const district = state?.districts.find(
    (item) => item.id === address.district
      || item.name === address.district
      || item.english === address.district,
  );
  const policeStation = district?.policeStations.find(
    (item) => item.id === address.police_station
      || item.name === address.police_station
      || item.english === address.police_station,
  );
  const updateCountry = (value: string) => {
    const country = policeVerificationOptions.countries.find(
      (item) => item.id === value || item.english === value,
    );
    onChange({
      ...data,
      [addressKey]: {
        ...address,
        country: country?.english || value,
        state: "",
        district: "",
        police_station: "",
      },
    });
  };
  const update = (key: string, value: string) => {
    onChange({ ...data, [addressKey]: { ...address, [key]: value } });
  };
  const isRequired = (key: string) => requiredFields.has(key)
    && (isIndia || !["state", "district", "police_station"].includes(key));
  return (
    <fieldset className="rounded-xl border border-slate-200 p-4">
      <legend className="px-1 text-sm font-bold text-slate-800">{title}</legend>
      {locationsError && (
        <p role="alert" className="mb-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-700">
          {locationsError}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {addressFields.map(([key, label, maxLength]) => {
          const required = isRequired(key);
          if (key === "country") {
            return (
              <label key={key} className="block text-xs font-semibold text-slate-600">
                {label}{required && <RequiredIndicator />}
                <select
                  value={selectedCountryValue}
                  disabled={disabled}
                  required={required}
                  aria-required={required}
                  onChange={(event) => updateCountry(event.target.value)}
                  className={inputClass}
                >
                  <option value="">Choose one</option>
                  {countryValue && !selectedCountry && (
                    <option value={countryValue}>Saved country selection (replace to update)</option>
                  )}
                  {policeVerificationOptions.countries.map((country) => (
                    <option key={country.id} value={country.english}>{country.english}</option>
                  ))}
                </select>
              </label>
            );
          }
          if (
            !isIndia
            && (key === "state" || key === "district" || key === "police_station")
          ) {
            return (
              <label key={key} className="block text-xs font-semibold text-slate-600">
                {label}
                <select
                  value=""
                  disabled
                  className={inputClass}
                >
                  <option value="">
                    {countryValue ? "Not applicable outside India" : "Choose a country first"}
                  </option>
                </select>
              </label>
            );
          }
          if (key === "state" && isIndia) {
            return (
              <label key={key} className="block text-xs font-semibold text-slate-600">
                {label}{required && <RequiredIndicator />}
                <select
                  value={state?.english || address.state || ""}
                  disabled={disabled || states.length === 0}
                  required={required}
                  aria-required={required}
                  onChange={(event) => onChange({
                    ...data,
                    [addressKey]: {
                      ...address,
                      state: event.target.value,
                      district: "",
                      police_station: "",
                    },
                  })}
                  className={inputClass}
                >
                  <option value="">Choose one</option>
                  {address.state && !state && (
                    <option value={address.state}>Saved state selection (replace to update)</option>
                  )}
                  {states.map((item) => (
                    <option key={item.id} value={item.english}>{item.english}</option>
                  ))}
                </select>
              </label>
            );
          }
          if (key === "district" && isIndia) {
            return (
              <label key={key} className="block text-xs font-semibold text-slate-600">
                {label}{required && <RequiredIndicator />}
                <select
                  value={district?.english || address.district || ""}
                  disabled={disabled || !state}
                  required={required}
                  aria-required={required}
                  onChange={(event) => onChange({
                    ...data,
                    [addressKey]: { ...address, district: event.target.value, police_station: "" },
                  })}
                  className={inputClass}
                >
                  <option value="">Choose one</option>
                  {address.district && !district && (
                    <option value={address.district}>Saved district selection (replace to update)</option>
                  )}
                  {state?.districts.map((item) => (
                    <option key={item.id} value={item.english}>{item.english}</option>
                  ))}
                </select>
              </label>
            );
          }
          if (key === "police_station" && isIndia) {
            return (
              <label key={key} className="block text-xs font-semibold text-slate-600">
                {label}{required && <RequiredIndicator />}
                <select
                  value={policeStation?.english || address.police_station || ""}
                  disabled={disabled || !district}
                  required={required}
                  aria-required={required}
                  onChange={(event) => update(key, event.target.value)}
                  className={inputClass}
                >
                  <option value="">Choose one</option>
                  {address.police_station && !policeStation && (
                    <option value={address.police_station}>Saved police station selection (replace to update)</option>
                  )}
                  {district?.policeStations.map((station) => (
                    <option key={station.id} value={station.english}>{station.english}</option>
                  ))}
                </select>
              </label>
            );
          }
          return (
            <label key={key} className="block text-xs font-semibold text-slate-600">
              {label}{required && <RequiredIndicator />}
              <input
                value={address[key] || ""}
                maxLength={maxLength || 200}
                disabled={disabled}
                required={required}
                minLength={required && key === "village" ? 3 : undefined}
                aria-required={required}
                inputMode={key === "pincode" ? "numeric" : undefined}
                onChange={(event) => update(
                  key,
                  key === "pincode" ? event.target.value.replace(/\D/g, "") : event.target.value,
                )}
                className={inputClass}
              />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
};

const BooleanField = ({
  label,
  field,
  data,
  onChange,
  disabled,
  required = false,
}: Props & { label: string; field: "criminal_record" | "information_true"; required?: boolean }) => {
  const value = data[field];
  return (
    <label className="block text-xs font-semibold text-slate-600">
      {label}{required && <RequiredIndicator />}
      <select
        value={value === true ? "yes" : value === false ? "no" : ""}
        disabled={disabled}
        required={required}
        aria-required={required}
        onChange={(event) => onChange({
          ...data,
          [field]: event.target.value === "" ? undefined : event.target.value === "yes",
        })}
        className={inputClass}
      >
        <option value="">Choose one</option>
        <option value="yes">Yes</option>
        <option value="no">No</option>
      </select>
    </label>
  );
};

const LongField = ({
  label,
  field,
  data,
  onChange,
  disabled,
  required = false,
}: Props & { label: string; field: string; required?: boolean }) => (
  <label className="block text-xs font-semibold text-slate-600">
    {label}{required && <RequiredIndicator />}
    <textarea
      value={textValue(data[field])}
      maxLength={500}
      minLength={required ? 10 : undefined}
      rows={3}
      disabled={disabled}
      required={required}
      aria-required={required}
      onChange={(event) => onChange({ ...data, [field]: event.target.value })}
      className={inputClass}
    />
  </label>
);

const isCommercialPurpose = (value: unknown) => {
  const purpose = textValue(value).trim().toLowerCase();
  return purpose === "2" || purpose === "commercial";
};

const TenancyPurposeField = ({ data, onChange, disabled }: Props) => {
  const value = textValue(data.tenancy_purpose);
  const normalized = value.trim().toLowerCase();
  const selectValue = normalized === "1" || normalized === "residential"
    ? "1"
    : normalized === "2" || normalized === "commercial"
      ? "2"
      : value;
  return (
    <label className="block text-xs font-semibold text-slate-600">
      Purpose of tenancy<RequiredIndicator />
      <select
        value={selectValue}
        required
        aria-required="true"
        disabled={disabled}
        onChange={(event) => onChange({ ...data, tenancy_purpose: event.target.value })}
        className={inputClass}
      >
        <option value="">Choose one</option>
        <option value="1">Residential</option>
        <option value="2">Commercial</option>
        {selectValue && selectValue !== "1" && selectValue !== "2" && (
          <option value={selectValue}>Saved selection (replace to update)</option>
        )}
      </select>
    </label>
  );
};

const AgeFields = ({
  data,
  onChange,
  disabled,
  family = false,
}: Props & { family?: boolean }) => {
  const prefix = family ? "family_" : "";
  const field = (name: string) => `${prefix}${name}`;
  const modeKey = field("age_entry_mode");
  const savedModeValue = textValue(data[modeKey]);
  const savedMode = [
    "date_of_birth",
    "year_of_birth",
    "age",
    "range",
  ].includes(savedModeValue) ? savedModeValue : "";
  const today = new Date();
  const todayString = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const ageFromDate = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    if (!year || !month || !day) return null;
    let years = today.getFullYear() - year;
    let months = today.getMonth() + 1 - month;
    if (today.getDate() < day) months -= 1;
    if (months < 0) {
      years -= 1;
      months += 12;
    }
    return years >= 0 && years < 150 ? { years, months } : null;
  };
  const dateOfBirth = textValue(data[field("date_of_birth")]);
  const birthYear = textValue(data[field("year_of_birth")]);
  const ageYears = textValue(data[field("age_years")]);
  const ageMonths = textValue(data[field("age_months")]);
  const rangeFrom = textValue(data[field("age_range_from")]);
  const rangeTo = textValue(data[field("age_range_to")]);
  const mode = savedMode || (
    dateOfBirth
      ? "date_of_birth"
      : rangeFrom || rangeTo
        ? "range"
        : birthYear
          ? "year_of_birth"
          : ageYears
            ? "age"
            : ""
  );
  const calculatedAge = dateOfBirth ? ageFromDate(dateOfBirth) : null;
  const preview = mode === "date_of_birth" && calculatedAge
    ? `Calculated age: ${calculatedAge.years} years, ${calculatedAge.months} months.`
    : mode === "year_of_birth" && birthYear
      ? `Approximate age: ${today.getFullYear() - Number(birthYear)} years.`
      : mode === "age" && ageYears
        ? `Approximate year of birth: ${today.getFullYear() - Number(ageYears)}.`
        : mode === "range" && rangeFrom && rangeTo
          ? `Approximate birth-year range: ${today.getFullYear() - Number(rangeTo)}–${today.getFullYear() - Number(rangeFrom)}.`
          : "";
  const updateAge = (nextMode: string, values: Record<string, string>) => onChange({
    ...data,
    [modeKey]: nextMode,
    [field("date_of_birth")]: "",
    [field("year_of_birth")]: "",
    [field("age_years")]: "",
    [field("age_months")]: "",
    [field("age_range_from")]: "",
    [field("age_range_to")]: "",
    ...values,
  });
  const resetAge = () => updateAge("", {});
  const fieldDisabled = (fieldMode: string) =>
    disabled || Boolean(mode && mode !== fieldMode);
  return (
    <fieldset className="rounded-xl border border-slate-200 p-4">
      <legend className="px-1 text-sm font-bold text-slate-800">
        Age details<RequiredIndicator />
      </legend>
      <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-slate-600">
            Date of birth
            <input
              type="date"
              value={dateOfBirth}
              min={`${today.getFullYear() - 150}-01-01`}
              max={todayString}
              disabled={fieldDisabled("date_of_birth")}
              required={mode === "date_of_birth"}
              aria-required={mode === "date_of_birth"}
              onChange={(event) => {
                const nextDate = event.target.value;
                const calculated = ageFromDate(nextDate);
                updateAge("date_of_birth", {
                  [field("date_of_birth")]: nextDate,
                  ...(calculated ? {
                    [field("year_of_birth")]: String(Number(nextDate.slice(0, 4))),
                    [field("age_years")]: String(calculated.years),
                    [field("age_months")]: String(calculated.months),
                  } : {}),
                });
              }}
              className={inputClass}
            />
          </label>
          <label className="block text-xs font-semibold text-slate-600">
            Year of birth
            <input
              type="number"
              min={today.getFullYear() - 149}
              max={today.getFullYear() - 1}
              step={1}
              value={birthYear}
              disabled={fieldDisabled("year_of_birth")}
              required={mode === "year_of_birth"}
              aria-required={mode === "year_of_birth"}
              onChange={(event) => {
                const year = event.target.value;
                updateAge("year_of_birth", {
                  [field("year_of_birth")]: year,
                  ...(year ? {
                    [field("age_years")]: String(today.getFullYear() - Number(year)),
                    [field("age_months")]: "0",
                  } : {}),
                });
              }}
              className={inputClass}
            />
          </label>
          <label className="block text-xs font-semibold text-slate-600">
            Age (years)
            <input
              type="number"
              min={0}
              max={149}
              step={1}
              value={ageYears}
              disabled={fieldDisabled("age")}
              required={mode === "age"}
              aria-required={mode === "age"}
              onChange={(event) => {
                const years = event.target.value;
                updateAge("age", {
                  [field("age_years")]: years,
                  [field("age_months")]: ageMonths || "0",
                });
              }}
              className={inputClass}
            />
          </label>
          <label className="block text-xs font-semibold text-slate-600">
            Age (months)
            <input
              type="number"
              min={0}
              max={family ? 11 : 12}
              step={1}
              value={ageMonths}
              disabled={fieldDisabled("age")}
              onChange={(event) => updateAge("age", {
                [field("age_years")]: ageYears,
                [field("age_months")]: event.target.value,
              })}
              className={inputClass}
            />
          </label>
          {(["age_range_from", "age_range_to"] as const).map((key) => (
            <label key={key} className="block text-xs font-semibold text-slate-600">
              {key === "age_range_from" ? "Age range from" : "Age range to"}
              <input
                type="number"
                min={0}
                max={149}
                step={1}
                value={textValue(data[field(key)])}
                disabled={fieldDisabled("range")}
                required={mode === "range"}
                aria-required={mode === "range"}
                onChange={(event) => updateAge("range", {
                  [field(key)]: event.target.value,
                  [field(key === "age_range_from" ? "age_range_to" : "age_range_from")]:
                    textValue(data[field(key === "age_range_from" ? "age_range_to" : "age_range_from")]),
                })}
                className={inputClass}
              />
            </label>
          ))}
      </div>
      {preview && <p className="mt-3 text-xs font-medium text-indigo-700">{preview}</p>}
      {mode === "range" && rangeFrom && rangeTo && Number(rangeTo) < Number(rangeFrom) && (
        <p className="mt-2 text-xs text-rose-700" role="alert">The upper age must be at least the lower age.</p>
      )}
      <button
          type="button"
          disabled={disabled || !mode}
          onClick={resetAge}
          className="mt-3 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-50"
      >
          Reset age details
      </button>
    </fieldset>
  );
};

const AddressDocumentFields = ({ data, onChange, disabled }: Props) => {
  const value = textValue(data.address_verification_document);
  const selectedDocument = addressDocumentChoices.find(
    (document) => document.english === value || document.name === value,
  );
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block text-xs font-semibold text-slate-600">
        Address verification document
        <select
          value={selectedDocument?.english || value}
          disabled={disabled}
          onChange={(event) => onChange({
            ...data,
            address_verification_document: event.target.value,
          })}
          className={inputClass}
        >
          <option value="">Choose one</option>
          {value && !selectedDocument && (
            <option value={value}>Saved selection (replace to update)</option>
          )}
          {addressDocumentChoices.map((document) => (
            <option key={document.id} value={document.english}>{document.english}</option>
          ))}
        </select>
      </label>
      <label className="block text-xs font-semibold text-slate-600">
        {selectedDocument?.id === "other" ? "Other document details" : "Document number"}
        <input
          value={textValue(data.address_verification_document_number)}
          maxLength={30}
          disabled={disabled}
          onChange={(event) => onChange({
            ...data,
            address_verification_document_number: event.target.value,
          })}
          className={inputClass}
        />
      </label>
    </div>
  );
};

const ApplicationDateField = ({ data, onChange, disabled }: Props) => {
  const value = textValue(data.application_submission_date) || todayDate();
  useEffect(() => {
    if (!data.application_submission_date) {
      onChange({ ...data, application_submission_date: value });
    }
  }, [data, data.application_submission_date, onChange, value]);
  return (
    <label className="block text-xs font-semibold text-slate-600">
      Application submission date
      <input
        type="date"
        value={value}
        readOnly
        disabled={disabled}
        className={inputClass}
      />
    </label>
  );
};

const InformationConfirmation = ({ data, onChange, disabled }: Props) => (
  <label className="flex items-start gap-2 text-xs font-semibold text-slate-600">
    <input
      type="checkbox"
      checked={data.information_true === true}
      disabled={disabled}
      required
      aria-required="true"
      onChange={(event) => onChange({ ...data, information_true: event.target.checked })}
      className="mt-0.5"
    />
    <span>
      I confirm the information provided is true<RequiredIndicator />
    </span>
  </label>
);

export const PoliceVerificationStepProgress = ({
  steps,
  activeStep,
  onStepChange,
}: {
  steps: readonly string[];
  activeStep: number;
  onStepChange: (step: number) => void;
}) => (
  <nav aria-label="Form progress" className="mb-5">
    <ol className="flex flex-wrap gap-2">
      {steps.map((label, index) => (
        <li
          key={label}
          className={`rounded-full text-xs font-semibold ${
            index === activeStep
              ? "bg-indigo-100 text-indigo-800"
              : index < activeStep
                ? "bg-emerald-50 text-emerald-800"
                : "bg-slate-100 text-slate-500"
          }`}
        >
          <button
            type="button"
            aria-current={index === activeStep ? "step" : undefined}
            onClick={() => onStepChange(index)}
            className="rounded-full px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {index + 1}. {label}
          </button>
        </li>
      ))}
    </ol>
    <p className="mt-2 text-xs text-slate-500">
      Step {activeStep + 1} of {steps.length}
    </p>
  </nav>
);

export const PoliceOwnerFields = ({
  section = "all",
  ...props
}: Props & { section?: OwnerSection }) => (
  <div className="space-y-5">
    {(section === "all" || section === "details") && (
      <>
        <TextFields {...props} fields={ownerFields} requiredFields={requiredOwnerFields} />
        <div className="grid gap-4 sm:grid-cols-2">
          <ChoiceField
            {...props}
            field="occupation"
            label="Occupation"
            choices={policeVerificationOptions.occupations}
            required
          />
        </div>
      </>
    )}
    {(section === "all" || section === "address") && (
      <AddressFields
        {...props}
        title="Owner address"
        addressKey="address"
        requiredFields={requiredAddressFields}
      />
    )}
  </div>
);

export const PoliceTenantFields = ({
  section = "all",
  ...props
}: Props & { section?: TenantSection }) => (
  <div className="space-y-6">
    {(section === "all" || section === "personal") && (
      <section className="space-y-4">
        <h3 className="text-sm font-bold text-slate-800">{props.heading || "Renter information"}</h3>
        <TextFields {...props} fields={tenantFields} requiredFields={requiredTenantFields} />
        <div className="grid gap-4 sm:grid-cols-2">
          <ChoiceField
            {...props}
            field="relation_type"
            label="Relationship"
            choices={policeVerificationOptions.relationships}
            required
          />
          <ChoiceField
            {...props}
            field="occupation"
            label="Occupation"
            choices={policeVerificationOptions.occupations}
            required
          />
          <ChoiceField
            {...props}
            field="gender"
            label="Gender"
            choices={policeVerificationOptions.genders}
          />
        </div>
        <TenancyPurposeField {...props} />
        {isCommercialPurpose(props.data.tenancy_purpose) && (
          <LongField
            {...props}
            field="details"
            label="Commercial details"
            required
          />
        )}
        <AgeFields {...props} />
      </section>
    )}
    {(section === "all" || section === "addresses") && (
      <>
        <AddressFields
          {...props}
          title="Present / rented address"
          addressKey="present_address"
          requiredFields={requiredAddressFields}
        />
        <section className="space-y-4">
          <h3 className="text-sm font-bold text-slate-800">Previous address</h3>
          <AddressFields {...props} title="Previous address" addressKey="previous_address" />
          <TextFields
            {...props}
            fields={[
              ["previous_occupancy_from", "Occupancy from", "date"],
              ["previous_occupancy_to", "Occupancy to", "date"],
            ]}
          />
        </section>
        <AddressFields
          {...props}
          title="Permanent address"
          addressKey="permanent_address"
          requiredFields={requiredAddressFields}
        />
      </>
    )}
    {(section === "all" || section === "family") && (
      <section className="space-y-4">
        <h3 className="text-sm font-bold text-slate-800">Family contact</h3>
        <TextFields
          {...props}
          fields={familyFields}
          requiredFields={new Set(["family_first_name"])}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <ChoiceField
            {...props}
            field="family_relation"
            label="Relationship"
            choices={policeVerificationOptions.relationships}
            required
          />
        </div>
        <AgeFields {...props} family />
        <ApplicationDateField {...props} />
      </section>
    )}
    {(section === "all" || section === "documents") && (
      <AddressDocumentFields {...props} />
    )}
    {(section === "all" || section === "declaration") && (
      <section className="space-y-4">
        <h3 className="text-sm font-bold text-slate-800">Declaration</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <BooleanField
            {...props}
            field="criminal_record"
            label="Any criminal record?"
            required
          />
        </div>
        {props.data.criminal_record === true && (
          <LongField
            {...props}
            field="criminal_record_details"
            label="Criminal record details"
            required
          />
        )}
        <InformationConfirmation {...props} />
      </section>
    )}
    {section === "all" && (
      <p className="text-xs leading-5 text-slate-500">
        Your renter details are private to your account and authorized administrators. Shared owner details are visible to you but cannot be edited by renters.
      </p>
    )}
  </div>
);
