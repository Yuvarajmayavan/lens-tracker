/* Reads label codes away from the main thread, so the camera screen never freezes. */
importScripts('../barcode-ponyfill.js');
const ready = (async () => {
  const wasmBinary = await (await fetch('../zxing_reader.wasm')).arrayBuffer();
  BarcodeDetectionAPI.setZXingModuleOverrides({ wasmBinary });
  const d = new BarcodeDetectionAPI.BarcodeDetector({ formats: ['data_matrix', 'qr_code', 'code_128'] });
  await d.detect(new ImageData(8, 8));              // starts the reader now, so the first scan is fast
  return d;
})();
ready.then(() => postMessage({ ready: true }), (e) => postMessage({ failed: String(e) }));
onmessage = async ({ data: { id, bmp } }) => {
  try {
    const codes = await (await ready).detect(bmp); bmp.close();
    postMessage({ id, codes: codes.map((c) => ({ rawValue: c.rawValue, format: c.format })) });
  } catch (e) { postMessage({ id, failed: String(e) }); }
};
