# Screenshot tool

Photographs every screen and state of both apps (the patient site and the dashboard), in light and dark and at desktop (1280x800) and phone (390x844) width, so that "before" and "after" a UI change can be compared file by file. It changes no application code.

```bash
pnpm --filter @nizar-repo/e2e shots [folder]            # whole run: start, seed, photograph, stop
pnpm --filter @nizar-repo/e2e shots [folder] --keep     # leave the stack running, and reuse it next time
pnpm --filter @nizar-repo/e2e shots --stop              # stop a kept stack
pnpm --filter @nizar-repo/e2e shots [folder] --only "dashboard-calendar|client-home"
```

`folder` defaults to `C:/Users/Dreki/Dev/orchestrator/dental-clinic/ui/before`, outside the repository. Run it again with another folder (for example `.../ui/after`) to get the same file names.

Output, in the folder:

- `<app>-<screen>-<state>--<theme>-<width>.png`, one full-page picture each (a screen that is about a toast is the viewport only, taken at once).
- `index.json`: for each file its app, screen, state, theme and width.
- `_failed/`: a picture of the page where a screen threw.

The run prints a table (screens, pictures, failures) and fails when a screen threw. Screens that can never be photographed are listed in `UNREACHABLE` in `screens.ts` and printed.

## How it works

- The stack is the end-to-end suite's own (`src/global-setup.ts` and `src/global-teardown.ts`, wrapped by `setup.ts` and `teardown.ts`): the whole app on a disposable test database and test mail catcher, the same isolation guard. Same rules as the suite: Docker running, the app ports free, the installed Edge (`E2E_BROWSER_CHANNEL` overrides), nothing downloaded, no `.env` read.
- `seed.ts` fills it through the suite's API helpers: an administrator, an approved dentist with practice, public profile, hours, a closed day, acts, patients, appointments of every status and online bookings (one linked to a record, one cancelled, two waiting to be linked); a second, empty practice; a patient account; a pending and a rejected application; accounts with a long, unconfirmed address. Names and dates are fixed (dates relative to today), so two runs look alike. Passwords are generated at run time and are never written anywhere.
- `screens.ts` is the list of screens. `capture.shots.ts` signs each account in to its own browser context (the apps' own login endpoint), sets the theme through the apps' stored preference (`localStorage.theme`), and takes the pictures. A few throw-away accounts are made again for each theme and width because their screens change something (booking, profile, e-mail confirmation).
- `SHOTS_KEEP=1` and `SHOTS_STOP=1` (what `--keep` and `--stop` set) exist because a stack start leaves thousands of sockets in TIME_WAIT on Windows: start few times. `SHOTS_FAST=1` photographs light and desktop only; `SHOTS_ONLY` is a regular expression on `<app>-<screen>`.

Never run it next to `pnpm test:e2e`: both use the same ports and run state.
