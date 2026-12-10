import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Calendar, Camera, Download, FileArchive, FileImage, FileText, Folder, FolderOpen, FolderPlus, Inbox,
  Loader2, MoreVertical, Pencil, Search, Trash2, Upload, User, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useHospital } from "@/contexts/HospitalContext";
import { getDepartmentLabel, useDepartment } from "@/contexts/DepartmentContext";
import { HospitalFile, useHospitalFiles } from "@/hooks/useHospitalFiles";
import {
  compressImage, convertImage, downloadFile, formatBytes, imagesToPdf, pdfToImages, reducePdf, ImageFormat,
} from "@/utils/fileConverters";
import {
  buildTags, fileDay, filterFiles, folderCounts, formatDay, isoDay, knownPatients, presetRange, readMeta,
} from "@/utils/repositoryMeta";
import { cn } from "@/lib/utils";

const BRAND = "PassoMed";
const ACCEPT = "image/*,application/pdf,.doc,.docx,.xls,.xlsx,.csv,.txt";
const MAX_BYTES = 25 * 1024 * 1024;

type Period = "any" | "today" | "7d" | "30d" | "custom";
interface MetaForm { folder: string; patient: string; docDate: string; description: string; tags: string }

const iconFor = (mime?: string | null) =>
  !mime ? FileArchive : mime.startsWith("image/") ? FileImage : mime.includes("pdf") ? FileText : FileArchive;

const FIELD_LABEL = "text-[11px] font-semibold uppercase tracking-wide text-muted-foreground";

/** Campos de organização do arquivo (pasta, paciente, data, descrição, etiquetas), usados no envio e na edição. */
function MetaFields({ form, onChange, folders, patients }: {
  form: MetaForm; onChange: (patch: Partial<MetaForm>) => void; folders: string[]; patients: string[];
}) {
  return (
    <div className="space-y-3">
      <div>
        <Label className={FIELD_LABEL}>Pasta</Label>
        <Input list="repo-folders" value={form.folder} onChange={(e) => onChange({ folder: e.target.value })} placeholder="Sem pasta (ou digite para criar)" className="mt-1 h-9 uppercase" />
        <datalist id="repo-folders">{folders.map((f) => <option key={f} value={f} />)}</datalist>
      </div>
      <div className="grid grid-cols-[1fr_9.5rem] gap-2">
        <div>
          <Label className={FIELD_LABEL}>Paciente (opcional)</Label>
          <Input list="repo-patients" value={form.patient} onChange={(e) => onChange({ patient: e.target.value })} placeholder="Nome do paciente" className="mt-1 h-9 uppercase" />
          <datalist id="repo-patients">{patients.map((p) => <option key={p} value={p} />)}</datalist>
        </div>
        <div>
          <Label className={FIELD_LABEL}>Data do documento</Label>
          <Input type="date" value={form.docDate} onChange={(e) => onChange({ docDate: e.target.value })} className="mt-1 h-9" />
        </div>
      </div>
      <div>
        <Label className={FIELD_LABEL}>Descrição</Label>
        <Textarea value={form.description} onChange={(e) => onChange({ description: e.target.value })} rows={2} className="mt-1" />
      </div>
      <div>
        <Label className={FIELD_LABEL}>Etiquetas (separadas por vírgula)</Label>
        <Input value={form.tags} onChange={(e) => onChange({ tags: e.target.value })} placeholder="exame, raio-x, protocolo" className="mt-1 h-9" />
      </div>
    </div>
  );
}

/**
 * Repositório do setor: arquivos compartilhados pela equipe, organizados em pastas e
 * encontrados por nome, paciente e data. O setor em foco é o mesmo do mapa de leitos.
 */
