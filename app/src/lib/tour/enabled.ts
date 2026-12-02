// رحلة التعلّم متوقفة خالص (حتى في التطوير المحلي) بطلب المالك لحد ما نعيد شغلها مع التحديث الجديد.
// لتشغيلها تاني: NEXT_PUBLIC_TOUR=1 (في بناء GitHub Pages أو قبل npx next dev)
export const TOUR_ENABLED = process.env.NEXT_PUBLIC_TOUR === "1";

// الاختبارات الآلية للرحلة نفسها (navigator.webdriver + serah_tour_e2e) بتشغّلها عشان كودها يفضل متختبر.
// على أجهزة الناس webdriver دايمًا false، فالرحلة مقفولة.
export function tourAllowed() {
  if (typeof navigator !== "undefined" && navigator.webdriver) {
    try { return localStorage.getItem("serah_tour_e2e") === "1"; } catch { return false; }
  }
  return TOUR_ENABLED;
}
