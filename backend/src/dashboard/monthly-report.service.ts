import { BadRequestException, Injectable } from '@nestjs/common';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import { PrismaService } from '@/common/prisma/prisma.service';
import {
  buildExtensionTailAndClosing,
  buildHeaderAndAcademicResearch,
} from '@/dashboard/pocd-report-sections';

type Gender = 'M' | 'F';

/** Counts split by gender. */
export interface MF {
  m: number;
  f: number;
}

export interface ScreeningRow {
  name: string;
  births: MF;
  screened: MF;
  referredEval: MF;
  referredPhone: MF;
}

export interface PhoneRow {
  name: string;
  contacted: MF;
  normal: MF;
  mortality: MF;
  atRisk: MF;
}

export interface ResultRow {
  name: string;
  normal: MF;
  hearing: MF;
  speech: MF;
  multiple: MF;
}

export interface ReportGroup<T> {
  title: string;
  rows: T[];
}

export interface MonthlyReport {
  year: number;
  month?: number;
  startDate?: string;
  endDate?: string;
  label: string;
  screening: ReportGroup<ScreeningRow>[];
  phoneFollowUp: ReportGroup<PhoneRow>[];
  followUpResults: ReportGroup<ResultRow>[];
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const mf = (): MF => ({ m: 0, f: 0 });
const sum = (a: MF) => a.m + a.f;
const add = (a: MF, b: MF) => ({ m: a.m + b.m, f: a.f + b.f });

function genderOf(g?: string | null): Gender | null {
  const v = g?.toLowerCase();
  if (v === 'male' || v === 'm') return 'M';
  if (v === 'female' || v === 'f') return 'F';
  return null;
}

/** Tracks distinct baby ids per hospital, split by gender. */
class DistinctCounter {
  private map = new Map<string, Map<string, Gender | null>>();
  add(hospitalId: string, babyId: string, gender: Gender | null) {
    let inner = this.map.get(hospitalId);
    if (!inner) this.map.set(hospitalId, (inner = new Map()));
    inner.set(babyId, gender);
  }
  get(hospitalId: string): MF {
    const out = mf();
    for (const g of this.map.get(hospitalId)?.values() ?? []) {
      if (g === 'M') out.m++;
      else if (g === 'F') out.f++;
    }
    return out;
  }
}

/** Free-text provisional diagnosis -> category. */
function classifyDiagnosis(
  ...texts: (string | null | undefined)[]
): 'normal' | 'hearing' | 'speech' | 'multiple' {
  const t = texts.filter(Boolean).join(' ').toLowerCase().trim();
  if (!t || /^(normal|nad|wnl)\b/.test(t) || (/normal/.test(t) && !/(loss|impair|delay|disorder)/.test(t)))
    return 'normal';
  const hearing = /(hearing|loss|snhl|chl|sensorineural|conductive|deaf|impair)/.test(t);
  const speech = /(speech|language|delay)/.test(t);
  if (hearing && speech) return 'multiple';
  if (speech) return 'speech';
  return 'hearing';
}

@Injectable()
export class MonthlyReportService {
  constructor(private readonly prisma: PrismaService) {}

