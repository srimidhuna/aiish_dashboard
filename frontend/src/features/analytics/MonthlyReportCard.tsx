import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import {
  monthlyReportService,
  type MF,
  type MonthlyReport,
  type ReportGroup,
} from '../../services/api/analyticsService';

type ScreeningRow = MonthlyReport['screening'][number]['rows'][number];
type ResultRow = MonthlyReport['followUpResults'][number]['rows'][number];
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { toast } from 'sonner';
import { PocdReportFooter, PocdReportHeader } from './PocdReportSections';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const mfZero = (): MF => ({ m: 0, f: 0 });
const mfSum = (a: MF) => a.m + a.f;
const mfAdd = (a: MF, b: MF): MF => ({ m: a.m + b.m, f: a.f + b.f });

interface MetricCol<T> {
  label: string;
  get: (row: T) => MF;
}

const tdBase = 'border border-black px-2 py-1 text-[13px] leading-snug text-black';
const tdCenter = `${tdBase} text-center`;
const tdLeft = `${tdBase} text-left`;
const tdYellow = `${tdCenter} bg-[#ffff00] font-bold`;
const tdYellowLeft = `${tdLeft} bg-[#ffff00] font-bold`;

/**
 * Renders the 2-row "Total male and female count" block (M | F headers + yellow M | F counts)
 * followed by the yellow-highlighted Total row for a section.
 */
function SectionTotalsRows<T>({
  rows,
  cols,
  totalLabel,
  leadingBlankCols = 0,
}: {
  rows: T[];
  cols: MetricCol<T>[];
  totalLabel: string;
  leadingBlankCols?: number;
}) {
  const totals = cols.map(() => mfZero());
  for (const r of rows) {
    cols.forEach((c, i) => {
      totals[i] = mfAdd(totals[i], c.get(r));
    });
  }

  return (
    <>
      <tr>
        <td colSpan={2} rowSpan={2} className={`${tdBase} text-right font-bold align-middle`}>
          Total male and female count
        </td>
        {Array.from({ length: leadingBlankCols }).map((_, i) => (
          <td key={`blank-h-${i}`} rowSpan={2} className={tdCenter} />
        ))}
        {cols.map((c) => (
          <React.Fragment key={`${c.label}-mf-hdr`}>
            <td className={`${tdCenter} font-bold w-11`}>M</td>
            <td className={`${tdCenter} font-bold w-11`}>F</td>
          </React.Fragment>
        ))}
      </tr>
      <tr>
        {cols.map((c, i) => (
          <React.Fragment key={`${c.label}-mf-val`}>
            <td className={tdYellow}>{totals[i].m}</td>
            <td className={tdYellow}>{totals[i].f}</td>
          </React.Fragment>
        ))}
      </tr>
      <tr>
        <td className={tdCenter} />
        <td className={tdYellowLeft}>{totalLabel}</td>
        {Array.from({ length: leadingBlankCols }).map((_, i) => (
          <td key={`blank-t-${i}`} className={tdYellow}>
            {rows.reduce((acc, r) => acc + mfSum((r as unknown as ScreeningRow).births ?? mfZero()), 0)}
          </td>
        ))}
        {cols.map((c, i) => (
          <td key={`${c.label}-tot`} colSpan={2} className={tdYellow}>
            {mfSum(totals[i])}
          </td>
        ))}
      </tr>
    </>
  );
}

function GrandTotalRow<T>({
  allRows,
  cols,
  includeBirthsCol = false,
}: {
  allRows: T[];
  cols: MetricCol<T>[];
  includeBirthsCol?: boolean;
}) {
  const grand = cols.map(() => mfZero());
  let grandBirths = 0;
  for (const r of allRows) {
    cols.forEach((c, i) => {
      grand[i] = mfAdd(grand[i], c.get(r));
    });
    if (includeBirthsCol) {
      grandBirths += mfSum((r as unknown as ScreeningRow).births ?? mfZero());
    }
  }

  return (
    <tr>
      <td className={tdCenter} />
      <td className={tdYellowLeft}>Total (POCD+OSC+NBS)</td>
      {includeBirthsCol && <td className={tdYellow}>{grandBirths}</td>}
      {cols.map((c, i) => (
        <td key={`${c.label}-grand`} colSpan={2} className={tdYellow}>
          {mfSum(grand[i])}
        </td>
      ))}
    </tr>
  );
}

