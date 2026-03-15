import { useState, useEffect } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { useListContacts } from "@workspace/api-client-react";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { useCreateContact, useUpdateContact, useDeleteContact } from "@/hooks/use-omniflow";
import { useForm, Controller } from "react-hook-form";
import { PhoneInput } from "@/components/ui/phone-input";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  Plus, Search, Mail, Phone, Building2, MessageCircle,
  Trash2, X, Pencil, Star, Calendar, AlertTriangle, Download, Users
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { formatShortDate } from "@/lib/utils";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import type { Contact } from "@workspace/api-client-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const CHANNELS = ["whatsapp", "email", "instagram", "facebook", "telegram", "phone"] as const;
const CHANNEL_ICON: Record<string, string> = {
  whatsapp: "💬", email: "✉️", instagram: "📸", facebook: "👤", telegram: "✈️", phone: "📞",
};
const SCORE_COLOR = (s: number) =>
  s > 80 ? "bg-emerald-500/10 text-emerald-400" : s > 50 ? "bg-orange-500/10 text-orange-400" : "bg-slate-500/10 text-slate-400";

const STATUSES = [
  { value: "active", label: "Activo" },
  { value: "inactive", label: "Inactivo" },
  { value: "blocked", label: "Bloqueado" },
] as const;

type ContactFormData = {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  channel: string;
  company?: string;
  jobTitle?: string;
  leadScore: number;
  status: string;
};

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-red-400 mt-1">{message}</p>;
}

const CONTACTS_PER_PAGE = 20;

