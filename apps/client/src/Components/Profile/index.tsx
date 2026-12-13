"use client";
import { FormEvent, useCallback, useEffect, useId, useState } from "react";

import {
  Button,
  describedBy,
  Field,
  Fields,
  Form,
  FormActions,
  FormBody,
  FormHeader,
  FormRow,
  Loader,
  Notice,
  PageMessage,
  TextField,
} from "@nizar-repo/ui";
import PageHead from "Components/Auth/PageHead";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { fetchMyApplications } from "helpers/applicationClient";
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

/**
 * Whether to offer "Apply as a dentist" (P13): a signed-in account with no
 * application and no dashboard access. Asked once; a failure hides it.
 */
const useCanApply = () => {
  const [canApply, setCanApply] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetchMyApplications()
      .then(({ applications, hasDashboardAccess }) => {
        if (!cancelled) setCanApply(!hasDashboardAccess && applications.length === 0);
      })
      .catch(() => {
        if (!cancelled) setCanApply(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return canApply;
};

/** The Account card: the username, and the way to apply as a dentist. */
const AccountCard = ({ username, canApply }: { username: string; canApply: boolean }) => {
  const titleId = useId();
  return (
    <Form as="section" titleId={titleId}>
      <FormHeader title="Account" titleId={titleId} />
      <FormBody>
        <Field id="profile-username" label="Username" labelAs="span">
          <p className="m-0 text-body">{username}</p>
        </Field>
        {canApply && (
          <p className="m-0 text-small text-text-muted">
            Are you a dentist?{" "}
            <Link href="/application" className="dn-link font-semibold">
              Apply as a dentist
            </Link>
          </p>
        )}
      </FormBody>
    </Form>
  );
};

/**
 * The signed-in account's profile (flow f05): the Account card, the patient
 * details a booking needs (name, birth date, phone), the email address and
 * the sessions. With a return path (?next=, from the booking step) every
 * field is required and saving goes back there.
 */
const Profile = () => {
  const router = useRouter();
  const detailsId = useId();
  const canApply = useCanApply();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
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

  const load = useCallback(() => {
    let cancelled = false;
    void fetchProfile().then((result) => {
      if (cancelled) return;
      setLoading(false);
      if (result.ok) {
        setLoadError(null);
        setProfile(result.value);
        setValues(toProfileInput(result.value));
      } else setLoadError(result.message);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => load(), [load]);

  const required = next !== null;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaved(false);
    setFormError(null);
    const found: Errors = {};
    for (const field of PROFILE_FIELDS) {
      const message = profileFieldError(field, values[field], { required });
      if (message) found[field] = message;
    }
    setErrors(found);
    if (Object.keys(found).length > 0) {
      document.getElementById(`profile-${PROFILE_FIELDS.find((field) => found[field])}`)?.focus();
      return;
    }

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

  if (loadError && !profile)
    return (
      <PageMessage
        tone="error"
        role="alert"
        title="Your profile could not be loaded"
        text={loadError}
        actions={
          <Button
            type="button"
            loading={loading}
            loadingLabel="Loading..."
            onClick={() => {
                setLoading(true);
                load();
              }}
          >
            Try again
          </Button>
        }
      />
    );
  if (!profile) return <Loader label="Loading your profile..." />;

  const field = (name: ProfileField) => {
    const id = `profile-${name}`;
    const { type, autoComplete, help } = INPUTS[name];
    return (
      <Field
        key={name}
        id={id}
        label={PROFILE_LABELS[name]}
        required={required}
        optional={!required}
        help={help}
        error={errors[name]}
      >
        <TextField
          id={id}
          name={name}
          type={type}
          autoComplete={autoComplete}
          value={values[name]}
          max={name === "birthDate" ? todayUtc() : undefined}
          invalid={Boolean(errors[name])}
          aria-required={required || undefined}
          aria-describedby={describedBy(id, { help, error: errors[name] })}
          onChange={(event) => {
            setValues({ ...values, [name]: event.target.value });
            if (errors[name]) setErrors({ ...errors, [name]: undefined });
          }}
        />
      </Field>
    );
  };

  return (
    <>
      <PageHead align="start" title="Your profile" />
      <AccountCard username={profile.username} canApply={canApply} />

      <Form titleId={detailsId} onSubmit={onSubmit}>
        <FormHeader
          title="Your details"
          titleId={detailsId}
          description={required ? undefined : "The practice sees these details when you book an appointment."}
        />
        <FormBody>
          {required && (
            <Notice tone="info">
              To book, the practice needs your full name, birth date and phone number. Fill them in, then you go
              back to your booking.
            </Notice>
          )}
          <Fields>
            {field("fullName")}
            <FormRow>
              {field("birthDate")}
              {field("phoneNumber")}
            </FormRow>
          </Fields>
          {formError && (
            <Notice role="alert" tone="error">
              {formError}
            </Notice>
          )}
          {saved && (
            <Notice role="status" tone="success">
              Profile saved.
            </Notice>
          )}
        </FormBody>
        <FormActions>
          {/* While working it is a plain button: Enter does not send the form twice. */}
          <Button type={saving ? "button" : "submit"} loading={saving} loadingLabel="Saving...">
            {required ? "Save and continue" : "Save profile"}
          </Button>
        </FormActions>
      </Form>

      <EmailSettings profile={profile} onChanged={reloadProfile} />

      <SignOutEverywhere />
    </>
  );
};

export default Profile;
