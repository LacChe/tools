# Network layer

How a page reads from and saves to Supabase. Read this before adding a screen or a kind of save to any tool.

A page never calls Supabase for everyday data directly. It goes through `shared/data.js`, which gives it two things:

- **Reads show the copy saved on this device first, then the server's answer.** The server is always asked and always wins. A copy is safe to lose.
- **Saves go on a queue.** The screen changes at once, the change is kept on the device, and it is sent in order. A change that cannot be sent yet is kept and retried; one the server refuses goes to a "not saved" list.

There is no sync engine, no expiry time and no merge rule. Two small shared files, `shared/cache.js` and `shared/outbox.js`, do all of it, and both are plain modules that Node can test.

## Reads

A screen asks for its data with a name that starts with the app id. The saved copy draws first; the server's answer redraws only if it differs.

If the server has not answered after 3 seconds, the faint top line shows until it does.

```mermaid
flowchart LR
  open([Screen opens]) --> copy{Copy on this device?}
  copy -- yes --> draw1[Draw the copy]
  copy -- no --> wait[Show loading]
  draw1 --> fetch[Ask the server]
  wait --> fetch
  fetch -- answered --> same{Differs from the copy?}
  same -- yes --> redraw[Redraw and replace the copy]
  same -- no --> done([Done])
  fetch -- failed --> keep[Keep the copy, show the faint top line]
```

Copies are stored under `hub.cache.v2.<user id>.<name>`. Full or blocked storage is ignored and the page loads from the server. A save updates or drops the affected copy, and an older answer still in flight never overwrites it. Sign-out removes every copy.

## Saves

A change shows at once, is kept on the device, then is sent in order.

```mermaid
flowchart TD
  tap([Tap save]) --> show[Screen shows the change at once]
  show --> queue[Change added to the queue, kept on the device]
  queue --> send[Send the oldest change]
  send --> ok{Server answer}
  ok -- success --> remove[Remove it, send the next]
  ok -- "no network, 401, 429, 5xx" --> keep[Keep it, stop, retry on load, reconnect or return to the page]
  ok -- "any other 4xx" --> failed[Move it and changes that depend on it to the not-saved list]
  failed --> choice[Person retries or discards]
```

A browser lock stops two tabs sending at once. Sign-out warns if changes are unsent. Because a change can be sent more than once (a reply can be lost), every kind of save must be safe to repeat; see the recipe below.

Known limits, accepted on purpose: a change made offline and sent hours later wins over a newer edit made meanwhile on another device (the last change to arrive wins, as it did before; `guarded` changes, below, are the exception), and unsent changes are lost if the browser clears the site's storage before they are sent. Edits send only the fields that changed, which keeps the first case small.

## Works offline by default

Every new app and screen uses the two recipes below, so it opens and saves with no connection. An exception needs the owner's agreement and a line under "What still waits for the server". New files need no setup: the precache list picks them up.

## Recipe: a screen that reads

```js
const { cache, hasAccess, save, live } = openData(await requireAuth());

// Shown from the device copy first, then from the server. show() runs again only if the answer differs.
await cache.cached("myapp.goals", () => store.goals(), show);
```

1. Start the page with `openData(await requireAuth())` and check access with `hasAccess("<app id>")`, which answers from the device when it can.
2. Wrap each read in `cache.cached(name, load, show)`. Names start with the app id, for example `nutrition.data.day.2026-12-15`.
3. If the screen also has unsent changes (it saves through the queue), use `live({ name, load, apply, draw })` instead. `apply(data, changes)` returns the data with the waiting changes made, and `draw(data)` shows it. Applying a change twice must change nothing.
4. Long history screens (Trends, Reports, Progress) are not cached: they read many rows, so a saved copy is not worth keeping.

## Recipe: a kind of save

A save is plain data passed to `save`, so any page can queue one:

```js
save({ app: "myapp", label: "shown in the not-saved list", op: "update", table: "myapp_items",
       values: { done: true }, match: { client_id }, needs: [client_id] });
```

| Field | Meaning |
| --- | --- |
| `op` | `insert`, `update`, `delete`, `upsert`, `rpc` (with `fn` and `args`), or `guarded` (below) |
| `makes` | The `client_id`s this change creates |
| `needs` | The `client_id`s it refers to. If their create is refused, this change fails with it |
| `label` | Words for the not-saved list |

