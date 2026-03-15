import { useState, useRef, useMemo, useCallback, useEffect } from "react";
import { useSearch } from "wouter";
import { AppLayout } from "@/components/layout/app-layout";
import { useListConversations, useGetConversation } from "@workspace/api-client-react";
import {
  useSendMessage, useGenerateAiReply, useUpdateConversation,
  useDeleteConversation, useDeleteMessage
} from "@/hooks/use-omniflow";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Send, Bot, Paperclip, MoreVertical, MessageSquare,
  CheckCircle2, Search, X, FileText, Image, FileAudio,
  FileVideo, File as FileIcon, Download, Trash2, AlertTriangle,
  Mail, Filter, RefreshCw, CheckSquare, Square
} from "lucide-react";
import { cn, formatShortDate } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { getListConversationsQueryKey, getGetConversationQueryKey } from "@workspace/api-client-react";
import { apiFetch } from "@/lib/api-fetch";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = "image/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,audio/*,video/*";

function cleanEmailContent(text: string, maxLen = 120): string {
  if (!text) return "";
  let clean = text
    .replace(/\[https?:\/\/[^\]]{0,300}\]/g, "")
    .replace(/\[http:\/\/[^\]]{0,300}\]/g, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\[IMG:[^\]]*\]/g, "")
    .replace(/\[LINK:[^\]]*\]/g, "")
    .replace(/={3,}/g, "")
    .replace(/-{3,}/g, "")
    .replace(/\s*\|\s*/g, " ")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (clean.length > maxLen) clean = clean.slice(0, maxLen).trimEnd() + "…";
  return clean || "Email recibido";
}

const getChannelColor = (channel: string) => {
  switch (channel) {
    case "whatsapp":  return "bg-[#25D366] text-white";
    case "instagram": return "bg-gradient-to-tr from-[#f09433] via-[#e6683c] to-[#bc1888] text-white";
    case "facebook":  return "bg-[#1877F2] text-white";
    case "email":     return "bg-slate-500 text-white";
    default:          return "bg-primary text-white";
  }
};

const getChannelLabel = (channel: string) => {
  switch (channel) {
    case "whatsapp":  return "WhatsApp";
    case "instagram": return "Instagram";
    case "facebook":  return "Facebook";
    case "email":     return "Email";
    default:          return channel;
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case "open":     return "bg-emerald-500";
    case "resolved": return "bg-slate-400";
    case "pending":  return "bg-amber-500";
    default:         return "bg-slate-400";
  }
};

function getFileType(file: File): "image" | "audio" | "video" | "file" {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("audio/")) return "audio";
  if (file.type.startsWith("video/")) return "video";
  return "file";
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function FileTypeIcon({ type, className }: { type: string; className?: string }) {
  const cls = cn("flex-shrink-0", className);
  if (type === "image") return <Image className={cls} />;
  if (type === "audio") return <FileAudio className={cls} />;
  if (type === "video") return <FileVideo className={cls} />;
  if (type === "file")  return <FileText className={cls} />;
  return <FileIcon className={cls} />;
}

