import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { weeksOfCalendar } from "./engine";
import { activeShifts, coverage, memberName, weekNumber, type MonthSchedule, type SectorConfig } from "./model";

const DAYS = ["DOMINGO", "SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO"];
const NAVY: [number, number, number] = [1, 59, 166];

/** PDF da escala no formato que a equipe já conhece: um bloco por semana, turnos nas linhas, dias nas colunas. */
export function exportSchedulePdf(args: { config: SectorConfig; schedule: MonthSchedule; institution: string; sector: string; group?: string; monthLabel: string }) {
  const { config, schedule } = args;
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const header = () => {
    doc.setFillColor(...NAVY); doc.rect(0, 0, W, 16, "F");
    doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(12);
    doc.text(`ESCALA${args.group ? " DE " + args.group.toUpperCase() : ""} · ${args.sector.toUpperCase()} · ${args.institution.toUpperCase()}`, 10, 10);
    doc.setFont("helvetica", "normal"); doc.setFontSize(10);
    doc.text(args.monthLabel.toUpperCase(), W - 10, 10, { align: "right" });
  };
  header();
  const cov = coverage(config, schedule);
  let y = 21;
  const shifts = activeShifts(config);
  for (const week of weeksOfCalendar(schedule.month)) {
    const ref = week.find(Boolean)!;
    const body: any[] = [];
    for (const sh of shifts) {
      sh.positions.forEach((pos, i) => {
        const row: any[] = [];
        if (i === 0) row.push({ content: `${sh.startTime} - ${sh.endTime}`, rowSpan: sh.positions.length, styles: { valign: "middle", fontStyle: "bold", fillColor: [238, 243, 252] } });
        row.push(pos.name);
        for (const date of week) {
          const slot = date ? schedule.slots.find((s) => s.date === date && s.shiftId === sh.id && s.positionKey === pos.key) : null;
          const name = slot?.profileId ? memberName(config, slot.profileId).toUpperCase() : "";
          const furo = !!slot && !name && cov.shortSlots.has(slot.id);
          row.push({ content: date ? name || (furo ? "FURO" : "") : "", styles: !date ? { fillColor: [245, 246, 248] } : furo ? { textColor: [176, 58, 46], fillColor: [253, 236, 233], fontStyle: "bold" } : {} });
        }
        body.push(row);
      });
    }
    autoTable(doc, {
      startY: y, margin: { left: 10, right: 10 }, theme: "grid",
      head: [[{ content: `SEMANA ${weekNumber(config, ref)}`, colSpan: 2 }, ...week.map((d, i) => `${DAYS[i]}${d ? "  " + d.slice(8) : ""}`)]],
      body,
      styles: { font: "helvetica", fontSize: 7, cellPadding: 1.1, halign: "center", lineColor: [205, 212, 224], lineWidth: 0.1, textColor: [20, 30, 50] },
      headStyles: { fillColor: NAVY, textColor: 255, fontStyle: "bold", fontSize: 7 },
      columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 9 } },
      pageBreak: "avoid",
      didDrawPage: (data) => { if (data.pageNumber > 1 && data.cursor && data.settings.startY === data.cursor.y) header(); },
    });
    y = (doc as any).lastAutoTable.finalY + 3;
    if (y > doc.internal.pageSize.getHeight() - 45) { doc.addPage(); header(); y = 21; }
  }
  const pages = doc.getNumberOfPages();
  const stamp = schedule.version
    ? `Versão ${schedule.version} · publicada em ${new Date(schedule.publishedAt!).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}`
    : "RASCUNHO · ainda não publicada";
  const summary = `Cobertura ${cov.percent ?? 0}% · ${cov.furos} ${cov.furos === 1 ? "furo" : "furos"}`;
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p); doc.setFontSize(7); doc.setTextColor(110);
    doc.text(`${stamp} · ${summary}`, 10, doc.internal.pageSize.getHeight() - 5);
    doc.text(`HapMap · Escalas (MedNeeds) · página ${p} de ${pages}`, W - 10, doc.internal.pageSize.getHeight() - 5, { align: "right" });
  }
  doc.save(`escala-${args.group ? args.group.toLowerCase().replace(/[^a-z0-9]+/gi, "-") + "-" : ""}${args.sector.toLowerCase().replace(/[^a-z0-9]+/gi, "-")}-${schedule.month}.pdf`);
}
