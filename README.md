# Lens tracking

A demo app for an eye lens (IOL) sales office. It follows every lens from order to delivery and return, and always shows which person is responsible for it now.

Open it: https://yuvarajmayavan.github.io/lens-tracker/

All orders, hospitals and names in this code are samples. Real staff names are typed on the phone and stay only there. Orders and photos are saved only on that phone, so this version is for trying the steps, not for real stock. Do not enter patient details. The PIN keeps people in their own screen; it is not real security.

## Who does what

- **Sales** places the order (commercial, sample or consignment), confirms bus and courier deliveries, and answers whether a standby lens was used.
- **Office** confirms, holds or rejects it, scans the front code of every box, adds the bill number and chooses who packs and who delivers. A box with a wrong lens name, power or cylinder is stopped.
- **Delivery** scans every box again before packing. A box from another order is stopped. Then hand, bus or courier, with a photo.

Sample orders need an SRH number. Toric lenses need a cylinder. The first PIN for everyone is 1234.

## How the app knows the lens name

The square code on the **front** of a box has a product number, the expiry, the LOT and the serial number. It has no lens name. So the app keeps a **Lens list**: product number, lens name, power, cylinder. The office pastes it from Excel (tap your name, then Lens list). When a product number is not in the list, the app asks once: "Which lens is this?"

The code on the **back** has only serial, power, LOT and expiry. If the front code cannot be read, the office checks the name by eye, and the timeline says so. After the office step only the serial number is compared, so both codes work.

The sample boxes use made-up product numbers that start with 0952, which are kept free for examples.

## Files

| File | What it has |
| --- | --- |
| `js/core.js` | Lists (hospitals, reasons, day limits), saved data and all rules for an order. No screen code. |
| `js/lenslist.js` | Lens names, cylinder steps, and which product number is which lens |
| `js/views.js` | Login, My tasks, Orders and Open lenses |
| `js/sheets.js` | Order details, all forms and the scan steps |
| `js/scan.js`, `js/scan-worker.js` | Camera, photo and typed serial numbers |
| `js/photos.js` | Photo storage and the full-screen photo |
| `js/ui.js` | Shared parts: icons, form fields, messages, sheets, motion |
| `js/app.js` | Start, taps, back button, updates |
| `parser.js` | Reads the lens label (serial, power, expiry, lot) |
| `app.css` | The design. Light and dark colours are at the top. |

There is no build step. To try it on a computer: `python3 -m http.server`, then open http://localhost:8000.

## Before every push

Run `./release.sh`. It checks the file list and writes a new version number, so phones that have the app installed update themselves.

## Other people's work in this repository

- Hanken Grotesk font, SIL Open Font License (`fonts/LICENSE.txt`)
- barcode-detector and zxing-wasm for reading codes, MIT License. They contain ZXing-C++, Apache License 2.0
