import { useState, useEffect, useMemo } from "react";
import { passUnitGate, isGatedHost, UNIT_SELECT_URL, SWITCH_UNIT_URL } from "@/lib/unitGate";
import { useAuth } from "@/contexts/AuthContext";
import { useDepartment, DEPARTMENTS, Department, getDepartmentLabel } from "@/contexts/DepartmentContext";
import { useHospital } from "@/contexts/HospitalContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { LogIn, User, Lock, Sparkles, Building2, Eye, EyeOff, Shield, FileCheck, UserPlus, Users } from "lucide-react";
import { z } from "zod";
import { HmGlassTile, BrandMarks } from "@/components/brand/HmGlyph";
import { whitelabel } from "@/config/whitelabel";
import { LoadingScreen } from "@/components/LoadingScreen";
import { cn } from "@/lib/utils";
import { IndividualSignUpForm } from "@/components/IndividualSignUpForm";
import { ForgotPasswordForm } from "@/components/ForgotPasswordForm";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Validação: username só aceita letras maiúsculas (A-Z) e números
const loginSchema = z.object({
  username: z.string()
    .trim()
    .min(1, { message: "LOGIN OBRIGATÓRIO" })
    .max(50)
    .regex(/^[A-Z0-9.]+$/, { message: "APENAS LETRAS MAIÚSCULAS E NÚMEROS" }),
  password: z.string()
    .min(6, { message: "SENHA DEVE TER 6 CARACTERES" })
    .max(6, { message: "SENHA DEVE TER 6 CARACTERES" })
    .regex(/^[A-Z0-9]{6}$/, { message: "SENHA: 6 CARACTERES (LETRAS MAIÚSCULAS E/OU NÚMEROS)" }),
});

type AuthMode = "login" | "individual-signup" | "forgot-password";

const AUTH_PHOTOS = [1, 2, 3, 4, 5].map((n) => `/login-bg-${n}.jpg`);

/** Fundo do login: fotos que se alternam devagar, começando de uma diferente a cada visita. */
function AuthPhoto() {
  const [index, setIndex] = useState(() => {
    try {
      const next = (Number(localStorage.getItem("login.photo") ?? "-1") + 1) % AUTH_PHOTOS.length;
      localStorage.setItem("login.photo", String(next));
      return next;
    } catch { return 0; }
  });
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % AUTH_PHOTOS.length), 14000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div aria-hidden className="auth-photo">
      {AUTH_PHOTOS.map((src, i) => (
        <div key={src} className="auth-photo-layer" style={{ backgroundImage: i === index || i === (index + AUTH_PHOTOS.length - 1) % AUTH_PHOTOS.length ? `url(${src})` : undefined, opacity: i === index ? 1 : 0 }} />
      ))}
    </div>
  );
}

