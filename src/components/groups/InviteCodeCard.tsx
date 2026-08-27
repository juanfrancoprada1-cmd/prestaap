import { useState } from "react";
import { Check, Copy, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function InviteCodeCard({
  code,
  canRegenerate,
  onRegenerate,
}: {
  code: string;
  canRegenerate?: boolean;
  onRegenerate?: () => Promise<void> | void;
}) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("No se pudo copiar el código");
    }
  };

  return (
    <div className="rounded-xl border border-primary/30 bg-primary/5 p-5">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">Código de invitación</div>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <span className="font-mono text-2xl sm:text-3xl font-bold tracking-widest text-primary select-all">{code}</span>
        <Button variant="outline" size="sm" onClick={copy} className="gap-1.5">
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "¡Copiado!" : "Copiar código"}
        </Button>
        {canRegenerate && onRegenerate && (
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onRegenerate();
              } finally {
                setBusy(false);
              }
            }}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} /> Regenerar código
          </Button>
        )}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Comparte este código para que otros prestamistas se unan al grupo. Al regenerarlo, el anterior deja de funcionar.
      </p>
    </div>
  );
}
