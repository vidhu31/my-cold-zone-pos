import { AlertCircle, CheckCircle2 } from "lucide-react";

interface StatusBannerProps {
  type: "success" | "error";
  message: string;
}

export function StatusBanner({ type, message }: StatusBannerProps) {
  if (!message) return null;
  const isError = type === "error";

  return (
    <div
      role="alert"
      className={
        isError
          ? "flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          : "flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
      }
    >
      {isError ? (
        <AlertCircle className="h-4 w-4 shrink-0" />
      ) : (
        <CheckCircle2 className="h-4 w-4 shrink-0" />
      )}
      <span>{message}</span>
    </div>
  );
}
