import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileSpreadsheet } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  analyticsWorkbookService,
  type AnalyticsWorkbookData,
  type FreqPct,
  type PassReferRow,
} from '../../services/api/analyticsService';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { toast } from 'sonner';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const SHEETS = [
  { id: 'acrossCentres', label: 'Across centres' },
  { id: 'age', label: 'Age' },
  { id: 'socioDemographic', label: 'socio demographic' },
  { id: 'hrr', label: 'hrr' },
  { id: 'separateHrr', label: 'separate hrr' },
  { id: 'earSpecific', label: 'ear specific' },
  { id: 'followupType', label: 'followup type' },
  { id: 'hrrRefer', label: 'HRR refer' },
] as const;

type SheetId = (typeof SHEETS)[number]['id'];

const PIE_COLORS = ['#4f9fc2', '#c0504d', '#9bbb59', '#8064a2'];
const tdCls = 'border border-border px-3 py-1.5 text-sm';
const thCls = `${tdCls} bg-muted/50 font-semibold text-left`;
const tdNum = `${tdCls} text-right tabular-nums`;

function FreqTable({
  col1,
  col2,
  col3 = 'Percent',
  rows,
  footer,
}: {
  col1: string;
  col2: string;
  col3?: string;
  rows: FreqPct[];
  footer?: { label: string; count: number; percent: number };
}) {
  return (
    <table className="w-full border-collapse">
      <thead>
        <tr>
          <th className={thCls}>{col1}</th>
          <th className={`${thCls} text-right`}>{col2}</th>
          <th className={`${thCls} text-right`}>{col3}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label}>
            <td className={tdCls}>{r.label}</td>
            <td className={tdNum}>{r.count}</td>
            <td className={tdNum}>{r.percent.toFixed(1)}</td>
          </tr>
        ))}
        {footer && (
          <tr className="font-bold bg-muted/30">
            <td className={tdCls}>{footer.label}</td>
            <td className={tdNum}>{footer.count}</td>
            <td className={tdNum}>{footer.percent.toFixed(1)}</td>
          </tr>
        )}
      </tbody>
    </table>
  );
}

