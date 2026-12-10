import type { User } from "@supabase/supabase-js";

/**
 * Ambiente de Escalas: recurso adicional, sempre com cadeado no menu. Enquanto a senha e os
 * perfis (gestor da escala, escalados) não existem no banco, só os usuários desta lista entram.
 * É uma trava de tela, não de segurança: quando houver dados de escala, a permissão passa a
 * ser conferida no servidor.
 */
const RELEASED_USERNAMES = ["artur.batista"];

export const scheduleUsername = (user: User | null | undefined) =>
  String(user?.user_metadata?.username || user?.email?.split("@")[0] || "").trim().toLowerCase();

export const canAccessSchedules = (user: User | null | undefined) => RELEASED_USERNAMES.includes(scheduleUsername(user));