function mergeMysuruGroups<T>(groups: ReportGroup<T>[]) {
  const mat = groups.find((g) => g.title.includes('Maternity'));
  const imm = groups.find((g) => g.title.includes('Immunization'));
  const osc = groups.find((g) => g.title.includes('OSC'));
  const nbs = groups.find((g) => g.title.includes('NBS'));
  return { mat, imm, osc, nbs };
}

function ScreeningPdfTable({ groups }: { groups: ReportGroup<ScreeningRow>[] }) {
  const { mat, imm, osc, nbs } = mergeMysuruGroups(groups);
  const mysuruRows = [...(mat?.rows ?? []), ...(imm?.rows ?? [])];
  const oscRows = osc?.rows ?? [];
  const nbsRows = nbs?.rows ?? [];
  const allRows = [...mysuruRows, ...oscRows, ...nbsRows];

  const cols: MetricCol<ScreeningRow>[] = [
    { label: 'Total screened', get: (x) => x.screened },
    { label: 'Referred for detailed evaluation', get: (x) => x.referredEval },
    { label: 'Referred for Phone Follow up', get: (x) => x.referredPhone },
  ];

  let mysuruIdx = 0;

  return (
    <div className="space-y-2">
      <p className="text-[14px] text-black pl-6">A)&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Newborn/ Infant Screening</p>
      <div className="overflow-x-auto bg-white p-2 rounded border">
        <table className="w-full border-collapse font-serif text-black">
          <thead>
            <tr>
              <th rowSpan={2} className={`${tdCenter} font-normal w-12`}>S. No</th>
              <th rowSpan={2} className={`${tdCenter} font-normal min-w-[260px]`}>
                Hospitals/ Immunization Centers
              </th>
              <th rowSpan={2} className={`${tdCenter} font-normal w-20`}>Total births</th>
              <th rowSpan={2} colSpan={2} className={`${tdCenter} font-normal w-24`}>
                Total screened
              </th>
              <th colSpan={4} className={`${tdCenter} font-normal`}>Total Referred</th>
            </tr>
            <tr>
              <th colSpan={2} className={`${tdCenter} font-normal w-28`}>
                Referred for detailed evaluation
              </th>
              <th colSpan={2} className={`${tdCenter} font-normal w-28`}>
                Referred for Phone Follow up
              </th>
            </tr>
          </thead>
          <tbody>
            {allRows.length === 0 ? (
              <tr>
                <td colSpan={9} className={`${tdCenter} py-4 text-gray-500`}>
                  No data for this month
                </td>
              </tr>
            ) : (
              <>
                {mysuruRows.length > 0 && (
                  <>
                    {(mat?.rows.length ?? 0) > 0 && (
                      <>
                        <tr>
                          <td className={tdCenter} />
                          <td className={`${tdLeft} font-bold italic`}>Maternity hospitals</td>
                          <td className={tdCenter} />
                          <td colSpan={2} className={tdCenter} />
                          <td colSpan={2} className={tdCenter} />
                          <td colSpan={2} className={tdCenter} />
                        </tr>
                        {mat!.rows.map((r) => (
                          <tr key={`mat-${r.name}`}>
                            <td className={tdCenter}>{++mysuruIdx}.</td>
                            <td className={tdLeft}>{r.name}</td>
                            <td className={tdCenter}>{mfSum(r.births)}</td>
                            <td colSpan={2} className={tdCenter}>{mfSum(r.screened)}</td>
                            <td colSpan={2} className={tdCenter}>{mfSum(r.referredEval)}</td>
                            <td colSpan={2} className={tdCenter}>{mfSum(r.referredPhone)}</td>
                          </tr>
                        ))}
                      </>
                    )}
                    {(imm?.rows.length ?? 0) > 0 && (
                      <>
                        <tr>
                          <td className={tdCenter} />
                          <td className={`${tdLeft} font-bold italic`}>Immunization centers</td>
                          <td className={tdCenter} />
                          <td colSpan={2} className={tdCenter} />
                          <td colSpan={2} className={tdCenter} />
                          <td colSpan={2} className={tdCenter} />
                        </tr>
                        {imm!.rows.map((r) => (
                          <tr key={`imm-${r.name}`}>
                            <td className={tdCenter}>{++mysuruIdx}.</td>
                            <td className={tdLeft}>{r.name}</td>
                            <td className={tdCenter}>{mfSum(r.births)}</td>
                            <td colSpan={2} className={tdCenter}>{mfSum(r.screened)}</td>
                            <td colSpan={2} className={tdCenter}>{mfSum(r.referredEval)}</td>
                            <td colSpan={2} className={tdCenter}>{mfSum(r.referredPhone)}</td>
                          </tr>
                        ))}
                      </>
                    )}
                    <SectionTotalsRows
                      rows={mysuruRows}
                      cols={cols}
                      totalLabel="Total (Mysore centers)"
                      leadingBlankCols={1}
                    />
                  </>
                )}

                {oscRows.length > 0 && (
                  <>
                    <tr>
                      <td colSpan={9} className={`${tdLeft} font-bold`}>II. OSC Centers:</td>
                    </tr>
                    {oscRows.map((r, i) => (
                      <tr key={`osc-${r.name}`}>
                        <td className={tdCenter}>{i + 1}.</td>
                        <td className={tdLeft}>{r.name}</td>
                        <td className={tdCenter}>{mfSum(r.births)}</td>
                        <td colSpan={2} className={tdCenter}>{mfSum(r.screened)}</td>
                        <td colSpan={2} className={tdCenter}>{mfSum(r.referredEval)}</td>
                        <td colSpan={2} className={tdCenter}>{mfSum(r.referredPhone)}</td>
                      </tr>
                    ))}
                    <SectionTotalsRows
                      rows={oscRows}
                      cols={cols}
                      totalLabel="Total (OSC)"
                      leadingBlankCols={1}
                    />
                  </>
                )}

                {nbsRows.length > 0 && (
                  <>
                    <tr>
                      <td colSpan={9} className={`${tdLeft} font-bold`}>III. NBS Centers</td>
                    </tr>
                    {nbsRows.map((r, i) => (
                      <tr key={`nbs-${r.name}`}>
                        <td className={tdCenter}>{i + 1}.</td>
                        <td className={tdLeft}>{r.name}</td>
                        <td className={tdCenter}>{mfSum(r.births)}</td>
                        <td colSpan={2} className={tdCenter}>{mfSum(r.screened)}</td>
                        <td colSpan={2} className={tdCenter}>{mfSum(r.referredEval)}</td>
                        <td colSpan={2} className={tdCenter}>{mfSum(r.referredPhone)}</td>
                      </tr>
                    ))}
                    <SectionTotalsRows
                      rows={nbsRows}
                      cols={cols}
                      totalLabel="Total (NBS centers)"
                      leadingBlankCols={1}
                    />
                  </>
                )}

                <GrandTotalRow allRows={allRows} cols={cols} includeBirthsCol />
              </>
            )}
          </tbody>
        </table>
      </div>
      <div className="text-[13px] text-black font-serif space-y-1 pl-6">
        <p>*They are screening high risk babies</p>
        <p>**Data not received</p>
      </div>
    </div>
  );
}

