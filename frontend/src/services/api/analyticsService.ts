import { apiClient } from '../apiClient';
import type { DateFilterParams } from './dashboardService';

export interface NameValue {
  name: string;
  value: number;
}

export interface PerformanceRow {
  name: string;
  screenings: number;
  refers: number;
}

export interface LocationPerformanceRow extends PerformanceRow {
  state?: string;
  hospitals: number;
  registered: number;
  referralRate: string;
  passes?: number;
  pendingFollowUps: number;
}

/** District row derived from the parentDistrict field in Parent Information */
export interface ParentDistrictRow {
  name: string;
  state: string;
  registered: number;
  passes: number;
  refers: number;
}

export interface YearlyPerformanceRow {
  name: string;
  screenings: number;
  refers: number;
}

export interface AnalyticsPayload {
  passVsRefer: NameValue[];
  genderDist: NameValue[];
  urbanVsRural: NameValue[];
  hospitalPerformance: PerformanceRow[];
  districtPerformance: LocationPerformanceRow[];
  statePerformance: LocationPerformanceRow[];
  /** Babies grouped by the parentState entered in the registration form */
  parentStatePerformance: LocationPerformanceRow[];
  parentDistrictPerformance: ParentDistrictRow[];
  yearlyPerformance: YearlyPerformanceRow[];
  monthlyData: NameValue[];
  ageData: NameValue[];
  followUpSuccessRate: number;
  referralConversionRate: number;
}

export const analyticsService = {
  getAnalytics: async (params?: DateFilterParams): Promise<AnalyticsPayload> => {
    const { data } = await apiClient.get('/dashboard/analytics', { params });
    return data;
  },
};

export interface MF {
  m: number;
  f: number;
}
export interface ReportGroup<T> {
  title: string;
  rows: T[];
}
export interface MonthlyReport {
  year: number;
  month?: number;
  label: string;
  screening: ReportGroup<{ name: string; births: MF; screened: MF; referredEval: MF; referredPhone: MF }>[];
  phoneFollowUp: ReportGroup<{ name: string; contacted: MF; normal: MF; mortality: MF; atRisk: MF }>[];
  followUpResults: ReportGroup<{ name: string; normal: MF; hearing: MF; speech: MF; multiple: MF }>[];
}

export interface ReportPeriodParams {
  year: number;
  month?: number;
  startDate?: string;
  endDate?: string;
}

export const monthlyReportService = {
  get: async (year: number, month?: number, startDate?: string, endDate?: string): Promise<MonthlyReport> => {
    const params = startDate && endDate ? { startDate, endDate } : { year, ...(month ? { month } : {}) };
    const { data } = await apiClient.get('/dashboard/monthly-report', { params });
    return data;
  },
  downloadDocx: async (year: number, month?: number, startDate?: string, endDate?: string): Promise<void> => {
    const params = startDate && endDate ? { startDate, endDate } : { year, ...(month ? { month } : {}) };
    const res = await apiClient.get('/dashboard/monthly-report/download', {
      params,
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data as Blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      startDate && endDate
        ? `report-${startDate}-to-${endDate}.docx`
        : month
          ? `monthly-report-${year}-${String(month).padStart(2, '0')}.docx`
          : `yearly-report-${year}.docx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};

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

export const analyticsWorkbookService = {
  get: async (year: number, month?: number, startDate?: string, endDate?: string): Promise<AnalyticsWorkbookData> => {
    const params = startDate && endDate ? { startDate, endDate } : { year, ...(month ? { month } : {}) };
    const { data } = await apiClient.get('/dashboard/analytics-workbook', { params });
    return data;
  },
  downloadXlsx: async (year: number, month?: number, startDate?: string, endDate?: string): Promise<void> => {
    const params = startDate && endDate ? { startDate, endDate } : { year, ...(month ? { month } : {}) };
    const res = await apiClient.get('/dashboard/analytics-workbook/download', {
      params,
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data as Blob);
    const a = document.createElement('a');
    a.href = url;
    const suffix =
      startDate && endDate
        ? `${startDate}-to-${endDate}`
        : month
          ? `${year}-${String(month).padStart(2, '0')}`
          : `${year}`;
    a.download = `aiish-analytics-${suffix}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
