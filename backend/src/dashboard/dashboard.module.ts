import { Module } from '@nestjs/common';
import { DashboardController } from '@/dashboard/dashboard.controller';
import { DashboardService } from '@/dashboard/dashboard.service';

import { MonthlyReportService } from '@/dashboard/monthly-report.service';
import { AnalyticsWorkbookService } from '@/dashboard/analytics-workbook.service';

@Module({
  controllers: [DashboardController],
  providers: [DashboardService, MonthlyReportService, AnalyticsWorkbookService],
})
export class DashboardModule {}
