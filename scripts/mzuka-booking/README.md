# Booking invites (Google Apps Script)

Paste `invites.gs` into the Google Apps Script project attached to the booking spreadsheet (either as a new `invites.gs` file alongside `Code.gs` or at the bottom of `Code.gs`).

## 1. Create the Invites sheet tab

Add a tab named `Invites` with these column headers in row 1:

`code` | `name` | `company` | `email` | `phone` | `size` | `role` | `campaign` | `created` | `expires` | `used_at`

- `size` must match one of the `SIZES` labels in `Mzuka/js/booking.js` (`below KES 500,000`, `KES 500,000 – 1,000,000`, `above KES 1,000,000`).
- `role` must match one of the `ROLES` labels in `Mzuka/js/booking.js` (`owner / founder`, `managing director / CEO`, `head of marketing`, `head of sales`, `marketing or sales team`, `other`).

## 2. Add the sheet menu item

In `Code.gs`, add `makeInvite` to `onOpen()` so Joel can generate links from a selected row:

```js
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Invites')
    .addItem('Create invite link', 'makeInvite')
    .addToUi();
}
```

## 3. Update `doGet(e)`

Call the script's existing rate limit check **first**, so `?invite=` lookups count toward the same rate limit as calendar loads. Then return `inviteLookup_(e.parameter.invite)` when `e.parameter.invite` is present:

```js
function doGet(e) {
  if (isRateLimited_()) {
    return jsonOut_({ ok: false, error: 'limit' });
  }
  if (e && e.parameter && e.parameter.invite) {
    return jsonOut_(inviteLookup_(e.parameter.invite));
  }
  // existing busy-slots lookup...
}
```

## 4. Update `doPost(e)`

Inside `doPost(e)` (while holding the script lock, before checking required `email` / `phone` fields and creating the calendar event), resolve `body.invite`:

```js
if (body.invite) {
  resolveInviteForBooking_(body);
}
```

When `email` or `phone` was left masked on the page, `booking.js` submits it as `""` and `resolveInviteForBooking_(body)` fills the stored address/number from `Invites` and records `used_at`.

If `body.utm` or `body.brief` is present, save or log them alongside the booking lead row as needed.
