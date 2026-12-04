import { useFieldSettings } from "@/hooks/useFieldSettings";
import { DOCUMENTS_SCOPE } from "@/lib/fieldSettings";
import { 
  FileText, 
  Biohazard, 
  Radar, 
  ClipboardList, 
  Droplet, 
  FileCheck, 
  DollarSign,
  Search,
  ChevronRight,
  Scissors,
  Activity,
  Heart,
  Workflow,
  Sparkles,
  Download,
  FileX
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { toast } from "sonner";
import { AppPageHeader } from "@/components/AppPageHeader";
import termoConsentimentoGuaras from "@/assets/documents/termo-consentimento-guaras.pdf.asset.json";
import { downloadTermoRecusa } from "@/utils/termoRecusa";


export default function DocumentsPage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");

  const documents = [
    { 
      id: "sepse", 
      title: "Protocolo SEPSE", 
      description: "Protocolo institucional para manejo de sepse e choque séptico",
      route: "/sepsis-protocol",
      icon: Biohazard,
      color: "text-red-500",
      bgColor: "bg-red-500/10"
    },
    {
      id: "protocolo-us",
      title: "Protocolo US",
      description: "Protocolo institucional de ultrassonografia",
      route: "/documents/protocolo-us",
      icon: Radar,
      color: "text-sky-500",
      bgColor: "bg-sky-500/10"
    },
    { 
      id: "controle-glicemico", 
      title: "Controle Glicêmico", 
      description: "Protocolo de insulina e controle glicêmico",
      route: "/documents/controle-glicemico",
      icon: Activity,
      color: "text-emerald-500",
      bgColor: "bg-emerald-500/10"
    },
    { 
      id: "cuidados-paliativos", 
      title: "Cuidados Paliativos", 
      description: "Termo de aceite de tratamento em cuidados paliativos",
      route: "/documents/cuidados-paliativos",
      icon: Heart,
      color: "text-pink-500",
      bgColor: "bg-pink-500/10"
    },
    { 
      id: "fluxo-paliativacao", 
      title: "Fluxo de Paliativação", 
      description: "Orientações sobre paliativação e transferência UTI",
      route: "/documents/fluxo-paliativacao",
      icon: Workflow,
      color: "text-violet-500",
      bgColor: "bg-violet-500/10"
    },
    { 
      id: "tomografias", 
      title: "Tomografias", 
      description: "Questionários e documentos para exames tomográficos",
      route: "/documents/tomografias",
      icon: Radar,
      color: "text-blue-500",
      bgColor: "bg-blue-500/10"
    },
    { 
      id: "opme", 
      title: "Listas OPME", 
      description: "Órteses, Próteses e Materiais Especiais",
      route: "/documents/opme",
      icon: ClipboardList,
      color: "text-purple-500",
      bgColor: "bg-purple-500/10"
    },
    { 
      id: "hemoderivados", 
      title: "Hemoderivados", 
      description: "Solicitações e termos de hemotransfusão",
      route: "/documents/hemoderivados",
      icon: Droplet,
      color: "text-rose-500",
      bgColor: "bg-rose-500/10"
    },
    { 
      id: "regulacoes", 
      title: "Regulações SUS", 
      description: "Documentos para regulação e solicitações SUS",
      route: "/documents/regulacoes",
      icon: FileCheck,
      color: "text-green-500",
      bgColor: "bg-green-500/10"
    },
    { 
      id: "alto-custo", 
      title: "Alto Custo", 
      description: "Solicitações de medicamentos e procedimentos de alto custo",
      route: "/documents/alto-custo",
      icon: DollarSign,
      color: "text-amber-500",
      bgColor: "bg-amber-500/10"
    },
    { 
      id: "sadt", 
      title: "SADT", 
      description: "Serviço Auxiliar de Diagnóstico e Terapia",
      route: "/documents/sadt",
      icon: ClipboardList,
      color: "text-cyan-500",
      bgColor: "bg-cyan-500/10"
    },
    { 
      id: "priorizacao-cirurgica", 
      title: "Priorização Cirúrgica", 
      description: "Classificação de procedimentos cirúrgicos por prioridade",
      route: "/documents/priorizacao-cirurgica",
      icon: Scissors,
      color: "text-orange-500",
      bgColor: "bg-orange-500/10"
    },
  ];

  // Só as categorias que a gestão atribuiu a esta instituição.
  const { showField } = useFieldSettings();
  const filteredDocuments = documents.filter((doc) => showField(DOCUMENTS_SCOPE, doc.id)).filter(doc =>
    doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    doc.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const downloadFile = (href: string, name: string) => {
    const link = document.createElement("a");
    link.href = href;
    link.download = name;
    link.click();
  };

  // Modelos e termos de download direto (um clique).
  const quickDownloads = [
    {
      id: "admissao", title: "Modelo de Admissão / Evolução", tag: "Modelo", icon: Sparkles,
      description: "Modelo padronizado para admissão e evolução médica",
      run: () => downloadFile("/documents/modelo-admissao-evolucao.odt", "MODELO_DE_ADMISSAO-EVOLUCAO.odt"),
    },
    {
      id: "evolucao-uti", title: "Evolução Médica UTI Adulto", tag: "UTI", icon: Activity,
      description: "Modelo estruturado para evolução diária da UTI Adulto",
      run: () => downloadFile("/documents/evolucao-medica-rotina-uti.docx", "EVOLUCAO_MEDICA_UTI_ADULTO.docx"),
    },
    {
      id: "consentimento", title: "Termo de Consentimento Livre e Esclarecido", tag: "Termo", icon: FileCheck,
      description: "Consentimento do paciente ou responsável legal (PDF)",
      run: () => downloadFile(termoConsentimentoGuaras.url, "TERMO_DE_CONSENTIMENTO_GUARAS.pdf"),
    },
    {
      id: "recusa", title: "Termo de Recusa de Tratamento", tag: "Termo", icon: FileX,
      description: "Recusa de tratamento (PDF, já com a data do dia)",
      run: async () => {
        try {
          await downloadTermoRecusa();
        } catch (e: any) {
          toast.error("Não foi possível baixar o termo", { description: e?.message || "Tente novamente." });
        }
      },
    },
  ];
  const q = searchQuery.toLowerCase();
  const filteredDownloads = quickDownloads.filter((d) => d.title.toLowerCase().includes(q) || d.description.toLowerCase().includes(q));

  const SECTION_LABEL = "text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";
  const TILE =
    "app-glass-surface group flex w-full items-center gap-3 rounded-2xl border border-border/60 p-3.5 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";
  const TILE_ICON =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors duration-300 group-hover:bg-primary group-hover:text-primary-foreground";

  return (
    <div>
      <AppPageHeader title="Documentos" icon={FileText} />
      <div className="mx-auto w-full max-w-[1600px] space-y-6 px-3 py-4 sm:px-6 md:px-8 md:py-6">
        {/* Título + busca na mesma linha */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-tight text-foreground md:text-xl">Central de documentos</h2>
            <p className="text-sm text-muted-foreground">
              {quickDownloads.length} modelos de download direto · {documents.length} categorias
            </p>
          </div>
          <div className="app-glass-surface flex w-full items-center gap-2 rounded-2xl border border-border/60 px-3.5 md:w-[26rem]">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Buscar documento ou categoria..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-11 flex-1 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
            />
          </div>
        </div>

        {filteredDownloads.length > 0 && (
          <section className="space-y-2.5">
            <p className={SECTION_LABEL}>Download direto</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
              {filteredDownloads.map((d) => (
                <button key={d.id} onClick={d.run} className={TILE}>
                  <span className={TILE_ICON}><d.icon className="h-5 w-5" /></span>
                  <span className="relative min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-foreground">{d.title}</span>
                      <Badge variant="outline" className="shrink-0 border-border/70 px-1.5 py-0 text-[9px] font-medium uppercase tracking-wide text-muted-foreground">{d.tag}</Badge>
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">{d.description}</span>
                  </span>
                  <Download className="relative h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-2.5">
          <p className={SECTION_LABEL}>Categorias</p>
          {filteredDocuments.length === 0 ? (
            filteredDownloads.length === 0 && (
              <div className="app-glass-surface flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 py-14">
                <Search className="mb-3 h-10 w-10 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">Nenhum documento encontrado com esse termo</p>
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {filteredDocuments.map((doc) => (
                <button key={doc.id} onClick={() => navigate(doc.route)} className={TILE}>
                  <span className={TILE_ICON}><doc.icon className="h-5 w-5" /></span>
                  <span className="relative min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">{doc.title}</span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">{doc.description}</span>
                  </span>
                  <ChevronRight className="relative h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-primary" />
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
