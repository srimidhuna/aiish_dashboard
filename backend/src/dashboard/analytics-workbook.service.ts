import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { spawn } from 'child_process';
import * as path from 'path';
import * as ExcelJS from 'exceljs';
import { PrismaService } from '@/common/prisma/prisma.service';

export interface FreqPct {
  label: string;
  count: number;
  percent: number;
}

export interface PassReferRow {
  label: string;
  pass: number;
  refer: number;
}

export interface EarRow {
  label: string;
  pass: number;
  refer: number;
  cnt: number;
  notDone: number;
}

export interface AnalyticsWorkbookData {
  year: number;
  month?: number;
  startDate?: string;
  endDate?: string;
  label: string;
  acrossCentres: FreqPct[];
  age: FreqPct[];
  ageTotal: number;
  socioDemographic: {
    overall: FreqPct[];
    passRefer: Array<{ group: string; label: string; pass: number; refer: number }>;
  };
  hrr: {
    overall: FreqPct[];
    passRefer: PassReferRow[];
    totalPass: number;
    totalRefer: number;
  };
  separateHrr: {
    consanguinity: PassReferRow[];
    familyHistory: PassReferRow[];
    summary: PassReferRow[];
    prenatal: PassReferRow[];
    natal: PassReferRow[];
    postnatal: PassReferRow[];
  };
  earSpecific: {
    oaeRight: FreqPct[];
    oaeLeft: FreqPct[];
    aabrRight: FreqPct[];
    aabrLeft: FreqPct[];
    oaeSummary: EarRow[];
    aabrSummary: EarRow[];
    totalScreened: number;
  };
  followupType: {
    types: FreqPct[];
    outcomes: FreqPct[];
  };
  hrrRefer: Array<{ label: string; refer: number; highlight?: boolean }>;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const pct = (n: number, total: number) =>
  total > 0 ? Math.round((n / total) * 1000) / 10 : 0;

function resolveCentre(centreType?: string | null, nbsCentre?: string | null): 'NBS' | 'OSC' | 'POCD' {
  const ct = centreType?.toLowerCase();
  if (ct === 'nbs') return 'NBS';
  if (ct === 'osc') return 'OSC';
  if (ct === 'pocd') return 'POCD';
  const raw = (nbsCentre ?? '').toUpperCase();
  if (raw.includes('NBS')) return 'NBS';
  if (raw.includes('OSC')) return 'OSC';
  return 'POCD';
}

function mapEarStatus(val?: string | null): 'pass' | 'refer' | 'cnt' | 'notDone' {
  if (val === 'pass') return 'pass';
  if (val === 'refer') return 'refer';
  if (val === 'cnt' || val === 'noisy') return 'cnt';
  return 'notDone';
}

@Injectable()
export class AnalyticsWorkbookService {
  private readonly logger = new Logger(AnalyticsWorkbookService.name);

  constructor(private readonly prisma: PrismaService) {}

  async build(
    yearStr?: string,
    monthStr?: string,
    startDateStr?: string,
    endDateStr?: string,
  ): Promise<AnalyticsWorkbookData> {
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
      label = month ? `${MONTHS[month - 1]} ${year}` : `${year}`;
    }

    const [babies, riskCategories] = await Promise.all([
      this.prisma.baby.findMany({
        where: { deletedAt: null, createdAt: { gte, lte } },
        include: {
          hospital: { select: { centreType: true } },
          assessment: true,
          riskFactors: { include: { riskCategory: true } },
          screenings: {
            where: { status: 'completed' },
            orderBy: { testedAt: 'asc' },
          },
          followUps: { orderBy: { scheduledDate: 'asc' } },
        },
      }),
      this.prisma.riskCategory.findMany({ orderBy: { sortOrder: 'asc' } }),
    ]);

    const totalBabies = babies.length;

    // 1. Across centres
    const centreCounts = { NBS: 0, OSC: 0, POCD: 0 };
    for (const b of babies) {
      centreCounts[resolveCentre(b.hospital?.centreType, b.nbsCentre)]++;
    }
    const acrossCentres: FreqPct[] = (['NBS', 'OSC', 'POCD'] as const).map((k) => ({
      label: k,
      count: centreCounts[k],
      percent: pct(centreCounts[k], totalBabies),
    }));

