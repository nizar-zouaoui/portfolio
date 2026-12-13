"use client";
import { useId } from "react";

import { APP_NAME, AppLink, ButtonLink, Icon, type IconName, useIsPhone, useLinkComponent } from "@nizar-repo/ui";
import { cx } from "@nizar-repo/ui/src/utils/classNames";

import Band from "../Band";

const Paragraph = ({ children }: { children: React.ReactNode }) => (
  <p className="text-body text-text-muted m-0">{children}</p>
);

const SectionTitle = ({ icon, id, phone, children }: { icon: IconName; id: string; phone: boolean; children: string }) => (
  <div className="flex items-center gap-4">
    <span className="dn-feature__icon shrink-0" aria-hidden="true">
      <Icon name={icon} />
    </span>
    <h2 id={id} className={cx(phone ? "text-section-phone" : "text-section", "m-0")}>
      {children}
    </h2>
  </div>
);

const Actions = ({ phone, children }: { phone: boolean; children: React.ReactNode }) => (
  <div className={cx("mt-2 flex", phone ? "flex-col gap-2.5" : "flex-wrap gap-3")}>{children}</div>
);

/**
 * About us (proposal P52, board f00-02): written for patients first and
 * dentists second, each with its way on.
 */
const AboutPage = () => {
  const phone = useIsPhone();
  const Link = useLinkComponent();
  const patientsId = useId();
  const dentistsId = useId();
  return (
    <>
      <section
        aria-label={`About ${APP_NAME}`}
        className="mx-auto box-border flex max-w-[calc(var(--content-reading)+2*var(--space-20))] flex-col gap-4 px-5 py-8 desktop:max-w-[calc(var(--content-reading)+2*var(--space-32))] desktop:px-8 desktop:pt-[calc(var(--space-48)+var(--space-40))] desktop:pb-16"
      >
        <p className="text-overline text-primary-text m-0">About us</p>
        <h1 className={cx(phone ? "text-hero-phone" : "text-hero", "m-0")}>About {APP_NAME}</h1>
        <p className={cx(phone ? "text-intro" : "text-lead", "m-0")}>
          {APP_NAME} helps you find a dentist, see who they are and book a visit online. Dentists use it to run their
          practice.
        </p>
      </section>

      <Band ground="surface" width="reading" pad="compact" aria-labelledby={patientsId}>
        <div className="flex flex-col gap-4">
          <SectionTitle icon="user-circle" id={patientsId} phone={phone}>
            For patients
          </SectionTitle>
          <Paragraph>
            Search for a dentist by city, by name or by speciality. You do not need an account to search.
          </Paragraph>
          <Paragraph>
            Each dentist&apos;s page shows their specialities, the languages they speak, a short bio, and the
            practice&apos;s address and phone number.
          </Paragraph>
          <Paragraph>
            With an account, you book online: pick a reason for the visit and a free time, and the time is yours at
            once. You see all your appointments in one place and can cancel online until the practice&apos;s
            deadline.
          </Paragraph>
          <Paragraph>
            When a practice links your account to your patient record, the appointments it enters for you show in{" "}
            <AppLink href="/appointments" className="dn-link">
              My appointments
            </AppLink>{" "}
            too.
          </Paragraph>
          <Actions phone={phone}>
            <ButtonLink as={Link} href="/doctors" size="lg" icon="search" full={phone}>
              Find a dentist
            </ButtonLink>
            <ButtonLink as={Link} href="/sign-up" variant="secondary" size="lg" full={phone}>
              Create account
            </ButtonLink>
          </Actions>
        </div>
      </Band>

      <Band ground="bg" width="reading" pad="compact" aria-labelledby={dentistsId}>
        <div className="flex flex-col gap-4">
          <SectionTitle icon="office-building" id={dentistsId} phone={phone}>
            For dentists
          </SectionTitle>
          <Paragraph>
            {APP_NAME} is also the dashboard where a practice keeps its work: patient records, the catalogue of acts
            with their prices, and each appointment with the acts performed, the tooth numbers, the price and whether
            it is paid.
          </Paragraph>
          <Paragraph>
            Your working hours and booking settings decide which free times patients see. Online bookings arrive in
            the dashboard, next to the calendar.
          </Paragraph>
          <Paragraph>
            To bring your practice, sign up as a dentist and give your practice&apos;s details and your licence
            number. An administrator reviews your application; once it is approved, your practice opens in the
            dashboard.
          </Paragraph>
          <Actions phone={phone}>
            <ButtonLink as={Link} href="/sign-up" size="lg" full={phone}>
              Sign up as a dentist
            </ButtonLink>
            <ButtonLink as={Link} href="/login" variant="secondary" size="lg" full={phone}>
              Sign in
            </ButtonLink>
          </Actions>
        </div>
      </Band>
    </>
  );
};

export default AboutPage;
