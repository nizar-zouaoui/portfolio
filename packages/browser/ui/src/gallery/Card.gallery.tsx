import type { Gallery } from "./types";
import Avatar from "../components/Avatar";
import Badge, { AppointmentStatusBadge, PaymentStatusBadge } from "../components/Badge";
import Button from "../components/Button";
import ButtonLink from "../components/Button/ButtonLink";
import Card, { CardBody, CardFooter, CardHeader, CardRow } from "../components/Card";
import Icon from "../components/Icon";

// The cards' contents are page content: plain elements (the previews' demo-* classes are layout helpers, left out).

/** The previews link nowhere: their links point at "#". */
const PREVIEW_LINK = "#";

const doctor = (withLinkAndPlace: boolean) => (
  <Card as="article">
    <div>
      <Avatar size="2xl" name="Dr. Amira Ben Salah" />
      <div>
        <h3>{withLinkAndPlace ? <a href={PREVIEW_LINK}>Dr. Amira Ben Salah</a> : "Dr. Amira Ben Salah"}</h3>
        <p>General dentistry, Orthodontics</p>
        {withLinkAndPlace && (
          <p>
            <Icon name="map-pin" size="sm" />
            Clinique Dentaire du Lac, Tunis
          </p>
        )}
      </div>
    </div>
    {withLinkAndPlace && (
      <p>
        Gentle, careful dentistry for the whole family. Thirteen years of practice in Tunis, with a particular
        interest in children&apos;s first visits and in orthodontic care for teenagers.
      </p>
    )}
  </Card>
);

export const gallery: Gallery = {
  root: "dn-card",
  items: [
    doctor(true),
    <Card as="section" padding="none" aria-labelledby="cd-practice">
      <CardHeader
        title="Clinique Dentaire du Lac"
        titleId="cd-practice"
        badge={<Badge tone="success">Active</Badge>}
        actions={
          <Button type="button" variant="secondary" size="sm" icon={<Icon name="edit" size="sm" />}>
            Edit
          </Button>
        }
      />
      <CardBody>
        <CardRow term="Address">12 Avenue Habib Bourguiba, 1000 Tunis, Tunisia</CardRow>
        <CardRow term="Phone">+216 71 234 567</CardRow>
        <CardRow term="Time zone">Africa/Tunis</CardRow>
      </CardBody>
      <CardFooter>
        <ButtonLink href="#" variant="quiet">Public profile</ButtonLink>
        <ButtonLink href="#" variant="secondary" icon="clock">Working hours</ButtonLink>
      </CardFooter>
    </Card>,
    // The patient's appointment card. The date tile is P81b/c's DateTile (see the exception).
    <Card as="article" round>
      <div>
        <div className="dn-date-tile" aria-hidden="true">
          <span className="dn-date-tile__weekday">Tue</span>
          <span className="dn-date-tile__day">15</span>
          <span className="dn-date-tile__month">Dec</span>
        </div>
        <div>
          <div>
            <div>
              <h3>Dr. Amira Ben Salah</h3>
              <p>Clinique Dentaire du Lac, Tunis</p>
            </div>
            <AppointmentStatusBadge status="BOOKED" />
          </div>
          <dl>
            <div>
              <dt>Time</dt>
              <dd>Tue 15 Dec 2026, 09:00</dd>
            </div>
            <div>
              <dt>Reason</dt>
              <dd>Check-up and cleaning (30 minutes)</dd>
            </div>
            <div>
              <dt>Price</dt>
              <dd>
                <span>
                  <strong>40 DT</strong>
                  <PaymentStatusBadge status="PENDING" label="To pay at the practice" />
                </span>
              </dd>
            </div>
            <div>
              <dt>Your note</dt>
              <dd>First visit, I have a sensitive tooth.</dd>
            </div>
          </dl>
        </div>
      </div>
      <div>
        <p>You can cancel it online until Mon 14 Dec 2026, 09:00.</p>
        <Button type="button" variant="destructive-outline" size="sm">
          Cancel appointment
        </Button>
      </div>
    </Card>,
    // Padding and hover
    <Card>
      <p>Default padding: 24px.</p>
    </Card>,
    <Card padding="roomy">
      <p>Roomy padding: 28px.</p>
    </Card>,
    <Card padding="none">
      <p>No padding: the content sets its own.</p>
    </Card>,
    <Card hover>
      <p>Hover form, resting.</p>
    </Card>,
    <Card hover className="is-hover">
      <p>Hover form, hovered: level 2 shadow.</p>
    </Card>,
    // Dark theme
    doctor(false),
    <Card as="section" padding="none" aria-labelledby="cd-practice-d">
      <CardHeader
        title="Clinique Dentaire du Lac"
        titleId="cd-practice-d"
        badge={<Badge tone="success">Active</Badge>}
      />
      <CardBody>
        <CardRow term="Phone">+216 71 234 567</CardRow>
      </CardBody>
      <CardFooter>
        <ButtonLink href="#" variant="secondary" icon="clock">Working hours</ButtonLink>
      </CardFooter>
    </Card>,
  ],
  exceptions: [
    {
      index: 2,
      reason: "the date tile is written by hand until DateTile (P81b/c) exists: replace it with <DateTile>",
      allow: [],
    },
  ],
};
