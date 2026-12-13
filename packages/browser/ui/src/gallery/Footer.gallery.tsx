import type { Gallery } from "./types";
import Footer, { footerColumns, FooterLink } from "../components/Footer";

/** The previews link nowhere: their links point at "#". */
const LINK = "#";

const columns = footerColumns({
  findDentist: LINK,
  myAppointments: LINK,
  signUpDentist: LINK,
  dashboard: LINK,
  aboutUs: LINK,
  signIn: LINK,
});

export const gallery: Gallery = {
  root: ["dn-footer", "dn-footer__link"],
  items: [
    <Footer columns={columns} homeHref={LINK} bottom="© 2026 Dentini" />,
    <Footer columns={columns} homeHref={LINK} bottom="© 2026 Dentini" phone />,
    <FooterLink href={LINK}>Find a dentist</FooterLink>,
    <FooterLink href={LINK} className="is-hover">
      Find a dentist
    </FooterLink>,
    <FooterLink href={LINK} className="is-focus">
      Find a dentist
    </FooterLink>,
    <FooterLink href={LINK} current>
      About us
    </FooterLink>,
    // Dark theme.
    <Footer columns={columns} homeHref={LINK} bottom="© 2026 Dentini" />,
  ],
};
