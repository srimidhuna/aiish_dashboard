import { Controller, Get, UseGuards, Query, BadRequestException, Res } from '@nestjs/common';
import type { Response } from 'express';
import { MonthlyReportService } from '@/dashboard/monthly-report.service';
import { AnalyticsWorkbookService } from '@/dashboard/analytics-workbook.service';
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiCookieAuth,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { JwtPayload } from '@/auth/strategies/jwt.strategy';
import { DashboardService } from '@/dashboard/dashboard.service';

@ApiTags('dashboard')
@ApiCookieAuth('access_token')
@Controller({ path: 'dashboard', version: '1' })
@UseGuards(JwtAuthGuard)
export class DashboardController {
  constructor(
    private readonly dashboardService: DashboardService,
    private readonly monthlyReport: MonthlyReportService,
    private readonly analyticsWorkbook: AnalyticsWorkbookService,
  ) {}

  @Get('analytics-workbook')
  @ApiOperation({ summary: '8-sheet analytics workbook data (JSON preview)' })
  getAnalyticsWorkbook(
    @Query('year') year?: string,
    @Query('month') month?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.analyticsWorkbook.build(year, month, startDate, endDate);
  }

  @Get('analytics-workbook/download')
  @ApiOperation({ summary: '8-sheet analytics workbook as .xlsx' })
  async downloadAnalyticsWorkbook(
    @Res() res: Response,
    @Query('year') year?: string,
    @Query('month') month?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const { buffer, filename } = await this.analyticsWorkbook.buildXlsx(year, month, startDate, endDate);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('monthly-report')
  @ApiOperation({ summary: 'Month-wise screening report (JSON preview)' })
  getMonthlyReport(
    @Query('year') year?: string,
    @Query('month') month?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.monthlyReport.build(year, month, startDate, endDate);
  }

  @Get('monthly-report/download')
  @ApiOperation({ summary: 'Month-wise screening report as .docx' })
  async downloadMonthlyReport(
    @Res() res: Response,
    @Query('year') year?: string,
    @Query('month') month?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const { buffer, filename } = await this.monthlyReport.buildDocx(year, month, startDate, endDate);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('overview')
  @ApiOperation({ summary: 'Executive overview KPIs' })
  @ApiOkResponse({ description: 'Overview stats' })
  @ApiUnauthorizedResponse({ description: 'Not authenticated' })
  getOverview(@Query('year') year?: string, @Query('month') month?: string, @Query('day') day?: string) {
    return this.dashboardService.getOverview(year, month, day);
  }

  @Get('activity-timeline')
  @ApiOperation({ summary: 'Recent activity across all patients' })
  @ApiOkResponse({ description: 'Array of timeline events' })
  getActivityTimeline(@Query('year') year?: string, @Query('month') month?: string, @Query('day') day?: string) {
    return this.dashboardService.getActivityTimeline(year, month, day);
  }

  @Get('high-risk-babies')
  @ApiOperation({ summary: 'Recent high risk babies' })
  @ApiOkResponse({ description: 'Array of high risk babies' })
  getHighRiskBabies(@Query('year') year?: string, @Query('month') month?: string, @Query('day') day?: string) {
    return this.dashboardService.getHighRiskBabies(year, month, day);
  }

  @Get('upcoming-follow-ups')
  @ApiOperation({ summary: 'Upcoming scheduled follow-ups' })
  @ApiOkResponse({ description: 'Array of follow-ups' })
  getUpcomingFollowUps(@Query('year') year?: string, @Query('month') month?: string, @Query('day') day?: string) {
    return this.dashboardService.getUpcomingFollowUps(year, month, day);
  }

  @Get('todays-follow-ups')
  @ApiOperation({ summary: 'Todays scheduled follow-ups' })
  @ApiOkResponse({ description: 'Array of todays follow-ups' })
  getTodaysFollowUps(@Query('year') year?: string, @Query('month') month?: string, @Query('day') day?: string) {
    return this.dashboardService.getTodaysFollowUps(year, month, day);
  }

  @Get('notifications')
  @ApiOperation({
    summary: 'Derived notifications (overdue/due-today follow-ups, high-risk unscreened)',
  })
  @ApiOkResponse({ description: 'Array of notifications' })
  getNotifications(@Query('year') year?: string, @Query('month') month?: string, @Query('day') day?: string) {
    return this.dashboardService.getNotifications(year, month, day);
  }

  @Get('analytics')
  @ApiOperation({ summary: 'Gender/urban-rural/state/district/hospital performance analytics' })
  @ApiOkResponse({ description: 'Analytics payload' })
  getAnalytics(@Query('year') year?: string, @Query('month') month?: string, @Query('day') day?: string) {
    return this.dashboardService.getAnalytics(year, month, day);
  }

  @Get('available-years')
  @ApiOperation({ summary: 'Get list of available years in the dataset' })
  @ApiOkResponse({ description: 'Array of years' })
  getAvailableYears() {
    return this.dashboardService.getAvailableYears();
  }

  /**
   * Staff (audiologist) dashboard overview.
   * - Admin: can pass any ?hospitalId= query param.
   * - Audiologist: hospitalId is always taken from their JWT (cannot be overridden).
   */
  @Get('staff-overview')
  @ApiOperation({ summary: 'Hospital-scoped KPIs for staff (audiologist) dashboard' })
  @ApiOkResponse({ description: 'Staff dashboard stats' })
  @ApiUnauthorizedResponse({ description: 'Not authenticated' })
  getStaffOverview(
    @CurrentUser() user: JwtPayload,
    @Query('hospitalId') queryHospitalId?: string,
  ) {
    // Audiologists are pinned to their own hospital; admins may specify any hospitalId
    const hospitalId =
      user.role === 'audiologist'
        ? user.hospitalId
        : queryHospitalId ?? user.hospitalId;

    if (!hospitalId) {
      throw new BadRequestException('hospitalId is required for staff overview.');
    }

    return this.dashboardService.getStaffOverview(hospitalId);
  }
}