    // 2. Age at screening
    const ageBuckets = [
      { label: '<7 days', count: 0 },
      { label: '7-30 days', count: 0 },
      { label: '1-3 Months', count: 0 },
      { label: '3-6 Months', count: 0 },
      { label: '6-9 Months', count: 0 },
      { label: '9-12 Months', count: 0 },
    ];
    let ageTotal = 0;
    for (const b of babies) {
      const refDate = b.screenings[0]?.testedAt ?? b.createdAt;
      const days = Math.max(0, Math.floor((refDate.getTime() - b.dob.getTime()) / 86400000));
      ageTotal++;
      if (days < 7) ageBuckets[0].count++;
      else if (days <= 30) ageBuckets[1].count++;
      else if (days <= 90) ageBuckets[2].count++;
      else if (days <= 180) ageBuckets[3].count++;
      else if (days <= 270) ageBuckets[4].count++;
      else ageBuckets[5].count++;
    }
    const age: FreqPct[] = ageBuckets.map((x) => ({
      label: x.label,
      count: x.count,
      percent: pct(x.count, ageTotal),
    }));

    // 3. Socio-demographic
    const eduLabels: Record<string, string> = {
      illiterate: 'Illiterate',
      primary: 'Primary',
      high_school: 'High school',
      graduate_and_above: 'Graduation & above',
      others: 'Diploma/JOC',
    };
    const incLabels: Record<string, string> = {
      aay: '<10',
      bpl: '10 - 20',
      apl: '>20',
    };
    const sdCounts = {
      Male: 0, Female: 0, Other: 0,
      Urban: 0, Rural: 0,
      Illiterate: 0, Primary: 0, 'High school': 0, Puc: 0, 'Diploma/JOC': 0, 'Graduation & above': 0,
    };
    const sdPR = new Map<string, { group: string; label: string; pass: number; refer: number }>();
    const bumpPR = (group: string, lbl: string, isRefer: boolean) => {
      const key = `${group}::${lbl}`;
      const cur = sdPR.get(key) ?? { group, label: lbl, pass: 0, refer: 0 };
      if (isRefer) cur.refer++;
      else cur.pass++;
      sdPR.set(key, cur);
    };

    for (const b of babies) {
      const scr = b.screenings[0];
      const isRefer = scr?.overallResult === 'refer';
      const g = b.gender?.toLowerCase();
      if (g === 'male') { sdCounts.Male++; if (scr) bumpPR('Gender', 'Male', isRefer); }
      else if (g === 'female') { sdCounts.Female++; if (scr) bumpPR('Gender', 'Female', isRefer); }
      else { sdCounts.Other++; }

      if (b.region === 'urban') { sdCounts.Urban++; if (scr) bumpPR('Region', 'Urban', isRefer); }
      else if (b.region === 'rural') { sdCounts.Rural++; if (scr) bumpPR('Region', 'Rural', isRefer); }

      const edu = b.educationLevel ? eduLabels[b.educationLevel] : undefined;
      if (edu && edu in sdCounts) {
        sdCounts[edu as keyof typeof sdCounts]++;
        if (scr) bumpPR('Education of parents', edu, isRefer);
      }
      const inc = b.socioEconomicStatus ? incLabels[b.socioEconomicStatus] : undefined;
      if (inc && scr) bumpPR('Monthly Income', inc, isRefer);
    }

    const socioOverall: FreqPct[] = Object.entries(sdCounts).map(([lbl, count]) => ({
      label: lbl,
      count,
      percent: pct(count, totalBabies),
    }));

    const prOrder: Array<[string, string[]]> = [
      ['Gender', ['Male', 'Female']],
      ['Region', ['Urban', 'Rural']],
      ['Education of parents', ['Illiterate', 'Primary', 'High school', 'Puc', 'Diploma/JOC', 'Graduation & above']],
      ['Monthly Income', ['<10', '10 - 20', '>20']],
    ];
    const socioPassRefer = prOrder.flatMap(([group, labels]) =>
      labels.map((lbl) => sdPR.get(`${group}::${lbl}`) ?? { group, label: lbl, pass: 0, refer: 0 }),
    );

    // 4. HRR
    const hrrCats = ['Absence of HRR', 'Minor HRR', 'Major HRR', 'Both Minor Major HRR'] as const;
    const hrrMap = new Map<string, { total: number; pass: number; refer: number }>();
    for (const k of hrrCats) hrrMap.set(k, { total: 0, pass: 0, refer: 0 });

