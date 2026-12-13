"use client";
import { useId } from "react";

import {
  APP_DESCRIPTION,
  APP_NAME,
  BookingCard,
  ButtonLink,
  Card,
  FeatureCard,
  FeatureRow,
  Icon,
  useIsPhone,
  useLinkComponent,
} from "@nizar-repo/ui";
import { cx } from "@nizar-repo/ui/src/utils/classNames";

import { useAuthStatus } from "hooks/useAuthStatus";
import useDashboardEntry from "hooks/useDashboardEntry";

import Band from "./Band";

/**
 * Who is looking, for the hero's "I am a dentist" and the dentists' card:
 * signed out; a signed-in account whose role is still being asked; a
 * patient (or an applicant); a dentist or an administrator (the dashboard
 * opens).
 */
export type LandingAudience = "signed-out" | "unknown" | "patient" | "dentist";

export const useLandingAudience = (): LandingAudience => {
  const hasSession = useAuthStatus();
  const entry = useDashboardEntry();
  if (!hasSession || entry === "signed-out") return "signed-out";
  if (entry === "allowed") return "dentist";
  if (entry === "refused") return "patient";
  return "unknown";
};

/** Where "I am a dentist" leads (proposal P49): sign-up, the application or the dashboard. */
export const dentistPath = (audience: LandingAudience) =>
  audience === "signed-out" ? "/sign-up" : audience === "dentist" ? "/dashboard" : "/application";

const PICTURE_TIMES = ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30"].map((time) => ({
  value: time,
  label: time,
  taken: time === "10:00" || time === "10:30",
}));

/**
 * The hero's picture: the product itself, a booking card on a primary-soft
 * panel, as the boards draw it. A picture, not a control: inert and hidden
 * from screen readers.
 */
const HeroPicture = ({ phone }: { phone: boolean }) => (
  <div
    aria-hidden="true"
    inert
    className={cx(
      "relative flex items-center justify-center overflow-hidden rounded-20 bg-primary-soft",
      phone ? "px-4 py-6" : "min-h-[440px] px-8 py-12",
    )}
  >
    <span className="absolute -top-[60px] -right-[60px] size-[240px] rounded-full border-[length:var(--line-strong)] border-primary-soft-strong" />
    <span className="absolute -bottom-[80px] -left-10 size-[220px] rounded-full bg-surface opacity-55" />
    <div className="relative flex w-full justify-center">
      <BookingCard
        doctor={{ name: "Dr. Amira Ben Salah", specialities: "General dentistry, Orthodontics" }}
        day="Thursday 17 December"
        times={PICTURE_TIMES}
        value="09:00"
        reason="Check-up and cleaning"
        labels={{ picked: (_time, reason) => `You picked Thu 17 Dec 2026, 09:00 for ${reason}.` }}
      />
    </div>
  </div>
);

const Hero = ({ phone, audience }: { phone: boolean; audience: LandingAudience }) => {
  const Link = useLinkComponent();
  return (
    <section aria-label="Welcome">
      <div
        className={cx(
          "mx-auto box-border grid max-w-content-max items-center",
          phone
            ? "gap-8 px-5 pt-8 pb-10"
            : "grid-cols-[repeat(auto-fit,minmax(min(440px,100%),1fr))] gap-16 px-8 pt-[calc(var(--space-48)+var(--space-40))] pb-24",
        )}
      >
        <div className={cx("flex flex-col", phone ? "gap-4" : "gap-5")}>
          <h1 className={cx(phone ? "text-hero-phone" : "text-hero", "m-0")}>
            Welcome to <span className="text-primary-text">{APP_NAME}</span>
          </h1>
          <p className={cx(phone ? "text-intro" : "text-lead", "m-0 max-w-[520px]")}>{APP_DESCRIPTION}</p>
          <p className={cx("text-body text-text-muted m-0 max-w-[520px]", !phone && "text-[17px] leading-7")}>
            Patients find a dentist and see the practice&apos;s details. Dentists run their practice and can be
            found by patients.
          </p>
          <div className={cx("flex", phone ? "flex-col gap-2.5" : "mt-2 flex-wrap gap-3")}>
            <ButtonLink as={Link} href="/doctors" size="lg" full={phone}>
              I am a patient
            </ButtonLink>
            <ButtonLink as={Link} href={dentistPath(audience)} variant="secondary" size="lg" full={phone}>
              I am a dentist
            </ButtonLink>
          </div>
        </div>
        <HeroPicture phone={phone} />
      </div>
    </section>
  );
};

const SectionHead = ({ id, title, phone, children }: { id: string; title: string; phone: boolean; children: React.ReactNode }) => (
  <div className="flex max-w-[640px] flex-col gap-3">
    <h2 id={id} className={cx(phone ? "text-section-phone" : "text-section", "m-0")}>
      {title}
    </h2>
    <p className={cx(phone ? "text-body" : "text-intro", "text-text-muted m-0")}>{children}</p>
  </div>
);

const ForPatients = ({ phone }: { phone: boolean }) => {
  const Link = useLinkComponent();
  const id = useId();
  return (
    <Band ground="surface" aria-labelledby={id}>
      <div className={cx("flex flex-col", phone ? "gap-6" : "gap-10")}>
        <SectionHead id={id} title="For patients" phone={phone}>
          Look for a dentist near you and know who they are before you call. No account is needed to search.
        </SectionHead>
        <FeatureRow>
          <FeatureCard icon="map-pin" title="Find a dentist near you">
            Search by city, by the dentist&apos;s name or by a speciality such as orthodontics.
          </FeatureCard>
          <FeatureCard icon="user-circle" title="See the profile">
            Each dentist&apos;s page shows their specialities, the languages they speak, a short bio, and the
            practice&apos;s address and phone number.
          </FeatureCard>
          <FeatureCard icon="calendar-check" title="Book online">
            Pick a reason and a free time on the dentist&apos;s page and you are booked at once. See your appointments
            and cancel online until the practice&apos;s deadline.
          </FeatureCard>
        </FeatureRow>
        <div>
          <ButtonLink as={Link} href="/doctors" size="lg" icon="search" full={phone}>
            Find a dentist
          </ButtonLink>
        </div>
      </div>
    </Band>
  );
};

