/**
 * Papéis de usuário da plataforma, em um lugar só.
 *
 * Só entram no sistema os papéis de `ACCESS_ROLES` (médicos com CRM e a coordenação): é o que
 * `ProtectedRoute` libera. Rotineiro e plantonista têm as mesmas permissões do líder; no banco,
 * `has_role(…, 'medico')` também vale para eles. Os demais papéis existem só para exibir quem já
 * foi cadastrado assim; não são oferecidos em cadastro novo.
 */
export interface RoleInfo { value: string; label: string; description: string; category: "gestao" | "medicina" | "outros"; color: string }

export const ROLES: RoleInfo[] = [
  { value: "admin", label: "Coordenação", description: "Gestão da unidade: aprova a equipe e configura o ambiente", category: "gestao", color: "bg-purple-500/10 text-purple-600 border-purple-500/20" },
  { value: "rotineiro", label: "Rotineiro", description: "Médico da rotina: edita e movimenta os pacientes do setor", category: "medicina", color: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20" },
  { value: "plantonista", label: "Plantonista", description: "Médico do plantão: edita e movimenta os pacientes do setor", category: "medicina", color: "bg-sky-500/10 text-sky-600 border-sky-500/20" },
  { value: "medico", label: "Líder", description: "Edita livremente os pacientes do mapa", category: "medicina", color: "bg-blue-500/10 text-blue-600 border-blue-500/20" },
  { value: "porta", label: "Porta", description: "Edita apenas pacientes que solicitou leito", category: "medicina", color: "bg-teal-500/10 text-teal-600 border-teal-500/20" },
];

/** Papéis antigos, sem acesso ao sistema: aparecem só em quem já está cadastrado com eles. */
export const LEGACY_ROLES: RoleInfo[] = [
  { value: "prescritor", label: "Prescritor", description: "", category: "outros", color: "bg-orange-500/10 text-orange-600 border-orange-500/20" },
  { value: "uti", label: "UTI", description: "", category: "outros", color: "bg-rose-500/10 text-rose-600 border-rose-500/20" },
  { value: "recepcao", label: "Recepção", description: "", category: "outros", color: "bg-cyan-500/10 text-cyan-600 border-cyan-500/20" },
  { value: "enfermagem", label: "Enfermagem", description: "", category: "outros", color: "bg-pink-500/10 text-pink-600 border-pink-500/20" },
  { value: "fisioterapia", label: "Fisioterapia", description: "", category: "outros", color: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" },
  { value: "visitante", label: "Visitante", description: "", category: "outros", color: "bg-gray-500/10 text-gray-600 border-gray-500/20" },
];

export const ROLE_INFO: Record<string, RoleInfo> = Object.fromEntries([...ROLES, ...LEGACY_ROLES].map((role) => [role.value, role]));
export const ACCESS_ROLES = new Set(ROLES.map((role) => role.value));
export const hasSystemAccess = (role: string | null | undefined) => !!role && ACCESS_ROLES.has(role);
export const roleLabel = (role: string | null | undefined) => (role && ROLE_INFO[role]?.label) || "—";

/** Rotineiro e plantonista usam as permissões do líder em todas as telas. */
export function permissionRole<T extends string | null | undefined>(role: T): T | "medico" {
  return role === "rotineiro" || role === "plantonista" ? "medico" : role;
}
