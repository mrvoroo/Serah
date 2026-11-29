// رحلة التعلّم مخفية على الموقع الحي لحد ما المالك يجربها ويوافق (شغالة في التطوير المحلي بس).
// للتشغيل على الموقع: NEXT_PUBLIC_TOUR=1 في بناء GitHub Pages
export const TOUR_ENABLED = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_TOUR === "1";
