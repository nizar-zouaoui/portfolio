# DoctorCard

A dentist as the patient site shows one: a result card in "Find a dentist" that opens the dentist's page, and the header at the top of that page.

## When to use

- Result card: one per dentist in the search results of `/doctors`, in a `dn-doctor-list`, under the count line ("3 dentists found", "1 dentist found") and above the centred TablePager ("Previous page", "Page 1 of 2", "Next page").
- Profile header: the top of `/doctors/<slug>`, with the back link and the page's only `h1`. The page goes on with Cards: "About" (Card rows Specialities, Languages, then the bio), the practice (Address, Phone), and the booking card (RadioGroup + SlotPicker).
- Not for the booking hero of the landing page (BookingCard) or for a patient (Avatar row, PatientCard).

## Variants

| Variant        | Markup                                                 | Content                                                                                                                                                                                                     |
| -------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Result card    | `article.dn-card.dn-card--hover.dn-doctor`             | Avatar (`dn-avatar--2xl`, 52; `--xl` 48 on a phone), name link "Dr. Amira Ben Salah", specialities "General dentistry, Orthodontics", place with the map pin "Clinique Dentaire du Lac, Tunis", the chevron |
| Profile header | `header.dn-doctor.dn-doctor--profile`                  | "Back to the doctor search", the 72px initials disc, `h1` "Dr. Amira Ben Salah", specialities, facts (practice and town, phone)                                                                             |
| Phone          | automatic under 600px of window, or `dn-doctor--phone` | Disc 56, title 26/32, the back link 44px high                                                                                                                                                               |

## States

| State           | Live                              | Static class              | Look                                                                |
| --------------- | --------------------------------- | ------------------------- | ------------------------------------------------------------------- |
| Hover           | `:hover` on the card              | `is-hover` on the article | Level 2 shadow (Card), the name and the chevron turn `primary-text` |
| Focus           | `:focus-visible` on the name link | `is-focus` on the link    | The 2px ring with its 2px gap goes round the whole card             |
| Back link hover | `:hover`                          | `is-hover`                | `primary-hover`, underlined                                         |

There is no selected or disabled state: a dentist who is not listed is not in the results.

## Content

- Name with the title the dentist set: "Dr. Amira Ben Salah". Specialities joined by commas. Place: "{practice}, {city}".
- A long name or practice wraps; never truncate it ("Cabinet du Docteur Mohamed Amine Ben Abdelkader, Monastir").
- Back link: "Back to the doctor search" (the product's arrow is the chevron icon, not a typed arrow).
- A dentist without online booking keeps the header; the booking card is replaced by an info Notice "This dentist does not take online bookings on Dentini. Call the practice to make an appointment."

## Accessibility

- The result is an `<article>` labelled by its `h2`; the name `<a>` is the only link and stretches over the card with `::after`, so the whole card is the target and a screen reader hears one link with the dentist's name. Do not add a second link or button inside the card.
- The avatar, the initials disc, the pin and the chevron are decorative (`aria-hidden="true"`).
- The profile header holds the page's `h1`; the facts are a `<ul>`.

## Classes

| Class                                                                      | Purpose                                                    |
| -------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `dn-doctor`                                                                | Row: avatar, text, chevron (on a `dn-card dn-card--hover`) |
| `dn-doctor-list`                                                           | The `<ul>` of results, 16px apart                          |
| `dn-doctor__main`, `__name`, `__link`, `__specialities`, `__place`, `__go` | Result parts                                               |
| `dn-doctor--profile`, `__back`, `__initials`, `__title`, `__facts`         | Profile header parts                                       |
| `dn-doctor--phone`                                                         | Phone sizes at any width                                   |

## Tokens

`surface`, `border`, `text`, `text-muted`, `text-subtle`, `primary-soft`, `primary-text`, `primary-hover`, `focus`, `focus-width`, `focus-offset`, `radius-14`, `radius-full`, `line`, `icon-sm`, `target-min`, `space-2`, `space-4`, `space-6`, `space-8`, `space-10`, `space-16`, `space-24`, `weight-semibold`, `weight-bold`, `font-sans`. It builds on Card and Avatar.
