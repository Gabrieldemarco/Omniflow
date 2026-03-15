import { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { ChevronDown, Search } from "lucide-react";

export type Country = {
  code: string;
  name: string;
  dial: string;
  flag: string;
};

export const COUNTRIES: Country[] = [
  { code: "UY", name: "Uruguay", dial: "+598", flag: "🇺🇾" },
  { code: "AR", name: "Argentina", dial: "+54", flag: "🇦🇷" },
  { code: "BR", name: "Brasil", dial: "+55", flag: "🇧🇷" },
  { code: "CL", name: "Chile", dial: "+56", flag: "🇨🇱" },
  { code: "CO", name: "Colombia", dial: "+57", flag: "🇨🇴" },
  { code: "PE", name: "Perú", dial: "+51", flag: "🇵🇪" },
  { code: "MX", name: "México", dial: "+52", flag: "🇲🇽" },
  { code: "VE", name: "Venezuela", dial: "+58", flag: "🇻🇪" },
  { code: "EC", name: "Ecuador", dial: "+593", flag: "🇪🇨" },
  { code: "BO", name: "Bolivia", dial: "+591", flag: "🇧🇴" },
  { code: "PY", name: "Paraguay", dial: "+595", flag: "🇵🇾" },
  { code: "US", name: "Estados Unidos", dial: "+1", flag: "🇺🇸" },
  { code: "CA", name: "Canadá", dial: "+1", flag: "🇨🇦" },
  { code: "ES", name: "España", dial: "+34", flag: "🇪🇸" },
  { code: "GT", name: "Guatemala", dial: "+502", flag: "🇬🇹" },
  { code: "CR", name: "Costa Rica", dial: "+506", flag: "🇨🇷" },
  { code: "PA", name: "Panamá", dial: "+507", flag: "🇵🇦" },
  { code: "DO", name: "R. Dominicana", dial: "+1", flag: "🇩🇴" },
  { code: "CU", name: "Cuba", dial: "+53", flag: "🇨🇺" },
  { code: "GB", name: "Reino Unido", dial: "+44", flag: "🇬🇧" },
  { code: "DE", name: "Alemania", dial: "+49", flag: "🇩🇪" },
  { code: "FR", name: "Francia", dial: "+33", flag: "🇫🇷" },
  { code: "IT", name: "Italia", dial: "+39", flag: "🇮🇹" },
  { code: "PT", name: "Portugal", dial: "+351", flag: "🇵🇹" },
  { code: "MX", name: "México", dial: "+52", flag: "🇲🇽" },
];

function parsePhone(full: string): { country: Country; local: string } {
  const defaultCountry = COUNTRIES[0];
  if (!full) return { country: defaultCountry, local: "" };

  const matched = COUNTRIES.slice()
    .sort((a, b) => b.dial.length - a.dial.length)
    .find(c => full.startsWith(c.dial));

  if (matched) {
    return { country: matched, local: full.slice(matched.dial.length).trim() };
  }
  return { country: defaultCountry, local: full };
}

interface PhoneInputProps {
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  className?: string;
  hasError?: boolean;
  disabled?: boolean;
}

export function PhoneInput({ value = "", onChange, placeholder = "99 123 456", className, hasError, disabled }: PhoneInputProps) {
  const parsed = parsePhone(value);
  const [country, setCountry] = useState<Country>(parsed.country);
  const [local, setLocal] = useState(parsed.local);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const p = parsePhone(value);
    setCountry(p.country);
    setLocal(p.local);
  }, [value]);

  useEffect(() => {
    if (open && searchRef.current) searchRef.current.focus();
  }, [open]);

  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
        setSearch("");
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  const emit = (c: Country, l: string) => {
    onChange?.(`${c.dial} ${l}`.trim());
  };

  const handleSelect = (c: Country) => {
    setCountry(c);
    setOpen(false);
    setSearch("");
    emit(c, local);
  };

  const handleLocalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const l = e.target.value.replace(/[^\d\s\-().]/g, "");
    setLocal(l);
    emit(country, l);
  };

  const filtered = COUNTRIES.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.dial.includes(search) ||
    c.code.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className={cn("flex relative", className)} ref={dropdownRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(v => !v)}
        className={cn(
          "flex items-center gap-1.5 px-3 border rounded-l-md bg-background border-r-0 h-10 text-sm",
          "hover:bg-accent/50 transition-colors select-none shrink-0",
          hasError ? "border-red-500" : "border-input",
          disabled && "opacity-50 cursor-not-allowed"
        )}
      >
        <span className="text-lg leading-none">{country.flag}</span>
        <span className="text-xs text-muted-foreground font-mono">{country.dial}</span>
        <ChevronDown className={cn("w-3 h-3 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      <input
        type="tel"
        value={local}
        onChange={handleLocalChange}
        disabled={disabled}
        placeholder={placeholder}
        className={cn(
          "flex-1 h-10 px-3 text-sm rounded-r-md border bg-background",
          "focus:outline-none focus:ring-1 focus:ring-ring",
          "placeholder:text-muted-foreground/60",
          hasError ? "border-red-500 focus:ring-red-500" : "border-input",
          disabled && "opacity-50 cursor-not-allowed"
        )}
      />

      {open && (
        <div className="absolute top-full left-0 z-50 mt-1 w-64 rounded-lg border border-border bg-popover shadow-xl overflow-hidden">
          <div className="p-2 border-b border-border">
            <div className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-accent/30">
              <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              <input
                ref={searchRef}
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Buscar país..."
                className="flex-1 text-sm bg-transparent outline-none placeholder:text-muted-foreground/60"
              />
            </div>
          </div>
          <div className="max-h-52 overflow-y-auto">
            {filtered.map((c, i) => (
              <button
                key={`${c.code}-${i}`}
                type="button"
                onClick={() => handleSelect(c)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-accent transition-colors text-left",
                  country.code === c.code && c.dial === country.dial && "bg-accent/50"
                )}
              >
                <span className="text-lg leading-none shrink-0">{c.flag}</span>
                <span className="flex-1 truncate text-foreground/90">{c.name}</span>
                <span className="text-xs text-muted-foreground font-mono shrink-0">{c.dial}</span>
              </button>
            ))}
            {filtered.length === 0 && (
              <div className="py-6 text-center text-sm text-muted-foreground">No se encontró</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