function MessageBubble({
  msg,
  conversationId,
  onDelete,
}: {
  msg: any;
  conversationId: number;
  onDelete: (msgId: number) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const isOutbound = msg.direction === "outbound";

  const bubbleBase = cn(
    "max-w-[75%] lg:max-w-[60%] rounded-2xl overflow-hidden",
    isOutbound
      ? "bg-primary text-primary-foreground rounded-br-sm shadow-md shadow-primary/20"
      : "bg-card border border-border rounded-bl-sm shadow-md shadow-black/10"
  );

  const timeClass = cn(
    "text-[10px] mt-2 text-right",
    isOutbound ? "text-primary-foreground/70" : "text-muted-foreground"
  );

  const DeleteBtn = () => (
    <button
      onClick={() => onDelete(msg.id)}
      className={cn(
        "w-7 h-7 rounded-lg flex items-center justify-center transition-all flex-shrink-0",
        "bg-destructive/10 hover:bg-destructive/20 text-destructive",
        hovered ? "opacity-100" : "opacity-0 pointer-events-none"
      )}
      title="Eliminar mensaje"
    >
      <Trash2 className="w-3.5 h-3.5" />
    </button>
  );

  if (msg.type === "image") {
    return (
      <div
        className={cn("flex w-full items-center gap-2", isOutbound ? "justify-end" : "justify-start")}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {isOutbound && <DeleteBtn />}
        <div className={bubbleBase}>
          <img
            src={msg.content}
            alt="attachment"
            className="max-w-full max-h-64 object-contain block"
            onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
          />
          <div className={cn("px-3 pb-2", timeClass)}>{formatShortDate(msg.createdAt)}</div>
        </div>
        {!isOutbound && <DeleteBtn />}
      </div>
    );
  }

  if (msg.type === "file" || msg.type === "audio" || msg.type === "video") {
    let name = "archivo";
    let dataUrl = msg.content;
    if (msg.content.includes("||")) {
      const parts = msg.content.split("||");
      name = parts[0];
      dataUrl = parts[1];
    }
    return (
      <div
        className={cn("flex w-full items-center gap-2", isOutbound ? "justify-end" : "justify-start")}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {isOutbound && <DeleteBtn />}
        <div className={cn(bubbleBase, "p-3")}>
          <div className="flex items-center gap-2">
            <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0", isOutbound ? "bg-primary/15" : "bg-primary/10")}>
              <FileTypeIcon type={msg.type} className={cn("w-4 h-4", isOutbound ? "text-white" : "text-primary")} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{name}</p>
              <p className={cn("text-[10px]", isOutbound ? "text-primary-foreground/70" : "text-muted-foreground")}>
                {msg.type === "audio" ? "Audio" : msg.type === "video" ? "Video" : "Archivo"}
              </p>
            </div>
            <a
              href={dataUrl}
              download={name}
              className={cn("w-7 h-7 rounded-md flex items-center justify-center transition-colors flex-shrink-0", isOutbound ? "bg-primary/15 hover:bg-primary/25" : "bg-primary/10 hover:bg-primary/20")}
              onClick={(e) => e.stopPropagation()}
            >
              <Download className="w-3.5 h-3.5" />
            </a>
          </div>
          <div className={timeClass}>{formatShortDate(msg.createdAt)}</div>
        </div>
        {!isOutbound && <DeleteBtn />}
      </div>
    );
  }

  const displayContent = cleanEmailContent(msg.content, 2000);

  return (
    <div
      className={cn("flex w-full items-start gap-2", isOutbound ? "justify-end" : "justify-start")}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {isOutbound && <DeleteBtn />}
      <div className={cn(bubbleBase, "p-4")}>
        <p className="text-sm whitespace-pre-wrap break-words">{displayContent}</p>
        <div className={timeClass}>{formatShortDate(msg.createdAt)}</div>
      </div>
      {!isOutbound && <DeleteBtn />}
    </div>
  );
}

function ConfirmDialog({
  title,
  description,
  onConfirm,
  onCancel,
  loading = false,
}: {
  title: string;
  description: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-sm mx-4 shadow-2xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-destructive" />
          </div>
          <div>
            <h3 className="font-semibold">{title}</h3>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
        </div>
        <div className="flex gap-2 justify-end">
          <Button variant="outline" size="sm" onClick={onCancel} disabled={loading}>Cancelar</Button>
          <Button variant="destructive" size="sm" onClick={onConfirm} disabled={loading}>
            {loading ? "Eliminando..." : "Eliminar"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function Inbox() {
  const search_ = useSearch();
  const urlParams = new URLSearchParams(search_);
  const initialUnread = urlParams.get("filter") === "unread";

  const [activeId, setActiveId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [attachPreview, setAttachPreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [search, setSearch] = useState("");
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [channelFilter, setChannelFilter] = useState<string>("all");
  const [showEscalated, setShowEscalated] = useState(false);
  const [showUnread, setShowUnread] = useState(initialUnread);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: convResponse, isLoading: loadingList, refetch: refetchList } = useListConversations({ limit: 200 });
  const allConversations = convResponse?.data || [];

  const escalatedCount = useMemo(() => allConversations.filter(c => (c as any).status === "pending").length, [allConversations]);
  const unreadCount = useMemo(() => allConversations.filter(c => c.unreadCount > 0).length, [allConversations]);

  const conversations = useMemo(() => {
    let list = allConversations;
    if (showUnread) {
      list = list.filter(c => c.unreadCount > 0);
    } else if (showEscalated) {
      list = list.filter(c => (c as any).status === "pending");
    } else {
      if (channelFilter !== "all") {
        list = list.filter(c => c.channel === channelFilter);
      }
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(c =>
        c.contactName.toLowerCase().includes(q) ||
        c.lastMessage?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [allConversations, search, channelFilter, showEscalated, showUnread]);

  const { data: activeConv, isLoading: loadingConv, isError: convError } = useGetConversation(activeId!, {
    query: { enabled: !!activeId, retry: 1 }
  });

  const sendMessageMutation = useSendMessage();
  const aiReplyMutation = useGenerateAiReply();
  const updateConvMutation = useUpdateConversation();
  const deleteConvMutation = useDeleteConversation();
  const deleteMessageMutation = useDeleteMessage();

  async function handleOpenConversation(id: number, currentUnreadCount: number) {
    setActiveId(id);
    setShowMenu(false);
    if (currentUnreadCount > 0) {
      try {
        await apiFetch(`/api/conversations/${id}/read`, { method: "PATCH" });
        queryClient.setQueryData(getListConversationsQueryKey({ limit: 200 }), (old: any) => {
          if (!old?.data) return old;
          return {
            ...old,
            data: old.data.map((c: any) => c.id === id ? { ...c, unreadCount: 0 } : c),
          };
        });
        queryClient.invalidateQueries({ queryKey: ["dashboard-unread-count"] });
      } catch { }
    }
  }

  function openFilePicker() { fileInputRef.current?.click(); }

  function onFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_SIZE) {
      toast({ title: "Archivo demasiado grande", description: "El límite es 10 MB.", variant: "destructive" });
      e.target.value = "";
      return;
    }
    setAttachment(file);
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (ev) => setAttachPreview(ev.target?.result as string);
      reader.readAsDataURL(file);
    } else {
      setAttachPreview(null);
    }
    e.target.value = "";
  }

  function removeAttachment() { setAttachment(null); setAttachPreview(null); }

  async function readFileAsDataURL(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function handleSend() {
    if ((!message.trim() && !attachment) || !activeId) return;
    setSending(true);
    try {
      if (attachment) {
        const dataUrl = await readFileAsDataURL(attachment);
        const type = getFileType(attachment);
        const content = type === "image" ? dataUrl : `${attachment.name}||${dataUrl}`;
        await sendMessageMutation.mutateAsync({ id: activeId, data: { content, type: type as any } });
        removeAttachment();
      }
      if (message.trim()) {
        sendMessageMutation.mutate({ id: activeId, data: { content: message, type: "text" } });
        setMessage("");
      }
    } catch {
      toast({ title: "Error al enviar", variant: "destructive" });
    } finally {
      setSending(false);
    }
  }

  const handleAiReply = () => {
    if (!activeId) return;
    aiReplyMutation.mutate({ id: activeId }, { onSuccess: (res) => setMessage(res.suggestion) });
  };

  const markResolved = () => {
    if (!activeId) return;
    updateConvMutation.mutate({ id: activeId, data: { status: "resolved" } }, {
      onSuccess: () => toast({ title: "Conversación resuelta" })
    });
  };

  const handleDeleteConversation = () => {
    if (!activeId) return;
    deleteConvMutation.mutate(activeId, {
      onSuccess: () => {
        setActiveId(null);
        setShowConfirmDelete(false);
        setShowMenu(false);
      }
    });
  };

  const toggleSelect = useCallback((id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback(() => {
    if (selectedIds.size === conversations.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(conversations.map(c => c.id)));
    }
  }, [selectedIds, conversations]);

  const handleBulkDelete = async () => {
    setBulkDeleting(true);
    const ids = Array.from(selectedIds);
    let deleted = 0;
    for (const id of ids) {
      await new Promise<void>((resolve) => {
        deleteConvMutation.mutate(id, {
          onSuccess: () => { deleted++; resolve(); },
          onError: () => resolve(),
        });
      });
    }
    setBulkDeleting(false);
    setSelectedIds(new Set());
    setShowBulkDeleteConfirm(false);
    if (selectedIds.has(activeId!)) setActiveId(null);
    toast({ title: `${deleted} conversación${deleted !== 1 ? "es" : ""} eliminada${deleted !== 1 ? "s" : ""}` });
  };

  const handleDeleteMessage = (msgId: number) => {
    if (!activeId) return;
    deleteMessageMutation.mutate({ conversationId: activeId, messageId: msgId });
  };

  const canSend = (message.trim().length > 0 || !!attachment) && !sending && !sendMessageMutation.isPending;

  const channels = useMemo(() => {
    const set = new Set(allConversations.map(c => c.channel));
    return Array.from(set);
  }, [allConversations]);

  return (
    <AppLayout>
      {showBulkDeleteConfirm && (
        <ConfirmDialog
          title={`Eliminar ${selectedIds.size} conversación${selectedIds.size !== 1 ? "es" : ""}`}
          description={`Se eliminarán permanentemente ${selectedIds.size} conversación${selectedIds.size !== 1 ? "es" : ""} y todos sus mensajes. Esta acción no se puede deshacer.`}
          onConfirm={handleBulkDelete}
          onCancel={() => setShowBulkDeleteConfirm(false)}
          loading={bulkDeleting}
        />
      )}
      {showConfirmDelete && (
        <ConfirmDialog
          title="Eliminar conversación"
          description="Se eliminarán todos los mensajes de esta conversación. Esta acción no se puede deshacer."
          onConfirm={handleDeleteConversation}
          onCancel={() => setShowConfirmDelete(false)}
        />
      )}

      <div className="flex h-[calc(100vh-4rem)] overflow-hidden">

        {/* ── Sidebar ── */}
        <div className="w-full sm:w-80 lg:w-96 border-r border-border flex flex-col bg-card/30 flex-shrink-0">

          {/* Search + Filter */}
          <div className="p-3 border-b border-border/50 space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar conversaciones..."
                className="pl-9 bg-muted/40 border-border h-9"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              {search && (
                <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="flex gap-1.5 items-center">
              <button
                onClick={() => refetchList()}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-all flex-shrink-0"
                title="Actualizar"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              <div className="flex gap-1 flex-wrap flex-1">
                {["all", ...channels].map(ch => (
                  <button
                    key={ch}
                    onClick={() => setChannelFilter(ch)}
                    className={cn(
                      "text-[10px] px-2 py-1 rounded-full border transition-all capitalize",
                      channelFilter === ch
                        ? "bg-primary text-white border-primary"
                        : "border-border text-muted-foreground hover:border-primary/30 hover:text-foreground"
                    )}
                  >
                    {ch === "all" ? "Todos" : getChannelLabel(ch)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Escalated filter button */}
          {escalatedCount > 0 && (
            <div className="px-3 pb-2">
              <button
                onClick={() => setShowEscalated(!showEscalated)}
                className={cn(
                  "w-full flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-medium transition-all",
                  showEscalated
                    ? "bg-amber-500/15 border-amber-500/40 text-amber-400"
                    : "border-amber-500/30 text-amber-400/80 hover:bg-amber-500/10 hover:border-amber-500/40"
                )}
              >
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                  Esperando asesor humano
                </div>
                <span className="bg-amber-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">{escalatedCount}</span>
              </button>
            </div>
          )}

          {/* Stats bar / Bulk action bar */}
          {selectedIds.size > 0 ? (
            <div className="px-3 py-2 border-b border-primary/20 bg-primary/5 flex items-center gap-2">
              <button
                onClick={toggleSelectAll}
                className="flex-shrink-0 text-primary hover:text-primary/80 transition-colors"
                title={selectedIds.size === conversations.length ? "Deseleccionar todo" : "Seleccionar todo"}
              >
                {selectedIds.size === conversations.length
                  ? <CheckSquare className="w-4 h-4" />
                  : <Square className="w-4 h-4 opacity-60" />}
              </button>
              <span className="flex-1 text-[11px] text-primary font-medium">
                {selectedIds.size} seleccionada{selectedIds.size !== 1 ? "s" : ""}
              </span>
              <button
                onClick={() => setShowBulkDeleteConfirm(true)}
                className="flex items-center gap-1 text-[11px] text-destructive hover:text-destructive/80 font-medium transition-colors px-2 py-1 rounded-md hover:bg-destructive/10"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Eliminar
              </button>
              <button
                onClick={() => setSelectedIds(new Set())}
                className="text-muted-foreground hover:text-foreground transition-colors"
                title="Cancelar selección"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="px-3 py-2 border-b border-border flex items-center justify-between text-[11px] text-muted-foreground">
              <span>
                {conversations.length} conversacion{conversations.length !== 1 ? "es" : ""}
                {showUnread ? " sin leer" : showEscalated ? " escaladas" : ""}
              </span>
              <button
                onClick={() => { setShowUnread(v => !v); setShowEscalated(false); }}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-full transition-all ${
                  showUnread
                    ? "bg-primary/20 text-primary font-semibold"
                    : "hover:text-foreground"
                }`}
              >
                <MessageSquare className="w-3 h-3" />
                {unreadCount} sin leer
              </button>
            </div>
          )}

          {/* Conversation list */}
          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {loadingList ? (
              [1,2,3,4,5].map(i => (
                <div key={i} className="p-4 border-b border-border flex gap-3">
                  <Skeleton className="w-10 h-10 rounded-full flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                </div>
              ))
            ) : conversations.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">
                <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-20" />
                <p className="text-sm">{search ? "Sin resultados" : "No hay conversaciones"}</p>
              </div>
            ) : (
              conversations.map((conv) => {
                const preview = cleanEmailContent(conv.lastMessage || "", 80);
                const isSelected = selectedIds.has(conv.id);
                const isActive = activeId === conv.id;
                return (
                  <div
                    key={conv.id}
                    data-conv-id={conv.id}
                    onClick={(e) => {
                      if (selectedIds.size > 0) {
                        toggleSelect(conv.id, e);
                      } else {
                        handleOpenConversation(conv.id, conv.unreadCount ?? 0);
                      }
                    }}
                    className={cn(
                      "group px-3 py-3 border-b border-border cursor-pointer transition-colors relative",
                      isActive && selectedIds.size === 0 ? "bg-primary/10 border-l-2 border-l-primary" : "",
                      isSelected ? "bg-primary/10 border-l-2 border-l-primary" : "hover:bg-muted/50"
                    )}
                  >
                    <div className="flex items-start gap-2.5">
                      {/* Avatar / Checkbox */}
                      <div
                        className="relative flex-shrink-0 w-10 h-10"
                        onClick={(e) => toggleSelect(conv.id, e)}
                        data-select-btn="true"
                        title={isSelected ? "Deseleccionar" : "Seleccionar"}
                      >
                        {/* Avatar (hidden on hover or when selected) */}
                        <div className={cn(
                          "absolute inset-0 rounded-full bg-slate-700 flex items-center justify-center text-sm font-bold text-white shadow-inner transition-opacity",
                          isSelected ? "opacity-0" : "group-hover:opacity-0"
                        )}>
                          {conv.contactAvatarUrl
                            ? <img src={conv.contactAvatarUrl} className="w-full h-full rounded-full object-cover" alt="" />
                            : conv.contactName.charAt(0).toUpperCase()}
                        </div>
                        {/* Channel dot on avatar (hidden on hover/selected) */}
                        <div className={cn(
                          "absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-background transition-opacity",
                          getChannelColor(conv.channel),
                          isSelected ? "opacity-0" : "group-hover:opacity-0"
                        )} />
                        {/* Checkbox overlay (visible on hover or when selected) */}
                        <div className={cn(
                          "absolute inset-0 rounded-full flex items-center justify-center transition-opacity",
                          isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                        )}>
                          <div className={cn(
                            "w-10 h-10 rounded-full border-2 flex items-center justify-center transition-all",
                            isSelected
                              ? "bg-primary border-primary"
                              : "bg-background/80 border-muted-foreground/40 hover:border-primary"
                          )}>
                            {isSelected && <CheckCircle2 className="w-5 h-5 text-white" />}
                          </div>
                        </div>
                      </div>

                      <div
                        className="flex-1 min-w-0"
                        onClick={(e) => {
                          if (selectedIds.size === 0) {
                            e.stopPropagation();
                            handleOpenConversation(conv.id, conv.unreadCount ?? 0);
                          }
                        }}
                      >
                        <div className="flex justify-between items-baseline gap-1">
                          <span className={cn("font-medium text-sm truncate", conv.unreadCount > 0 && "font-semibold")}>
                            {conv.contactName}
                          </span>
                          <span className="text-[10px] text-muted-foreground whitespace-nowrap flex-shrink-0">
                            {formatShortDate(conv.lastMessageAt)}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground truncate mt-0.5 leading-relaxed">
                          {preview}
                        </p>
                        {(conv as any).status === "pending" && (
                          <div className="flex items-center gap-1 mt-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                            <span className="text-[10px] text-amber-400 font-semibold">Esperando asesor</span>
                          </div>
                        )}
                      </div>
                      {conv.unreadCount > 0 && selectedIds.size === 0 && (
                        <div className="w-5 h-5 rounded-full bg-primary text-[10px] font-bold text-white flex items-center justify-center flex-shrink-0 mt-0.5">
                          {conv.unreadCount > 9 ? "9+" : conv.unreadCount}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ── Chat Area ── */}
        <div className={cn("flex-1 flex flex-col bg-background/50 relative min-w-0", !activeId && "hidden sm:flex")}>

          {!activeId ? (
            <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground gap-4">
              <div className="w-16 h-16 rounded-2xl bg-card border border-border flex items-center justify-center">
                <Mail className="w-8 h-8 opacity-20" />
              </div>
              <div className="text-center">
                <p className="font-medium">Seleccioná una conversación</p>
                <p className="text-sm opacity-60 mt-1">para ver sus mensajes</p>
              </div>
            </div>

          ) : loadingConv ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <Skeleton className="w-12 h-12 rounded-full" />
                <Skeleton className="w-40 h-4 rounded" />
                <div className="space-y-2 w-64">
                  <Skeleton className="w-full h-16 rounded-xl" />
                  <Skeleton className="w-3/4 h-12 rounded-xl ml-auto" />
                  <Skeleton className="w-full h-16 rounded-xl" />
                </div>
              </div>
            </div>

          ) : convError ? (
            <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground gap-3">
              <AlertTriangle className="w-10 h-10 opacity-30 text-destructive" />
              <p>No se pudo cargar la conversación</p>
              <Button variant="outline" size="sm" onClick={() => setActiveId(null)}>Volver</Button>
            </div>

          ) : activeConv ? (
            <>
              {/* Header */}
              <div className="h-16 border-b border-border/50 flex items-center justify-between px-4 bg-card/50 backdrop-blur-md z-10 flex-shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-slate-700 flex items-center justify-center text-sm font-bold text-white flex-shrink-0">
                    {activeConv.conversation.contactName.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-sm leading-none truncate">{activeConv.conversation.contactName}</h3>
                    <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <span className={cn("w-1.5 h-1.5 rounded-full", getStatusColor(activeConv.conversation.status))} />
                        <span className="capitalize">{activeConv.conversation.status}</span>
                      </span>
                      <span>•</span>
                      <span className="capitalize">{getChannelLabel(activeConv.conversation.channel)}</span>
                      <span>•</span>
                      <span>{activeConv.messages.length} mensajes</span>
                      {activeConv.conversation.aiHandled && (
                        <>
                          <span>•</span>
                          <span className="flex items-center gap-1 text-violet-400">
                            <Bot className="w-3 h-3" />
                            IA
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {activeConv.conversation.status !== "resolved" && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="hidden md:flex border-border text-xs h-8"
                      onClick={markResolved}
                      disabled={updateConvMutation.isPending}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1.5 text-emerald-400" />
                      Resolver
                    </Button>
                  )}

                  {/* More menu */}
                  <div className="relative">
                    <button
                      onClick={() => setShowMenu(m => !m)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                    {showMenu && (
                      <>
                        <div className="fixed inset-0 z-30" onClick={() => setShowMenu(false)} />
                        <div className="absolute right-0 top-10 z-40 bg-card border border-border rounded-xl shadow-2xl w-48 overflow-hidden">
                          <button
                            onClick={() => { markResolved(); setShowMenu(false); }}
                            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-muted/50 transition-colors text-left"
                          >
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            Marcar como resuelto
                          </button>
                          <div className="border-t border-border" />
                          <button
                            onClick={() => { setShowMenu(false); setShowConfirmDelete(true); }}
                            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-destructive/10 text-destructive transition-colors text-left"
                          >
                            <Trash2 className="w-4 h-4" />
                            Eliminar conversación
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Escalation banner */}
              {activeConv.conversation.status === "pending" && (
                <div className="mx-4 mt-3 rounded-xl border border-amber-500/30 bg-amber-500/8 p-3 flex items-start gap-3 flex-shrink-0">
                  <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center flex-shrink-0">
                    <span className="text-base">🙋</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-amber-300">El cliente pidió hablar con un asesor</p>
                    <p className="text-xs text-muted-foreground mt-0.5">La IA pausó sus respuestas. Un agente humano debe tomar esta conversación.</p>
                  </div>
                  <Button
                    size="sm"
                    className="bg-amber-500 hover:bg-amber-600 text-white text-xs h-8 flex-shrink-0"
                    onClick={async () => {
                      await fetch(`${BASE}/api/conversations/${activeId}`, {
                        method: "PUT",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ status: "open", aiHandled: false }),
                      });
                      await queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey({ limit: 200 }) });
                      await queryClient.invalidateQueries({ queryKey: getGetConversationQueryKey(activeId!) });
                      toast({ title: "Conversación tomada ✅", description: "Ahora podés responder directamente al cliente." });
                    }}
                  >
                    Tomar conversación
                  </Button>
                </div>
              )}

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                {activeConv.messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-3 pt-16">
                    <MessageSquare className="w-10 h-10 opacity-20" />
                    <p className="text-sm">Sin mensajes aún. Escribí uno para comenzar.</p>
                  </div>
                ) : (
                  activeConv.messages.map((msg) => (
                    <MessageBubble
                      key={msg.id}
                      msg={msg}
                      conversationId={activeId}
                      onDelete={handleDeleteMessage}
                    />
                  ))
                )}
              </div>

              {/* Input Area */}
              <div className="p-3 bg-card/80 backdrop-blur-md border-t border-border/50 flex-shrink-0">
                {aiReplyMutation.isPending && (
                  <div className="px-3 py-2 mb-2 text-xs text-primary flex items-center gap-2">
                    <Bot className="w-3 h-3 animate-bounce" /> Generando respuesta con IA...
                  </div>
                )}

                {attachment && (
                  <div className="mb-2 flex items-center gap-2 px-3 py-2 rounded-xl bg-primary/5 border border-primary/20">
                    {attachPreview ? (
                      <img src={attachPreview} alt="preview" className="w-10 h-10 rounded-lg object-cover flex-shrink-0 border border-border" />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <FileTypeIcon type={getFileType(attachment)} className="w-5 h-5 text-primary" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">{attachment.name}</p>
                      <p className="text-[10px] text-muted-foreground">{formatBytes(attachment.size)}</p>
                    </div>
                    <button
                      onClick={removeAttachment}
                      className="w-6 h-6 rounded-md bg-muted/50 flex items-center justify-center text-muted-foreground hover:bg-destructive/20 hover:text-destructive transition-all flex-shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex items-end gap-2 bg-background border border-border rounded-xl p-2 shadow-inner focus-within:ring-2 ring-primary/30 transition-all">
                  <input ref={fileInputRef} type="file" accept={ACCEPTED_TYPES} className="hidden" onChange={onFileSelected} />
                  <button
                    type="button"
                    onClick={openFilePicker}
                    className="shrink-0 w-9 h-9 rounded-lg flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-all"
                    title="Adjuntar archivo (máx. 10 MB)"
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                    placeholder="Escribí tu mensaje... (Enter para enviar, Shift+Enter para nueva línea)"
                    className="flex-1 max-h-32 min-h-10 bg-transparent border-0 focus:outline-none resize-none py-2 text-sm custom-scrollbar"
                    rows={message.split("\n").length > 1 ? Math.min(message.split("\n").length, 4) : 1}
                  />
                  <button
                    type="button"
                    onClick={handleAiReply}
                    disabled={aiReplyMutation.isPending}
                    className="shrink-0 w-9 h-9 rounded-lg flex items-center justify-center text-primary hover:bg-primary/10 transition-all disabled:opacity-40"
                    title="Sugerir respuesta con IA"
                  >
                    <Bot className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleSend}
                    disabled={!canSend}
                    className="shrink-0 w-9 h-9 rounded-lg flex items-center justify-center bg-primary text-white hover:bg-primary/90 transition-all shadow-md shadow-primary/20 disabled:opacity-40 disabled:cursor-not-allowed"
                    title="Enviar (Enter)"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </AppLayout>
  );
}