export default function AuthPage() {
  const { user, signIn } = useAuth();
  const { setCurrentDepartment } = useDepartment();
  const { states, hospitals, setCurrentHospital, isLoading: hospitalLoading } = useHospital();
  const navigate = useNavigate();
  // Primeiro filtro: sem o código da unidade conferido, volta para "Selecione sua unidade".
  const gateOk = useMemo(() => passUnitGate(), []);
  useEffect(() => {
    if (!gateOk && !user) window.location.replace(UNIT_SELECT_URL);
  }, [gateOk, user]);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showLoadingScreen, setShowLoadingScreen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 1024px)").matches : true
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia("(min-width: 1024px)");
    const handler = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }, []);
  
  const [loginData, setLoginData] = useState({
    username: "",
    password: "",
  });
  const [selectedState, setSelectedState] = useState<string>("");
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>("");
  const [selectedDepartment, setSelectedDepartment] = useState<Department>("URGÊNCIA E EMERGÊNCIA ADULTO");

  // Filter hospitals by selected state
  const filteredHospitals = selectedState 
    ? hospitals.filter(h => h.state_id === selectedState)
    : [];

  useEffect(() => {
    // Durante um login iniciado nesta tela, a animação conclui antes da
    // navegação. Este efeito permanece apenas para quem abre /auth já logado.
    if (user && !loading && !showLoadingScreen) {
      navigate("/");
    }
  }, [user, loading, showLoadingScreen, navigate]);

  // Fixar Estado (Maranhão) e Unidade (Hospital Guarás) automaticamente
  useEffect(() => {
    if (hospitalLoading || states.length === 0 || hospitals.length === 0) return;
    const ma = states.find(s => s.abbreviation === 'MA');
    if (ma && !selectedState) setSelectedState(ma.id);
    const guaras = hospitals.find(h =>
      h.name.toUpperCase().includes('GUARÁS') || h.name.toUpperCase().includes('GUARAS')
    );
    if (guaras && !selectedHospitalId) setSelectedHospitalId(guaras.id);
  }, [hospitalLoading, states, hospitals, selectedState, selectedHospitalId]);


  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    // Resolve Estado/Unidade automaticamente (Maranhão / Hospital Guarás)
    let stateId = selectedState;
    let hospitalId = selectedHospitalId;
    if (!stateId) {
      const ma = states.find(s => s.abbreviation === 'MA');
      if (ma) { stateId = ma.id; setSelectedState(ma.id); }
    }
    if (!hospitalId) {
      const guaras = hospitals.find(h =>
        h.name.toUpperCase().includes('GUARÁS') || h.name.toUpperCase().includes('GUARAS')
      );
      if (guaras) { hospitalId = guaras.id; setSelectedHospitalId(guaras.id); }
    }

    if (!stateId || !hospitalId) {
      if (hospitalLoading) {
        toast.error("AGUARDE, CARREGANDO UNIDADE HOSPITALAR...");
      } else {
        toast.error("UNIDADE HOSPITALAR INDISPONÍVEL. RECARREGUE A PÁGINA.");
      }
      return;
    }

    setLoading(true);

    try {
      const validated = loginSchema.parse(loginData);
      const { error } = await signIn(validated.username, validated.password);

      if (error) {
        if (error.message.includes("Invalid login credentials")) {
          toast.error("LOGIN OU SENHA INCORRETOS");
        } else {
          toast.error("ERRO AO FAZER LOGIN: " + error.message.toUpperCase());
        }
        setLoading(false);
      } else {
        // Set hospital and department after successful login
        const selectedHospital = hospitals.find(h => h.id === hospitalId);
        if (selectedHospital) {
          setCurrentHospital(selectedHospital);
        }
        setCurrentDepartment(selectedDepartment);
        toast.success("LOGIN REALIZADO COM SUCESSO");
        
        // Show loading screen before navigation
        setShowLoadingScreen(true);
      }
    } catch (err) {
      if (err instanceof z.ZodError) {
        toast.error(err.errors[0].message);
      } else {
        toast.error("ERRO AO VALIDAR DADOS");
      }
      setLoading(false);
    }
  };

  // Render individual signup form if that mode is selected
  if (!gateOk && !user) return null;

  if (authMode === "individual-signup") {
    return (
      <div className={cn(
        "min-h-screen bg-gradient-to-br from-[#013ba6] via-[#0146bd] to-[#0152d4] flex items-center justify-center p-4 relative overflow-hidden",
        "lg:p-0"
      )}>
        {/* Animated background elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 -left-32 w-[600px] h-[600px] bg-white/5 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-1/4 -right-32 w-[600px] h-[600px] bg-white/5 rounded-full blur-3xl animate-pulse [animation-delay:1.5s]" />
        </div>

        <div className="w-full max-w-md relative z-10">
          <div className="bg-white backdrop-blur-2xl rounded-2xl shadow-2xl shadow-black/30 p-6 border border-white/40">
            <IndividualSignUpForm
              onBack={() => setAuthMode("login")}
              onSuccess={() => setAuthMode("login")}
              selectedState={selectedState}
              selectedHospitalId={selectedHospitalId}
              selectedDepartment={selectedDepartment}
              onStateChange={setSelectedState}
              onHospitalChange={setSelectedHospitalId}
              onDepartmentChange={setSelectedDepartment}
            />
          </div>
        </div>
      </div>
    );
  }

  // Render forgot password form if that mode is selected
  if (authMode === "forgot-password") {
    return (
      <div className={cn(
        "min-h-screen bg-gradient-to-br from-[#013ba6] via-[#0146bd] to-[#0152d4] flex items-center justify-center p-4 relative overflow-hidden",
        "lg:p-0"
      )}>
        {/* Animated background elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 -left-32 w-[600px] h-[600px] bg-white/5 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-1/4 -right-32 w-[600px] h-[600px] bg-white/5 rounded-full blur-3xl animate-pulse [animation-delay:1.5s]" />
        </div>

        <div className="w-full max-w-md relative z-10">
          <div className="bg-white backdrop-blur-2xl rounded-2xl shadow-2xl shadow-black/30 p-6 border border-white/40">
            <ForgotPasswordForm onBack={() => setAuthMode("login")} />
          </div>
        </div>
      </div>
    );
  }

  // O reflexo do cartão de vidro acompanha o cursor.
  const followGlass = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    const b = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--ag-x", `${((e.clientX - b.left) / b.width) * 100}%`);
    e.currentTarget.style.setProperty("--ag-y", `${((e.clientY - b.top) / b.height) * 100}%`);
  };

  return (
    <>
      {showLoadingScreen && (
        <LoadingScreen 
          onComplete={() => navigate("/")} 
          duration={2500}
        />
      )}
      
      <div
        className={cn(
          "min-h-screen flex items-center justify-center p-4 relative overflow-hidden transition-opacity duration-500",
          "lg:p-0",
          showLoadingScreen && "opacity-0"
        )}
        style={{
          background:
            "radial-gradient(ellipse at center, #0152d4 0%, #0146bd 40%, #013ba6 75%, #01297a 100%)",
          paddingTop: "max(1rem, env(safe-area-inset-top))",
          paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
        }}
      >
        {/* Foto de fundo, bem discreta: fica atrás das luzes e partículas e some nas bordas.
            As fotos ficam em public/login-bg-1..5.jpg e se alternam (médica na UTI, médico na emergência). */}
        <AuthPhoto />
        {/* Animated background elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 -left-32 w-[600px] h-[600px] bg-white/5 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-1/4 -right-32 w-[600px] h-[600px] bg-white/5 rounded-full blur-3xl animate-pulse [animation-delay:1.5s]" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-white/3 rounded-full blur-3xl animate-pulse [animation-delay:3s]" />
          
          {/* Floating particles */}
          <div className="absolute top-[20%] left-[15%] w-2 h-2 bg-white/40 rounded-full animate-[float_6s_ease-in-out_infinite]" />
          <div className="absolute top-[40%] right-[20%] w-1.5 h-1.5 bg-white/30 rounded-full animate-[float_8s_ease-in-out_infinite_1s]" />
          <div className="absolute bottom-[30%] left-[25%] w-1 h-1 bg-white/50 rounded-full animate-[float_7s_ease-in-out_infinite_2s]" />
          <div className="absolute top-[60%] right-[30%] w-2 h-2 bg-white/35 rounded-full animate-[float_9s_ease-in-out_infinite_1.5s]" />
          <div className="absolute bottom-[20%] right-[15%] w-1.5 h-1.5 bg-white/45 rounded-full animate-[float_5s_ease-in-out_infinite_0.5s]" />
        </div>

        {/* Enhanced grid pattern */}
        <div 
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `
              linear-gradient(rgba(255,255,255,0.15) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255,255,255,0.15) 1px, transparent 1px)
            `,
            backgroundSize: '50px 50px',
            animation: 'drift 60s linear infinite'
          }}
        />

        {/* DESKTOP: Split-screen layout - only mounted when viewport >= lg */}
        {isDesktop && (
        <div className="hidden lg:flex w-full h-screen relative z-10">
          {/* Left Panel - Branding - more compact */}
          <div className="w-[45%] xl:w-1/2 flex flex-col items-center justify-center p-6 xl:p-10 relative">
            {/* Gradient orbs for left panel */}
            <div className="absolute top-[10%] left-[5%] w-48 h-48 bg-gradient-radial from-white/10 to-transparent rounded-full blur-2xl animate-[float_10s_ease-in-out_infinite]" />
            <div className="absolute bottom-[15%] right-[10%] w-64 h-64 bg-gradient-radial from-white/8 to-transparent rounded-full blur-3xl animate-[float_12s_ease-in-out_infinite_2s]" />
            
            <div className="auth-copy relative z-10 text-center max-w-md animate-in fade-in-0 slide-in-from-left-8 duration-1000">
              {/* Logo da rede removida a pedido */}
              
              {/* Brand Name - Logo Style - smaller */}
              <div className="animate-in fade-in-0 slide-in-from-bottom-4 duration-1000 delay-150 mb-5 flex items-center justify-center gap-6">
                <HmGlassTile className="h-[104px] w-[104px] xl:h-[120px] xl:w-[120px]" />
                <div className="relative flex flex-col items-start leading-[0.85]">
                  <h1 className="font-brand text-5xl xl:text-6xl tracking-wide lowercase text-white/95 drop-shadow-lg font-black">
                    hap
                  </h1>
                  <h1 className="font-brand text-5xl xl:text-6xl tracking-[0.08em] lowercase text-white/95 drop-shadow-lg" style={{ fontWeight: 100 }}>
                    map
                  </h1>
                  <BrandMarks onDark version={whitelabel.platform.version} className="absolute left-full top-0 ml-1.5 text-[11px]" />
                </div>
              </div>

              
              {/* Slogan - smaller */}
              <p className="text-white/60 text-sm xl:text-base font-light tracking-wide animate-in fade-in-0 slide-in-from-bottom-4 duration-1000 delay-300 mb-6 italic">
                {whitelabel.platform.slogan}
              </p>
              
              {/* Elegant divider - smaller */}
              <div className="flex items-center justify-center gap-3 mb-5 animate-in fade-in-0 duration-1000 delay-400">
                <div className="h-px w-12 bg-gradient-to-r from-transparent to-white/30" />
                <Sparkles className="h-3 w-3 text-white/40" />
                <div className="h-px w-12 bg-gradient-to-l from-transparent to-white/30" />
              </div>
              
              {/* Feature highlights - more compact */}
              <div className="space-y-3 text-left animate-in fade-in-0 slide-in-from-bottom-4 duration-1000 delay-500">
                {whitelabel.loginFeatures.map((feature, idx) => (
                  <div key={idx} className="flex items-center gap-3 text-white/60 hover:text-white/90 transition-colors duration-300 group">
                    <div className="h-8 w-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center group-hover:bg-white/10 group-hover:border-white/20 transition-all duration-300">
                      {idx === 0 ? <Building2 className="h-4 w-4" /> : idx === 1 ? <User className="h-4 w-4" /> : idx === 2 ? <Sparkles className="h-4 w-4" /> : <Shield className="h-4 w-4" />}
                    </div>
                    <span className="text-xs font-light tracking-wide">{feature}</span>
                  </div>
                ))}
              </div>
              
            </div>

            {/* Unified footer: credits + LGPD compliance in one line */}
            <div className="absolute bottom-4 left-0 right-0 flex items-center justify-center gap-3 px-4 animate-in fade-in-0 duration-1000 delay-700">
              <FileCheck className="h-3 w-3 text-green-400 shrink-0" />
              <p className="text-[9px] text-white/50 tracking-wide truncate">
                <span className="text-white/70 font-semibold">{whitelabel.compliance.complianceBadgeTitle}</span>
                <span className="mx-1.5 text-white/25">·</span>
                {whitelabel.compliance.legalReferences}
              </p>
              <span className="h-3 w-px bg-white/20 shrink-0" />
              <p className="text-[9px] text-white/40 tracking-wide shrink-0">
                <span className="uppercase tracking-[0.15em] text-white/30">{whitelabel.credits.developerLabel}</span>{" "}
                <span className="font-semibold text-white/60">{whitelabel.credits.developerName}</span>
              </p>
            </div>
          </div>
          
          {/* Right Panel - Form - perfectly centered with breathing room */}
          <div className="w-[55%] xl:w-1/2 flex items-center justify-center p-8 xl:p-12 relative">
            <div aria-hidden className="auth-aurora right-[14%] top-[18%] h-72 w-72 bg-[#5fc8ff]/40" />
            <div aria-hidden className="auth-aurora bottom-[14%] left-[16%] h-80 w-80 bg-[#8a7dff]/30 [animation-delay:-8s]" />
            {/* Subtle background pattern for form panel */}
            <div className="absolute inset-0 opacity-[0.015]" style={{
              backgroundImage: `radial-gradient(circle at 1px 1px, #013ba6 1px, transparent 0)`,
              backgroundSize: '20px 20px'
            }} />
            
            {/* Decorative corner accent */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-[#013ba6]/5 to-transparent" />
            <div className="absolute bottom-0 left-0 w-32 h-32 bg-gradient-to-tr from-[#013ba6]/5 to-transparent" />
            
            <div onPointerMove={followGlass} className="auth-glass-card w-full max-w-[380px] rounded-[28px] p-7 z-10 animate-in fade-in-0 slide-in-from-right-8 duration-1000 delay-300">
              {/* Faixa: hospital ativo + acesso */}
              <div className="mb-4 rounded-2xl bg-gradient-to-r from-[#013ba6] to-[#0152d4] px-3 py-2.5 flex items-center justify-center gap-2 shadow-sm shadow-[#013ba6]/20">
                <LogIn className="h-3.5 w-3.5 text-white" />
                <span className="h-3 w-px bg-white/30" />
                <Building2 className="h-3 w-3 text-white/90" />
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-white">
                  Hospital Guarás · Maranhão
                </span>
              </div>



              {/* Form content - minimal spacing */}
              <form onSubmit={handleLogin} className="space-y-3">
                {/* Hierarchical Selection Section */}
                <div className="space-y-1.5 pb-2 border-b border-gray-100">
                  {/* State Selection */}
                  <div className="group hidden">

                    <Label htmlFor="state-select-desktop" className="text-[10px] font-semibold tracking-wide text-gray-500 uppercase mb-1 block">
                      Estado
                    </Label>
                    <Select
                      value={selectedState}
                      onValueChange={(value) => {
                        setSelectedState(value);
                        setSelectedHospitalId("");
                      }}
                      disabled={loading || hospitalLoading}
                    >
                      <SelectTrigger 
                        id="state-select-desktop"
                        className="h-7 bg-gray-50/80 dark:bg-gray-50/80 border border-gray-200 focus:border-[#013ba6] focus:ring-1 focus:ring-[#013ba6]/10 rounded text-[10px] font-medium uppercase text-gray-900 dark:text-gray-900"
                      >
                        <SelectValue placeholder="Selecione o estado" />
                      </SelectTrigger>
                      <SelectContent className="bg-white dark:bg-white border border-gray-200 shadow-xl z-[9999] rounded-lg text-gray-900 dark:text-gray-900">
                        {states.map((state) => (
                          <SelectItem key={state.id} value={state.id} className="text-xs font-medium py-1.5 text-gray-900 dark:text-gray-900 hover:bg-gray-100 dark:hover:bg-gray-100 focus:bg-gray-100 dark:focus:bg-gray-100 focus:text-gray-900 dark:focus:text-gray-900">
                            {state.name} ({state.abbreviation})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Hospital Unit Selection */}
                  <div className="group hidden">

                    <Label htmlFor="hospital-select-desktop" className="text-[10px] font-semibold tracking-wide text-gray-500 uppercase mb-1 block">
                      Unidade
                    </Label>
                    <Select
                      value={selectedHospitalId}
                      onValueChange={setSelectedHospitalId}
                      disabled={loading || hospitalLoading || !selectedState}
                    >
                      <SelectTrigger 
                        id="hospital-select-desktop"
                        className="h-7 bg-gray-50/80 dark:bg-gray-50/80 border border-gray-200 focus:border-[#013ba6] focus:ring-1 focus:ring-[#013ba6]/10 rounded text-[10px] font-medium uppercase text-gray-900 dark:text-gray-900 disabled:opacity-50"
                      >
                        <SelectValue placeholder={selectedState ? "Selecione a unidade" : "Selecione o estado primeiro"} />
                      </SelectTrigger>
                      <SelectContent className="bg-white dark:bg-white border border-gray-200 shadow-xl z-[9999] rounded-lg text-gray-900 dark:text-gray-900">
                        {filteredHospitals.map((hospital) => (
                          <SelectItem key={hospital.id} value={hospital.id} className="text-xs font-medium py-1.5 text-gray-900 dark:text-gray-900 hover:bg-gray-100 dark:hover:bg-gray-100 focus:bg-gray-100 dark:focus:bg-gray-100 focus:text-gray-900 dark:focus:text-gray-900">
                            {hospital.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Department Selection */}
                  <div className="group">
                    <Label htmlFor="department-select-desktop" className="text-[10px] font-semibold tracking-wide text-gray-500 uppercase mb-1 block">
                      Setor
                    </Label>
                    <Select
                      value={selectedDepartment}
                      onValueChange={(value: Department) => setSelectedDepartment(value)}
                      disabled={loading}
                    >
                      <SelectTrigger 
                        id="department-select-desktop"
                        className="auth-glass-input h-11 rounded-xl px-3.5 text-sm focus:ring-0 focus:ring-offset-0 font-medium uppercase text-gray-900 dark:text-gray-900 disabled:opacity-60"
                      >
                        <SelectValue placeholder="Selecione o setor" />
                      </SelectTrigger>
                      <SelectContent className="bg-white dark:bg-white border border-gray-200 shadow-xl z-[9999] rounded-lg text-gray-900 dark:text-gray-900">
                        {DEPARTMENTS.map((dept) => (
                          <SelectItem key={dept} value={dept} className="text-xs font-medium py-1.5 text-gray-900 dark:text-gray-900 hover:bg-gray-100 dark:hover:bg-gray-100 focus:bg-gray-100 dark:focus:bg-gray-100 focus:text-gray-900 dark:focus:text-gray-900">
                            {getDepartmentLabel(dept)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Authentication Fields Section */}
                <div className="space-y-3 pt-1">
                  {/* Username Field */}
                  <div>
                    <Label htmlFor="login-username-desktop" className="text-[10px] font-semibold tracking-wide text-gray-500 uppercase mb-1 block">
                      Usuário
                    </Label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 h-4 w-4 text-[#013ba6]/60" />
                      <Input
                        id="login-username-desktop"
                        type="text"
                        value={loginData.username}
                        onChange={(e) => {
                          const newUsername = e.target.value.toUpperCase().replace(/[^A-Z0-9.]/g, '');
                          setLoginData({ ...loginData, username: newUsername });
                          if (newUsername === 'MEDICOUTI') {
                            setSelectedDepartment('UTI');
                          } else if (newUsername === 'MEDICOPORTA') {
                            setSelectedDepartment('URGÊNCIA E EMERGÊNCIA ADULTO');
                          }
                        }}
                        placeholder="DIGITE SEU USUÁRIO"
                        className="auth-glass-input h-11 pl-10 rounded-xl text-sm focus-visible:ring-0 focus-visible:ring-offset-0 uppercase font-medium text-gray-900 placeholder:text-xs placeholder:uppercase placeholder:font-normal placeholder:text-gray-500"
                        disabled={loading}
                        maxLength={50}
                      />
                    </div>
                  </div>
                  
                  {/* Password Field */}
                  <div>
                    <Label htmlFor="login-password-desktop" className="text-[10px] font-semibold tracking-wide text-gray-500 uppercase mb-1 block">
                      Senha
                    </Label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 h-4 w-4 text-[#013ba6]/60" />
                      <Input
                        id="login-password-desktop"
                        type={showPassword ? "text" : "password"}
                        value={loginData.password}
                        onChange={(e) => {
                          const newPassword = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
                          setLoginData({ ...loginData, password: newPassword });
                        }}
                        placeholder="EX: ABC123"
                        className="auth-glass-input h-11 pl-10 pr-10 rounded-xl text-sm focus-visible:ring-0 focus-visible:ring-offset-0 uppercase font-mono tracking-wider text-gray-900 placeholder:text-xs placeholder:uppercase placeholder:font-normal placeholder:font-sans placeholder:tracking-normal placeholder:text-gray-500"
                        disabled={loading}
                        maxLength={6}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-1 top-1/2 -translate-y-1/2 h-9 w-9 rounded-lg text-gray-400 hover:bg-transparent hover:text-gray-600"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Submit Button */}
                <Button
                  type="submit"
                  disabled={loading}
                  className="auth-glass-button w-full h-11 mt-1 text-white font-semibold uppercase tracking-wide rounded-xl text-xs"
                >
                  {loading ? (
                    <div className="flex items-center gap-1.5">
                      <div className="h-3 w-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Processando...</span>
                    </div>
                  ) : (
                    <span className="flex items-center gap-1.5">
                      <LogIn className="h-3.5 w-3.5" />
                      Entrar
                    </span>
                  )}
                </Button>

                {/* Actions row - inline */}
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setAuthMode("forgot-password")}
                    className="text-[11px] text-gray-500 hover:text-[#013ba6] transition-colors"
                  >
                    Esqueci minha senha
                  </button>
                  {isGatedHost() && (
                    <a href={SWITCH_UNIT_URL} className="text-[11px] text-gray-500 hover:text-[#013ba6] transition-colors">
                      Trocar unidade
                    </a>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setAuthMode("individual-signup")}
                    className="text-[#013ba6] hover:text-[#012d80] font-semibold text-[11px] uppercase hover:bg-[#013ba6]/5 gap-1 h-7 px-2"
                  >
                    <UserPlus className="h-3 w-3" />
                    Criar conta
                  </Button>
                </div>

                {/* Security note */}
                <div className="flex items-center justify-center gap-1 pt-1 text-gray-400">
                  <Lock className="h-2 w-2" />
                  <span className="text-[9px] uppercase tracking-wider">Conexão criptografada</span>
                </div>
              </form>
            </div>
          </div>
        </div>
        )}

        {/* MOBILE: Original centered layout - only mounted when viewport < lg */}
        {!isDesktop && (
        <div className="lg:hidden w-full max-w-[480px] relative z-10">
          {/* Gradient orbs */}
          <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
            <div className="absolute top-[10%] left-[5%] w-64 h-64 bg-gradient-radial from-white/10 to-transparent rounded-full blur-2xl animate-[float_10s_ease-in-out_infinite]" />
            <div className="absolute bottom-[15%] right-[10%] w-80 h-80 bg-gradient-radial from-white/8 to-transparent rounded-full blur-3xl animate-[float_12s_ease-in-out_infinite_2s]" />
          </div>

          {/* Logo Section */}
          <div className="auth-copy relative text-center mb-4 animate-in fade-in-0 slide-in-from-top-8 duration-1000">
            {/* Logo da rede removida a pedido */}
            
            <div className="animate-in fade-in-0 slide-in-from-bottom-4 duration-1000 delay-150 flex items-center justify-center gap-3">
              <HmGlassTile className="h-[72px] w-[72px]" />
              <div className="relative flex flex-col items-start leading-[0.85]">
                <h1 className="font-brand text-4xl tracking-wide lowercase text-white/95 drop-shadow-lg font-black">
                  hap
                </h1>
                <h1 className="font-brand text-4xl tracking-[0.08em] lowercase text-white/95 drop-shadow-lg" style={{ fontWeight: 100 }}>
                  map
                </h1>
                <BrandMarks onDark version={whitelabel.platform.version} className="absolute left-full top-0 ml-1.5 text-[11px]" />
              </div>
            </div>

          </div>

          {/* Login Card */}
          <div onPointerMove={followGlass} className="auth-glass-card rounded-3xl animate-in fade-in-0 zoom-in-95 duration-1000 delay-500">
            {/* Faixa: hospital ativo + acesso */}
            <div className="bg-gradient-to-r from-[#013ba6] to-[#0152d4] px-4 py-2.5 flex items-center justify-center gap-2.5 relative z-10">
              <LogIn className="h-4 w-4 text-white" />
              <span className="h-3.5 w-px bg-white/30" />
              <Building2 className="h-3.5 w-3.5 text-white/90" />
              <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-white">
                Hospital Guarás · Maranhão
              </span>
            </div>
            <div className="p-5">
            <div className="absolute inset-0 opacity-20 pointer-events-none">
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#013ba6]/10 to-transparent -translate-x-full animate-[shimmer_3s_ease-in-out_infinite]" />
            </div>


            <form onSubmit={handleLogin} className="space-y-2.5 relative z-10">
              {/* Hierarchical Selection Section */}
              <div className="space-y-2.5 pb-2.5 border-b border-gray-200">
                <p className="text-[9px] font-semibold text-gray-400 uppercase tracking-wider">SETOR</p>
                
                {/* State Selection */}
                <div className="space-y-0.5 hidden">

                  <Label 
                    htmlFor="state-select-mobile" 
                    className="text-[10px] font-semibold text-gray-600 flex items-center gap-1 uppercase"
                  >
                    <Building2 className="h-2.5 w-2.5 text-gray-500" />
                    ESTADO
                  </Label>
                  <Select
                    value={selectedState}
                    onValueChange={(value) => {
                      setSelectedState(value);
                      setSelectedHospitalId("");
                    }}
                    disabled={loading || hospitalLoading}
                  >
                    <SelectTrigger 
                      id="state-select-mobile"
                      className="auth-glass-input h-11 rounded-xl focus:ring-0 focus:ring-offset-0 text-xs font-medium uppercase text-gray-900 dark:text-gray-900"
                    >
                      <SelectValue placeholder="SELECIONE O ESTADO" />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-white border border-gray-200 shadow-lg z-[9999] rounded-lg text-gray-900 dark:text-gray-900">
                      {states.map((state) => (
                        <SelectItem key={state.id} value={state.id} className="text-xs font-medium py-1.5 text-gray-900 dark:text-gray-900 hover:bg-gray-100 dark:hover:bg-gray-100 focus:bg-gray-100 dark:focus:bg-gray-100 focus:text-gray-900 dark:focus:text-gray-900">
                          {state.name} ({state.abbreviation})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Hospital Unit Selection */}
                <div className="space-y-0.5 hidden">

                  <Label 
                    htmlFor="hospital-select-mobile" 
                    className="text-[10px] font-semibold text-gray-600 flex items-center gap-1 uppercase"
                  >
                    <Building2 className="h-2.5 w-2.5 text-gray-500" />
                    UNIDADE
                  </Label>
                  <Select
                    value={selectedHospitalId}
                    onValueChange={setSelectedHospitalId}
                    disabled={loading || hospitalLoading || !selectedState}
                  >
                    <SelectTrigger 
                      id="hospital-select-mobile"
                      className="auth-glass-input h-11 rounded-xl focus:ring-0 focus:ring-offset-0 text-xs font-medium uppercase text-gray-900 dark:text-gray-900 disabled:opacity-50"
                    >
                      <SelectValue placeholder={selectedState ? "SELECIONE" : "SELECIONE ESTADO PRIMEIRO"} />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-white border border-gray-200 shadow-lg z-[9999] rounded-lg text-gray-900 dark:text-gray-900">
                      {filteredHospitals.map((hospital) => (
                        <SelectItem key={hospital.id} value={hospital.id} className="text-xs font-medium py-1.5 text-gray-900 dark:text-gray-900 hover:bg-gray-100 dark:hover:bg-gray-100 focus:bg-gray-100 dark:focus:bg-gray-100 focus:text-gray-900 dark:focus:text-gray-900">
                          {hospital.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Department Selection */}
                <div className="space-y-0.5">
                  <Label 
                    htmlFor="department-select-mobile" 
                    className="text-[10px] font-semibold text-gray-600 flex items-center gap-1 uppercase"
                  >
                    <Building2 className="h-2.5 w-2.5 text-gray-500" />
                    SETOR
                  </Label>
                  <Select
                    value={selectedDepartment}
                    onValueChange={(value: Department) => setSelectedDepartment(value)}
                    disabled={loading}
                  >
                    <SelectTrigger 
                      id="department-select-mobile"
                      className="auth-glass-input h-11 rounded-xl focus:ring-0 focus:ring-offset-0 text-xs font-medium uppercase text-gray-900 dark:text-gray-900 disabled:opacity-60"
                    >
                      <SelectValue placeholder="SELECIONE O SETOR" />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-white border border-gray-200 shadow-lg z-[9999] rounded-lg text-gray-900 dark:text-gray-900">
                      {DEPARTMENTS.map((dept) => (
                        <SelectItem key={dept} value={dept} className="text-xs font-medium py-1.5 text-gray-900 dark:text-gray-900 hover:bg-gray-100 dark:hover:bg-gray-100 focus:bg-gray-100 dark:focus:bg-gray-100 focus:text-gray-900 dark:focus:text-gray-900">
                          {getDepartmentLabel(dept)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Authentication Fields Section */}
              <div className="space-y-2.5 pt-2">
                <p className="text-[9px] font-semibold text-gray-400 uppercase tracking-wider">CREDENCIAIS</p>
                
                {/* Username Field */}
                <div className="space-y-0.5">
                  <Label htmlFor="login-username-mobile" className="text-[10px] font-semibold text-gray-600 flex items-center gap-1 uppercase">
                    <User className="h-2.5 w-2.5 text-gray-500" />
                    USUÁRIO
                  </Label>
                  <Input
                    id="login-username-mobile"
                    type="text"
                    placeholder="DIGITE SEU USUÁRIO"
                    className="auth-glass-input h-11 rounded-xl focus-visible:ring-0 focus-visible:ring-offset-0 text-xs font-medium uppercase text-gray-900 placeholder:text-gray-500"
                    value={loginData.username}
                    onChange={(e) => {
                      // Forçar uppercase e só permitir A-Z, 0-9 e ponto
                      const newUsername = e.target.value.toUpperCase().replace(/[^A-Z0-9.]/g, '');
                      setLoginData(prev => ({ ...prev, username: newUsername }));
                      if (newUsername === 'MEDICOUTI') {
                        setSelectedDepartment('UTI');
                      } else if (newUsername === 'MEDICOPORTA') {
                        setSelectedDepartment('URGÊNCIA E EMERGÊNCIA ADULTO');
                      }
                    }}
                    disabled={loading}
                    autoComplete="username"
                    maxLength={50}
                  />
                  <p className="text-[8px] text-gray-400">Apenas maiúsculas e números</p>
                </div>

                {/* Password Field */}
                <div className="space-y-0.5">
                  <Label htmlFor="login-password-mobile" className="text-[10px] font-semibold text-gray-600 flex items-center gap-1 uppercase">
                    <Lock className="h-2.5 w-2.5 text-gray-500" />
                    SENHA (6 CARACTERES)
                  </Label>
                  <div className="relative">
                    <Input
                      id="login-password-mobile"
                      type={showPassword ? "text" : "password"}
                      placeholder="EX: ABC123"
                      className="auth-glass-input h-11 rounded-xl focus-visible:ring-0 focus-visible:ring-offset-0 pr-9 text-xs font-mono uppercase tracking-widest text-gray-900 placeholder:text-gray-500"
                      value={loginData.password}
                      onChange={(e) => {
                        // Forçar uppercase e só permitir A-Z e 0-9, max 6 caracteres
                        const newPassword = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
                        setLoginData(prev => ({ ...prev, password: newPassword }));
                      }}
                      disabled={loading}
                      autoComplete="current-password"
                      maxLength={6}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#013ba6]"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                  <p className="text-[8px] text-gray-400">{loginData.password.length}/6 • Letras e números</p>
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="auth-glass-button w-full h-11 text-white font-semibold tracking-wide text-xs rounded-xl mt-3 uppercase transition-all duration-200 hover:shadow-lg hover:scale-[1.02] active:scale-[0.98]"
              >
                {loading ? (
                  <div className="flex items-center gap-2">
                    <div className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>ENTRANDO...</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <LogIn className="h-3.5 w-3.5" />
                    <span>ENTRAR</span>
                  </div>
                )}
              </Button>
            </form>

            <div className="mt-3 pt-3 border-t border-gray-100 relative z-10 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setAuthMode("individual-signup")}
                  className="text-[10px] text-[#013ba6] hover:text-[#012d7a] font-semibold uppercase flex items-center gap-1"
                >
                  <UserPlus className="h-3 w-3" />
                  CRIAR CONTA
                </button>
                {isGatedHost() && (
                  <a href={SWITCH_UNIT_URL} className="text-[10px] text-gray-500 hover:text-[#013ba6] font-semibold uppercase">
                    Trocar unidade
                  </a>
                )}
                <div className="flex items-center gap-1.5 text-[9px] text-gray-400">
                  <Shield className="h-2.5 w-2.5 text-green-600" />
                  <span className="text-green-600 font-medium">LGPD</span>
                  <span className="mx-1">•</span>
                  <Lock className="h-2.5 w-2.5" />
                  <span>SEGURO</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAuthMode("forgot-password")}
                className="text-[9px] text-gray-500 hover:text-[#013ba6] transition-colors text-center"
              >
                Esqueci minha senha
              </button>
            </div>
            </div>
          </div>
          

          
          {/* Unified footer: LGPD + credits in one compact line */}
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 mt-3 px-3">
            <div className="flex items-center gap-1.5">
              <FileCheck className="h-3 w-3 text-green-400 shrink-0" />
              <p className="text-[9px] text-white/60">
                <span className="font-semibold text-white/80">{whitelabel.compliance.complianceBadgeTitle}</span>
                <span className="mx-1 text-white/25">·</span>
                <span className="text-white/50">{whitelabel.compliance.legalReferences}</span>
              </p>
            </div>
            <span className="h-3 w-px bg-white/20 hidden sm:inline-block" />
            <p className="text-[9px] text-white/40">
              <span className="uppercase tracking-[0.15em] text-white/30">{whitelabel.credits.developerLabel}</span>{" "}
              <span className="font-semibold text-white/60">{whitelabel.credits.developerName}</span>
            </p>
          </div>
        </div>
        )}
      </div>
    </>
  );
}
