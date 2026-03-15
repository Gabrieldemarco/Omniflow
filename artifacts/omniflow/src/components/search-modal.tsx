import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Users, KanbanSquare, Inbox, Search } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface SearchResult {
  contacts: Array<{ id: number; firstName: string; lastName: string; email: string; company?: string; channel: string }>;
  deals: Array<{ id: number; title: string; stage: string; value: string; currency: string }>;
  conversations: Array<{ id: number; subject?: string; lastMessage?: string; channel: string; status: string }>;
}

export function SearchModal() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [, navigate] = useLocation();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen(o => !o);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!query || query.length < 2) {
      setResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem("omniflow_token");
        const r = await fetch(`${BASE}/api/search?q=${encodeURIComponent(query)}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (r.ok) setResults(await r.json());
      } catch {
        setResults(null);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const go = useCallback((path: string) => {
    navigate(path);
    setOpen(false);
    setQuery("");
    setResults(null);
  }, [navigate]);

  const hasResults = results && (
    results.contacts.length > 0 || results.deals.length > 0 || results.conversations.length > 0
  );

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-accent/30 hover:bg-accent text-muted-foreground hover:text-foreground transition-all text-xs"
        title="Buscar (⌘K)"
      >
        <Search className="w-3.5 h-3.5" />
        <span>Buscar...</span>
        <kbd className="ml-1 px-1.5 py-0.5 bg-background/50 border border-border rounded text-[10px] font-mono">⌘K</kbd>
      </button>
      <button
        onClick={() => setOpen(true)}
        className="sm:hidden flex items-center justify-center w-8 h-8 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-all border border-border"
        title="Buscar"
      >
        <Search className="w-4 h-4" />
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder="Buscar contactos, deals, conversaciones..."
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          {loading && (
            <div className="py-6 text-center text-sm text-muted-foreground">Buscando...</div>
          )}

          {!loading && query.length >= 2 && !hasResults && (
            <CommandEmpty>Sin resultados para "{query}"</CommandEmpty>
          )}

          {!loading && query.length < 2 && (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Escribí al menos 2 caracteres para buscar
            </div>
          )}

          {results && results.contacts.length > 0 && (
            <CommandGroup heading="Contactos">
              {results.contacts.map(c => (
                <CommandItem
                  key={`contact-${c.id}`}
                  onSelect={() => go("/contacts")}
                  className="cursor-pointer"
                >
                  <Users className="w-4 h-4 mr-2 text-blue-400 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className="font-medium">{c.firstName} {c.lastName}</span>
                    {c.email && (
                      <span className="ml-2 text-xs text-muted-foreground truncate">{c.email}</span>
                    )}
                  </div>
                  {c.company && (
                    <span className="text-xs text-muted-foreground ml-2 flex-shrink-0">{c.company}</span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {results && results.contacts.length > 0 && results.deals.length > 0 && (
            <CommandSeparator />
          )}

          {results && results.deals.length > 0 && (
            <CommandGroup heading="Deals">
              {results.deals.map(d => (
                <CommandItem
                  key={`deal-${d.id}`}
                  onSelect={() => go("/pipeline")}
                  className="cursor-pointer"
                >
                  <KanbanSquare className="w-4 h-4 mr-2 text-purple-400 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className="font-medium truncate">{d.title}</span>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-xs text-muted-foreground capitalize">{d.stage}</span>
                    <span className="text-xs font-medium text-emerald-400">
                      {d.currency} {Number(d.value).toLocaleString()}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {results && (results.contacts.length > 0 || results.deals.length > 0) && results.conversations.length > 0 && (
            <CommandSeparator />
          )}

          {results && results.conversations.length > 0 && (
            <CommandGroup heading="Conversaciones">
              {results.conversations.map(conv => (
                <CommandItem
                  key={`conv-${conv.id}`}
                  onSelect={() => go("/inbox")}
                  className="cursor-pointer"
                >
                  <Inbox className="w-4 h-4 mr-2 text-orange-400 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className="font-medium truncate">{conv.subject || conv.lastMessage || "Conversación"}</span>
                  </div>
                  <span className="text-xs text-muted-foreground capitalize flex-shrink-0">{conv.channel}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
