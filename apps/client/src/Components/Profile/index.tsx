"use client";
import { FormEvent, useEffect, useState } from "react";

import { Button } from "@nizar-repo/ui";

import { useRouter, useSearchParams } from "next/navigation";

import { fetchProfile, saveProfile } from "helpers/patientClient";
import {
  isProfileComplete,
  Profile as ProfileData,
  PROFILE_FIELDS,
  PROFILE_LABELS,
  ProfileField,
  profileFieldError,
  ProfileInput,
  todayUtc,
  toProfileBody,
  toProfileInput,
} from "helpers/profile";
import { returnPathFrom } from "helpers/returnPath";

import EmailSettings from "./EmailSettings";
import SignOutEverywhere from "./SignOutEverywhere";

type Errors = Partial<Record<ProfileField, string>>;

const INPUTS: Record<ProfileField, { type: string; autoComplete: string; help?: string }> = {
  fullName: { type: "text", autoComplete: "name" },
  birthDate: { type: "date", autoComplete: "bday" },
  phoneNumber: {
    type: "tel",
    autoComplete: "tel",
    help: "The practice calls this number about your appointments.",
  },
};

const inputClass =
  "w-full rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-zinc-800 px-4 py-2 text-gray-900 dark:text-white";

/**
 * The signed-in account's profile: email and username as they are, and the
 * patient details a booking needs (name, birth date, phone), editable. With
 * a return path (?next=, from the booking step) every field is required and
 * saving goes back there.
 */
const Profile = () => {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [values, setValues] = useState<ProfileInput>(toProfileInput(null));
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  // The page's own address (also right after a client-side redirect here).
  const searchParams = useSearchParams();
  const next = returnPathFrom(new URLSearchParams(searchParams?.toString() ?? ""));

  /** The stored profile again (after a change of address); the form keeps what is typed. */
  const reloadProfile = async () => {
    const result = await fetchProfile();
    if (result.ok) setProfile(result.value);
  };

  useEffect(() => {
    let cancelled = false;
    void fetchProfile().then((result) => {
      if (cancelled) return;
      if (result.ok) {
        setProfile(result.value);
        setValues(toProfileInput(result.value));
      } else setLoadError(result.message);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const required = next !== null;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaved(false);
    setFormError(null);
    const found: Errors = {};
    for (const field of PROFILE_FIELDS) {
      const message = profileFieldError(field, values[field], { required });
      if (message) found[field] = message;
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    const result = await saveProfile(toProfileBody(values));
    setSaving(false);
    if (!result.ok) {
      const fieldErrors: Errors = {};
      for (const field of PROFILE_FIELDS)
        if (result.fields[field]) fieldErrors[field] = result.fields[field];
      setErrors(fieldErrors);
      setFormError(result.message);
      return;
    }
    setProfile(result.value);
    setValues(toProfileInput(result.value));
    if (next && isProfileComplete(result.value)) {
      router.push(next);
      return;
    }
    setSaved(true);
  };

  if (loadError)
    return (
      <p role="alert" className="text-error-600 dark:text-error-400">
        Your profile could not be loaded: {loadError}
      </p>
    );
  if (!profile) return <p>Loading your profile...</p>;

  return (
    <div className="space-y-8">
      <section aria-labelledby="account-heading" className="unified-card p-6">
        <h2 id="account-heading" className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Account
        </h2>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <dt className="text-sm text-gray-500 dark:text-gray-400">Username</dt>
            <dd className="text-gray-900 dark:text-white">{profile.username}</dd>
          </div>
        </dl>
      </section>

      <form onSubmit={onSubmit} noValidate className="unified-card p-6 space-y-6" aria-label="Your details">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Your details</h2>
        {required ? (
          <p role="status" className="text-sm text-gray-700 dark:text-gray-300">
            To book, the practice needs your full name, birth date and phone number. Fill them in,
            then you go back to your booking.
          </p>
        ) : (
          <p className="text-sm text-gray-600 dark:text-gray-400">
            The practice sees these details when you book an appointment.
          </p>
        )}
        {PROFILE_FIELDS.map((field) => {
          const id = `profile-${field}`;
          const { type, autoComplete, help } = INPUTS[field];
          return (
            <div key={field} className="space-y-1">
              <label htmlFor={id} className="block text-sm font-medium text-gray-800 dark:text-gray-200">
                {PROFILE_LABELS[field]}
              </label>
              <input
                id={id}
                name={field}
                type={type}
                autoComplete={autoComplete}
                className={inputClass}
                value={values[field]}
                max={field === "birthDate" ? todayUtc() : undefined}
                aria-invalid={errors[field] ? true : undefined}
                aria-describedby={errors[field] ? `${id}-error` : undefined}
                onChange={(event) => setValues({ ...values, [field]: event.target.value })}
              />
              {help && <p className="text-xs text-gray-500 dark:text-gray-400">{help}</p>}
              {errors[field] && (
                <p id={`${id}-error`} className="text-sm text-error-600 dark:text-error-400">
                  {errors[field]}
                </p>
              )}
            </div>
          );
        })}
        {formError && (
          <p role="alert" className="text-sm text-error-600 dark:text-error-400">
            {formError}
          </p>
        )}
        {saved && (
          <p role="status" className="text-sm text-success-600 dark:text-success-400">
            Profile saved.
          </p>
        )}
        <Button type="submit" variant={saving ? "outline" : "primary"} disabled={saving}>
          {saving ? "Saving..." : required ? "Save and continue" : "Save profile"}
        </Button>
      </form>

      <EmailSettings profile={profile} onChanged={reloadProfile} />

      <SignOutEverywhere />
    </div>
  );
};

export default Profile;