  async build(
    yearStr?: string,
    monthStr?: string,
    startDateStr?: string,
    endDateStr?: string,
  ): Promise<MonthlyReport> {
    const now = new Date();
    let year = yearStr ? parseInt(yearStr, 10) : now.getFullYear();
    let month = monthStr ? parseInt(monthStr, 10) : undefined;
    let gte: Date;
    let lte: Date;
    let label: string;

    if (startDateStr && endDateStr) {
      gte = new Date(`${startDateStr}T00:00:00.000`);
      lte = new Date(`${endDateStr}T23:59:59.999`);
      if (isNaN(gte.getTime()) || isNaN(lte.getTime()) || gte > lte) {
        throw new BadRequestException('Invalid custom date range.');
      }
      year = gte.getFullYear();
      month = undefined;
      label = `${startDateStr} to ${endDateStr}`;
    } else {
      if (isNaN(year) || (month !== undefined && (isNaN(month) || month < 1 || month > 12))) {
        throw new BadRequestException('Invalid year or month.');
      }
      gte = month ? new Date(year, month - 1, 1, 0, 0, 0, 0) : new Date(year, 0, 1, 0, 0, 0, 0);
      lte = month ? new Date(year, month, 0, 23, 59, 59, 999) : new Date(year, 11, 31, 23, 59, 59, 999);
      label = month ? `${MONTHS[month - 1]} ${year}` : `${year} (Full Year)`;
    }

    const [hospitals, babies, screenings, followUps] = await Promise.all([
      this.prisma.hospital.findMany({
        select: { id: true, name: true, centreType: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.baby.findMany({
        where: { deletedAt: null, createdAt: { gte, lte } },
        select: { id: true, gender: true, hospitalId: true },
      }),
      this.prisma.screening.findMany({
        where: { testedAt: { gte, lte }, status: 'completed', baby: { deletedAt: null } },
        select: { babyId: true, overallResult: true, baby: { select: { gender: true, hospitalId: true } } },
      }),
      this.prisma.followUp.findMany({
        where: { scheduledDate: { gte, lte }, baby: { deletedAt: null } },
        select: {
          babyId: true,
          followUpType: true,
          status: true,
          provisionalDiagnosisRight: true,
          provisionalDiagnosisLeft: true,
          baby: { select: { gender: true, hospitalId: true } },
        },
      }),
    ]);

    const births = new DistinctCounter();
    const screened = new DistinctCounter();
    const referred = new DistinctCounter();
    const phoneReferred = new DistinctCounter();
    const contacted = new DistinctCounter();
    const pNormal = new DistinctCounter();
    const pAtRisk = new DistinctCounter();
    const rNormal = new DistinctCounter();
    const rHearing = new DistinctCounter();
    const rSpeech = new DistinctCounter();
    const rMultiple = new DistinctCounter();

    for (const b of babies) births.add(b.hospitalId, b.id, genderOf(b.gender));
    for (const s of screenings) {
      const g = genderOf(s.baby.gender);
      screened.add(s.baby.hospitalId, s.babyId, g);
      if (s.overallResult === 'refer') referred.add(s.baby.hospitalId, s.babyId, g);
    }
    for (const f of followUps) {
      const g = genderOf(f.baby.gender);
      const h = f.baby.hospitalId;
      const cls = classifyDiagnosis(f.provisionalDiagnosisRight, f.provisionalDiagnosisLeft);
      if (f.followUpType === 'phone') {
        phoneReferred.add(h, f.babyId, g);
        if (f.status === 'completed') {
          contacted.add(h, f.babyId, g);
          (cls === 'normal' ? pNormal : pAtRisk).add(h, f.babyId, g);
        }
      } else if (f.followUpType === 'regular' && f.status === 'completed') {
        ({ normal: rNormal, hearing: rHearing, speech: rSpeech, multiple: rMultiple })[cls].add(h, f.babyId, g);
      }
    }

    const groupDefs: { title: string; match: (h: (typeof hospitals)[number]) => boolean }[] = [
      {
        title: 'I. Mysuru Maternity hospitals',
        match: (h) => (h.centreType === 'pocd' || !h.centreType) && !/immuni[sz]ation/i.test(h.name),
      },
      {
        title: 'I. Mysuru Immunization centers',
        match: (h) => (h.centreType === 'pocd' || !h.centreType) && /immuni[sz]ation/i.test(h.name),
      },
      { title: 'II. OSC Centers', match: (h) => h.centreType === 'osc' },
      { title: 'III. NBS Centers', match: (h) => h.centreType === 'nbs' },
    ];

    const groups = <T>(make: (h: (typeof hospitals)[number]) => T): ReportGroup<T>[] =>
      groupDefs
        .map((d) => ({ title: d.title, rows: hospitals.filter(d.match).map(make) }))
        .filter((g) => g.rows.length > 0);

    return {
      year,
      month,
      startDate: startDateStr,
      endDate: endDateStr,
      label,
      screening: groups((h) => ({
        name: h.name,
        births: births.get(h.id),
        screened: screened.get(h.id),
        referredEval: referred.get(h.id),
        referredPhone: phoneReferred.get(h.id),
      })),
      phoneFollowUp: groups((h) => ({
        name: h.name,
        contacted: contacted.get(h.id),
        normal: pNormal.get(h.id),
        // Mortality is not captured anywhere in the system yet.
        mortality: mf(),
        atRisk: pAtRisk.get(h.id),
      })),
      followUpResults: groups((h) => ({
        name: h.name,
        normal: rNormal.get(h.id),
        hearing: rHearing.get(h.id),
        speech: rSpeech.get(h.id),
        multiple: rMultiple.get(h.id),
      })),
    };
  }

  async buildDocx(
    yearStr?: string,
    monthStr?: string,
    startDateStr?: string,
    endDateStr?: string,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const r = await this.build(yearStr, monthStr, startDateStr, endDateStr);
    const border = { style: BorderStyle.SINGLE, size: 4, color: '000000' };
    const borders = { top: border, bottom: border, left: border, right: border };
    const yellowFill = { type: ShadingType.CLEAR, color: 'auto', fill: 'FFFF00' };

    const cell = (
      text: string | number,
      opts: {
        bold?: boolean;
        italics?: boolean;
        span?: number;
        rowSpan?: number;
        left?: boolean;
        right?: boolean;
        yellow?: boolean;
      } = {},
    ) =>
      new TableCell({
        borders,
        columnSpan: opts.span,
        rowSpan: opts.rowSpan,
        verticalAlign: VerticalAlign.CENTER,
        shading: opts.yellow ? yellowFill : undefined,
        margins: { top: 40, bottom: 40, left: 70, right: 70 },
        children: [
          new Paragraph({
            alignment: opts.left
              ? AlignmentType.LEFT
              : opts.right
                ? AlignmentType.RIGHT
                : AlignmentType.CENTER,
            children: [
              new TextRun({
                text: String(text),
                bold: opts.bold,
                italics: opts.italics,
                size: 18,
                font: 'Times New Roman',
              }),
            ],
          }),
        ],
      });

    const row = (cells: TableCell[]) => new TableRow({ children: cells });
    const pText = (text: string, opts: { bold?: boolean; italics?: boolean; before?: number; after?: number } = {}) =>
      new Paragraph({
        spacing: { before: opts.before ?? 160, after: opts.after ?? 80 },
        children: [
          new TextRun({
            text,
            bold: opts.bold,
            italics: opts.italics,
            size: 20,
            font: 'Times New Roman',
          }),
        ],
      });

    const mergeMysuru = <T>(groups: ReportGroup<T>[]) => {
      const mat = groups.find((g) => g.title.includes('Maternity'));
      const imm = groups.find((g) => g.title.includes('Immunization'));
      const osc = groups.find((g) => g.title.includes('OSC'));
      const nbs = groups.find((g) => g.title.includes('NBS'));
      return { mat, imm, osc, nbs };
    };

    const makeSectionTotals = <T>(
      rowsList: T[],
      cols: { get: (x: T) => MF }[],
      totalLabel: string,
      leadingBirths = false,
    ): TableRow[] => {
      const totals = cols.map(() => mf());
      let totalBirths = 0;
      for (const item of rowsList) {
        cols.forEach((c, i) => (totals[i] = add(totals[i], c.get(item))));
        if (leadingBirths) totalBirths += sum((item as unknown as ScreeningRow).births);
      }
      return [
        row([
          cell('Total male and female count', { bold: true, span: 2, rowSpan: 2, right: true }),
          ...(leadingBirths ? [cell('', { rowSpan: 2 })] : []),
          ...cols.flatMap(() => [cell('M', { bold: true }), cell('F', { bold: true })]),
        ]),
        row(
          cols.flatMap((_, i) => [
            cell(totals[i].m, { bold: true, yellow: true }),
            cell(totals[i].f, { bold: true, yellow: true }),
          ]),
        ),
        row([
          cell(''),
          cell(totalLabel, { bold: true, left: true, yellow: true }),
          ...(leadingBirths ? [cell(totalBirths, { bold: true, yellow: true })] : []),
          ...cols.map((_, i) => cell(sum(totals[i]), { bold: true, span: 2, yellow: true })),
        ]),
      ];
    };

    const makeGrandTotal = <T>(
      allRows: T[],
      cols: { get: (x: T) => MF }[],
      leadingBirths = false,
    ): TableRow => {
      const grand = cols.map(() => mf());
      let grandBirths = 0;
      for (const item of allRows) {
        cols.forEach((c, i) => (grand[i] = add(grand[i], c.get(item))));
        if (leadingBirths) grandBirths += sum((item as unknown as ScreeningRow).births);
      }
      return row([
        cell(''),
        cell('Total (POCD+OSC+NBS)', { bold: true, left: true, yellow: true }),
        ...(leadingBirths ? [cell(grandBirths, { bold: true, yellow: true })] : []),
        ...cols.map((_, i) => cell(sum(grand[i]), { bold: true, span: 2, yellow: true })),
      ]);
    };

    // ── Table 1: A) Newborn/ Infant Screening ──────────────────────────────
    const scrCols: { get: (x: ScreeningRow) => MF }[] = [
      { get: (x) => x.screened },
      { get: (x) => x.referredEval },
      { get: (x) => x.referredPhone },
    ];
    const scrGroups = mergeMysuru(r.screening);
    const scrMysuru = [...(scrGroups.mat?.rows ?? []), ...(scrGroups.imm?.rows ?? [])];
    const scrOsc = scrGroups.osc?.rows ?? [];
    const scrNbs = scrGroups.nbs?.rows ?? [];
    const scrAll = [...scrMysuru, ...scrOsc, ...scrNbs];

    const scrTableRows: TableRow[] = [
      row([
        cell('S. No', { rowSpan: 2 }),
        cell('Hospitals/ Immunization Centers', { rowSpan: 2 }),
        cell('Total births', { rowSpan: 2 }),
        cell('Total screened', { rowSpan: 2, span: 2 }),
        cell('Total Referred', { span: 4 }),
      ]),
      row([
        cell('Referred for detailed evaluation', { span: 2 }),
        cell('Referred for Phone Follow up', { span: 2 }),
      ]),
    ];

    if (scrMysuru.length > 0) {
      let idx = 0;
      if ((scrGroups.mat?.rows.length ?? 0) > 0) {
        scrTableRows.push(row([cell(''), cell('Maternity hospitals', { bold: true, italics: true, left: true }), cell(''), cell('', { span: 2 }), cell('', { span: 2 }), cell('', { span: 2 })]));
        for (const x of scrGroups.mat!.rows) {
          scrTableRows.push(row([cell(`${++idx}.`), cell(x.name, { left: true }), cell(sum(x.births)), cell(sum(x.screened), { span: 2 }), cell(sum(x.referredEval), { span: 2 }), cell(sum(x.referredPhone), { span: 2 })]));
        }
      }
      if ((scrGroups.imm?.rows.length ?? 0) > 0) {
        scrTableRows.push(row([cell(''), cell('Immunization centers', { bold: true, italics: true, left: true }), cell(''), cell('', { span: 2 }), cell('', { span: 2 }), cell('', { span: 2 })]));
        for (const x of scrGroups.imm!.rows) {
          scrTableRows.push(row([cell(`${++idx}.`), cell(x.name, { left: true }), cell(sum(x.births)), cell(sum(x.screened), { span: 2 }), cell(sum(x.referredEval), { span: 2 }), cell(sum(x.referredPhone), { span: 2 })]));
        }
      }
      scrTableRows.push(...makeSectionTotals(scrMysuru, scrCols, 'Total (Mysore centers)', true));
    }
    if (scrOsc.length > 0) {
      scrTableRows.push(row([cell('II. OSC Centers:', { bold: true, left: true, span: 9 })]));
      scrOsc.forEach((x, i) => {
        scrTableRows.push(row([cell(`${i + 1}.`), cell(x.name, { left: true }), cell(sum(x.births)), cell(sum(x.screened), { span: 2 }), cell(sum(x.referredEval), { span: 2 }), cell(sum(x.referredPhone), { span: 2 })]));
      });
      scrTableRows.push(...makeSectionTotals(scrOsc, scrCols, 'Total (OSC)', true));
    }
    if (scrNbs.length > 0) {
      scrTableRows.push(row([cell('III. NBS Centers', { bold: true, left: true, span: 9 })]));
      scrNbs.forEach((x, i) => {
        scrTableRows.push(row([cell(`${i + 1}.`), cell(x.name, { left: true }), cell(sum(x.births)), cell(sum(x.screened), { span: 2 }), cell(sum(x.referredEval), { span: 2 }), cell(sum(x.referredPhone), { span: 2 })]));
      });
      scrTableRows.push(...makeSectionTotals(scrNbs, scrCols, 'Total (NBS centers)', true));
    }
    if (scrAll.length > 0) {
      scrTableRows.push(makeGrandTotal(scrAll, scrCols, true));
    }

    // ── Table 2: ii. Phone follow-up ───────────────────────────────────────
    const phCols: { label: string; get: (x: PhoneRow) => MF }[] = [
      { label: 'Total successfully contacted', get: (x) => x.contacted },
      { label: 'Number of infants with normal developmental milestones', get: (x) => x.normal },
      { label: 'Mortality', get: (x) => x.mortality },
      { label: 'Total infants atrisk/ referred for detailed testing', get: (x) => x.atRisk },
    ];
    const phGroups = mergeMysuru(r.phoneFollowUp);
    const phMysuru = [...(phGroups.mat?.rows ?? []), ...(phGroups.imm?.rows ?? [])];
    const phOsc = phGroups.osc?.rows ?? [];
    const phNbs = phGroups.nbs?.rows ?? [];
    const phAll = [...phMysuru, ...phOsc, ...phNbs];

    const phTableRows: TableRow[] = [
      row([
        cell('S. No.', { bold: true }),
        cell('Hospitals', { bold: true }),
        ...phCols.map((c) => cell(c.label, { bold: true, span: 2 })),
      ]),
    ];
    for (const sec of [
      { header: 'I. Mysuru Hospitals', totalLabel: 'Total', rows: phMysuru },
      { header: 'II. OSC centers', totalLabel: 'Total (OSC)', rows: phOsc },
      { header: 'III. Newborn Screening Centers', totalLabel: 'Total', rows: phNbs },
    ]) {
      if (sec.rows.length === 0) continue;
      phTableRows.push(row([cell(sec.header, { bold: true, span: 10 })]));
      sec.rows.forEach((x, i) => {
        phTableRows.push(row([cell(`${i + 1}.`), cell(x.name, { left: true }), ...phCols.map((c) => cell(sum(c.get(x)), { span: 2 }))]));
      });
      phTableRows.push(...makeSectionTotals(sec.rows, phCols, sec.totalLabel));
    }
    if (phAll.length > 0) {
      phTableRows.push(makeGrandTotal(phAll, phCols));
    }

    // ── Table 3: Details of the results of follow-up evaluation ────────────
    const resCols: { label: string; get: (x: ResultRow) => MF }[] = [
      { label: 'Normal', get: (x) => x.normal },
      { label: 'Hearing impairment', get: (x) => x.hearing },
      { label: 'Speech Language disorder', get: (x) => x.speech },
      { label: 'Multiple disorder', get: (x) => x.multiple },
      { label: 'Total', get: (x) => add(add(x.normal, x.hearing), add(x.speech, x.multiple)) },
    ];
    const resGroups = mergeMysuru(r.followUpResults);
    const resMysuru = [...(resGroups.mat?.rows ?? []), ...(resGroups.imm?.rows ?? [])];
    const resOsc = resGroups.osc?.rows ?? [];
    const resNbs = resGroups.nbs?.rows ?? [];
    const resAll = [...resMysuru, ...resOsc, ...resNbs];

    const resTableRows: TableRow[] = [
      row([
        cell('Sl No.', { bold: true, left: true }),
        cell('', { bold: true }),
        ...resCols.map((c) => cell(c.label, { bold: true, left: true, span: 2 })),
      ]),
    ];
    if (resMysuru.length > 0) {
      resTableRows.push(...makeSectionTotals(resMysuru, resCols, 'I. POCD AIISH'));
    }
    if (resOsc.length > 0) {
      resTableRows.push(row([cell('II. Outreach Service Centers', { span: 12 })]));
      resOsc.forEach((x, i) => {
        resTableRows.push(row([cell(`${i + 1}.`), cell(x.name, { left: true }), ...resCols.map((c) => cell(sum(c.get(x)), { span: 2 }))]));
      });
      resTableRows.push(...makeSectionTotals(resOsc, resCols, 'Total (OSC)'));
    }
    if (resNbs.length > 0) {
      resTableRows.push(row([cell('III. Newborn Screening Centers', { span: 12 })]));
      resNbs.forEach((x, i) => {
        resTableRows.push(row([cell(`${i + 1}.`), cell(x.name, { left: true }), ...resCols.map((c) => cell(sum(c.get(x)), { span: 2 }))]));
      });
      resTableRows.push(...makeSectionTotals(resNbs, resCols, 'Total (NBS)'));
    }
    if (resAll.length > 0) {
      resTableRows.push(makeGrandTotal(resAll, resCols));
    }

    const reportTitle =
      r.startDate && r.endDate
        ? `REPORT – ${r.startDate} TO ${r.endDate}`
        : r.month
          ? `MONTHLY REPORT – ${MONTHS[r.month - 1].toUpperCase()} ${r.year}`
          : `YEARLY REPORT – ${r.year}`;

    const doc = new Document({
      sections: [
        {
          properties: { page: { margin: { top: 720, bottom: 720, left: 720, right: 720 } } },
          children: [
            ...buildHeaderAndAcademicResearch(reportTitle),
            pText('A)      Newborn/ Infant Screening'),
            new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: scrTableRows }),
            pText('*They are screening high risk babies', { before: 100, after: 40 }),
            pText('**Data not received', { before: 0, after: 160 }),
            pText('ii. Phone follow- up carried out at Hospitals in Mysuru.'),
            new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: phTableRows }),
            pText('**Data not received', { before: 100, after: 160 }),
            pText('Details of the results of follow-up evaluation'),
            new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: resTableRows }),
            ...buildExtensionTailAndClosing(),
          ],
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);
    const filename =
      r.startDate && r.endDate
        ? `report-${r.startDate}-to-${r.endDate}.docx`
        : r.month
          ? `monthly-report-${r.year}-${String(r.month).padStart(2, '0')}.docx`
          : `yearly-report-${r.year}.docx`;
    return { buffer, filename };
  }
}