export default function Contacts() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<Contact | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const { t } = useTranslation();

  useEffect(() => { setPage(1); }, [search]);

  const { data, isLoading } = useListContacts({ search, limit: CONTACTS_PER_PAGE, page });
  const createMutation = useCreateContact();
  const updateMutation = useUpdateContact();
  const deleteMutation = useDeleteContact();

  const createForm = useForm<ContactFormData>({
    defaultValues: { channel: "email", leadScore: 50 }
  });
  const editForm = useForm<ContactFormData>();

  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const PHONE_PATTERN = /^[+\d\s\-().]{6,20}$/;

  const onCreateSubmit = (values: ContactFormData) => {
    createMutation.mutate(
      {
        data: {
          firstName: values.firstName,
          lastName: values.lastName,
          email: values.email,
          phone: values.phone || undefined,
          company: values.company || undefined,
          jobTitle: values.jobTitle || undefined,
          channel: values.channel as any,
        }
      },
      {
        onSuccess: () => {
          setCreateOpen(false);
          createForm.reset({ channel: "email", leadScore: 50 });
        },
      }
    );
  };

  const onEditSubmit = (values: ContactFormData) => {
    if (!selected) return;
    updateMutation.mutate(
      {
        id: selected.id,
        data: {
          firstName: values.firstName,
          lastName: values.lastName,
          email: values.email,
          phone: values.phone || undefined,
          company: values.company || undefined,
          jobTitle: values.jobTitle || undefined,
          channel: values.channel as any,
          status: values.status as any,
          ...(values.leadScore !== undefined && { leadScore: values.leadScore } as any),
        }
      },
      {
        onSuccess: () => {
          setEditMode(false);
          setSelected(null);
        },
      }
    );
  };

  function openContact(contact: Contact) {
    setSelected(contact);
    setEditMode(false);
    setDeleteConfirm(false);
    editForm.reset({
      firstName: contact.firstName,
      lastName: contact.lastName,
      email: contact.email,
      phone: contact.phone ?? "",
      company: contact.company ?? "",
      jobTitle: contact.jobTitle ?? "",
      channel: contact.channel ?? "email",
      status: contact.status ?? "active",
      leadScore: contact.leadScore ?? 0,
    });
  }

  function handleDelete() {
    if (!selected) return;
    deleteMutation.mutate(
      { id: selected.id },
      { onSuccess: () => { setSelected(null); setDeleteConfirm(false); } }
    );
  }

  const createErrors = createForm.formState.errors;
  const editErrors = editForm.formState.errors;

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 max-w-7xl mx-auto h-full flex flex-col">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-3xl font-display font-bold">{t("contacts.title")}</h2>
            <p className="text-muted-foreground mt-1">{data?.total ?? 0} {t("contacts.title").toLowerCase()} total</p>
          </div>

          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => window.open(`${BASE}/api/contacts/export`)}>
              <Download className="w-4 h-4 mr-2" />
              Exportar CSV
            </Button>
            <Dialog open={createOpen} onOpenChange={(v) => { setCreateOpen(v); if (!v) createForm.reset({ channel: "email", leadScore: 50 }); }}>
            <DialogTrigger asChild>
              <Button className="hover-elevate shadow-lg shadow-primary/20">
                <Plus className="w-4 h-4 mr-2" />
                {t("contacts.addContact")}
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>{t("contacts.addContact")}</DialogTitle></DialogHeader>
              <form onSubmit={createForm.handleSubmit(onCreateSubmit)} className="space-y-4 mt-2">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Nombre <span className="text-red-400">*</span></Label>
                    <Input
                      {...createForm.register("firstName", {
                        required: "El nombre es obligatorio",
                        minLength: { value: 2, message: "Mínimo 2 caracteres" },
                        maxLength: { value: 50, message: "Máximo 50 caracteres" },
                      })}
                      placeholder="Juan"
                      className={cn(createErrors.firstName && "border-red-500 focus-visible:ring-red-500")}
                    />
                    <FieldError message={createErrors.firstName?.message} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Apellido <span className="text-red-400">*</span></Label>
                    <Input
                      {...createForm.register("lastName", {
                        required: "El apellido es obligatorio",
                        minLength: { value: 2, message: "Mínimo 2 caracteres" },
                        maxLength: { value: 50, message: "Máximo 50 caracteres" },
                      })}
                      placeholder="García"
                      className={cn(createErrors.lastName && "border-red-500 focus-visible:ring-red-500")}
                    />
                    <FieldError message={createErrors.lastName?.message} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>{t("contacts.email")} <span className="text-red-400">*</span></Label>
                  <Input
                    {...createForm.register("email", {
                      required: "El email es obligatorio",
                      pattern: { value: EMAIL_PATTERN, message: "Formato de email inválido" },
                    })}
                    type="email"
                    placeholder="juan@empresa.com"
                    className={cn(createErrors.email && "border-red-500 focus-visible:ring-red-500")}
                  />
                  <FieldError message={createErrors.email?.message} />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>{t("contacts.phone")}</Label>
                    <Controller
                      name="phone"
                      control={createForm.control}
                      render={({ field }) => (
                        <PhoneInput
                          value={field.value ?? ""}
                          onChange={field.onChange}
                          hasError={!!createErrors.phone}
                          placeholder="99 123 456"
                        />
                      )}
                    />
                    <FieldError message={createErrors.phone?.message} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{t("contacts.channel")} <span className="text-red-400">*</span></Label>
                    <Select
                      defaultValue="email"
                      onValueChange={(v) => createForm.setValue("channel", v, { shouldValidate: true })}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {CHANNELS.map(c => <SelectItem key={c} value={c} className="capitalize">{CHANNEL_ICON[c]} {c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>{t("contacts.company")}</Label>
                    <Input
                      {...createForm.register("company", {
                        maxLength: { value: 100, message: "Máximo 100 caracteres" },
                      })}
                      placeholder="Empresa S.A."
                      className={cn(createErrors.company && "border-red-500 focus-visible:ring-red-500")}
                    />
                    <FieldError message={createErrors.company?.message} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Cargo</Label>
                    <Input
                      {...createForm.register("jobTitle", {
                        maxLength: { value: 80, message: "Máximo 80 caracteres" },
                      })}
                      placeholder="CEO"
                      className={cn(createErrors.jobTitle && "border-red-500 focus-visible:ring-red-500")}
                    />
                    <FieldError message={createErrors.jobTitle?.message} />
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                  {createMutation.isPending ? "Creando..." : t("contacts.addContact")}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
          </div>
        </div>

        <Card className="glass-panel flex-1 flex flex-col overflow-hidden border-border">
          <div className="p-4 border-b border-border">
            <div className="relative max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={t("contacts.searchPlaceholder")}
                className="pl-9 bg-muted/40 border-border"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="flex-1 overflow-auto custom-scrollbar">
            <Table>
              <TableHeader className="bg-muted/40 sticky top-0 backdrop-blur-md">
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="w-[280px]">{t("contacts.name")}</TableHead>
                  <TableHead>Info de contacto</TableHead>
                  <TableHead>{t("contacts.company")}</TableHead>
                  <TableHead>{t("contacts.channel")}</TableHead>
                  <TableHead>{t("contacts.leadScore")}</TableHead>
                  <TableHead>{t("contacts.status")}</TableHead>
                  <TableHead className="text-right">Alta</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  [1,2,3,4,5].map(i => (
                    <TableRow key={i} className="border-border">
                      <TableCell><div className="flex items-center gap-3"><Skeleton className="w-8 h-8 rounded-full"/><Skeleton className="h-4 w-32"/></div></TableCell>
                      <TableCell><Skeleton className="h-4 w-24"/></TableCell>
                      <TableCell><Skeleton className="h-4 w-20"/></TableCell>
                      <TableCell><Skeleton className="h-6 w-16 rounded-full"/></TableCell>
                      <TableCell><Skeleton className="h-6 w-10 rounded-full"/></TableCell>
                      <TableCell><Skeleton className="h-6 w-16 rounded-full"/></TableCell>
                      <TableCell><Skeleton className="h-4 w-16 ml-auto"/></TableCell>
                    </TableRow>
                  ))
                ) : data?.data.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-16">
                      <div className="flex flex-col items-center gap-3">
                        <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                          <Users className="w-7 h-7 text-primary/50" />
                        </div>
                        <div className="text-center">
                          <p className="text-sm font-medium text-foreground mb-1">Sin contactos aún</p>
                          <p className="text-xs text-muted-foreground">Agrega tu primer contacto para empezar a gestionar relaciones</p>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  data?.data.map((contact) => (
                    <TableRow
                      key={contact.id}
                      onClick={() => openContact(contact)}
                      className="border-border hover:bg-muted/50 cursor-pointer transition-colors group"
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-slate-700 to-slate-600 flex items-center justify-center text-xs font-bold shadow-inner flex-shrink-0">
                            {contact.avatarUrl
                              ? <img src={contact.avatarUrl} className="w-full h-full rounded-full object-cover" alt="" />
                              : contact.firstName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-medium text-foreground/90 group-hover:text-primary transition-colors">
                              {contact.firstName} {contact.lastName}
                            </div>
                            {contact.jobTitle && <div className="text-xs text-muted-foreground">{contact.jobTitle}</div>}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1.5"><Mail className="w-3 h-3"/> {contact.email}</span>
                          {contact.phone && <span className="flex items-center gap-1.5"><Phone className="w-3 h-3"/> {contact.phone}</span>}
                        </div>
                      </TableCell>
                      <TableCell>
                        {contact.company && (
                          <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                            <Building2 className="w-3 h-3"/> {contact.company}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="bg-muted/40 border-border capitalize text-xs font-normal">
                          <MessageCircle className="w-3 h-3 mr-1" />
                          {contact.channel}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {contact.leadScore !== undefined && (
                          <span className={`text-xs font-bold px-2 py-1 rounded-md ${SCORE_COLOR(contact.leadScore)}`}>
                            {contact.leadScore}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className={`capitalize text-[10px] ${contact.status === 'active' ? 'bg-emerald-500/20 text-emerald-300' : contact.status === 'blocked' ? 'bg-red-500/20 text-red-300' : 'bg-slate-800 text-slate-300'}`}>
                          {STATUSES.find(s => s.value === contact.status)?.label ?? contact.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground">
                        {formatShortDate(contact.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <PaginationControls
              page={page}
              total={data?.total ?? 0}
              limit={CONTACTS_PER_PAGE}
              onPageChange={setPage}
            />
          </div>
        </Card>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => { setSelected(null); setEditMode(false); setDeleteConfirm(false); }}
          />
          <div className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-lg mx-4 animate-in fade-in zoom-in-95 duration-200 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h3 className="font-semibold text-lg font-display">
                {editMode ? "Editar contacto" : "Datos del contacto"}
              </h3>
              <div className="flex items-center gap-2">
                {!editMode && !deleteConfirm && (
                  <>
                    <button
                      onClick={() => setEditMode(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-medium hover:bg-primary/20 transition-all"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Editar
                    </button>
                    <button
                      onClick={() => setDeleteConfirm(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-destructive/10 text-destructive text-xs font-medium hover:bg-destructive/20 transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Eliminar
                    </button>
                  </>
                )}
                <button
                  onClick={() => { setSelected(null); setEditMode(false); setDeleteConfirm(false); }}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-accent hover:text-foreground transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {deleteConfirm ? (
              <div className="p-6">
                <div className="flex items-start gap-3 mb-5">
                  <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center flex-shrink-0">
                    <AlertTriangle className="w-5 h-5 text-destructive" />
                  </div>
                  <div>
                    <p className="font-semibold">¿Eliminar este contacto?</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Se eliminará a <strong>{selected.firstName} {selected.lastName}</strong> de forma permanente. Esta acción no se puede deshacer.
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 justify-end">
                  <button onClick={() => setDeleteConfirm(false)} className="px-4 py-2 rounded-lg border border-border text-sm hover:bg-accent transition-all">
                    Cancelar
                  </button>
                  <button
                    onClick={handleDelete}
                    disabled={deleteMutation.isPending}
                    className="px-4 py-2 rounded-lg bg-destructive text-white text-sm font-medium hover:bg-destructive/90 transition-all disabled:opacity-60"
                  >
                    {deleteMutation.isPending ? "Eliminando..." : "Sí, eliminar"}
                  </button>
                </div>
              </div>
            ) : editMode ? (
              <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Nombre <span className="text-red-400">*</span></Label>
                    <Input
                      {...editForm.register("firstName", {
                        required: "El nombre es obligatorio",
                        minLength: { value: 2, message: "Mínimo 2 caracteres" },
                        maxLength: { value: 50, message: "Máximo 50 caracteres" },
                      })}
                      className={cn(editErrors.firstName && "border-red-500 focus-visible:ring-red-500")}
                    />
                    <FieldError message={editErrors.firstName?.message} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Apellido <span className="text-red-400">*</span></Label>
                    <Input
                      {...editForm.register("lastName", {
                        required: "El apellido es obligatorio",
                        minLength: { value: 2, message: "Mínimo 2 caracteres" },
                        maxLength: { value: 50, message: "Máximo 50 caracteres" },
                      })}
                      className={cn(editErrors.lastName && "border-red-500 focus-visible:ring-red-500")}
                    />
                    <FieldError message={editErrors.lastName?.message} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Email <span className="text-red-400">*</span></Label>
                  <Input
                    {...editForm.register("email", {
                      required: "El email es obligatorio",
                      pattern: { value: EMAIL_PATTERN, message: "Formato de email inválido" },
                    })}
                    type="email"
                    className={cn(editErrors.email && "border-red-500 focus-visible:ring-red-500")}
                  />
                  <FieldError message={editErrors.email?.message} />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Teléfono</Label>
                    <Controller
                      name="phone"
                      control={editForm.control}
                      render={({ field }) => (
                        <PhoneInput
                          value={field.value ?? ""}
                          onChange={field.onChange}
                          hasError={!!editErrors.phone}
                          placeholder="99 123 456"
                        />
                      )}
                    />
                    <FieldError message={editErrors.phone?.message} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Canal</Label>
                    <Controller
                      name="channel"
                      control={editForm.control}
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {CHANNELS.map(c => <SelectItem key={c} value={c} className="capitalize">{CHANNEL_ICON[c]} {c}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Empresa</Label>
                    <Input
                      {...editForm.register("company", {
                        maxLength: { value: 100, message: "Máximo 100 caracteres" },
                      })}
                      className={cn(editErrors.company && "border-red-500 focus-visible:ring-red-500")}
                    />
                    <FieldError message={editErrors.company?.message} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Cargo</Label>
                    <Input
                      {...editForm.register("jobTitle", {
                        maxLength: { value: 80, message: "Máximo 80 caracteres" },
                      })}
                      className={cn(editErrors.jobTitle && "border-red-500 focus-visible:ring-red-500")}
                    />
                    <FieldError message={editErrors.jobTitle?.message} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Estado</Label>
                    <Controller
                      name="status"
                      control={editForm.control}
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Lead Score <span className="text-muted-foreground text-xs">(0-100)</span></Label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      {...editForm.register("leadScore", {
                        min: { value: 0, message: "Mínimo 0" },
                        max: { value: 100, message: "Máximo 100" },
                        valueAsNumber: true,
                      })}
                      className={cn(editErrors.leadScore && "border-red-500 focus-visible:ring-red-500")}
                    />
                    <FieldError message={editErrors.leadScore?.message} />
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <button type="button" onClick={() => setEditMode(false)} className="flex-1 px-4 py-2.5 rounded-lg border border-border text-sm hover:bg-accent transition-all">
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={updateMutation.isPending}
                    className="flex-1 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-all shadow-sm shadow-primary/20 disabled:opacity-60"
                  >
                    {updateMutation.isPending ? "Guardando..." : "Guardar cambios"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-slate-700 to-slate-600 flex items-center justify-center text-2xl font-bold shadow-inner flex-shrink-0">
                    {selected.avatarUrl
                      ? <img src={selected.avatarUrl} className="w-full h-full rounded-2xl object-cover" alt="" />
                      : selected.firstName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h4 className="text-xl font-bold">{selected.firstName} {selected.lastName}</h4>
                    {selected.jobTitle && <p className="text-muted-foreground text-sm">{selected.jobTitle}</p>}
                    <Badge variant="secondary" className={cn("mt-1 text-[10px]", selected.status === 'active' ? 'bg-emerald-500/20 text-emerald-300' : selected.status === 'blocked' ? 'bg-red-500/20 text-red-300' : 'bg-slate-800 text-slate-300')}>
                      {STATUSES.find(s => s.value === selected.status)?.label ?? selected.status ?? "Activo"}
                    </Badge>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-0">
                  <InfoRow icon={<Mail className="w-4 h-4"/>} label="Email" value={selected.email} />
                  {selected.phone && <InfoRow icon={<Phone className="w-4 h-4"/>} label="Teléfono" value={selected.phone} />}
                  {selected.company && <InfoRow icon={<Building2 className="w-4 h-4"/>} label="Empresa" value={selected.company} />}
                  {selected.channel && (
                    <InfoRow
                      icon={<MessageCircle className="w-4 h-4"/>}
                      label="Canal preferido"
                      value={<span className="capitalize">{CHANNEL_ICON[selected.channel]} {selected.channel}</span>}
                    />
                  )}
                  {selected.leadScore !== undefined && (
                    <InfoRow
                      icon={<Star className="w-4 h-4"/>}
                      label="Lead Score"
                      value={
                        <span className={cn("text-xs font-bold px-2.5 py-1 rounded-md", SCORE_COLOR(selected.leadScore))}>
                          {selected.leadScore} / 100
                        </span>
                      }
                    />
                  )}
                  <InfoRow
                    icon={<Calendar className="w-4 h-4"/>}
                    label="Fecha de alta"
                    value={new Date(selected.createdAt).toLocaleDateString("es-AR", { day: "2-digit", month: "long", year: "numeric" })}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-2.5 border-b border-border/40 last:border-0">
      <span className="text-muted-foreground flex-shrink-0">{icon}</span>
      <span className="text-xs text-muted-foreground w-28 flex-shrink-0">{label}</span>
      <span className="text-sm font-medium flex-1">{value}</span>
    </div>
  );
}
