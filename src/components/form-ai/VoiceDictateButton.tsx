import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: any) => void) | null;
  onerror: ((e: any) => void) | null;
  onend: (() => void) | null;
};

function getRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

interface VoiceDictateButtonProps {
  /** Called with new transcribed text to append. */
  onTranscript: (chunk: string) => void;
  disabled?: boolean;
  className?: string;
  size?: "sm" | "icon";
}

export function VoiceDictateButton({
  onTranscript,
  disabled,
  className,
  size = "icon",
}: VoiceDictateButtonProps) {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalBufferRef = useRef<string>("");

  useEffect(() => {
    setSupported(!!getRecognitionCtor());
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {}
    };
  }, []);

  const stop = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {}
    setListening(false);
  }, []);

  const start = useCallback(async () => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      toast.error("Ditado por voz não suportado neste navegador. Tente Chrome, Edge ou Safari.");
      return;
    }

    try {
      // Trigger native mic permission prompt if needed
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch (err: any) {
      if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
        toast.error("Permissão de microfone negada. Habilite nas configurações do navegador.");
      } else {
        toast.error("Não foi possível acessar o microfone.");
      }
      return;
    }

    const rec = new Ctor();
    rec.lang = "pt-BR";
    rec.continuous = true;
    rec.interimResults = true;
    finalBufferRef.current = "";

    rec.onresult = (e: any) => {
      let finalChunk = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i];
        if (result.isFinal) {
          finalChunk += result[0].transcript;
        }
      }
      if (finalChunk) {
        const trimmed = finalChunk.trim();
        if (trimmed) {
          onTranscript(trimmed + " ");
        }
      }
    };

    rec.onerror = (e: any) => {
      if (e?.error === "not-allowed" || e?.error === "service-not-allowed") {
        toast.error("Permissão de microfone negada.");
      } else if (e?.error === "no-speech") {
        // silent, will end naturally
      } else if (e?.error && e.error !== "aborted") {
        toast.error("Erro no ditado: " + e.error);
      }
      setListening(false);
    };

    rec.onend = () => {
      setListening(false);
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }, [onTranscript]);

  if (!supported) return null;

  const label = listening ? "Ouvindo… clique para parar" : "Ditar por voz";

  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            size={size}
            variant={listening ? "default" : "ghost"}
            onClick={listening ? stop : start}
            disabled={disabled}
            aria-label={label}
            aria-pressed={listening}
            className={cn(
              "shrink-0 transition-colors",
              listening && "bg-destructive hover:bg-destructive/90 text-destructive-foreground animate-pulse",
              className,
            )}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