function PhoneFollowUpPdfTable({ groups }: { groups: MonthlyReport['phoneFollowUp'] }) {
  const { mat, imm, osc, nbs } = mergeMysuruGroups(groups);
  const mysuruRows = [...(mat?.rows ?? []), ...(imm?.rows ?? [])];
  const oscRows = osc?.rows ?? [];
  const nbsRows = nbs?.rows ?? [];
  const allRows = [...mysuruRows, ...oscRows, ...nbsRows];

  const cols: MetricCol<(typeof allRows)[number]>[] = [
    { label: 'Total successfully contacted', get: (x) => x.contacted },
    { label: 'Number of infants with normal developmental milestones', get: (x) => x.normal },
    { label: 'Mortality', get: (x) => x.mortality },
    { label: 'Total infants atrisk/ referred for detailed testing', get: (x) => x.atRisk },
  ];

  const sections = [
    { header: 'I. Mysuru Hospitals', totalLabel: 'Total', rows: mysuruRows },
    { header: 'II. OSC centers', totalLabel: 'Total (OSC)', rows: oscRows },
    { header: 'III. Newborn Screening Centers', totalLabel: 'Total', rows: nbsRows },
  ].filter((s) => s.rows.length > 0);

  return (
    <div className="space-y-2">
      <p className="text-[14px] text-black font-serif pl-6">
        ii. Phone follow- up carried out at Hospitals in Mysuru.
      </p>
      <div className="overflow-x-auto bg-white p-2 rounded border">
        <table className="w-full border-collapse font-serif text-black">
          <thead>
            <tr>
              <th className={`${tdCenter} font-bold w-12`}>S. No.</th>
              <th className={`${tdCenter} font-bold min-w-[260px]`}>Hospitals</th>
              {cols.map((c) => (
                <th key={c.label} colSpan={2} className={`${tdCenter} font-bold w-28`}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {allRows.length === 0 ? (
              <tr>
                <td colSpan={10} className={`${tdCenter} py-4 text-gray-500`}>
                  No data for this month
                </td>
              </tr>
            ) : (
              <>
                {sections.map((sec) => (
                  <React.Fragment key={sec.header}>
                    <tr>
                      <td colSpan={10} className={`${tdCenter} font-bold`}>{sec.header}</td>
                    </tr>
                    {sec.rows.map((r, i) => (
                      <tr key={`${sec.header}-${r.name}`}>
                        <td className={tdCenter}>{i + 1}.</td>
                        <td className={tdLeft}>{r.name}</td>
                        {cols.map((c) => (
                          <td key={c.label} colSpan={2} className={tdCenter}>
                            {mfSum(c.get(r))}
                          </td>
                        ))}
                      </tr>
                    ))}
                    <SectionTotalsRows rows={sec.rows} cols={cols} totalLabel={sec.totalLabel} />
                  </React.Fragment>
                ))}
                <GrandTotalRow allRows={allRows} cols={cols} />
              </>
            )}
          </tbody>
        </table>
      </div>
      <div className="text-[13px] text-black font-serif pl-6">
        <p>**Data not received</p>
      </div>
    </div>
  );
}

function FollowUpResultsPdfTable({ groups }: { groups: ReportGroup<ResultRow>[] }) {
  const { mat, imm, osc, nbs } = mergeMysuruGroups(groups);
  const mysuruRows = [...(mat?.rows ?? []), ...(imm?.rows ?? [])];
  const oscRows = osc?.rows ?? [];
  const nbsRows = nbs?.rows ?? [];
  const allRows = [...mysuruRows, ...oscRows, ...nbsRows];

  const cols: MetricCol<ResultRow>[] = [
    { label: 'Normal', get: (x) => x.normal },
    { label: 'Hearing impairment', get: (x) => x.hearing },
    { label: 'Speech Language disorder', get: (x) => x.speech },
    { label: 'Multiple disorder', get: (x) => x.multiple },
    {
      label: 'Total',
      get: (x) => mfAdd(mfAdd(x.normal, x.hearing), mfAdd(x.speech, x.multiple)),
    },
  ];

  return (
    <div className="space-y-2">
      <p className="text-[14px] text-black font-serif pl-6">
        Details of the results of follow-up evaluation
      </p>
      <div className="overflow-x-auto bg-white p-2 rounded border">
        <table className="w-full border-collapse font-serif text-black">
          <thead>
            <tr>
              <th className={`${tdLeft} font-bold w-12`}>Sl No.</th>
              <th className={`${tdLeft} font-bold min-w-[260px]`} />
              {cols.map((c) => (
                <th key={c.label} colSpan={2} className={`${tdLeft} font-bold w-24`}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {allRows.length === 0 ? (
              <tr>
                <td colSpan={12} className={`${tdCenter} py-4 text-gray-500`}>
                  No data for this month
                </td>
              </tr>
            ) : (
              <>
                {mysuruRows.length > 0 && (
                  <SectionTotalsRows
                    rows={mysuruRows}
                    cols={cols}
                    totalLabel="I. POCD AIISH"
                  />
                )}

                {oscRows.length > 0 && (
                  <>
                    <tr>
                      <td colSpan={12} className={tdCenter}>II. Outreach Service Centers</td>
                    </tr>
                    {oscRows.map((r, i) => (
                      <tr key={`res-osc-${r.name}`}>
                        <td className={tdCenter}>{i + 1}.</td>
                        <td className={tdLeft}>{r.name}</td>
                        {cols.map((c) => (
                          <td key={c.label} colSpan={2} className={tdCenter}>
                            {mfSum(c.get(r))}
                          </td>
                        ))}
                      </tr>
                    ))}
                    <SectionTotalsRows rows={oscRows} cols={cols} totalLabel="Total (OSC)" />
                  </>
                )}

                {nbsRows.length > 0 && (
                  <>
                    <tr>
                      <td colSpan={12} className={tdCenter}>III. Newborn Screening Centers</td>
                    </tr>
                    {nbsRows.map((r, i) => (
                      <tr key={`res-nbs-${r.name}`}>
                        <td className={tdCenter}>{i + 1}.</td>
                        <td className={tdLeft}>{r.name}</td>
                        {cols.map((c) => (
                          <td key={c.label} colSpan={2} className={tdCenter}>
                            {mfSum(c.get(r))}
                          </td>
                        ))}
                      </tr>
                    ))}
                    <SectionTotalsRows rows={nbsRows} cols={cols} totalLabel="Total (NBS)" />
                  </>
                )}

                <GrandTotalRow allRows={allRows} cols={cols} />
              </>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function MonthlyReportCard() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [period, setPeriod] = useState<string>(String(now.getMonth() + 1));
  const [startDate, setStartDate] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`,
  );
  const [endDate, setEndDate] = useState(now.toISOString().slice(0, 10));
  const [downloading, setDownloading] = useState(false);

  const isCustom = period === 'custom';
  const month = period === '' || isCustom ? undefined : Number(period);

  const { data, isLoading } = useQuery({
    queryKey: ['monthly-report', year, period, isCustom ? startDate : '', isCustom ? endDate : ''],
    queryFn: () =>
      monthlyReportService.get(
        year,
        month,
        isCustom ? startDate : undefined,
        isCustom ? endDate : undefined,
      ),
    enabled: !isCustom || (Boolean(startDate) && Boolean(endDate) && startDate <= endDate),
  });

  const years = Array.from({ length: 6 }, (_, i) => now.getFullYear() - i);
  const selectCls = 'h-9 rounded-md border bg-background px-2 text-sm';

  const download = async () => {
    setDownloading(true);
    try {
      await monthlyReportService.downloadDocx(
        year,
        month,
        isCustom ? startDate : undefined,
        isCustom ? endDate : undefined,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to download .docx report.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle>
          {isCustom
            ? `Report (${startDate} to ${endDate})`
            : month
              ? 'Monthly Report'
              : `Yearly Report — ${year}`}
        </CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <select
            className={selectCls}
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="">All Months (Whole Year)</option>
            <option value="custom">Custom Duration</option>
            {MONTHS.map((m, i) => (<option key={m} value={String(i + 1)}>{m}</option>))}
          </select>
          {isCustom ? (
            <>
              <input
                type="date"
                className={selectCls}
                value={startDate}
                max={endDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
              <span className="text-xs text-muted-foreground">to</span>
              <input
                type="date"
                className={selectCls}
                value={endDate}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </>
          ) : (
            <select className={selectCls} value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {years.map((y) => (<option key={y} value={y}>{y}</option>))}
            </select>
          )}
          <Button
            onClick={download}
            disabled={downloading || isLoading || (isCustom && (!startDate || !endDate || startDate > endDate))}
          >
            <Download className="mr-2 h-4 w-4" />
            {downloading ? 'Preparing…' : 'Download .docx'}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-8 bg-white rounded-b-lg p-6">
        {isLoading || !data ? (
          <Skeleton className="h-[300px] w-full" />
        ) : (
          <>
            <PocdReportHeader
              title={
                isCustom
                  ? `REPORT – ${startDate} TO ${endDate}`
                  : month
                    ? `MONTHLY REPORT – ${MONTHS[month - 1].toUpperCase()} ${year}`
                    : `YEARLY REPORT – ${year}`
              }
            />
            <ScreeningPdfTable groups={data.screening} />
            <PhoneFollowUpPdfTable groups={data.phoneFollowUp} />
            <FollowUpResultsPdfTable groups={data.followUpResults} />
            <PocdReportFooter />
          </>
        )}
      </CardContent>
    </Card>
  );
}
