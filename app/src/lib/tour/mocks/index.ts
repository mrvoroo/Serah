"use client";
// تسجيل كل محاكاة مراحل التجربة (يُستورد مرة واحدة من providers قبل أي طلب)
import "./teacher-students";
import "./teacher-work";
import "./admin";
import "./parent";
import "./kid";
import { endSandbox, recoverSandbox, registerMocks, startSandbox } from "@/lib/tour/sandbox";
import { api, session } from "@/lib/api";
import { TOUR_ENABLED } from "@/lib/tour/enabled";

// تاب اتقفل وسط تجربة: نرجّع البيانات الحقيقية قبل أي طلب
recoverSandbox();
// الرحلة مقفولة (الموقع الحي): أي حد كان في نص تجربة يرجع لبياناته الحقيقية
if (!TOUR_ENABLED) endSandbox();

// للاختبارات فقط (خادم التطوير)
if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
  Object.assign(window, { __sandbox: { startSandbox, endSandbox, registerMocks }, __tourApi: api, __tourSession: session });
}
