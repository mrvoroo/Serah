// رحلة التعلّم مخفية على الموقع الحي لحد ما المالك يجربها ويوافق (شغالة في التطوير المحلي بس).
// للتشغيل على الموقع: NEXT_PUBLIC_TOUR=1 في بناء GitHub Pages
export const TOUR_ENABLED = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_TOUR === "1";

// الاختبارات الآلية (navigator.webdriver): الرحلة مقفولة إلا لو الاختبار طلبها (serah_tour_e2e)،
// عشان نافذة ترحيبها ما تغطيش صفحات الاختبارات القديمة. على أجهزة الناس webdriver دايمًا false فمفيش أي تأثير.
export function tourAllowed() {
  if (!TOUR_ENABLED) return false;
  if (typeof navigator === "undefined" || !navigator.webdriver) return true;
  try { return localStorage.getItem("serah_tour_e2e") === "1"; } catch { return false; }
}