    for (const b of babies) {
      const hasMinor = Boolean(b.assessment?.consanguinityDegree || b.assessment?.familyHistoryHearingLoss);
      const hasMajor = b.riskFactors.length > 0;
      const cat = hasMinor && hasMajor
        ? 'Both Minor Major HRR'
        : hasMajor
          ? 'Major HRR'
          : hasMinor
            ? 'Minor HRR'
            : 'Absence of HRR';
      const entry = hrrMap.get(cat)!;
      entry.total++;
      const res = b.screenings[0]?.overallResult;
      if (res === 'refer') entry.refer++;
      else if (res === 'pass') entry.pass++;
    }
    const hrrOverall: FreqPct[] = hrrCats.map((k) => ({
      label: k,
      count: hrrMap.get(k)!.total,
      percent: pct(hrrMap.get(k)!.total, totalBabies),
    }));
    const hrrPassRefer: PassReferRow[] = hrrCats.map((k) => ({
      label: k,
      pass: hrrMap.get(k)!.pass,
      refer: hrrMap.get(k)!.refer,
    }));
    const totalPass = hrrPassRefer.reduce((a, r) => a + r.pass, 0);
    const totalRefer = hrrPassRefer.reduce((a, r) => a + r.refer, 0);

    // 5. Separate HRR & 8. HRR Refer
    const consMap = {
      Negative: { pass: 0, refer: 0 },
      'Positive (First order)': { pass: 0, refer: 0 },
      'Positive (Second order)': { pass: 0, refer: 0 },
      'Positive(Third order)': { pass: 0, refer: 0 },
    };
    const famHistory = { negative: { pass: 0, refer: 0 }, hearing: { pass: 0, refer: 0 } };
    const rcCounts = new Map<string, { pass: number; refer: number; group: string; label: string }>();
    for (const rc of riskCategories) {
      rcCounts.set(rc.id, { pass: 0, refer: 0, group: rc.categoryGroup, label: rc.label });
    }

    for (const b of babies) {
      const res = b.screenings[0]?.overallResult;
      const isRefer = res === 'refer';
      if (!res) continue;

      const deg = b.assessment?.consanguinityDegree;
      if (deg === 'first') consMap['Positive (First order)'][isRefer ? 'refer' : 'pass']++;
      else if (deg === 'second') consMap['Positive (Second order)'][isRefer ? 'refer' : 'pass']++;
      else if (deg === 'third') consMap['Positive(Third order)'][isRefer ? 'refer' : 'pass']++;
      else consMap.Negative[isRefer ? 'refer' : 'pass']++;

      if (b.assessment?.familyHistoryHearingLoss) famHistory.hearing[isRefer ? 'refer' : 'pass']++;
      else famHistory.negative[isRefer ? 'refer' : 'pass']++;

      for (const rf of b.riskFactors) {
        const cur = rcCounts.get(rf.riskCategoryId);
        if (cur) cur[isRefer ? 'refer' : 'pass']++;
      }
    }

    const consPosPass =
      consMap['Positive (First order)'].pass +
      consMap['Positive (Second order)'].pass +
      consMap['Positive(Third order)'].pass;
    const consPosRefer =
      consMap['Positive (First order)'].refer +
      consMap['Positive (Second order)'].refer +
      consMap['Positive(Third order)'].refer;

    const allRcRows = Array.from(rcCounts.values());
    const prenatal = allRcRows
      .filter((x) => x.group === 'perinatal')
      .map((x) => ({ label: x.label, pass: x.pass, refer: x.refer }));
    const natal = allRcRows
      .filter((x) => x.group === 'postnatal')
      .map((x) => ({ label: x.label, pass: x.pass, refer: x.refer }));
    const postnatal = allRcRows
      .filter((x) => x.group === 'other' || x.group === 'family_history')
      .map((x) => ({ label: x.label, pass: x.pass, refer: x.refer }));

    const hrrRefer = [
      ...allRcRows.map((x) => ({ label: x.label, refer: x.refer })),
      { label: 'Consanguinity', refer: consPosRefer, highlight: true },
      { label: 'Family history', refer: famHistory.hearing.refer, highlight: true },
    ];

