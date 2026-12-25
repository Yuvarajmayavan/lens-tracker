# Lens tracking

A demo app for an eye lens (IOL) sales office. It follows every lens from order to delivery and return, and always shows which person is responsible for it now.

Open it: https://yuvarajmayavan.github.io/lens-tracker/

All orders, hospitals and names in this code are samples. Real staff names are typed on the phone and stay only there. Orders and photos are saved only on that phone, so this version is for trying the steps, not for real stock. Do not enter patient details. The PIN keeps people in their own screen; it is not real security.

## Who does what

- **Sales** places the order (commercial, sample or consignment), confirms bus and courier deliveries, and answers whether a standby lens was used.
- **Office** confirms, holds or rejects it, scans every box, adds the bill number and chooses who packs and who delivers.
- **Delivery** scans every box again before packing. A box from another order is stopped. Then hand, bus or courier, with a photo.

Sample orders need an SRH number. The first PIN for everyone is 1234.

## Files

| File | What it has |
| --- | --- |
| `js/core.js` | Lists (hospitals, models, reasons, day limits), saved data and all rules for an order. No screen code. |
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
