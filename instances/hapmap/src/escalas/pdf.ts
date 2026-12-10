import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { holidayName, weeksOfCalendar } from "./engine";
import { activeShifts, coverage, memberName, requiredOn, weekNumber, workload, type MonthSchedule, type SectorConfig } from "./model";

const DAYS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
type RGB = [number, number, number];
const NAVY: RGB = [14, 36, 74], INK: RGB = [24, 32, 48], SOFT: RGB = [104, 114, 132], LINE: RGB = [208, 214, 226];
const WEEKEND: RGB = [244, 246, 251], SHIFT: RGB = [233, 239, 250], RED: RGB = [178, 54, 44], REDBG: RGB = [253, 235, 232], AMBER: RGB = [173, 104, 0];

/**
 * PDF da escala: um bloco por semana (turnos nas linhas, dias nas colunas), só com as posições em uso,
 * fim de semana e feriado destacados, furos em vermelho e, ao final, o resumo de plantões por médico.
 */
export function exportSchedulePdf(args: { config: SectorConfig; schedule: MonthSchedule; institution: string; sector: string; group?: string; monthLabel: string }) {
  const { config, schedule } = args;
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 10;
  const cov = coverage(config, schedule);
  const shifts = activeShifts(config);
  const title = `Escala de plantões${args.group ? " · " + args.group : ""}`;
  const stamp = schedule.version
    ? `Versão ${schedule.version} · publicada em ${new Date(schedule.publishedAt!).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}`
    : "RASCUNHO · ainda não publicada";

  const header = () => {
    doc.setFillColor(...NAVY); doc.rect(0, 0, W, 19, "F");
    doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(14);
    doc.text(title, M, 9);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(206, 216, 236);
    doc.text(`${args.institution} · ${args.sector}`.toUpperCase(), M, 14.5);
    doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(13);
    doc.text(args.monthLabel.toUpperCase(), W - M, 9, { align: "right" });
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(206, 216, 236);
    doc.text(stamp, W - M, 14.5, { align: "right" });
  };
  const legend = (y: number) => {
    doc.setFontSize(7); doc.setFont("helvetica", "normal");
    let x = M;
    const item = (draw: (x: number) => void, text: string) => { draw(x); doc.setTextColor(...SOFT); doc.text(text, x + 6, y); x += 8 + doc.getTextWidth(text) + 4; };
    item((x0) => { doc.setFillColor(...REDBG); doc.setDrawColor(...RED); doc.rect(x0, y - 2.4, 4.5, 3, "FD"); }, "Furo: abaixo do mínimo do turno");
    item((x0) => { doc.setFillColor(...WEEKEND); doc.setDrawColor(...LINE); doc.rect(x0, y - 2.4, 4.5, 3, "FD"); }, "Fim de semana ou feriado");
    item((x0) => { doc.setTextColor(...AMBER); doc.setFont("helvetica", "bold"); doc.text("*", x0 + 1.5, y + 0.6); doc.setFont("helvetica", "normal"); }, "Plantão em oferta");
    doc.setTextColor(...SOFT);
    doc.text(`Cobertura ${cov.percent ?? 0}% · ${cov.furos} ${cov.furos === 1 ? "furo" : "furos"}`, W - M, y, { align: "right" });
  };
  header(); legend(24.5);

  let y = 27.5;
  for (const week of weeksOfCalendar(schedule.month)) {
    const ref = week.find(Boolean)!;
    const special = week.map((d, i) => !!d && (i === 0 || i === 6 || !!holidayName(d)));
    const body: any[] = [];
    shifts.forEach((sh, shiftIndex) => {
      // Só entram as posições em uso na semana: as do mínimo do dia e as que têm médico.
      const cells = sh.positions.map((pos) => week.map((date) => (date ? schedule.slots.find((s) => s.date === date && s.shiftId === sh.id && s.positionKey === pos.key) ?? null : null)));
      const needed = Math.max(0, ...week.map((d) => (d && sh.weekdays.includes(new Date(d + "T12:00:00").getDay() as 0) ? requiredOn(sh, d, schedule) : 0)));
      const rows = cells.filter((row, i) => i < needed || row.some((s) => s?.profileId));
      rows.forEach((row, i) => {
        const line: any[] = [];
        if (i === 0) line.push({ content: `${sh.name.toUpperCase()}\n${sh.startTime} – ${sh.endTime}`, rowSpan: rows.length, styles: { valign: "middle", fontStyle: "bold", fillColor: SHIFT, textColor: NAVY, fontSize: 6.8 } });
        row.forEach((slot, col) => {
          const date = week[col];
          const name = slot?.profileId ? memberName(config, slot.profileId).toUpperCase() : "";
          const furo = !!slot && !name && cov.shortSlots.has(slot.id);
          const offered = !!slot?.offer && slot.publishedProfileId === slot.offer.by;
          const base = !date ? { fillColor: [250, 250, 252] as RGB } : special[col] ? { fillColor: WEEKEND } : shiftIndex % 2 ? { fillColor: [252, 253, 255] as RGB } : {};
          line.push({ content: !date ? "" : name ? name + (offered ? " *" : "") : furo ? "FURO" : "", styles: furo ? { textColor: RED, fillColor: REDBG, fontStyle: "bold" } : offered ? { ...base, textColor: AMBER } : base });
        });
        body.push(line);
      });
    });
    const estimated = 8 + body.length * 4.3;
    if (y + estimated > H - 12 && y > 30) { doc.addPage(); header(); legend(24.5); y = 27.5; }
    autoTable(doc, {
      startY: y, margin: { left: M, right: M, top: 27.5, bottom: 12 }, theme: "grid",
      head: [[{ content: `SEMANA ${weekNumber(config, ref)}`, styles: { halign: "left" } }, ...week.map((d, i) => ({ content: d ? `${DAYS[i]}  ${d.slice(8)}/${d.slice(5, 7)}${holidayName(d) ? "\n" + holidayName(d)!.toUpperCase().slice(0, 22) : ""}` : DAYS[i], styles: d ? {} : { textColor: [150, 162, 190] as RGB } }))]],
      body,
      styles: { font: "helvetica", fontSize: 6.6, cellPadding: { top: 0.9, bottom: 0.9, left: 0.8, right: 0.8 }, halign: "center", valign: "middle", lineColor: LINE, lineWidth: 0.1, textColor: INK, overflow: "ellipsize" },
      headStyles: { fillColor: NAVY, textColor: 255, fontStyle: "bold", fontSize: 7, cellPadding: 1.3 },
      columnStyles: Object.fromEntries([[0, { cellWidth: 25 }], ...[1, 2, 3, 4, 5, 6, 7].map((i) => [i, { cellWidth: (W - 2 * M - 25) / 7 }])]),
      rowPageBreak: "avoid",
      didDrawPage: (data) => { if (data.pageNumber > 1) { header(); legend(24.5); } },
    });
    y = (doc as any).lastAutoTable.finalY + 3.5;
  }

  // Resumo por médico: plantões e horas do mês, em colunas.
  const load = workload(config, schedule).filter((l) => l.count);
  if (load.length) {
    const perCol = Math.ceil(load.length / 3);
    const need = 14 + perCol * 4.2;
    if (y + need > H - 22) { doc.addPage(); header(); y = 27.5; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...NAVY);
    doc.text("RESUMO DO MÊS POR MÉDICO", M, y + 3);
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...SOFT);
    doc.text(`${load.length} médicos · ${load.reduce((a, l) => a + l.count, 0)} plantões · ${load.reduce((a, l) => a + l.hours, 0)} h`, W - M, y + 3, { align: "right" });
    const colW = (W - 2 * M - 8) / 3;
    const byName = [...load].sort((a, b) => a.member.name.localeCompare(b.member.name));
    let bottom = y;
    for (let c = 0; c < 3; c++) {
      const part = byName.slice(c * perCol, (c + 1) * perCol);
      if (!part.length) continue;
      autoTable(doc, {
        startY: y + 5.5, margin: { left: M + c * (colW + 4), right: W - (M + c * (colW + 4) + colW), bottom: 12 }, tableWidth: colW, theme: "striped",
        head: [["Médico", "Plantões", "Horas"]], body: part.map((l) => [l.member.name.toUpperCase(), l.count, `${l.hours} h`]),
        styles: { font: "helvetica", fontSize: 6.8, cellPadding: 0.9, textColor: INK, overflow: "ellipsize" },
        headStyles: { fillColor: SHIFT, textColor: NAVY, fontStyle: "bold" },
        columnStyles: { 1: { halign: "center", cellWidth: 15 }, 2: { halign: "right", cellWidth: 15 } },
      });
      bottom = Math.max(bottom, (doc as any).lastAutoTable.finalY);
    }
    y = bottom + 12;
    if (y > H - 14) { doc.addPage(); header(); y = 40; }
    doc.setDrawColor(...SOFT); doc.setLineWidth(0.2); doc.line(W - M - 70, y, W - M, y);
    doc.setFontSize(7.5); doc.setTextColor(...SOFT); doc.text("Coordenação · assinatura", W - M - 35, y + 3.5, { align: "center" });
  }

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p); doc.setFont("helvetica", "normal"); doc.setFontSize(7); doc.setTextColor(...SOFT);
    doc.text(`Gerado em ${new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · HapMap · Escalas (MedNeeds)`, M, H - 5);
    doc.text(`Página ${p} de ${pages}`, W - M, H - 5, { align: "right" });
  }
  doc.save(`escala-${args.group ? args.group.toLowerCase().replace(/[^a-z0-9]+/gi, "-") + "-" : ""}${args.sector.toLowerCase().replace(/[^a-z0-9]+/gi, "-")}-${schedule.month}.pdf`);
}