    // 6. Ear specific
    const earTallies = {
      oaeR: { pass: 0, refer: 0, cnt: 0, notDone: 0 },
      oaeL: { pass: 0, refer: 0, cnt: 0, notDone: 0 },
      aabrR: { pass: 0, refer: 0, cnt: 0, notDone: 0 },
      aabrL: { pass: 0, refer: 0, cnt: 0, notDone: 0 },
    };
    let totalScreened = 0;
    for (const b of babies) {
      const s = b.screenings[0];
      if (!s) continue;
      totalScreened++;
      earTallies.oaeR[mapEarStatus(s.teoaeRight ?? s.dpoaeRight)]++;
      earTallies.oaeL[mapEarStatus(s.teoaeLeft ?? s.dpoaeLeft)]++;
      earTallies.aabrR[mapEarStatus(s.aabr1Right ?? s.aabr2Right)]++;
      earTallies.aabrL[mapEarStatus(s.aabr1Left ?? s.aabr2Left)]++;
    }
    const toEarFreq = (t: { pass: number; refer: number; cnt: number; notDone: number }): FreqPct[] => [
      { label: 'Pass', count: t.pass, percent: pct(t.pass, totalScreened) },
      { label: 'Refer', count: t.refer, percent: pct(t.refer, totalScreened) },
      { label: 'CNT', count: t.cnt, percent: pct(t.cnt, totalScreened) },
      { label: 'Not done', count: t.notDone, percent: pct(t.notDone, totalScreened) },
    ];

    // 7. Follow-up type
    let fuPhone = 0;
    let fuRegular = 0;
    let fuNA = 0;
    let outPass = 0;
    let outRefer = 0;
    for (const b of babies) {
      const fu = b.followUps[0];
      if (!fu || fu.followUpType === 'not_applicable') fuNA++;
      else if (fu.followUpType === 'phone') fuPhone++;
      else if (fu.followUpType === 'regular') fuRegular++;

      const res = b.screenings[0]?.overallResult;
      if (res === 'pass') outPass++;
      else if (res === 'refer') outRefer++;
    }

    return {
      year,
      month,
      startDate: startDateStr,
      endDate: endDateStr,
      label,
      acrossCentres,
      age,
      ageTotal,
      socioDemographic: { overall: socioOverall, passRefer: socioPassRefer },
      hrr: { overall: hrrOverall, passRefer: hrrPassRefer, totalPass, totalRefer },
      separateHrr: {
        consanguinity: Object.entries(consMap).map(([lbl, v]) => ({ label: lbl, ...v })),
        familyHistory: [
          { label: 'Negative', ...famHistory.negative },
          { label: 'H/o Hearing loss', ...famHistory.hearing },
        ],
        summary: [
          { label: 'Consanguinity', pass: consPosPass, refer: consPosRefer },
          { label: 'Family history', pass: famHistory.hearing.pass, refer: famHistory.hearing.refer },
        ],
        prenatal,
        natal,
        postnatal,
      },
      earSpecific: {
        oaeRight: toEarFreq(earTallies.oaeR),
        oaeLeft: toEarFreq(earTallies.oaeL),
        aabrRight: toEarFreq(earTallies.aabrR),
        aabrLeft: toEarFreq(earTallies.aabrL),
        oaeSummary: [
          { label: 'OAE right ear', ...earTallies.oaeR },
          { label: 'OAE left ear', ...earTallies.oaeL },
        ],
        aabrSummary: [
          { label: 'AABR right ear', ...earTallies.aabrR },
          { label: 'AABR left ear', ...earTallies.aabrL },
        ],
        totalScreened,
      },
      followupType: {
        types: [
          { label: 'Phone follow-up', count: fuPhone, percent: pct(fuPhone, totalBabies) },
          { label: 'Detailed evaluation', count: fuRegular, percent: pct(fuRegular, totalBabies) },
          { label: 'Not applicable', count: fuNA, percent: pct(fuNA, totalBabies) },
        ],
        outcomes: [
          { label: 'Pass', count: outPass, percent: pct(outPass, totalScreened) },
          { label: 'Refer', count: outRefer, percent: pct(outRefer, totalScreened) },
        ],
      },
      hrrRefer,
    };
  }

  private runPythonXlsx(data: AnalyticsWorkbookData): Promise<Buffer> {
    const scriptPath = path.resolve(process.cwd(), 'scripts', 'generate_analytics_xlsx.py');
    return new Promise((resolve, reject) => {
      const child = spawn('python', [scriptPath], { stdio: ['pipe', 'pipe', 'pipe'] });
      const chunks: Buffer[] = [];
      const errChunks: Buffer[] = [];
      child.stdout.on('data', (c: Buffer) => chunks.push(c));
      child.stderr.on('data', (c: Buffer) => errChunks.push(c));
      child.on('error', reject);
      child.on('close', (code) => {
        if (code === 0 && chunks.length > 0) {
          resolve(Buffer.concat(chunks));
        } else {
          reject(new Error(Buffer.concat(errChunks).toString('utf8') || `python exited ${code}`));
        }
      });
      child.stdin.write(JSON.stringify(data));
      child.stdin.end();
    });
  }

