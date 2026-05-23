import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { COUNTRIES, Country, getCountry } from "@/lib/countries";
import {
  applyDigitMask,
  onlyDigits,
  maskCapacity,
  MASK_CPF,
  MASK_CNPJ,
  MASK_CEP,
  MASK_BIRTH,
  parseCurrencyInput,
  formatCurrency,
} from "@/lib/masks";

const baseInput =
  "text-2xl h-14 border-0 border-b-2 border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary bg-transparent";

// ============= PHONE WITH FLAG =============
interface PhoneFieldProps {
  value: string;
  defaultCountry?: string;
  onChange: (val: string) => void;
  onSubmit: () => void;
  autoFocus?: boolean;
}

export const PhoneField = ({ value, defaultCountry, onChange, onSubmit, autoFocus }: PhoneFieldProps) => {
  // value armazenado: "+55 (11) 99999-9999" ou "" — mantemos a string já formatada
  const initialCountry = useMemo(() => {
    if (value?.startsWith("+")) {
      const m = COUNTRIES.find((c) => value.startsWith(c.dial));
      if (m) return m;
    }
    return getCountry(defaultCountry);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [country, setCountry] = useState<Country>(initialCountry);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);

  const stripDial = (raw: string) => {
    if (!raw) return "";
    // remove qualquer dial code conhecido do início
    const cleaned = raw.replace(/^\+\d+\s?/, "");
    return cleaned;
  };

  const nationalDigits = onlyDigits(stripDial(value));
  const formatted = applyDigitMask(nationalDigits, country.mask);

  const updateWith = (newCountry: Country, digits: string) => {
    const formattedNew = applyDigitMask(digits, newCountry.mask);
    onChange(formattedNew ? `${newCountry.dial} ${formattedNew}` : "");
  };

  const onInput = (raw: string) => {
    const digits = onlyDigits(raw).slice(0, maskCapacity(country.mask));
    updateWith(country, digits);
  };

  const changeCountry = (c: Country) => {
    setCountry(c);
    setOpen(false);
    setSearch("");
    updateWith(c, nationalDigits.slice(0, maskCapacity(c.mask)));
  };

  const filtered = COUNTRIES.filter((c) =>
    `${c.name} ${c.dial}`.toLowerCase().includes(search.toLowerCase())
  );

  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  return (
    <div className="flex items-end gap-2 border-b-2 border-border focus-within:border-primary transition-colors">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex items-center gap-1.5 pb-3 pr-2 text-2xl hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
            aria-label={`Mudar país (atual: ${country.name})`}
          >
            <span aria-hidden="true">{country.flag}</span>
            <span className="text-base font-medium opacity-70">{country.dial}</span>
            <ChevronDown className="h-3.5 w-3.5 opacity-50" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="p-0 w-72" align="start">
          <div className="p-2 border-b border-border">
            <div className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-muted">
              <Search className="h-3.5 w-3.5 opacity-60" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar país"
                className="bg-transparent text-sm outline-none flex-1"
                autoFocus
              />
            </div>
          </div>
          <div className="max-h-64 overflow-y-auto">
            {filtered.map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => changeCountry(c)}
                className={cn(
                  "w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-muted text-left",
                  c.code === country.code && "bg-muted/60 font-medium"
                )}
              >
                <span className="text-base">{c.flag}</span>
                <span className="flex-1 truncate">{c.name}</span>
                <span className="text-xs opacity-60">{c.dial}</span>
              </button>
            ))}
            {!filtered.length && (
              <p className="text-xs text-center opacity-60 py-6">Nenhum país encontrado</p>
            )}
          </div>
        </PopoverContent>
      </Popover>

      <input
        ref={inputRef}
        type="tel"
        inputMode="tel"
        value={formatted}
        onChange={(e) => onInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onSubmit();
          }
        }}
        placeholder={country.mask.replace(/#/g, "0")}
        className="flex-1 bg-transparent text-2xl h-14 outline-none placeholder:opacity-40"
        aria-label="Número de telefone"
      />
    </div>
  );
};

// ============= GENERIC MASKED TEXT =============
interface MaskedFieldProps {
  value: string;
  mask: string;
  placeholder?: string;
  inputMode?: "numeric" | "text";
  onChange: (val: string) => void;
  onSubmit: () => void;
}

export const MaskedField = forwardRef<HTMLInputElement, MaskedFieldProps>(
  ({ value, mask, placeholder, inputMode = "numeric", onChange, onSubmit }, ref) => {
    const formatted = applyDigitMask(value || "", mask);
    return (
      <input
        ref={ref}
        type="text"
        inputMode={inputMode}
        value={formatted}
        onChange={(e) => {
          const digits = onlyDigits(e.target.value).slice(0, maskCapacity(mask));
          onChange(applyDigitMask(digits, mask));
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onSubmit();
          }
        }}
        placeholder={placeholder || mask.replace(/#/g, "0")}
        className={baseInput + " w-full"}
      />
    );
  }
);
MaskedField.displayName = "MaskedField";

export const CPFField = (p: Omit<MaskedFieldProps, "mask">) => <MaskedField {...p} mask={MASK_CPF} />;
export const CNPJField = (p: Omit<MaskedFieldProps, "mask">) => <MaskedField {...p} mask={MASK_CNPJ} />;
export const CEPField = (p: Omit<MaskedFieldProps, "mask">) => <MaskedField {...p} mask={MASK_CEP} />;
export const BirthDateField = (p: Omit<MaskedFieldProps, "mask">) => (
  <MaskedField {...p} mask={MASK_BIRTH} />
);

// ============= CURRENCY =============
interface CurrencyFieldProps {
  value: string; // string formatada (ex: "R$ 1.234,56")
  currency?: string;
  onChange: (formatted: string) => void;
  onSubmit: () => void;
}

export const CurrencyField = ({ value, currency = "BRL", onChange, onSubmit }: CurrencyFieldProps) => {
  // value armazenado já formatado — re-deriva centavos a partir dele
  const cents = parseCurrencyInput(value);
  const display = formatCurrency(cents, currency);

  return (
    <input
      type="text"
      inputMode="numeric"
      value={cents > 0 ? display : ""}
      onChange={(e) => {
        const newCents = parseCurrencyInput(e.target.value);
        onChange(newCents > 0 ? formatCurrency(newCents, currency) : "");
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          onSubmit();
        }
      }}
      placeholder={formatCurrency(0, currency)}
      className={baseInput + " w-full"}
      aria-label="Valor monetário"
    />
  );
};
