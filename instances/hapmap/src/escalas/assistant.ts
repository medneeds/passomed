/**
 * IA do PassoMed (demonstração): responde perguntas do gestor usando só os indicadores já calculados.
 * Não chama nenhum serviço externo: reconhece a intenção por palavras-chave e monta a resposta com os números da escala.
 * Quando a IA de verdade entrar, a regra continua: só responde com o que está registrado.
 */
import { memberName, type MonthSchedule, type SectorConfig } from "./model";
import { adherenceReport, furoHeat, hoursReport, memberStats, rank, slotHistory, type Adherence } from "./indicators";

export interface Answer { text: string; items?: { label: string; value: string }[]; note?: string }
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const DAY = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const nf = (n: number) => Math.round(n).toLocaleString("pt-BR");
const rate = (a: Adherence) => (a.rate === null ? "sem plantão conferido" : `${a.rate}% (${a.done} de ${a.due})`);

export function suggestions(config: SectorConfig): string[] {
  const night = config.shifts.find((s) => /noite|coruj/i.test(s.name))?.name ?? config.shifts[0]?.name ?? "manhã";
  return ["Quem mais faltou no mês?", "Como foi a adesão nos feriados?", `Quantas horas de ${night.toLowerCase()} foram ofertadas?`, "Onde a escala mais fura?", "Quem mais cobre os colegas?", "Quem pode cobrir um furo?"];
}

