# DashboardShell

The DashboardShell is the page frame of the dashboard: the sidebar or rail, the top bar, and the main area that starts with a page header.

## When to use

- Around every dashboard page. Pages fill the `main` slot; the shell stays in place while a page loads.

## Structure

```
<div class="dn-dashboard-shell">
  <aside class="dn-sidebar">...</aside>             (or dn-sidebar--rail)
  <div class="dn-dashboard-shell__body">
    <header class="dn-top-bar">...</header>
    <main class="dn-dashboard-shell__main">
      <header class="dn-page-header">...</header>
      ...page content...
    </main>
  </div>
</div>
```

A wrapping flex row: the sidebar is 264 (rail 76), the body takes the rest (`flex: 1 1 480px`) and drops under the sidebar when the width runs out. No fixed or sticky position and no viewport units.

## Main area

Padding 32px 40px 48px, content at most 1280 (`dashboard-content-max`) and centred, 28px between blocks; the PageHeader comes first. Blocks are cards and table cards.

## States

| State                | How                                                                                                                                                                                                                                             |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Expanded / collapsed | `dn-sidebar` or `dn-sidebar--rail`                                                                                                                                                                                                              |
| Loading              | Put a `dn-loader` as the only child of `main`: it fills the content area and the sidebar and top bar stay                                                                                                                                       |
| Phone                | `dn-dashboard-shell--phone` (or under 600px): the top bar is the phone form, main padding 20px 16px with 20px gaps, the PageHeader its phone form; the sidebar becomes the drawer, a `dn-sidebar-drawer` placed inside the shell with `is-open` |

## Accessibility

One `<main>`; the sidebar is `<aside aria-label="Clinic menu">`; the loader is `role="status"`; the drawer closes on Escape and route change.

## Classes

`dn-dashboard-shell`, `dn-dashboard-shell__body`, `dn-dashboard-shell__main`, `dn-dashboard-shell--phone`. Slots use Sidebar, TopBar, PageHeader, Loader.

## Tokens

`bg`, `text`, `dashboard-content-max`, `space-16`, `space-20`, `space-28`, `space-32`, `space-40`, `space-48`.