export default function RepositoryPage() {
  const { files, isLoading, upload, isUploading, remove, update, isUpdating, getSignedUrl } = useHospitalFiles();
  const { user } = useAuth();
  const { currentHospital } = useHospital();
  const { currentDepartment } = useDepartment();
  const sectorLabel = getDepartmentLabel(currentDepartment);

  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const [allSectors, setAllSectors] = useState(false);
  const [folder, setFolder] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState("");
  const [patient, setPatient] = useState("");
  const [period, setPeriod] = useState<Period>("any");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [extraFolders, setExtraFolders] = useState<string[]>([]);
  const [newFolder, setNewFolder] = useState<string | null>(null);

  const [pending, setPending] = useState<File[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadForm, setUploadForm] = useState<MetaForm>({ folder: "", patient: "", docDate: isoDay(new Date()), description: "", tags: "" });
  const [editing, setEditing] = useState<HospitalFile | null>(null);
  const [editForm, setEditForm] = useState<MetaForm>({ folder: "", patient: "", docDate: "", description: "", tags: "" });

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<HospitalFile | null>(null);
  const [working, setWorking] = useState<string | null>(null);
  const [compressTarget, setCompressTarget] = useState<File | null>(null);
  const [quality, setQuality] = useState(0.7);
  const [maxDim, setMaxDim] = useState(2000);

  useEffect(() => {
    const previous = document.title;
    document.title = `Repositório | ${BRAND}`;
    return () => { document.title = previous; };
  }, []);

  const sector = allSectors ? null : currentDepartment;

  // Pastas criadas e ainda vazias ficam guardadas neste navegador até receberem o primeiro arquivo.
  const foldersKey = `repo.folders.${currentHospital?.id ?? "x"}.${currentDepartment}`;
  useEffect(() => {
    try { setExtraFolders(JSON.parse(localStorage.getItem(foldersKey) || "[]")); } catch { setExtraFolders([]); }
    setFolder(undefined);
  }, [foldersKey]);

  const counts = useMemo(() => folderCounts(files, sector), [files, sector]);
  const folderNames = useMemo(() => {
    const names = new Set(counts.folders.map((f) => f.name));
    if (!allSectors) extraFolders.forEach((f) => names.add(f));
    return [...names].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [counts, extraFolders, allSectors]);
  const countOf = (name: string) => counts.folders.find((f) => f.name === name)?.count ?? 0;

  const range = useMemo(() => {
    if (period === "any") return {};
    if (period === "custom") return { from: from || undefined, to: to || undefined };
    return presetRange(period);
  }, [period, from, to]);

  const visible = useMemo(
    () => filterFiles(files, { sector, folder, query: search, patient, ...range }),
    [files, sector, folder, search, patient, range],
  );
  const hasFilters = !!search || !!patient || period !== "any";

  // Sugestões de paciente: quem já tem arquivo e quem está internado no setor agora.
  const { data: bedPatients = [] } = useQuery({
    queryKey: ["repo-patients", currentHospital?.id, currentDepartment],
    enabled: !!currentHospital?.id,
    staleTime: 60_000,
    queryFn: async () => {
      const { data } = await supabase.from("patients").select("name").eq("hospital_unit_id", currentHospital!.id).eq("department", currentDepartment).neq("name", "");
      return (data ?? []).map((p) => String(p.name || "").trim().toUpperCase()).filter(Boolean);
    },
  });
  const patientOptions = useMemo(
    () => [...new Set([...knownPatients(files, sector), ...bedPatients])].sort((a, b) => a.localeCompare(b, "pt-BR")),
    [files, sector, bedPatients],
  );

  const addPending = useCallback((list: FileList | File[]) => {
    const accepted = Array.from(list).filter((f) => {
      if (f.size > MAX_BYTES) { toast.error(`"${f.name}" passa de 25 MB`); return false; }
      return true;
    });
    if (!accepted.length) return;
    setPending((prev) => [...prev, ...accepted]);
    setUploadForm((form) => ({ ...form, folder: form.folder || folder || "", patient: form.patient || patient }));
    setUploadOpen(true);
  }, [folder, patient]);

  const resetUpload = () => {
    setPending([]);
    setUploadForm({ folder: "", patient: "", docDate: isoDay(new Date()), description: "", tags: "" });
  };

  const tagsOf = (form: MetaForm, fileSector: string) =>
    buildTags({ sector: fileSector, folder: form.folder, patient: form.patient, docDate: form.docDate, tags: form.tags.split(",") });

  const handleUpload = async () => {
    try {
      const tags = tagsOf(uploadForm, currentDepartment);
      for (const f of pending) await upload({ file: f, description: uploadForm.description, tags });
      const used = uploadForm.folder.trim().toUpperCase();
      if (used) setFolder(used);
      resetUpload();
      setUploadOpen(false);
    } catch { /* o aviso de erro já aparece pelo envio */ }
  };

  const createFolder = () => {
    const name = (newFolder ?? "").replace(/\s+/g, " ").trim().toUpperCase();
    setNewFolder(null);
    if (!name) return;
    if (!folderNames.includes(name)) {
      const next = [...extraFolders, name];
      setExtraFolders(next);
      try { localStorage.setItem(foldersKey, JSON.stringify(next)); } catch { /* sem armazenamento */ }
    }
    setFolder(name);
  };

  const startEdit = (f: HospitalFile) => {
    const meta = readMeta(f.tags);
    setEditForm({ folder: meta.folder, patient: meta.patient, docDate: meta.docDate, description: f.description || "", tags: meta.tags.join(", ") });
    setEditing(f);
  };
  const saveEdit = async () => {
    if (!editing) return;
    try {
      // Arquivo antigo sem setor passa a pertencer ao setor em que foi organizado.
      await update({ id: editing.id, description: editForm.description.trim() || null, tags: tagsOf(editForm, readMeta(editing.tags).sector || currentDepartment) });
      setEditing(null);
    } catch { /* aviso já exibido */ }
  };

  const canChange = (f: HospitalFile) => f.uploaded_by === user?.id;

  const openPreview = async (f: HospitalFile) => {
    try {
      setPreviewUrl(await getSignedUrl(f.storage_path));
      setPreviewFile(f);
    } catch { toast.error("Não foi possível abrir o arquivo"); }
  };
  const fetchAsFile = async (f: HospitalFile): Promise<File> => {
    const blob = await (await fetch(await getSignedUrl(f.storage_path))).blob();
    return new File([blob], f.file_name, { type: f.mime_type || blob.type });
  };
  const run = async (id: string, job: () => Promise<void>) => {
    setWorking(id);
    try { await job(); } catch (e) { toast.error((e as Error).message || "Não foi possível concluir"); } finally { setWorking(null); }
  };
  const downloadOriginal = (f: HospitalFile) => run(f.id, async () => downloadFile(await fetchAsFile(f), f.file_name));
  const doConvert = (f: HospitalFile, target: ImageFormat) => run(f.id, async () => { downloadFile(await convertImage(await fetchAsFile(f), target)); toast.success("Convertido"); });
  const doPdfToImages = (f: HospitalFile) => run(f.id, async () => { const imgs = await pdfToImages(await fetchAsFile(f)); imgs.forEach((i) => downloadFile(i)); toast.success(`${imgs.length} página(s) extraídas`); });
  const doReducePdf = (f: HospitalFile) => run(f.id, async () => { downloadFile(await reducePdf(await fetchAsFile(f))); toast.success("PDF otimizado"); });
  const mergePendingToPdf = () => run("merge", async () => downloadFile(await imagesToPdf(pending.filter((f) => f.type.startsWith("image/")))));
  const runCompress = () => compressTarget && run("cmp", async () => {
    const out = await compressImage(compressTarget, { quality, maxWidthOrHeight: maxDim, maxSizeMB: 5 });
    downloadFile(out, `compactada_${out.name}`);
    toast.success(`De ${formatBytes(compressTarget.size)} para ${formatBytes(out.size)}`);
    setCompressTarget(null);
  });
  const askRemove = (f: HospitalFile) =>
    toast(`Remover "${f.file_name}"?`, { description: "O arquivo sai do repositório de toda a equipe.", action: { label: "Remover", onClick: () => { void remove(f); } } });

  const folderButton = (key: string, label: string, count: number, value: string | undefined, Icon = Folder) => {
    const active = folder === value;
    return (
      <button
        key={key}
        type="button"
        onClick={() => setFolder(value)}
        aria-pressed={active}
        className={cn(
          "flex shrink-0 items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors md:w-full",
          active ? "bg-primary/10 font-semibold text-primary" : "text-foreground hover:bg-muted",
        )}
      >
        {active && Icon === Folder ? <FolderOpen className="h-4 w-4 shrink-0" /> : <Icon className="h-4 w-4 shrink-0 opacity-70" />}
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <span className={cn("text-xs tabular-nums", active ? "text-primary" : "text-muted-foreground")}>{count}</span>
      </button>
    );
  };

  return (
    <div
      className="app-glass-scope container relative mx-auto max-w-7xl px-3 py-4 md:px-4 md:py-6"
      onPaste={(e) => { if (e.clipboardData.files?.length) addPending(e.clipboardData.files); }}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setDragging(false); }}
      onDrop={(e) => { e.preventDefault(); setDragging(false); if (e.dataTransfer.files?.length) addPending(e.dataTransfer.files); }}
    >
      {dragging && (
        <div className="pointer-events-none absolute inset-2 z-20 grid place-items-center rounded-2xl border-2 border-dashed border-primary bg-primary/5 backdrop-blur-[1px]">
          <p className="flex items-center gap-2 text-sm font-semibold text-primary"><Upload className="h-5 w-5" /> Solte para enviar ao repositório</p>
        </div>
      )}

      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Repositório do setor</p>
          <h1 className="truncate text-xl font-bold tracking-tight md:text-2xl">{allSectors ? "Todos os setores" : sectorLabel}</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">Arquivos compartilhados pela equipe. Arraste, cole ou envie; até 25 MB por arquivo.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-border p-0.5 text-xs" role="group" aria-label="Abrangência">
            {[{ all: false, label: "Este setor" }, { all: true, label: "Todos" }].map((o) => (
              <button
                key={o.label}
                type="button"
                onClick={() => { setAllSectors(o.all); setFolder(undefined); }}
                aria-pressed={allSectors === o.all}
                className={cn("rounded-md px-2.5 py-1.5 font-medium transition-colors", allSectors === o.all ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                {o.label}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" className="h-9 md:hidden" onClick={() => cameraRef.current?.click()}><Camera className="mr-1.5 h-4 w-4" />Foto</Button>
          <Button size="sm" className="h-9" onClick={() => inputRef.current?.click()}><Upload className="mr-1.5 h-4 w-4" />Enviar arquivos</Button>
          <input ref={inputRef} type="file" className="hidden" multiple accept={ACCEPT} onChange={(e) => { if (e.target.files) addPending(e.target.files); e.target.value = ""; }} />
          <input ref={cameraRef} type="file" className="hidden" accept="image/*" capture="environment" onChange={(e) => { if (e.target.files) addPending(e.target.files); e.target.value = ""; }} />
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-[15rem_1fr]">
        {/* Pastas */}
        <aside className="min-w-0">
          <div className="notes-scroll flex gap-1 overflow-x-auto rounded-xl border border-border/60 bg-card/60 p-1.5 md:flex-col md:overflow-visible">
            {folderButton("all", "Todos os arquivos", counts.total, undefined, Inbox)}
            {folderNames.map((name) => folderButton(name, name, countOf(name), name))}
            {counts.loose > 0 && folderNames.length > 0 && folderButton("loose", "Sem pasta", counts.loose, "", FileArchive)}
            {!allSectors && (newFolder === null ? (
              <button type="button" onClick={() => setNewFolder("")} className="flex shrink-0 items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:w-full">
                <FolderPlus className="h-4 w-4 shrink-0" /> Nova pasta
              </button>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); createFolder(); }} className="flex shrink-0 items-center gap-1 px-1 py-1 md:w-full">
                <Input autoFocus value={newFolder} onChange={(e) => setNewFolder(e.target.value)} onBlur={createFolder} onKeyDown={(e) => { if (e.key === "Escape") setNewFolder(null); }} placeholder="Nome da pasta" className="h-8 min-w-[9rem] text-sm uppercase" />
              </form>
            ))}
          </div>
        </aside>

        <section className="min-w-0">
          {/* Filtros */}
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[12rem] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Buscar por nome, descrição ou etiqueta" value={search} onChange={(e) => setSearch(e.target.value)} className="h-9 pl-9" aria-label="Buscar arquivos" />
            </div>
            <div className="relative w-full sm:w-52">
              <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input list="repo-filter-patients" placeholder="Paciente" value={patient} onChange={(e) => setPatient(e.target.value)} className="h-9 pl-9 uppercase placeholder:normal-case" aria-label="Filtrar por paciente" />
              <datalist id="repo-filter-patients">{patientOptions.map((p) => <option key={p} value={p} />)}</datalist>
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-border p-0.5 text-xs" role="group" aria-label="Período">
              <Calendar className="ml-1.5 h-3.5 w-3.5 text-muted-foreground" />
              {([["any", "Qualquer data"], ["today", "Hoje"], ["7d", "7 dias"], ["30d", "30 dias"], ["custom", "Período"]] as [Period, string][]).map(([value, label]) => (
                <button key={value} type="button" onClick={() => setPeriod(value)} aria-pressed={period === value} className={cn("rounded-md px-2 py-1.5 font-medium transition-colors", period === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
                  {label}
                </button>
              ))}
            </div>
            {period === "custom" && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 w-[9.5rem]" aria-label="Data inicial" />
                até
                <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 w-[9.5rem]" aria-label="Data final" />
              </div>
            )}
          </div>

          <div className="mb-3 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {visible.length} {visible.length === 1 ? "arquivo" : "arquivos"}
              {folder ? <> em <strong className="font-semibold text-foreground">{folder}</strong></> : folder === "" ? " sem pasta" : ""}
            </span>
            {hasFilters && (
              <button type="button" onClick={() => { setSearch(""); setPatient(""); setPeriod("any"); setFrom(""); setTo(""); }} className="inline-flex items-center gap-1 hover:text-foreground">
                <X className="h-3 w-3" /> Limpar filtros
              </button>
            )}
          </div>

          {isLoading ? (
            <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : visible.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-4 py-14 text-center">
              <Inbox className="mx-auto mb-3 h-8 w-8 text-muted-foreground/60" />
              <p className="text-sm font-medium">{hasFilters ? "Nenhum arquivo com esses filtros" : folder ? "Pasta vazia" : "Nenhum arquivo ainda"}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {hasFilters ? "Ajuste a busca, o paciente ou o período." : "Arraste arquivos para cá, cole da área de transferência ou use Enviar arquivos."}
              </p>
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {visible.map((f) => {
                const meta = readMeta(f.tags);
                const Icon = iconFor(f.mime_type);
                const isImg = !!f.mime_type?.startsWith("image/");
                const isPdf = !!f.mime_type?.includes("pdf");
                return (
                  <li key={f.id} className="group overflow-hidden rounded-xl border border-border/60 bg-card transition-shadow hover:shadow-md">
                    <button type="button" onClick={() => openPreview(f)} className="relative flex aspect-[3/2] w-full items-center justify-center bg-muted/30" title="Abrir">
                      {isImg ? <ThumbImg path={f.storage_path} getUrl={getSignedUrl} /> : <Icon className="h-10 w-10 text-muted-foreground/70" />}
                      {working === f.id && <span className="absolute inset-0 grid place-items-center bg-background/70"><Loader2 className="h-5 w-5 animate-spin" /></span>}
                    </button>
                    <div className="space-y-1 p-2.5">
                      <div className="flex items-start gap-1">
                        <p className="min-w-0 flex-1 truncate text-xs font-semibold" title={f.file_name}>{f.file_name}</p>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button type="button" className="-mr-1 -mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={`Ações de ${f.file_name}`}>
                              <MoreVertical className="h-3.5 w-3.5" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => downloadOriginal(f)}><Download className="mr-2 h-4 w-4" />Baixar</DropdownMenuItem>
                            {canChange(f) && <DropdownMenuItem onClick={() => startEdit(f)}><Pencil className="mr-2 h-4 w-4" />Organizar (pasta, paciente, data)</DropdownMenuItem>}
                            {isImg && <>
                              <DropdownMenuSeparator />
                              <DropdownMenuLabel className="text-xs">Converter imagem</DropdownMenuLabel>
                              <DropdownMenuItem onClick={() => doConvert(f, "image/png")}>Para PNG</DropdownMenuItem>
                              <DropdownMenuItem onClick={() => doConvert(f, "image/jpeg")}>Para JPG</DropdownMenuItem>
                              <DropdownMenuItem onClick={() => doConvert(f, "image/webp")}>Para WEBP</DropdownMenuItem>
                              <DropdownMenuItem onClick={() => run(f.id, async () => setCompressTarget(await fetchAsFile(f)))}>Reduzir tamanho</DropdownMenuItem>
                            </>}
                            {isPdf && <>
                              <DropdownMenuSeparator />
                              <DropdownMenuLabel className="text-xs">PDF</DropdownMenuLabel>
                              <DropdownMenuItem onClick={() => doReducePdf(f)}>Reduzir PDF</DropdownMenuItem>
                              <DropdownMenuItem onClick={() => doPdfToImages(f)}>Extrair páginas (PNG)</DropdownMenuItem>
                            </>}
                            {canChange(f) && <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onClick={() => askRemove(f)} className="text-destructive focus:text-destructive"><Trash2 className="mr-2 h-4 w-4" />Remover</DropdownMenuItem>
                            </>}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                      {meta.patient && (
                        <button type="button" onClick={() => setPatient(meta.patient)} className="flex max-w-full items-center gap-1 text-[11px] font-medium text-primary hover:underline" title="Ver arquivos deste paciente">
                          <User className="h-3 w-3 shrink-0" /><span className="truncate">{meta.patient}</span>
                        </button>
                      )}
                      <p className="flex flex-wrap items-center gap-x-1.5 text-[10px] text-muted-foreground">
                        <span className="tabular-nums">{formatDay(fileDay(f, meta))}</span>
                        <span aria-hidden>·</span>
                        <span>{formatBytes(f.size_bytes)}</span>
                        {folder === undefined && meta.folder && <><span aria-hidden>·</span><span className="truncate">{meta.folder}</span></>}
                        {allSectors && meta.sector && <><span aria-hidden>·</span><span className="truncate">{getDepartmentLabel(meta.sector)}</span></>}
                      </p>
                      {meta.tags.length > 0 && (
                        <p className="flex flex-wrap gap-1">
                          {meta.tags.slice(0, 3).map((t) => <span key={t} className="rounded border border-border/70 px-1 text-[9px] font-medium text-muted-foreground">{t}</span>)}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Envio: painel lateral */}
      <Sheet open={uploadOpen} onOpenChange={(o) => { setUploadOpen(o); if (!o && !isUploading) resetUpload(); }}>
        <SheetContent side="right" className="side-flow flex w-[min(28rem,96vw)] flex-col gap-0 p-0 sm:max-w-none">
          <SheetHeader className="space-y-1 border-b border-border/50 px-5 py-4 text-left">
            <SheetTitle className="text-base">Enviar ao repositório</SheetTitle>
            <SheetDescription className="text-xs">
              {pending.length} {pending.length === 1 ? "arquivo" : "arquivos"} para <strong className="font-semibold text-foreground">{sectorLabel}</strong>. A organização abaixo vale para todos.
            </SheetDescription>
          </SheetHeader>
          <div className="notes-scroll flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <ul className="space-y-1">
              {pending.map((f, i) => (
                <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-md border border-border/60 px-2 py-1.5 text-xs">
                  <span className="min-w-0 flex-1 truncate">{f.name}</span>
                  <span className="shrink-0 text-muted-foreground">{formatBytes(f.size)}</span>
                  <button type="button" onClick={() => setPending((p) => p.filter((_, j) => j !== i))} className="shrink-0 text-muted-foreground hover:text-destructive" aria-label={`Tirar ${f.name}`}><X className="h-3.5 w-3.5" /></button>
                </li>
              ))}
            </ul>
            <MetaFields form={uploadForm} onChange={(patch) => setUploadForm((f) => ({ ...f, ...patch }))} folders={folderNames} patients={patientOptions} />
            {pending.filter((f) => f.type.startsWith("image/")).length > 1 && (
              <Button variant="outline" size="sm" onClick={mergePendingToPdf} disabled={working === "merge"}>
                {working === "merge" && <Loader2 className="mr-2 h-3 w-3 animate-spin" />}Juntar as imagens em um PDF (baixar)
              </Button>
            )}
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-border/50 px-5 py-3">
            <Button variant="ghost" onClick={() => { setUploadOpen(false); resetUpload(); }} disabled={isUploading}>Cancelar</Button>
            <Button onClick={handleUpload} disabled={isUploading || pending.length === 0}>
              {isUploading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Upload className="mr-1.5 h-4 w-4" />}Enviar
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Organizar arquivo: painel lateral */}
      <Sheet open={!!editing} onOpenChange={(o) => { if (!o) setEditing(null); }}>
        <SheetContent side="right" className="side-flow flex w-[min(28rem,96vw)] flex-col gap-0 p-0 sm:max-w-none">
          <SheetHeader className="space-y-1 border-b border-border/50 px-5 py-4 text-left">
            <SheetTitle className="text-base">Organizar arquivo</SheetTitle>
            <SheetDescription className="truncate text-xs">{editing?.file_name}</SheetDescription>
          </SheetHeader>
          <div className="notes-scroll flex-1 overflow-y-auto px-5 py-4">
            <MetaFields form={editForm} onChange={(patch) => setEditForm((f) => ({ ...f, ...patch }))} folders={folderNames} patients={patientOptions} />
            {editing && (
              <p className="mt-4 text-[11px] text-muted-foreground">
                Enviado por {editing.uploaded_by_name || "usuário"} em {formatDay(fileDay({ ...editing, tags: [] }))}.
              </p>
            )}
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-border/50 px-5 py-3">
            <Button variant="ghost" onClick={() => setEditing(null)} disabled={isUpdating}>Cancelar</Button>
            <Button onClick={saveEdit} disabled={isUpdating}>{isUpdating && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}Salvar</Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Visualização */}
      <Dialog open={!!previewUrl} onOpenChange={(o) => { if (!o) { setPreviewUrl(null); setPreviewFile(null); } }}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-auto">
          <DialogHeader>
            <DialogTitle className="truncate">{previewFile?.file_name}</DialogTitle>
            {previewFile?.description && <DialogDescription>{previewFile.description}</DialogDescription>}
          </DialogHeader>
          {previewUrl && previewFile && (
            previewFile.mime_type?.startsWith("image/") ? (
              <img src={previewUrl} alt={previewFile.file_name} className="mx-auto h-auto max-w-full" />
            ) : previewFile.mime_type?.includes("pdf") ? (
              <iframe src={previewUrl} className="h-[70vh] w-full" title={previewFile.file_name} />
            ) : (
              <div className="py-8 text-center">
                <Button onClick={() => downloadOriginal(previewFile)}><Download className="mr-2 h-4 w-4" />Baixar para visualizar</Button>
              </div>
            )
          )}
        </DialogContent>
      </Dialog>

      {/* Reduzir imagem */}
      <Dialog open={!!compressTarget} onOpenChange={(o) => { if (!o) setCompressTarget(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reduzir imagem</DialogTitle>
            <DialogDescription>Original: {compressTarget ? formatBytes(compressTarget.size) : ""}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Qualidade: {Math.round(quality * 100)}%</Label>
              <Slider value={[quality * 100]} onValueChange={(v) => setQuality(v[0] / 100)} min={20} max={100} step={5} />
            </div>
            <div>
              <Label>Dimensão máxima: {maxDim}px</Label>
              <Slider value={[maxDim]} onValueChange={(v) => setMaxDim(v[0])} min={400} max={4000} step={100} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCompressTarget(null)}>Cancelar</Button>
            <Button onClick={runCompress} disabled={working === "cmp"}>{working === "cmp" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Reduzir e baixar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ThumbImg({ path, getUrl }: { path: string; getUrl: (p: string) => Promise<string> }) {
  const [url, setUrl] = useState<string | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { let alive = true; getUrl(path).then((u) => alive && setUrl(u)).catch(() => {}); return () => { alive = false; }; }, [path]);
  if (!url) return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />;
  return <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" />;
}