export function ask(question: string, config: SectorConfig, schedule: MonthSchedule | null, nowIso: string): Answer {
  const q = norm(question);
  if (!schedule) return { text: "Ainda não há escala gerada neste mês." };
  const rep = adherenceReport(config, schedule, nowIso), stats = memberStats(config, schedule, nowIso), hours = hoursReport(config, schedule);
  const shift = config.shifts.find((s) => q.includes(norm(s.name)));
  const member = stats.find((s) => { const parts = norm(s.member.name).split(" "); return q.includes(norm(s.member.name)) || (parts.length > 1 && q.includes(`${parts[0]} ${parts[parts.length - 1]}`)); });

  // Um médico citado pelo nome: retrato curto.
  if (member) return {
    text: `${member.member.name}: adesão de ${rate(member.adherence)}, ${member.shifts} plantões e ${nf(member.hours)} h no mês.`,
    items: [{ label: "Faltas", value: String(member.adherence.missed) }, { label: "Cobertos por colega", value: String(member.adherence.covered) }, { label: "Plantões aceitos", value: String(member.accepted) }, { label: "Ofertas", value: String(member.offers) }, { label: "Noites · fins de semana", value: `${member.nights} · ${member.weekends}` }],
  };
  if (/quem (fez|mexeu|trocou)|historico/.test(q)) {
    const m = q.match(/dia (\d{1,2})/);
    const slots = schedule.slots.filter((s) => (!m || Number(s.date.slice(8)) === Number(m[1])) && (!shift || s.shiftId === shift.id) && s.profileId);
    if (!m || !slots.length) return { text: "Diga o dia e o turno, por exemplo: quem fez a noite do dia 14?" };
    return { text: `Dia ${m[1]}${shift ? `, ${shift.name}` : ""}:`, items: slots.slice(0, 8).map((s) => { const h = slotHistory(config, schedule, s.id); const st = s.check?.status === "coberto" ? `coberto por ${memberName(config, s.check.coveredBy ?? null)}` : s.check?.status === "faltou" ? "faltou" : s.check?.status === "feito" ? "feito" : "sem conferência"; return { label: `${config.shifts.find((x) => x.id === s.shiftId)?.name ?? ""} · ${memberName(config, s.publishedProfileId ?? s.profileId)}`, value: `${st}${h.length > 1 ? ` · ${h.length - 1} mov.` : ""}` }; }), note: "Abra o plantão na grade para ver a linha do tempo completa." };
  }
  if (/falt/.test(q)) {
    const top = rank(stats, "faltas").filter((s) => s.adherence.missed > 0).slice(0, 5);
    return top.length ? { text: `${top[0].member.name} lidera as faltas, com ${top[0].adherence.missed}.`, items: top.map((s) => ({ label: s.member.name, value: `${s.adherence.missed} ${s.adherence.missed === 1 ? "falta" : "faltas"} · ${s.adherence.rate ?? "—"}%` })) } : { text: "Nenhuma falta registrada nos plantões conferidos." };
  }
  if (/hora/.test(q)) {
    if (shift) { const b = hours.byShift.find((x) => x.shift.id === shift.id)!; return { text: `${shift.name}: ${nf(b.offered)} h ofertadas no mês, ${nf(b.covered)} h cobertas.`, note: `Total do mês em todos os turnos: ${nf(hours.offered)} h.` }; }
    if (/semana/.test(q)) return { text: `Horas ofertadas por semana (${nf(hours.offered)} h no mês):`, items: hours.byWeek.map((w) => ({ label: w.label, value: `${nf(w.offered)} h` })) };
    if (/quinzena/.test(q)) return { text: "Horas ofertadas por quinzena:", items: hours.byFortnight.map((w) => ({ label: w.label, value: `${nf(w.offered)} h` })) };
    return { text: `Foram ofertadas ${nf(hours.offered)} h no mês, com ${nf(hours.covered)} h cobertas.`, items: hours.byShift.map((b) => ({ label: b.label, value: `${nf(b.offered)} h` })) };
  }
  if (/feriado/.test(q)) return { text: `Adesão nos feriados: ${rate(rep.holidays)}. No geral: ${rate(rep.overall)}.`, note: rep.holidays.rate !== null && rep.overall.rate !== null && rep.holidays.rate < rep.overall.rate ? `Feriados estão ${rep.overall.rate - rep.holidays.rate} pontos abaixo.` : undefined };
  if (/fim de semana|fins de semana|sabado|domingo/.test(q) && /adesa/.test(q)) return { text: `Adesão nos fins de semana: ${rate(rep.weekends)}. Dias úteis: ${rate(rep.weekdays)}.` };
  if (/fur/.test(q) && !/cobr/.test(q)) {
    const cells = furoHeat(config, schedule).flatMap((r) => r.days.map((d, wd) => ({ shift: r.shift.name, wd, ...d }))).filter((c) => c.shortage > 0).sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0)).slice(0, 5);
    return cells.length ? { text: `O ponto mais frágil é ${cells[0].shift} de ${DAY[cells[0].wd]}, com ${cells[0].rate}% das vagas abaixo do mínimo.`, items: cells.map((c) => ({ label: `${c.shift} · ${DAY[c.wd]}`, value: `${c.rate}% · faltaram ${c.shortage}` })) } : { text: "Nenhum furo no mês: todos os turnos atingiram o mínimo." };
  }
  if (/cobr|pode assumir|pode cobrir|substitu/.test(q) && /pode|quem assume|disponivel/.test(q)) {
    // Bons candidatos: adesão alta e menos horas no mês.
    const pool = stats.filter((s) => s.adherence.rate !== null).sort((a, b) => (b.adherence.rate! - a.adherence.rate!) || a.hours - b.hours).slice(0, 5);
    return { text: "Bons nomes para cobrir: adesão alta e menos horas acumuladas no mês.", items: pool.map((s) => ({ label: s.member.name, value: `${s.adherence.rate}% · ${nf(s.hours)} h` })), note: "Confira ausências e descanso mínimo antes de escalar." };
  }
  if (/cobr|aceit|assum/.test(q)) {
    const top = rank(stats, "aceitos").filter((s) => s.accepted > 0).slice(0, 5);
    return top.length ? { text: `${top[0].member.name} é quem mais cobre: ${top[0].accepted} ${top[0].accepted === 1 ? "plantão" : "plantões"}.`, items: top.map((s) => ({ label: s.member.name, value: `${s.accepted} cobertos` })) } : { text: "Ninguém cobriu plantão de colega neste mês." };
  }
  if (/ofert/.test(q)) { const top = rank(stats, "ofertas").filter((s) => s.offers > 0).slice(0, 5); return top.length ? { text: "Quem mais ofertou plantões:", items: top.map((s) => ({ label: s.member.name, value: String(s.offers) })) } : { text: "Nenhum plantão foi ofertado neste mês." }; }
  if (/troc|permut/.test(q)) { const top = rank(stats, "trocas").filter((s) => s.changes > 0).slice(0, 5); return top.length ? { text: "Quem mais teve trocas na escala:", items: top.map((s) => ({ label: s.member.name, value: String(s.changes) })) } : { text: "Nenhuma troca registrada depois da geração do mês." }; }
  if (/turno/.test(q) || shift) {
    const list = [...rep.byShift].filter((s) => s.value.rate !== null).sort((a, b) => a.value.rate! - b.value.rate!);
    if (shift) { const s = rep.byShift.find((x) => x.shift.id === shift.id)!; return { text: `${shift.name}: adesão de ${rate(s.value)}, com ${s.value.missed} faltas e ${s.value.covered} coberturas.` }; }
    return list.length ? { text: `O turno mais sensível é ${list[0].shift.name}, com ${list[0].value.rate}% de adesão.`, items: list.map((s) => ({ label: s.shift.name, value: `${s.value.rate}%` })) } : { text: "Ainda não há plantão conferido para comparar os turnos." };
  }
  if (/melhor|ranking|maior adesao|destaque/.test(q)) { const top = rank(stats.filter((s) => s.adherence.due >= 3), "adesao").slice(0, 5); return { text: "Maior adesão entre quem tem pelo menos 3 plantões conferidos:", items: top.map((s) => ({ label: s.member.name, value: `${s.adherence.rate}% · ${s.shifts} plantões` })) }; }
  if (/adesa|geral|resumo|como (esta|foi)/.test(q)) return { text: `Adesão geral de ${rate(rep.overall)}.`, items: [{ label: "Dias úteis", value: rate(rep.weekdays) }, { label: "Fins de semana", value: rate(rep.weekends) }, { label: "Feriados", value: rate(rep.holidays) }, { label: "Horas ofertadas", value: `${nf(hours.offered)} h` }] };
  return { text: "Nesta demonstração eu respondo sobre adesão, faltas, horas ofertadas, furos, coberturas, ofertas, trocas e sobre um médico pelo nome. Tente uma das perguntas sugeridas." };
}