/**
 * The card under the dentists' features, by session: signed out, today's
 * card; a patient, "Apply as a dentist" (proposal P50); a dentist or an
 * administrator, "Your practice is on Dentini" (proposal P51). While the
 * role is being asked, the patient's words without a button.
 */
const PracticeCard = ({ phone, audience }: { phone: boolean; audience: LandingAudience }) => {
  const Link = useLinkComponent();
  const id = useId();
  const size = "lg";
  let title = `Bring your practice to ${APP_NAME}`;
  let text: string;
  let actions: React.ReactNode;
  if (audience === "signed-out") {
    text =
      'Sign up, choose "I am a dentist" and give your practice\'s details and your licence number. An administrator reviews your application; once it is approved, your practice opens in the dashboard.';
    actions = (
      <>
        <ButtonLink as={Link} href="/sign-up" size={size} full={phone}>
          Sign up as a dentist
        </ButtonLink>
        <ButtonLink as={Link} href="/login" variant="secondary" size={size} full={phone}>
          Sign in
        </ButtonLink>
        <p className={cx("text-small m-0", phone ? "py-2.5 text-center" : "self-center")}>
          {/* The dashboard is another app behind the same gateway: a plain link. */}
          <a href="/dashboard" className="dn-link font-semibold">
            Go to the dashboard
          </a>
        </p>
      </>
    );
  } else if (audience === "dentist") {
    title = `Your practice is on ${APP_NAME}`;
    text = "Your patients, acts, appointments and public profile are in the dashboard.";
    actions = (
      <ButtonLink href="/dashboard" size={size} full={phone}>
        Open the dashboard
      </ButtonLink>
    );
  } else {
    text =
      "Apply from your account: give your practice's details and your licence number. An administrator reviews your application; once it is approved, your practice opens in the dashboard.";
    actions =
      audience === "patient" ? (
        <ButtonLink as={Link} href="/application" size={size} full={phone}>
          Apply as a dentist
        </ButtonLink>
      ) : null;
  }
  const tile = (
    <span className="dn-feature__icon shrink-0" aria-hidden="true">
      <Icon name="office-building" />
    </span>
  );
  if (phone)
    return (
      <Card as="section" round aria-labelledby={id} className="flex flex-col gap-4 p-5">
        {tile}
        <h3 id={id} className="text-card-title m-0">
          {title}
        </h3>
        <p className="text-body text-text-muted m-0">{text}</p>
        {actions && <div className="flex flex-col gap-2.5">{actions}</div>}
      </Card>
    );
  return (
    <Card
      as="section"
      round
      padding="roomy"
      aria-labelledby={id}
      className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-6 gap-y-5"
    >
      {tile}
      <div className="flex flex-col gap-2">
        <h3 id={id} className="text-card-title m-0">
          {title}
        </h3>
        <p className="text-body text-text-muted m-0 max-w-[640px]">{text}</p>
        {actions && <div className="mt-3 flex flex-wrap gap-3">{actions}</div>}
      </div>
    </Card>
  );
};

const ForDentists = ({ phone, audience }: { phone: boolean; audience: LandingAudience }) => {
  const id = useId();
  const cards = (
    <>
      <FeatureCard icon="users" title="Patients">
        Every patient&apos;s record in one place, with their appointment and treatment history.
      </FeatureCard>
      <FeatureCard icon="clipboard-list" title="Acts">
        A catalogue of the treatments you perform, each with its price, reused in every appointment.
      </FeatureCard>
      <FeatureCard icon="calendar" title="Appointments and payments">
        Each visit with its time, the acts performed, the tooth numbers, the confirmed price and whether it is paid,
        pending or free.
      </FeatureCard>
      <FeatureCard icon="user-circle" title="Be found by patients">
        Write a public profile and list it in the doctor search, so patients in your city can find your practice.
      </FeatureCard>
    </>
  );
  return (
    <Band ground="bg" aria-labelledby={id}>
      <div className={cx("flex flex-col", phone ? "gap-6" : "gap-10")}>
        <SectionHead id={id} title="For dentists" phone={phone}>
          Your patients, your acts, your appointments and their payments in one place, and a public profile so
          patients can find you.
        </SectionHead>
        {/* Four cards: 2 x 2 on a desktop (a row of three would leave one alone), one column on a phone. */}
        {phone ? <FeatureRow>{cards}</FeatureRow> : <div className="grid grid-cols-2 gap-6">{cards}</div>}
        <PracticeCard phone={phone} audience={audience} />
      </div>
    </Band>
  );
};

/**
 * The landing page (boards f00-01, f00-01a, f00-01c): the hero, what a
 * patient can do, what a dentist gets, and the dentists' card, which, with
 * the hero's "I am a dentist", follows the session and the role.
 */
const LandingPage = () => {
  const phone = useIsPhone();
  const audience = useLandingAudience();
  return (
    <>
      <Hero phone={phone} audience={audience} />
      <ForPatients phone={phone} />
      <ForDentists phone={phone} audience={audience} />
    </>
  );
};

export default LandingPage;
