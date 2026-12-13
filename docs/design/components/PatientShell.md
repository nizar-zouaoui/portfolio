# PatientShell

The PatientShell is the page frame of the patient site: navbar, optional notice bar, the page, footer.

## When to use

- Around every patient page, signed in or out. Pages only fill the `main` slot.

## Structure

```
<div class="dn-patient-shell">
  <header class="dn-navbar">...</header>
  <div class="dn-notice dn-notice--warning dn-notice--bar">...</div>   (optional)
  <main class="dn-patient-shell__main">
    <div class="dn-patient-shell__page">...page content...</div>
  </main>
  <footer class="dn-footer">...</footer>
</div>
```

The shell is a column; `main` takes the free height so the footer sits at the bottom. It uses no fixed or sticky position and no viewport units.

## Page widths

| Class                             | Content width                          | Use                                                |
| --------------------------------- | -------------------------------------- | -------------------------------------------------- |
| `dn-patient-shell__page`          | up to `content-max` (1200), 32px sides | Landing, search, lists                             |
| `dn-patient-shell__page--form`    | `content-form` (576), centred          | Single-column forms, sign-in, booking confirmation |
| `dn-patient-shell__page--reading` | `content-reading` (768), centred       | About us, a bio                                    |

Page padding is 40px above and below, 32px at the sides; on a phone 32px and 20px. Add `dn-patient-shell--phone` to force the phone form.

## Notice bar

Only for a signed-in account with an unconfirmed email: title "Please confirm your email address.", the sentence about the link, and "Send the link again". Hidden on the confirm-email page.

## Phone

The navbar becomes the 64px phone bar; its menu sheet covers the page. The footer uses its phone form.

## Accessibility

One `<main>` per page; the navbar and footer are landmarks; the h1 belongs to the page.

## Classes

`dn-patient-shell`, `dn-patient-shell__main`, `dn-patient-shell__page`, `--form`, `--reading`, `dn-patient-shell--phone`. Slots use NavBar, Notice (bar) and Footer.

## Tokens

`bg`, `text`, `content-max`, `content-form`, `content-reading`, `space-20`, `space-32`, `space-40`.