To add a kind of save:

1. **Make it safe to send twice.** Choose the database pattern that fits:
    - A plain create (a task, a set, a food): give the table a `client_id uuid` column with a unique index. The queue inserts with `onConflict: client_id`, so a repeat is ignored.
    - Setting a value (an edit, a tick, a weight, a setting): already safe.
    - Adding to a total (expenses): write a database function that first inserts the change id into `hub_applied` and stops if it was already there.
    - Needing the server to work something out (the next position, replacing a list): write a function that takes the `client_id`s and ignores a repeat.
2. **Queue it** with `save({ ... })`.
3. **Show it.** Add the change to the screen's `apply` function so unsent changes appear on top of fetched data.

## Opening offline

After one online visit the hub and its tools open with no connection:

- `sw.js` keeps a copy of the app's files. A saved theme font (`.woff2`) is used at once. For everything else it tries the network first and falls back to the copy when the request fails or takes more than 3 seconds (the late answer is saved for next time). It never touches Supabase requests, so data still goes through the layer above.
- `sw-files.js` lists the files. The `precache.yml` workflow regenerates it after every change to `main`.
- A theme other than the default is left out of that list. Choosing it in the hub saves its files to their own cache, `theme-<id>`, so the first switch needs a connection (`docs/themes.md`).
- `requireAuth()` continues with the sign-in saved on the device when the server cannot be asked (`shared/session-rules.js`).

## When one device must never overwrite another

A `guarded` change is written only if the row is still as this device last saw it (`shared/guarded.js`). It carries `match`, `onConflict`, `base` (the row's `updated_at` as seen, or null for no row), `values` (the new row with its own `updated_at`, or null to delete) and `conflict` (words for the not-saved list). A change made against an older row is not written; it goes to the not-saved list. The table needs an `updated_at` column. Cycle uses this; its queue and device copy hold only encrypted rows, plus the date in the not-saved label.

## What still waits for the server

These call Supabase directly and show an error if it cannot be reached:

- Sign-in, sign-out and notification setup.
- Shared exercises and routines, because a duplicate name is refused and the person should see that straight away.
- Long history reads (Trends, Reports, Progress).

## Where the code lives

| File | Does | Must not |
| --- | --- | --- |
| `shared/cache.js` | The device copy: `cached`, `access`, `put`, `drop` | Touch the page or the database |
| `shared/outbox.js` | The queue, the not-saved list, `overlay` | Touch the page or the database |
| `shared/data.js` | Connects both to the user and Supabase; the only place a change becomes a request | Hold any app's rules |
| `shared/guarded.js` | The write that refuses to overwrite a newer row | Touch the page |
| `shared/failed-list.js` | The "not saved" button and list | Know about any app |
| `<tool>/store.js` | An app's reads and saves, where it has one | Touch the page |

`cache.js` and `outbox.js` take storage, sending and the lock as inputs so Node can test them (`tests/cache.test.mjs`, `tests/outbox.test.mjs`).

## The database side

The database changes a kind of save needs are SQL run once in the Supabase SQL editor. They are never committed as a script. `db/schema.sql` is generated by the `db-snapshot.yml` workflow and must not be edited by hand.

- Tables made for queued creates carry a `client_id uuid` column with a unique index.
- Saves that add to a total use `hub_applied` (one shared table of applied change ids).
- Functions that a page calls are named `<app>_<thing>_once` when they take a `client_id`, and are callable by signed-in users only (this is the default for new functions).
- Every table keeps row-level security and the `<app>_` name prefix from CONVENTIONS.md.

Run the SQL before releasing the code that needs it; the old app keeps working after it, because nothing is renamed or removed.

## The Android widget

The to-do widget has its own queue in Kotlin (`android/.../Api.kt`) and follows the same rules: a change is kept on 401, 429, 5xx and no network, and retried in the background; an add carries a `client_id` and is sent with `Prefer: resolution=ignore-duplicates`, so a lost reply never saves it twice. Kotlin does not share code with the web pages, so a change to these rules is made in both places.
