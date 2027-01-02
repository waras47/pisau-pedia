import features from "./features.json";

/**
 * Halaman layanan asah (/pages/sharpening-repairs). Ubah `sharpeningService`
 * di features.json menjadi `true` untuk mengaktifkannya lagi: halaman, tautan
 * menu, footer, FAQ, akun, dan sitemap ikut kembali. Alat asah (batu asah
 * dll.) tidak terpengaruh. next.config.mjs membaca berkas yang sama.
 */
export const SHARPENING_SERVICE_ENABLED = features.sharpeningService;
