import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { coverage, type MonthSchedule, type SectorConfig } from "./model";
import { adherenceReport, furoHeat, hoursReport, memberStats, rank, readings, type Adherence } from "./indicators";

type RGB = [number, number, number];
const NAVY: RGB = [14, 36, 74], INK: RGB = [24, 32, 48], SOFT: RGB = [104, 114, 132], LINE: RGB = [214, 220, 232], BAND: RGB = [233, 239, 250], GOLD: RGB = [173, 132, 28], RED: RGB = [178, 54, 44], GREEN: RGB = [22, 122, 84], AMBER: RGB = [173, 104, 0];
const nf = (n: number) => Math.round(n).toLocaleString("pt-BR");
const pct = (a: Adherence) => (a.rate === null ? "—" : `${a.rate}%`);
const DAY = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/**
 * Relatório mensal para a diretoria: adesão, horas ofertadas, ranking, furos e leituras.
 * Usa os mesmos cálculos do painel. Em demonstração, toda página leva o aviso de conferência simulada.
 */
export function exportReportPdf(args: { config: SectorConfig; schedule: MonthSchedule; nowIso: string; institution: string; sector: string; group: string; monthLabel: string; demo: boolean; goal?: number }) {
  const { config, schedule, nowIso, demo } = args; const goal = args.goal ?? 85;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 14;
  const rep = adherenceReport(config, schedule, nowIso), hours = hoursReport(config, schedule), stats = memberStats(config, schedule, nowIso), heat = furoHeat(config, schedule), notes = readings(config, schedule, nowIso), cov = coverage(config, schedule);
  const toneOf = (rate: number | null): RGB => (rate === null ? SOFT : rate >= goal ? GREEN : rate >= goal - 10 ? AMBER : RED);

  const header = () => {
    doc.setFillColor(...NAVY); doc.rect(0, 0, W, 24, "F");
    doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.text("Relatório mensal de escalas", M, 11);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(206, 216, 236);
    doc.text(`${args.institution} · ${args.sector} · ${args.group}`.toUpperCase(), M, 17.5);
    doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.text(args.monthLabel.toUpperCase(), W - M, 11, { align: "right" });
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(206, 216, 236);
    doc.text(schedule.version ? `Escala na versão ${schedule.version}` : "Escala em rascunho", W - M, 17.5, { align: "right" });
    if (demo) { doc.setFillColor(253, 243, 210); doc.rect(0, 24, W, 6.5, "F"); doc.setTextColor(...AMBER); doc.setFont("helvetica", "bold"); doc.setFontSize(7.5); doc.text("DEMONSTRAÇÃO · A ESCALA É REAL; A CONFERÊNCIA DE QUEM FEZ CADA PLANTÃO É SIMULADA. NÃO USAR PARA AVALIAR MÉDICOS.", W / 2, 28.3, { align: "center" }); }
  };
  const top = demo ? 37 : 31;
  const title = (text: string, y: number) => { doc.setFont("helvetica", "bold"); doc.setFontSize(10.5); doc.setTextColor(...NAVY); doc.text(text.toUpperCase(), M, y); doc.setDrawColor(...GOLD); doc.setLineWidth(0.5); doc.line(M, y + 1.6, M + 14, y + 1.6); return y + 5; };
  const after = () => (doc as any).lastAutoTable.finalY as number;
  const room = (y: number, need: number) => { if (y + need > H - 16) { doc.addPage(); header(); return top; } return y; };
  const table = (y: number, head: string[], body: any[][], columnStyles: Record<number, object> = {}, opts: object = {}) => autoTable(doc, {
    startY: y, margin: { left: M, right: M, top, bottom: 16 }, theme: "grid", head: [head], body,
    styles: { font: "helvetica", fontSize: 8.2, cellPadding: 1.6, textColor: INK, lineColor: LINE, lineWidth: 0.1, valign: "middle" },
    headStyles: { fillColor: BAND, textColor: NAVY, fontStyle: "bold", fontSize: 8 }, columnStyles, didDrawPage: (d) => { if (d.pageNumber > 1 && d.cursor && d.settings.startY !== y) header(); }, ...opts,
  });

  header();
  // Números do mês
  let y = top;
  const tiles: [string, string, RGB][] = [[pct(rep.overall), `adesão geral · meta ${goal}%`, toneOf(rep.overall.rate)], [`${nf(hours.offered)} h`, "horas ofertadas", NAVY], [hours.offered ? `${Math.round((hours.covered / hours.offered) * 100)}%` : "—", "das horas cobertas", NAVY], [String(cov.furos), "furos no mês", cov.furos ? RED : NAVY], [String(stats.length), "médicos escalados", NAVY]];
  const tw = (W - 2 * M - 4 * 3) / 5;
  tiles.forEach(([v, l, c], i) => { const x = M + i * (tw + 3); doc.setDrawColor(...LINE); doc.setFillColor(250, 251, 254); doc.roundedRect(x, y, tw, 19, 2, 2, "FD"); doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.setTextColor(...c); doc.text(v, x + 3.5, y + 9.5); doc.setFont("helvetica", "normal"); doc.setFontSize(7.2); doc.setTextColor(...SOFT); doc.text(l, x + 3.5, y + 15); });
  y += 26;

  y = title("Adesão aos plantões", y);
  const seg: [string, Adherence][] = [["Geral", rep.overall], ["Dias úteis", rep.weekdays], ["Fins de semana", rep.weekends], ["Feriados", rep.holidays], ...rep.byShift.map((s) => [`Turno · ${s.shift.name}`, s.value] as [string, Adherence])];
  table(y, ["Recorte", "Conferidos", "Feitos pelo titular", "Faltas", "Cobertos por colega", "Adesão"], seg.map(([l, a]) => [l, a.due, a.done, a.missed, a.covered, pct(a)]), { 1: { halign: "center" }, 2: { halign: "center" }, 3: { halign: "center" }, 4: { halign: "center" }, 5: { halign: "right", fontStyle: "bold" } },
    { didParseCell: (d: any) => { if (d.section === "body" && d.column.index === 5) d.cell.styles.textColor = toneOf(seg[d.row.index][1].rate); if (d.section === "body" && d.row.index === 0) d.cell.styles.fontStyle = "bold"; } });
  doc.setFontSize(7.2); doc.setTextColor(...SOFT); doc.text(`Adesão = plantões feitos pelo titular ÷ plantões conferidos.${rep.overall.pending ? ` ${rep.overall.pending} plantões passados ainda sem conferência ficaram fora da conta.` : ""}`, M, after() + 4);
  y = after() + 11;

  y = room(y, 60); y = title("Horas ofertadas", y);
  const half = (W - 2 * M - 6) / 2;
  autoTable(doc, { startY: y, margin: { left: M, right: W - M - half }, tableWidth: half, theme: "grid", head: [["Turno", "Ofertadas", "Cobertas"]], body: [...hours.byShift.map((b) => [b.label, `${nf(b.offered)} h`, `${nf(b.covered)} h`]), ["Total do mês", `${nf(hours.offered)} h`, `${nf(hours.covered)} h`]], styles: { font: "helvetica", fontSize: 8.2, cellPadding: 1.6, textColor: INK, lineColor: LINE, lineWidth: 0.1 }, headStyles: { fillColor: BAND, textColor: NAVY, fontStyle: "bold", fontSize: 8 }, columnStyles: { 1: { halign: "right" }, 2: { halign: "right" } }, didParseCell: (d: any) => { if (d.section === "body" && d.row.index === hours.byShift.length) d.cell.styles.fontStyle = "bold"; } });
  const leftEnd = after();
  autoTable(doc, { startY: y, margin: { left: M + half + 6, right: M }, tableWidth: half, theme: "grid", head: [["Período", "Ofertadas", "Cobertas"]], body: [...hours.byWeek.map((b) => [`Semana ${b.label}`, `${nf(b.offered)} h`, `${nf(b.covered)} h`]), ...hours.byFortnight.map((b) => [b.label, `${nf(b.offered)} h`, `${nf(b.covered)} h`])], styles: { font: "helvetica", fontSize: 8.2, cellPadding: 1.6, textColor: INK, lineColor: LINE, lineWidth: 0.1 }, headStyles: { fillColor: BAND, textColor: NAVY, fontStyle: "bold", fontSize: 8 }, columnStyles: { 1: { halign: "right" }, 2: { halign: "right" } } });
  y = Math.max(leftEnd, after()) + 9;

  y = room(y, 20 + heat.length * 7); y = title("Onde a escala fura · % das vagas abaixo do mínimo", y);
  const order = [1, 2, 3, 4, 5, 6, 0];
  const heatMax = Math.max(1, ...heat.flatMap((r) => r.days.map((d) => d.rate ?? 0)));
  table(y, ["Turno", ...order.map((wd) => DAY[wd])], heat.map((r) => [r.shift.name, ...order.map((wd) => (r.days[wd].rate === null ? "·" : `${r.days[wd].rate}%`))]), Object.fromEntries(order.map((_, i) => [i + 1, { halign: "center" }])),
    { didParseCell: (d: any) => { if (d.section !== "body" || d.column.index === 0) return; const c = heat[d.row.index].days[order[d.column.index - 1]]; if (c.rate) { const a = c.rate / heatMax; d.cell.styles.fillColor = [Math.round(255 - a * (255 - NAVY[0])), Math.round(255 - a * (255 - NAVY[1])), Math.round(255 - a * (255 - NAVY[2]))]; if (a > 0.5) d.cell.styles.textColor = [255, 255, 255]; } } });
  y = after() + 9;

  if (notes.length) {
    y = room(y, 16 + notes.length * 13); y = title("Leituras do mês", y);
    for (const n of notes) {
      y = room(y, 14);
      const c: RGB = n.tone === "critico" ? RED : n.tone === "atencao" ? AMBER : GREEN;
      doc.setFillColor(...c); doc.rect(M, y - 3, 1.2, 10.5, "F");
      doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...INK); doc.text(n.title, M + 4, y);
      doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...SOFT); doc.text(n.detail, M + 4, y + 3.8, { maxWidth: W - 2 * M - 4 });
      doc.setTextColor(...GOLD); doc.text(`Sugestão: ${n.action}`, M + 4, y + 7.6, { maxWidth: W - 2 * M - 4 });
      y += 13.5;
    }
  }

  y = room(y + 2, 50); y = title("Ranking dos médicos · por adesão", y);
  const ranked = rank(stats, "adesao");
  table(y, ["#", "Médico", "Plantões", "Horas", "Adesão", "Faltas", "Cobertos", "Aceitos", "Ofertas", "Trocas"], ranked.map((s, i) => [i + 1, s.member.name, s.shifts, `${nf(s.hours)} h`, pct(s.adherence), s.adherence.missed, s.adherence.covered, s.accepted, s.offers, s.changes]),
    { 0: { halign: "center", cellWidth: 8 }, 2: { halign: "center" }, 3: { halign: "right" }, 4: { halign: "right", fontStyle: "bold" }, 5: { halign: "center" }, 6: { halign: "center" }, 7: { halign: "center" }, 8: { halign: "center" }, 9: { halign: "center" } },
    { didParseCell: (d: any) => { if (d.section === "body" && d.column.index === 4) d.cell.styles.textColor = toneOf(ranked[d.row.index].adherence.rate); } });
  doc.setFontSize(7.2); doc.setTextColor(...SOFT);
  doc.text("Cobertos = plantões do médico feitos por um colega. Aceitos = plantões de colegas que ele cobriu ou assumiu. Trocas = mudanças na escala que o envolveram.", M, Math.min(after() + 4, H - 18), { maxWidth: W - 2 * M });

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p); doc.setFont("helvetica", "normal"); doc.setFontSize(7); doc.setTextColor(...SOFT);
    doc.text(`Gerado em ${new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · PassoMed · HapMap · Escalas${demo ? " · demonstração" : ""}`, M, H - 7);
    doc.text(`Página ${p} de ${pages}`, W - M, H - 7, { align: "right" });
  }
  doc.save(`relatorio-escalas-${args.group.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${schedule.month}${demo ? "-demonstracao" : ""}.pdf`);
}