  async buildXlsx(
    yearStr?: string,
    monthStr?: string,
    startDateStr?: string,
    endDateStr?: string,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const d = await this.build(yearStr, monthStr, startDateStr, endDateStr);
    const suffix =
      d.startDate && d.endDate
        ? `${d.startDate}-to-${d.endDate}`
        : d.month
          ? `${d.year}-${String(d.month).padStart(2, '0')}`
          : `${d.year}`;
    const filename = `aiish-analytics-${suffix}.xlsx`;

    try {
      const buffer = await this.runPythonXlsx(d);
      return { buffer, filename };
    } catch (err) {
      this.logger.warn(`Python openpyxl chart export failed, falling back to ExcelJS: ${err}`);
    }

    const wb = new ExcelJS.Workbook();
    wb.creator = 'AIISH NHSMS';
    wb.created = new Date();

    const thinBorder: Partial<ExcelJS.Borders> = {
      top: { style: 'thin' },
      bottom: { style: 'thin' },
      left: { style: 'thin' },
      right: { style: 'thin' },
    };
    const yellowFill: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } };

    const styleTableRange = (ws: ExcelJS.Worksheet, r1: number, c1: number, r2: number, c2: number) => {
      for (let r = r1; r <= r2; r++) {
        for (let c = c1; c <= c2; c++) {
          ws.getCell(r, c).border = thinBorder;
        }
      }
    };

    // Sheet 1: "Across centres "
    const s1 = wb.addWorksheet('Across centres ');
    s1.getCell('C2').value = 'Frequency';
    s1.getCell('D2').value = 'Percent';
    d.acrossCentres.forEach((row, idx) => {
      const r = 3 + idx;
      s1.getCell(r, 2).value = row.label;
      s1.getCell(r, 3).value = row.count;
      s1.getCell(r, 3).numFmt = '###0';
      s1.getCell(r, 4).value = row.percent;
      s1.getCell(r, 4).numFmt = '###0.0';
    });
    s1.mergeCells('A2:B2');
    s1.getCell('A7').value = 'Valid';
    s1.mergeCells('A7:D8');
    styleTableRange(s1, 2, 1, 5, 4);
    s1.getColumn(2).width = 14;
    s1.getColumn(3).width = 12;
    s1.getColumn(4).width = 12;

    // Sheet 2: "Age"
    const s2 = wb.addWorksheet('Age');
    s2.mergeCells('A1:B1');
    s2.getCell('C1').value = 'Months';
    s2.getCell('D1').value = 'Number of newborns';
    s2.getCell('E1').value = 'Percent';
    d.age.forEach((row, idx) => {
      const r = 2 + idx;
      s2.getCell(r, 3).value = row.label;
      s2.getCell(r, 4).value = row.count;
      s2.getCell(r, 4).numFmt = '###0';
      s2.getCell(r, 5).value = row.percent;
      s2.getCell(r, 5).numFmt = '###0.0';
    });
    s2.getCell('C8').value = 'Total';
    s2.getCell('D8').value = d.ageTotal;
    s2.getCell('D8').numFmt = '###0';
    s2.getCell('E8').value = d.ageTotal > 0 ? 100.0 : 0;
    s2.getCell('E8').numFmt = '###0.0';
    styleTableRange(s2, 1, 3, 8, 5);
    s2.getColumn(3).width = 16;
    s2.getColumn(4).width = 20;
    s2.getColumn(5).width = 12;

    // Sheet 3: "socio demographic"
    const s3 = wb.addWorksheet('socio demographic');
    s3.mergeCells('B1:C1');
    s3.getCell('B1').value = 'Socio demographic';
    d.socioDemographic.overall.forEach((row, idx) => {
      const r = 2 + idx;
      s3.getCell(r, 2).value = row.label;
      s3.getCell(r, 3).value = row.count;
      s3.getCell(r, 3).numFmt = '###0';
      s3.getCell(r, 4).value = row.percent;
      s3.getCell(r, 4).numFmt = '###0.0';
    });
    s3.getCell('C15').value = 'Pass';
    s3.getCell('D15').value = 'Refer';
    d.socioDemographic.passRefer.forEach((row, idx) => {
      const r = 16 + idx;
      s3.getCell(r, 1).value = row.group;
      s3.getCell(r, 2).value = row.label;
      s3.getCell(r, 3).value = row.pass;
      s3.getCell(r, 3).numFmt = '###0';
      s3.getCell(r, 4).value = row.refer;
      s3.getCell(r, 4).numFmt = '###0';
    });
    s3.getColumn(1).width = 22;
    s3.getColumn(2).width = 22;

    // Sheet 4: "hrr"
    const s4 = wb.addWorksheet('hrr');
    s4.getCell('B1').value = 'Number of newborns';
    s4.getCell('C1').value = 'Percent';
    d.hrr.overall.forEach((row, idx) => {
      const r = 2 + idx;
      s4.getCell(r, 1).value = row.label;
      s4.getCell(r, 2).value = row.count;
      s4.getCell(r, 2).numFmt = '###0';
      s4.getCell(r, 3).value = row.percent;
      s4.getCell(r, 3).numFmt = '###0.0';
    });
    s4.getCell('B16').value = 'Pass';
    s4.getCell('C16').value = 'Refer';
    d.hrr.passRefer.forEach((row, idx) => {
      const r = 17 + idx;
      s4.getCell(r, 1).value = row.label;
      s4.getCell(r, 2).value = row.pass;
      s4.getCell(r, 2).numFmt = '###0';
      s4.getCell(r, 3).value = row.refer;
      s4.getCell(r, 3).numFmt = '###0';
    });
    s4.getCell('A21').value = 'Total';
    s4.getCell('B21').value = d.hrr.totalPass;
    s4.getCell('B21').numFmt = '###0';
    s4.getCell('C21').value = d.hrr.totalRefer;
    s4.getCell('C21').numFmt = '###0';
    s4.getColumn(1).width = 24;

    // Sheet 5: "separate hrr"
    const s5 = wb.addWorksheet('separate hrr');
    s5.getCell('A2').value = 'Consanguinity';
    d.separateHrr.consanguinity.forEach((row, idx) => {
      const r = 2 + idx;
      s5.getCell(r, 2).value = row.label;
      s5.getCell(r, 3).value = row.pass;
      s5.getCell(r, 4).value = row.refer;
    });
    s5.getCell('A6').value = 'Total';
    s5.getCell('C6').value = { formula: 'SUM(C3:C5)' };
    s5.getCell('D6').value = { formula: 'SUM(D3:D5)' };
    d.separateHrr.summary.forEach((row, idx) => {
      const r = 2 + idx;
      s5.getCell(r, 6).value = row.label;
      s5.getCell(r, 7).value = row.pass;
      s5.getCell(r, 8).value = row.refer;
      [6, 7, 8].forEach((c) => (s5.getCell(r, c).fill = yellowFill));
    });
    s5.getCell('G7').value = 'Prenatal HRI';
    s5.getCell('H7').value = 'Pass';
    s5.getCell('I7').value = 'Refer';
    d.separateHrr.prenatal.forEach((row, idx) => {
      const r = 8 + idx;
      s5.getCell(r, 7).value = row.label;
      s5.getCell(r, 8).value = row.pass;
      s5.getCell(r, 9).value = row.refer;
    });
    const natalStart = 8 + d.separateHrr.prenatal.length + 2;
    s5.getCell(natalStart, 7).value = 'Natal HRI';
    s5.getCell(natalStart, 8).value = 'Pass';
    s5.getCell(natalStart, 9).value = 'Refer';
    d.separateHrr.natal.forEach((row, idx) => {
      const r = natalStart + 1 + idx;
      s5.getCell(r, 7).value = row.label;
      s5.getCell(r, 8).value = row.pass;
      s5.getCell(r, 9).value = row.refer;
    });
    const postStart = natalStart + d.separateHrr.natal.length + 3;
    s5.getCell(postStart, 7).value = 'Post-natal HRI';
    s5.getCell(postStart, 8).value = 'Pass';
    s5.getCell(postStart, 9).value = 'Refer';
    d.separateHrr.postnatal.forEach((row, idx) => {
      const r = postStart + 1 + idx;
      s5.getCell(r, 7).value = row.label;
      s5.getCell(r, 8).value = row.pass;
      s5.getCell(r, 9).value = row.refer;
    });
    s5.getColumn(2).width = 24;
    s5.getColumn(7).width = 36;

    // Sheet 6: "ear specific"
    const s6 = wb.addWorksheet('ear specific');
    const earBlocks: Array<[string, number, FreqPct[]]> = [
      ['OAE RIGHT', 1, d.earSpecific.oaeRight],
      ['OAE LEFT', 6, d.earSpecific.oaeLeft],
      ['AABR R', 11, d.earSpecific.aabrRight],
      ['AABR L', 16, d.earSpecific.aabrLeft],
    ];
    for (const [title, startRow, rows] of earBlocks) {
      s6.getCell(startRow, 1).value = title;
      if (startRow === 1) s6.getCell(1, 2).value = 'No. newborns';
      rows.forEach((row, idx) => {
        const r = startRow + 1 + idx;
        s6.getCell(r, 1).value = row.label;
        s6.getCell(r, 2).value = row.count;
        s6.getCell(r, 2).numFmt = '###0';
        s6.getCell(r, 3).value = row.percent;
        s6.getCell(r, 3).numFmt = '###0.0';
      });
    }
    s6.getCell('A21').value = 'Total';
    s6.getCell('B21').value = d.earSpecific.totalScreened;
    s6.getCell('C21').value = d.earSpecific.totalScreened > 0 ? 100.0 : 0;

    s6.getCell('H2').value = 'Ear';
    s6.getCell('I2').value = 'Pass';
    s6.getCell('J2').value = 'Refer';
    s6.getCell('K2').value = 'CNT';
    s6.getCell('L2').value = 'Not done';
    d.earSpecific.oaeSummary.forEach((row, idx) => {
      const r = 3 + idx;
      s6.getCell(r, 8).value = row.label;
      s6.getCell(r, 9).value = row.pass;
      s6.getCell(r, 10).value = row.refer;
      s6.getCell(r, 11).value = row.cnt;
      s6.getCell(r, 12).value = row.notDone;
    });
    s6.getCell('H17').value = 'Ear';
    s6.getCell('I17').value = 'Pass';
    s6.getCell('J17').value = 'Refer';
    s6.getCell('K17').value = 'CNT';
    s6.getCell('L17').value = 'Not done';
    d.earSpecific.aabrSummary.forEach((row, idx) => {
      const r = 18 + idx;
      s6.getCell(r, 8).value = row.label;
      s6.getCell(r, 9).value = row.pass;
      s6.getCell(r, 10).value = row.refer;
      s6.getCell(r, 11).value = row.cnt;
      s6.getCell(r, 12).value = row.notDone;
    });
    s6.getColumn(1).width = 16;
    s6.getColumn(8).width = 18;

    // Sheet 7: "followup type"
    const s7 = wb.addWorksheet('followup type');
    d.followupType.types.forEach((row, idx) => {
      const r = 2 + idx;
      s7.getCell(r, 1).value = row.label;
      s7.getCell(r, 2).value = row.count;
      s7.getCell(r, 2).numFmt = '###0';
      s7.getCell(r, 3).value = row.percent;
      s7.getCell(r, 3).numFmt = '###0.0';
    });
    d.followupType.outcomes.forEach((row, idx) => {
      const r = 10 + idx;
      s7.getCell(r, 1).value = row.label;
      s7.getCell(r, 2).value = row.count;
      s7.getCell(r, 2).numFmt = '###0';
      s7.getCell(r, 3).value = row.percent;
      s7.getCell(r, 3).numFmt = '###0.0';
    });
    s7.getColumn(1).width = 22;

    // Sheet 8: "HRR refer"
    const s8 = wb.addWorksheet('HRR refer');
    s8.getCell('C1').value = 'Refer';
    d.hrrRefer.forEach((row, idx) => {
      const r = 2 + idx;
      s8.getCell(r, 2).value = row.label;
      s8.getCell(r, 3).value = row.refer;
      s8.getCell(r, 3).numFmt = '###0';
      if (row.highlight) {
        s8.getCell(r, 2).fill = yellowFill;
        s8.getCell(r, 3).fill = yellowFill;
      }
    });
    s8.getColumn(2).width = 42;

    const rawBuffer = await wb.xlsx.writeBuffer();
    const buffer = Buffer.from(rawBuffer);
    return { buffer, filename };
  }
}
