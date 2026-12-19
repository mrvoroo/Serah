import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

// التحميل فشل: نقولها بصراحة بدل ما الصفحة تبان فاضية كأن الحاجة اتمسحت
export function LoadFailed({ text, busy, onRetry }: { text: string; busy: boolean; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-[24px] border bg-card p-6 text-center">
      <p className="font-bold">{text}</p>
      <p className="text-sm leading-7 text-muted-foreground">يمكن النت ضعيف. كل حاجة محفوظة زي ما هي.</p>
      <Button variant="secondary" size="lg2" onClick={onRetry} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <RefreshCw />} نجرّب تاني</Button>
    </div>
  );
}
