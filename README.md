# Lens tracking

An app for an eye lens (IOL) sales office. It follows every lens from order to delivery, bill and return, and always shows which person is responsible for it now.

Open it: https://yuvarajmayavan.github.io/lens-tracker/

The page opens as a **demo** with sample orders. Everything in the demo stays on that phone. The first PIN for everyone is 1234.

The same app becomes the **office app** when a staff member opens the private link of his office. Then all phones share the same orders through one private Google Sheet. The link, the staff names, the customers and the orders are only in that Sheet and on the staff phones. They are never in this repository. Do not enter patient details.

## Who does what

- **Sales** places the order: commercial, sample or consignment, lenses and OVDs, default or custom price. He confirms bus and courier deliveries, and answers whether a standby or consignment lens was used.
- **Office** confirms, holds or rejects it, scans the front code of every box, adds the bill number and chooses who packs and who delivers. A box with a wrong model, power or cylinder is stopped.
- **Delivery** scans every box again before packing. A box from another order is stopped. Then hand, bus or courier, with a photo.

Sample orders need an SRH number. The dashboard shows all orders, and a tap shows the full history of one order.

## Consignment, 15 days

A consignment leaves with a challan. For every lens the hospital says used or not used. The office bills each used lens, as commercial or as sample. Each unused lens is collected or sent back, and the office scans it. All of this must be finished 15 days after the dispatch. The app counts the days, and shows what is late.

## How the app knows the lens

The square code on the **front** of a box has a product number, the expiry, the LOT and the serial number. It has no lens name. So the app keeps a **Lens list**: product number, model number, power, cylinder. The office can paste it from Excel (tap your name, then Lens list). When a product number is not in the list, the app asks once: "Which lens is this?"

The code on the **back** has only serial, power, LOT and expiry. If the front code cannot be read, the office checks the box by eye, and the history says so. After the office step only the serial number is compared, so both codes work. OVDs have no serial number, so they are counted.

The sample boxes use made-up product numbers that start with 0952, which are kept free for examples.

## Files

| File | What it has |
| --- | --- |
| `js/core.js` | Lists (reasons, day limits), saved data and all rules for an order. No screen code. |
| `js/items.js` | All lenses and OVDs with model numbers, and which product number is which lens |
| `js/views.js` | Login, My tasks, Dashboard and Open lenses |
| `js/sheets.js` | The history of an order, all forms and the scan steps |
| `js/pick.js` | The list with a search box, for hospitals and items |
| `js/scan.js`, `js/scan-worker.js` | Camera, photo and typed serial numbers |
| `js/photos.js` | Photo storage and the full-screen photo |
| `js/sync.js` | The connection to the office Sheet. Works later when there is no internet. |
| `js/alerts.js` | Alerts for new work, also when the app is closed (office app only) |
| `js/ui.js` | Shared parts: icons, form fields, messages, sheets, motion |
| `js/app.js` | Start, taps, back button, updates |
| `server/Code.gs` | The Google Apps Script that belongs to the office Sheet |
| `parser.js` | Reads the lens label (serial, power, expiry, lot) |
| `app.css` | The design. Light and dark colours are at the top. |

There is no build step. To try it on a computer: `python3 -m http.server`, then open http://localhost:8000.

## Before every push

Run `./release.sh`. It checks the file list and writes a new version number, so phones that have the app installed update themselves.

## Alerts

In the office app a person can turn on alerts. The office script wakes only the phones of the person who has to do the next step: a new order wakes the office, a billed order wakes the packer, and so on. Every morning it also reminds about consignments with 5 days or less. The push service of the browser gets an empty message. The phone then asks the office script for the text.

## The office Sheet

1. Make a Google Sheet, then Extensions, Apps Script. Paste `server/Code.gs` and `server/appsscript.json`.
2. Deploy as a web app: execute as yourself, access for anyone. Every request still needs the office key and the PIN of a person.
3. Open the Sheet again. The tab **Start** has the staff link. Write the names in **Staff** and paste the customers in **Customers**.

After a change of `Code.gs`: Deploy, Manage deployments, Edit, New version. The link stays the same.

## Other people's work in this repository

- Hanken Grotesk font, SIL Open Font License (`fonts/LICENSE.txt`)
- barcode-detector and zxing-wasm for reading codes, MIT License. They contain ZXing-C++, Apache License 2.0
