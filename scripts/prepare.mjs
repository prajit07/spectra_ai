import { copyFileSync as copy, cpSync, mkdirSync } from 'node:fs';
mkdirSync('public/ocr', { recursive: true });
for (const lang of ['eng', 'hin', 'tam', 'tel', 'mal']) {
  const file = lang + '.traineddata.gz';
  copy(
    'node_modules/@tesseract.js-data/' + lang + '/4.0.0_best_int/' + file,
    'public/ocr/' + file,
  );
}
for (const mode of ['', '-simd']) {
  const file = 'tesseract-core' + mode + '-lstm.wasm.js';
  copy('node_modules/tesseract.js-core/' + file, 'public/ocr/' + file);
}
copy(
  'node_modules/tesseract.js/dist/worker.min.js',
  'public/ocr/worker.min.js',
);
cpSync('frontend', 'public/reports', { recursive: true });