function PassReferTable({
  title,
  rows,
  highlight = false,
}: {
  title: string;
  rows: PassReferRow[];
  highlight?: boolean;
}) {
  return (
    <table className="w-full border-collapse">
      <thead>
        <tr>
          <th className={thCls}>{title}</th>
          <th className={`${thCls} text-right`}>Pass</th>
          <th className={`${thCls} text-right`}>Refer</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label} className={highlight ? 'bg-[#ffff00] text-black font-medium' : ''}>
            <td className={tdCls}>{r.label}</td>
            <td className={tdNum}>{r.pass}</td>
            <td className={tdNum}>{r.refer}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SheetView({ sheet, d }: { sheet: SheetId; d: AnalyticsWorkbookData }) {
  if (sheet === 'acrossCentres') {
    return (
      <div className="grid gap-6 md:grid-cols-2 items-center">
        <FreqTable col1="Centre" col2="Frequency" rows={d.acrossCentres} />
        <div className="h-[300px]">
          <p className="text-center font-semibold text-sm mb-2">Newborns screened across centres</p>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={d.acrossCentres}
                dataKey="count"
                nameKey="label"
                cx="50%"
                cy="50%"
                outerRadius={95}
                label={({ percent }) => `${(percent * 100).toFixed(1)}%`}
              >
                {d.acrossCentres.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  if (sheet === 'age') {
    return (
      <div className="grid gap-6 md:grid-cols-2 items-center">
        <FreqTable
          col1="Months"
          col2="Number of newborns"
          rows={d.age}
          footer={{ label: 'Total', count: d.ageTotal, percent: d.ageTotal > 0 ? 100 : 0 }}
        />
        <div className="h-[300px]">
          <p className="text-center font-semibold text-sm mb-2">Age of newborns when screened</p>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={d.age}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis />
              <Tooltip />
              <Bar dataKey="count" name="Number of newborns" fill="#4f9fc2">
                <LabelList dataKey="count" position="top" fontSize={11} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  if (sheet === 'socioDemographic') {
    return (
      <div className="space-y-6">
        <div className="grid gap-6 md:grid-cols-2 items-start">
          <FreqTable col1="Category" col2="Count" rows={d.socioDemographic.overall} />
          <div className="h-[320px]">
            <p className="text-center font-semibold text-sm mb-2">Socio demographic Profile</p>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.socioDemographic.overall}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} angle={-25} textAnchor="end" height={60} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" name="Count" fill="#6366f1">
                  <LabelList dataKey="count" position="top" fontSize={11} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="grid gap-6 md:grid-cols-2 items-start">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={thCls}>Group</th>
                <th className={thCls}>Category</th>
                <th className={`${thCls} text-right`}>Pass</th>
                <th className={`${thCls} text-right`}>Refer</th>
              </tr>
            </thead>
            <tbody>
              {d.socioDemographic.passRefer.map((r) => (
                <tr key={`${r.group}-${r.label}`}>
                  <td className={tdCls}>{r.group}</td>
                  <td className={tdCls}>{r.label}</td>
                  <td className={tdNum}>{r.pass}</td>
                  <td className={tdNum}>{r.refer}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="h-[320px]">
            <p className="text-center font-semibold text-sm mb-2">Pass vs Refer by Socio-demographic</p>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.socioDemographic.passRefer}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} angle={-25} textAnchor="end" height={60} />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="pass" name="Pass" fill="#10b981">
                  <LabelList dataKey="pass" position="top" fontSize={11} />
                </Bar>
                <Bar dataKey="refer" name="Refer" fill="#ef4444">
                  <LabelList dataKey="refer" position="top" fontSize={11} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  }

  if (sheet === 'hrr') {
    return (
      <div className="space-y-6">
        <div className="grid gap-6 md:grid-cols-2 items-center">
          <FreqTable col1="HRR Category" col2="Number of newborns" rows={d.hrr.overall} />
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.hrr.overall}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" name="Newborns" fill="#4f9fc2">
                  <LabelList dataKey="count" position="top" fontSize={11} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="grid gap-6 md:grid-cols-2 items-center">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={thCls}>HRR Category</th>
                <th className={`${thCls} text-right`}>Pass</th>
                <th className={`${thCls} text-right`}>Refer</th>
              </tr>
            </thead>
            <tbody>
              {d.hrr.passRefer.map((r) => (
                <tr key={r.label}>
                  <td className={tdCls}>{r.label}</td>
                  <td className={tdNum}>{r.pass}</td>
                  <td className={tdNum}>{r.refer}</td>
                </tr>
              ))}
              <tr className="font-bold bg-muted/30">
                <td className={tdCls}>Total</td>
                <td className={tdNum}>{d.hrr.totalPass}</td>
                <td className={tdNum}>{d.hrr.totalRefer}</td>
              </tr>
            </tbody>
          </table>
          <div className="h-[260px]">
            <p className="text-center font-semibold text-sm mb-2">Screening results across high risk rates</p>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.hrr.passRefer}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="pass" name="Pass" fill="#10b981">
                  <LabelList dataKey="pass" position="top" fontSize={11} />
                </Bar>
                <Bar dataKey="refer" name="Refer" fill="#ef4444">
                  <LabelList dataKey="refer" position="top" fontSize={11} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  }

  if (sheet === 'separateHrr') {
    return (
      <div className="space-y-6">
        <div className="grid gap-6 md:grid-cols-2">
          <PassReferTable title="Consanguinity" rows={d.separateHrr.consanguinity} />
          <PassReferTable title="Summary (Highlighted)" rows={d.separateHrr.summary} highlight />
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <PassReferTable title="Family history" rows={d.separateHrr.familyHistory} />
          <PassReferTable title="Prenatal / Perinatal HRI" rows={d.separateHrr.prenatal} />
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <PassReferTable title="Natal / Postnatal HRI" rows={d.separateHrr.natal} />
          <PassReferTable title="Other HRI" rows={d.separateHrr.postnatal} />
        </div>
      </div>
    );
  }

  if (sheet === 'earSpecific') {
    const blocks: Array<[string, FreqPct[]]> = [
      ['OAE RIGHT', d.earSpecific.oaeRight],
      ['OAE LEFT', d.earSpecific.oaeLeft],
      ['AABR R', d.earSpecific.aabrRight],
      ['AABR L', d.earSpecific.aabrLeft],
    ];
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2">
          {blocks.map(([title, rows]) => (
            <FreqTable key={title} col1={title} col2="No. newborns" rows={rows} />
          ))}
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="h-[260px]">
            <p className="text-center font-semibold text-sm mb-2">OAE Ear-Specific</p>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.earSpecific.oaeSummary}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="pass" name="Pass" fill="#10b981">
                  <LabelList dataKey="pass" position="top" fontSize={11} />
                </Bar>
                <Bar dataKey="refer" name="Refer" fill="#ef4444">
                  <LabelList dataKey="refer" position="top" fontSize={11} />
                </Bar>
                <Bar dataKey="cnt" name="CNT" fill="#f59e0b">
                  <LabelList dataKey="cnt" position="top" fontSize={11} />
                </Bar>
                <Bar dataKey="notDone" name="Not done" fill="#94a3b8">
                  <LabelList dataKey="notDone" position="top" fontSize={11} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="h-[260px]">
            <p className="text-center font-semibold text-sm mb-2">AABR Ear-Specific</p>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.earSpecific.aabrSummary}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="pass" name="Pass" fill="#10b981">
                  <LabelList dataKey="pass" position="top" fontSize={11} />
                </Bar>
                <Bar dataKey="refer" name="Refer" fill="#ef4444">
                  <LabelList dataKey="refer" position="top" fontSize={11} />
                </Bar>
                <Bar dataKey="cnt" name="CNT" fill="#f59e0b">
                  <LabelList dataKey="cnt" position="top" fontSize={11} />
                </Bar>
                <Bar dataKey="notDone" name="Not done" fill="#94a3b8">
                  <LabelList dataKey="notDone" position="top" fontSize={11} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  }

  if (sheet === 'followupType') {
    return (
      <div className="grid gap-6 md:grid-cols-2 items-center">
        <div className="space-y-4">
          <FreqTable col1="Follow-up Type" col2="Count" rows={d.followupType.types} />
          <FreqTable col1="Screening Outcome" col2="Count" rows={d.followupType.outcomes} />
        </div>
        <div className="h-[300px]">
          <p className="text-center font-semibold text-sm mb-2">Follow-up Type Distribution</p>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={d.followupType.types}
                dataKey="count"
                nameKey="label"
                cx="50%"
                cy="50%"
                outerRadius={95}
                label={({ percent }) => `${(percent * 100).toFixed(1)}%`}
              >
                {d.followupType.types.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-2 items-start">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={thCls}>Risk Factor</th>
            <th className={`${thCls} text-right`}>Refer</th>
          </tr>
        </thead>
        <tbody>
          {d.hrrRefer.map((r) => (
            <tr key={r.label} className={r.highlight ? 'bg-[#ffff00] text-black font-medium' : ''}>
              <td className={tdCls}>{r.label}</td>
              <td className={tdNum}>{r.refer}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ height: Math.max(460, d.hrrRefer.length * 40) }}>
        <p className="text-center font-semibold text-sm mb-2">HRR Refer Counts</p>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={d.hrrRefer} layout="vertical" margin={{ left: 10, right: 40, top: 10, bottom: 10 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" allowDecimals={false} />
            <YAxis
              dataKey="label"
              type="category"
              width={250}
              interval={0}
              tick={{ fontSize: 11 }}
            />
            <Tooltip />
            <Bar dataKey="refer" name="Refer" fill="#4f9fc2" barSize={16}>
              <LabelList dataKey="refer" position="right" fontSize={12} fontWeight={600} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function AnalyticsWorkbookCard() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [period, setPeriod] = useState<string>(String(now.getMonth() + 1));
  const [startDate, setStartDate] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`,
  );
  const [endDate, setEndDate] = useState(now.toISOString().slice(0, 10));
  const [activeSheet, setActiveSheet] = useState<SheetId>('acrossCentres');
  const [downloading, setDownloading] = useState(false);

  const isCustom = period === 'custom';
  const month = period === '' || isCustom ? undefined : Number(period);

  const { data, isLoading } = useQuery({
    queryKey: ['analytics-workbook', year, period, isCustom ? startDate : '', isCustom ? endDate : ''],
    queryFn: () =>
      analyticsWorkbookService.get(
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
      await analyticsWorkbookService.downloadXlsx(
        year,
        month,
        isCustom ? startDate : undefined,
        isCustom ? endDate : undefined,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to download .xlsx report.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle>Analytics Excel Workbook ({data?.label ?? year})</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <select
            className={selectCls}
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="">All Months (Yearly)</option>
            <option value="custom">Custom Duration</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={String(i + 1)}>
                {m}
              </option>
            ))}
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
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          )}
          <Button
            onClick={download}
            disabled={downloading || isLoading || (isCustom && (!startDate || !endDate || startDate > endDate))}
          >
            <FileSpreadsheet className="mr-2 h-4 w-4" />
            {downloading ? 'Generating…' : 'Download .xlsx'}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-1 border-b pb-2">
          {SHEETS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveSheet(s.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                activeSheet === s.id
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted/60 hover:bg-muted text-foreground'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {isLoading || !data ? (
          <Skeleton className="h-[320px] w-full" />
        ) : (
          <SheetView sheet={activeSheet} d={data} />
        )}
      </CardContent>
    </Card>
  );
}
