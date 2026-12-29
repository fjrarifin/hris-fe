import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { backendUrl } from '../services/api'
import { notifier } from '../utils/notifications'
import AdminLayout from '../layouts/AdminLayout.vue'
import LoginView from '../views/LoginView.vue'
import ForgotPasswordView from '../views/ForgotPasswordView.vue'
import VerifyOtpView from '../views/VerifyOtpView.vue'
import ResetPasswordView from '../views/ResetPasswordView.vue'
import ChangePasswordView from '../views/ChangePasswordView.vue'
import DashboardView from '../views/DashboardView.vue'
import HrInternalDashboardView from '../views/HrInternalDashboardView.vue'
import ItDashboardView from '../views/ItDashboardView.vue'
import EmployeeView from '../views/EmployeeView.vue'
import EmployeeCreateView from '../views/EmployeeCreateView.vue'
import EmployeeDetailView from '../views/EmployeeDetailView.vue'
import PayrollView from '../views/PayrollView.vue'
import PayrollMasterView from '../views/PayrollMasterView.vue'
import PayrollProcessView from '../views/PayrollProcessView.vue'
import AttendanceView from '../views/AttendanceView.vue'
import MenuAccessView from '../views/MenuAccessView.vue'
import AuditLogView from '../views/AuditLogView.vue'
import ItActiveSessionsView from '../views/ItActiveSessionsView.vue'
import ItPushNotificationView from '../views/ItPushNotificationView.vue'
import ItServiceTogglesView from '../views/ItServiceTogglesView.vue'
import ItUserManagementView from '../views/ItUserManagementView.vue'
import StaffProfileView from '../views/StaffProfileView.vue'
import StaffGateQrView from '../views/StaffGateQrView.vue'
import StaffAttendanceView from '../views/StaffAttendanceView.vue'
import StaffSelfAttendanceView from '../views/StaffSelfAttendanceView.vue'
import StaffContractView from '../views/StaffContractView.vue'
import LeaveRequestView from '../views/LeaveRequestView.vue'
import PublicHolidayView from '../views/PublicHolidayView.vue'
import ExtraOffView from '../views/ExtraOffView.vue'
import PermissionView from '../views/PermissionView.vue'
import StaffApprovalView from '../views/StaffApprovalView.vue'
import OvertimeView from '../views/OvertimeView.vue'
import StaffTeamScheduleView from '../views/StaffTeamScheduleView.vue'
import StaffTeamAttendanceView from '../views/StaffTeamAttendanceView.vue'
import GuideView from '../views/GuideView.vue'
import HrApprovalView from '../views/HrApprovalView.vue'
import HrContractView from '../views/HrContractView.vue'
import HrScheduleView from '../views/HrScheduleView.vue'
import HrGuideView from '../views/HrGuideView.vue'
import HrAttendanceCorrectionView from '../views/HrAttendanceCorrectionView.vue'
import HrAttendanceMinimumView from '../views/HrAttendanceMinimumView.vue'
import HrPerformancePeriodView from '../views/HrPerformancePeriodView.vue'
import HrPerformanceReviewView from '../views/HrPerformanceReviewView.vue'
import HrTalentJobdeskView from '../views/HrTalentJobdeskView.vue'
import HrTalentJobdeskDetailView from '../views/HrTalentJobdeskDetailView.vue'
import HrTalentKpiTemplateView from '../views/HrTalentKpiTemplateView.vue'
import HrRecruitmentCandidateView from '../views/HrRecruitmentCandidateView.vue'
import HrRecruitmentDashboardView from '../views/HrRecruitmentDashboardView.vue'
import HrRecruitmentFollowUpView from '../views/HrRecruitmentFollowUpView.vue'
import HrRecruitmentInterviewAgendaView from '../views/HrRecruitmentInterviewAgendaView.vue'
import HrRecruitmentVacancyView from '../views/HrRecruitmentVacancyView.vue'
import HrRecruitmentRequestView from '../views/HrRecruitmentRequestView.vue'
import StaffRecruitmentRequestView from '../views/StaffRecruitmentRequestView.vue'
import StaffPerformanceReviewView from '../views/StaffPerformanceReviewView.vue'
import StaffTalentView from '../views/StaffTalentView.vue'
import StaffKpiTemplateView from '../views/StaffKpiTemplateView.vue'
import HrMasterOrgStructureView from '../views/HrMasterOrgStructureView.vue'
import HrLeaveBalanceView from '../views/HrLeaveBalanceView.vue'
import RoleMasterView from '../views/RoleMasterView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    // Public Candidate Routes
    {
      path: '/r/:code',
      name: 'public-reference-evaluation-short',
      component: () => import('../views/HrRecruitmentPublicReferenceEvaluationView.vue'),
      meta: { title: 'Formulir Reference Check' },
    },
    {
      path: '/public/reference-check/:type(staff|managerial)/:token',
      name: 'public-reference-evaluation',
      component: () => import('../views/HrRecruitmentPublicReferenceEvaluationView.vue'),
      meta: { title: 'Formulir Reference Check' },
    },
    {
      path: '/public/reference-check/:token',
      name: 'public-reference-check',
      component: () => import('../views/HrRecruitmentPublicReferenceView.vue'),
      meta: { title: 'Referensi Kerja Kandidat' },
    },
    {
      path: '/public/offering/review/:token',
      name: 'public-offering-review',
      component: () => import('../views/HrRecruitmentPublicOfferingView.vue'),
      meta: { title: 'Tanda Tangan Offering Letter' },
    },
    {
      path: '/public/case-study/:token',
      name: 'public-case-study',
      component: () => import('../views/HrRecruitmentPublicCaseStudyView.vue'),
      meta: { title: 'Unggah Dokumen Case Study' },
    },
    {
      path: '/public/onboarding/:token',
      name: 'public-onboarding',
      component: () => import('../views/HrRecruitmentPublicOnboardingView.vue'),
      meta: { title: 'Formulir Onboarding Karyawan Baru' },
    },
    {
      path: '/public/pkb/sign-request/:id',
      name: 'public-pkb-sign',
      component: () => import('../views/HrRecruitmentPublicPkbView.vue'),
      meta: { title: 'Persetujuan PKB Internal' },
    },
    {
      path: '/wo/:token',
      alias: '/public/work-order-approval/:token',
      name: 'public-work-order-approval',
      component: () => import('../views/PublicGaWorkOrderApprovalView.vue'),
      meta: { title: 'Persetujuan Work Order GA' },
    },
    {
      path: '/public/evaluation/:token',
      name: 'public-evaluation',
      component: () => import('../views/HrRecruitmentPublicEvaluationView.vue'),
      meta: { title: 'Evaluasi Wawancara User' },
    },
    {
      path: '/public/evaluation/:token/resume',
      name: 'public-evaluation-resume',
      component: () => import('../views/HrRecruitmentPublicResumeView.vue'),
      meta: { title: 'Pratinjau CV Kandidat' },
    },
    {
      path: '/public/evaluation/:token/hr-summary',
      name: 'public-evaluation-hr-summary',
      component: () => import('../views/HrRecruitmentPublicHrSummaryView.vue'),
      meta: { title: 'Hasil Summary HR' },
    },
    {
      path: '/absen-event/:slug',
      name: 'public-event-absen',
      component: () => import('../views/PublicEventAbsenView.vue'),
      meta: { title: 'Absensi Event Karyawan' },
    },
    {
      path: '/qr-holding',
      name: 'public-qr-holding',
      component: () => import('../views/PublicQrHoldingView.vue'),
      meta: { title: 'QR Gate Karyawan Holding' },
    },
    {
      path: '/visitor',
      name: 'public-visitor',
      component: () => import('../views/PublicVisitorView.vue'),
      meta: { title: 'Buku Tamu Digital (Visitor Pass)' },
    },
    {
      path: '/nilai/:token',
      name: 'public-employee-csat',
      component: () => import('../views/PublicEmployeeCsatView.vue'),
      meta: { title: 'Penilaian Pelayanan Karyawan' },
    },
    {
      path: '/login',
      name: 'login',
      component: LoginView,
      meta: { guestOnly: true, title: 'Login' },
    },
    {
      path: '/forgot-password',
      name: 'forgot-password',
      component: ForgotPasswordView,
      meta: { guestOnly: true, title: 'Lupa Password' },
    },
    {
      path: '/forgot-password/verify',
      name: 'verify-password-otp',
      component: VerifyOtpView,
      meta: { guestOnly: true, title: 'Verifikasi OTP' },
    },
    {
      path: '/forgot-password/reset',
      name: 'reset-password',
      component: ResetPasswordView,
      meta: { guestOnly: true, title: 'Buat Password Baru' },
    },
    {
      path: '/change-password',
      name: 'force-change-password',
      component: ChangePasswordView,
      meta: { requiresAuth: true, passwordChange: true, title: 'Ganti Password' },
    },
    {
      path: '/approval/:token',
      name: 'public-approval-redirect',
      beforeEnter: (to) => {
        window.location.replace(`${backendUrl}/api/approval/${encodeURIComponent(to.params.token)}`)
        return false
      },
    },
    {
      path: '/s/:code',
      name: 'short-url-redirect',
      beforeEnter: (to) => {
        window.location.replace(`${backendUrl}/s/${encodeURIComponent(to.params.code)}`)
        return false
      },
    },

    {
      path: '/',
      component: AdminLayout,
      meta: { requiresAuth: true },
      children: [
        {
          path: '',
          name: 'home',
          component: DashboardView,
          meta: { title: 'Dashboard' },
        },
        {
          path: 'it/dashboard',
          name: 'it-dashboard',
          component: ItDashboardView,
          meta: { title: 'Dashboard IT', levels: [0], menuKey: 'dashboard' },
        },
        {
          path: 'admin/dashboard',
          name: 'admin-dashboard',
          component: DashboardView,
          meta: { title: 'Dashboard Admin', levels: [1], menuKey: 'dashboard' },
        },
        {
          path: 'hr/dashboard',
          name: 'hr-dashboard',
          component: DashboardView,
          meta: { title: 'Dashboard HR', levels: [2], menuKey: 'dashboard' },
        },
        {
          path: 'hr/internal-dashboard',
          name: 'hr-internal-dashboard',
          component: HrInternalDashboardView,
          meta: {
            title: 'Dashboard Internal',
            levels: [2],
            menuKey: 'hr-internal-dashboard',
          },
        },
        {
          path: 'staff/dashboard',
          name: 'staff-dashboard',
          component: DashboardView,
          meta: { title: 'Dashboard Karyawan', levels: [3], menuKey: 'dashboard' },
        },
        {
          path: 'staff/profile',
          name: 'staff-profile',
          component: StaffProfileView,
          meta: { title: 'Profil Saya', levels: [3] },
        },
        {
          path: 'staff/gate-qr',
          name: 'staff-gate-qr',
          component: StaffGateQrView,
          meta: { title: 'QR Gate', levels: [3] },
        },
        {
          path: 'staff/attendance',
          name: 'staff-attendance',
          component: StaffAttendanceView,
          meta: { title: 'Absensi Saya', levels: [3], menuKey: 'staff-attendance' },
        },
        {
          path: 'staff/self-attendance',
          name: 'staff-self-attendance',
          component: StaffSelfAttendanceView,
          meta: { title: 'Absensi Mandiri Web', levels: [3], menuKey: 'staff-attendance' },
        },
        {
          path: 'staff/contracts',
          name: 'staff-contracts',
          component: StaffContractView,
          meta: { title: 'Kontrak Kerja', levels: [3], menuKey: 'staff-contracts' },
        },
        {
          path: 'staff/leave',
          name: 'staff-leave',
          component: LeaveRequestView,
          meta: { title: 'Pengajuan Cuti', levels: [3], menuKey: 'staff-leave' },
        },
        {
          path: 'staff/public-holiday',
          name: 'staff-public-holiday',
          component: PublicHolidayView,
          meta: { title: 'Public Holiday', levels: [3], menuKey: 'staff-public-holiday' },
        },
        {
          path: 'staff/extra-off',
          name: 'staff-extra-off',
          component: ExtraOffView,
          meta: { title: 'Extra Off', levels: [3], menuKey: 'staff-extra-off' },
        },
        {
          path: 'staff/permission',
          name: 'staff-permission',
          component: PermissionView,
          meta: { title: 'Izin / Sakit', levels: [3], menuKey: 'staff-permission' },
        },
        {
          path: 'staff/approvals',
          name: 'staff-approvals',
          component: StaffApprovalView,
          meta: { title: 'Approval Pengajuan', levels: [3], menuKey: 'staff-approvals' },
        },
        {
          path: 'staff/overtime',
          name: 'staff-overtime',
          component: OvertimeView,
          meta: { title: 'Pengajuan Lembur', levels: [3], menuKey: 'staff-overtime' },
        },
        {
          path: 'staff/team-schedules',
          name: 'staff-team-schedules',
          component: StaffTeamScheduleView,
          meta: { title: 'Jadwal Tim', levels: [3], menuKey: 'staff-team-schedules' },
        },
        {
          path: 'staff/team-attendances',
          name: 'staff-team-attendances',
          component: StaffTeamAttendanceView,
          meta: { title: 'Kehadiran Tim', levels: [3], menuKey: 'staff-team-attendances' },
        },
        {
          path: 'staff/team-csat',
          name: 'staff-team-csat',
          component: () => import('../views/StaffTeamCsatView.vue'),
          meta: { title: 'CSAT & NPS Tim', levels: [3], menuKey: 'staff-team-csat' },
        },
        {
          path: 'staff/guide',
          name: 'staff-guide',
          component: GuideView,
          meta: { title: 'Panduan Aplikasi', levels: [3], menuKey: 'staff-guide' },
        },
        {
          path: 'staff/subordinate-candidates',
          name: 'staff-subordinate-candidates',
          component: () => import('../views/StaffSubordinateCandidatesView.vue'),
          meta: { title: 'Kandidat Bawahan', levels: [3], menuKey: 'staff-subordinate-candidates' },
        },
        {
          path: 'employees',
          name: 'employees',
          component: EmployeeView,
          meta: { title: 'Data Karyawan', menuKey: 'employees' },
        },
        {
          path: 'employees/create',
          name: 'employee-create',
          component: EmployeeCreateView,
          meta: { title: 'Tambah Karyawan', menuKey: 'employees' },
        },
        {
          path: 'employees/:nik',
          name: 'employee-detail',
          component: EmployeeDetailView,
          meta: { title: 'Detail Karyawan', menuKey: 'employees' },
        },
        {
          path: 'payroll',
          name: 'payroll',
          component: PayrollView,
          meta: { title: 'Payroll', menuKey: 'payroll' },
        },
        {
          path: 'payroll/master',
          name: 'hr-payroll-master',
          component: PayrollMasterView,
          meta: { title: 'Master Payroll', levels: [1, 2], menuKey: 'hr-payroll-master' },
        },
        {
          path: 'payroll/process',
          name: 'hr-payroll-process',
          component: PayrollProcessView,
          meta: { title: 'Proses Payroll', levels: [1, 2], menuKey: 'hr-payroll-process' },
        },
        {
          path: 'attendance',
          name: 'attendance',
          component: AttendanceView,
          meta: { title: 'Absensi', levels: [1, 2], menuKey: 'attendance' },
        },
        {
          path: 'hr/leave-balances',
          name: 'hr-leave-balances',
          component: HrLeaveBalanceView,
          meta: { title: 'Sisa Jatah Cuti / PH / EO', levels: [0, 1, 2], menuKey: 'hr-leave-balances' },
        },
        {
          path: 'hr/adjustments/leave',
          name: 'hr-leave-adjustments',
          component: () => import('../views/HrLeaveAdjustmentView.vue'),
          meta: { title: 'Adjustment Saldo Cuti', levels: [0, 1, 2], menuKey: 'hr-leave-adjustments' },
        },
        {
          path: 'hr/adjustments/ph',
          name: 'hr-ph-adjustments',
          component: () => import('../views/HrPhAdjustmentView.vue'),
          meta: { title: 'Adjustment Saldo PH', levels: [0, 1, 2], menuKey: 'hr-ph-adjustments' },
        },
        {
          path: 'hr/adjustments/extra-off',
          name: 'hr-extra-off-adjustments',
          component: () => import('../views/HrExtraOffAdjustmentView.vue'),
          meta: { title: 'Adjustment Saldo Extra Off', levels: [0, 1, 2], menuKey: 'hr-extra-off-adjustments' },
        },
        {
          path: 'hr/attendance/minimum-monitoring',
          name: 'hr-attendance-minimum',
          component: HrAttendanceMinimumView,
          meta: {
            title: 'Monitoring Minimum Absensi',
            levels: [2],
            menuKey: 'hr-attendance-minimum',
          },
        },
        {
          path: 'hr/schedules',
          name: 'hr-schedules',
          component: HrScheduleView,
          meta: { title: 'Jadwal Karyawan', levels: [2], menuKey: 'hr-schedules' },
        },
        {
          path: 'hr/contracts',
          name: 'hr-contracts',
          component: HrContractView,
          meta: { title: 'Kontrak Karyawan', levels: [2], menuKey: 'hr-contracts' },
        },
        {
          path: 'hr/holding-employees',
          name: 'hr-holding-employees',
          component: () => import('../views/HrHoldingEmployeeView.vue'),
          meta: { title: 'Karyawan Holding', levels: [0, 1, 2], menuKey: 'hr-holding-employees' },
        },
        {
          path: 'hr/master/positions',
          name: 'hr-master-positions',
          component: HrMasterOrgStructureView,
          meta: {
            title: 'Master Posisi',
            levels: [2],
            menuKey: 'hr-master-positions',
            type: 'positions',
          },
        },
        {
          path: 'hr/master/business-units',
          name: 'hr-master-business-units',
          component: HrMasterOrgStructureView,
          meta: {
            title: 'Master Bisnis Unit',
            levels: [2],
            menuKey: 'hr-master-business-units',
            type: 'business-units',
          },
        },
        {
          path: 'hr/master/divisions',
          name: 'hr-master-divisions',
          component: HrMasterOrgStructureView,
          meta: {
            title: 'Master Divisi',
            levels: [2],
            menuKey: 'hr-master-divisions',
            type: 'divisions',
          },
        },
        {
          path: 'hr/master/departments',
          name: 'hr-master-departments',
          component: HrMasterOrgStructureView,
          meta: {
            title: 'Master Departemen',
            levels: [2],
            menuKey: 'hr-master-departments',
            type: 'departments',
          },
        },
        {
          path: 'hr/master/units',
          name: 'hr-master-units',
          component: HrMasterOrgStructureView,
          meta: { title: 'Master Unit', levels: [2], menuKey: 'hr-master-units', type: 'units' },
        },
        {
          path: 'hr/attendance-corrections',
          name: 'hr-attendance-corrections',
          component: HrAttendanceCorrectionView,
          meta: {
            title: 'Koreksi Absensi',
            levels: [2],
            menuKey: 'hr-attendance-corrections',
          },
        },
        {
          path: 'hr/approvals/leave',
          name: 'hr-approval-leave',
          component: HrApprovalView,
          meta: {
            title: 'Approval Cuti',
            levels: [2],
            menuKey: 'hr-approval-leave',
            approvalType: 'leave',
          },
        },
        {
          path: 'hr/approvals/overtime',
          name: 'hr-approval-overtime',
          component: HrApprovalView,
          meta: {
            title: 'Approval Lembur',
            levels: [2],
            menuKey: 'hr-approval-overtime',
            approvalType: 'overtime',
          },
        },
        {
          path: 'hr/permission-recap',
          name: 'hr-permission-recap',
          component: () => import('../views/HrPermissionRecapView.vue'),
          meta: { title: 'Rekap Izin / Sakit', levels: [2], menuKey: 'hr-permission-recap' },
        },
        {
          path: 'hr/overtime-recap',
          name: 'hr-overtime-recap',
          component: () => import('../views/HrOvertimeRecapView.vue'),
          meta: {
            title: 'Rekap Lembur Karyawan',
            levels: [2],
            menuKey: 'hr-overtime-recap',
          },
        },
        {
          path: 'hr/approvals/ph',
          name: 'hr-approval-ph',
          component: HrApprovalView,
          meta: {
            title: 'Approval PH',
            levels: [2],
            menuKey: 'hr-approval-ph',
            approvalType: 'ph',
          },
        },
        {
          path: 'hr/approvals/extra-off',
          name: 'hr-approval-extra-off',
          component: HrApprovalView,
          meta: {
            title: 'Approval Extra Off',
            levels: [2],
            menuKey: 'hr-approval-extra-off',
            approvalType: 'extra_off',
          },
        },
        {
          path: 'hr/approvals/permission',
          name: 'hr-approval-permission',
          component: HrApprovalView,
          meta: {
            title: 'Approval Izin / Sakit',
            levels: [2],
            menuKey: 'hr-approval-permission',
            approvalType: 'permission',
          },
        },
        {
          path: 'hr/guide',
          name: 'hr-guide',
          component: HrGuideView,
          meta: { title: 'Panduan Aplikasi', levels: [2], menuKey: 'hr-guide' },
        },
        {
          path: 'hr/talent/jobdesks',
          name: 'hr-talent-jobdesks',
          component: HrTalentJobdeskView,
          meta: { title: 'Jobdesk Jabatan', levels: [2], menuKey: 'hr-talent-jobdesks' },
        },
        {
          path: 'hr/talent/jobdesks/:jabatanId',
          name: 'hr-talent-jobdesk-detail',
          component: HrTalentJobdeskDetailView,
          meta: { title: 'Detail Jobdesk', levels: [2], menuKey: 'hr-talent-jobdesks' },
        },
        {
          path: 'hr/talent/kpis',
          name: 'hr-talent-kpis',
          component: HrTalentKpiTemplateView,
          meta: { title: 'Template KPI', levels: [2], menuKey: 'hr-talent-kpis' },
        },
        {
          path: 'hr/talent/periods',
          name: 'hr-talent-periods',
          component: HrPerformancePeriodView,
          meta: { title: 'Periode Review', levels: [2], menuKey: 'hr-talent-periods' },
        },
        {
          path: 'hr/talent/reviews',
          name: 'hr-talent-reviews',
          component: HrPerformanceReviewView,
          meta: { title: 'Performance Review', levels: [2], menuKey: 'hr-talent-reviews' },
        },
        {
          path: 'hr/talent/csat',
          name: 'hr-talent-csat',
          component: () => import('../views/HrTalentCsatView.vue'),
          meta: { title: 'Survei CSAT & NPS', levels: [0, 1, 2], menuKey: 'hr-talent-csat' },
        },
        {
          path: 'hr/recruitment/dashboard',
          name: 'hr-recruitment-dashboard',
          component: HrRecruitmentDashboardView,
          meta: {
            title: 'Dashboard Recruitment',
            levels: [2],
            menuKey: 'hr-recruitment-dashboard',
          },
        },
        {
          path: 'hr/recruitment/follow-ups',
          name: 'hr-recruitment-follow-ups',
          component: HrRecruitmentFollowUpView,
          meta: {
            title: 'Follow-up Recruitment',
            levels: [2],
            menuKey: 'hr-recruitment-dashboard',
          },
        },
        {
          path: 'hr/recruitment/interview-agenda',
          name: 'hr-recruitment-interview-agenda',
          component: HrRecruitmentInterviewAgendaView,
          meta: {
            title: 'Agenda Interview Recruitment',
            levels: [2],
            menuKey: 'hr-recruitment-dashboard',
          },
        },
        {
          path: 'hr/recruitment/vacancies',
          name: 'hr-recruitment-vacancies',
          component: HrRecruitmentVacancyView,
          meta: { title: 'Lowongan Kerja', levels: [2], menuKey: 'hr-recruitment-vacancies' },
        },
        {
          path: 'hr/recruitment/candidates',
          name: 'hr-recruitment-candidates',
          component: HrRecruitmentCandidateView,
          meta: { title: 'Pipeline Pelamar', levels: [2], menuKey: 'hr-recruitment-candidates' },
        },
        {
          path: 'hr/recruitment/requests',
          name: 'hr-recruitment-requests',
          component: HrRecruitmentRequestView,
          meta: { title: 'Persetujuan Lowongan', levels: [2], menuKey: 'hr-recruitment-requests' },
        },
        {
          path: 'staff/recruitment/requests',
          name: 'staff-recruitment-requests',
          component: StaffRecruitmentRequestView,
          meta: {
            title: 'Pengajuan Rekrutmen',
            levels: [3],
            menuKey: 'staff-recruitment-requests',
          },
        },
        {
          path: 'staff/performance-reviews',
          name: 'staff-performance-reviews',
          component: StaffPerformanceReviewView,
          meta: {
            title: 'Performance Review Tim',
            levels: [3],
            menuKey: 'staff-performance-reviews',
          },
        },
        {
          path: 'staff/talent',
          name: 'staff-talent',
          component: StaffTalentView,
          meta: { title: 'Jobdesk & KPI Saya', levels: [3], menuKey: 'staff-talent' },
        },
        {
          path: 'staff/payslips',
          name: 'staff-payslips',
          component: () => import('../views/StaffPayslipView.vue'),
          meta: { title: 'Riwayat & Slip Gaji', levels: [3], menuKey: 'staff-payslips' },
        },
        {
          path: 'staff/career',
          name: 'staff-career',
          component: () => import('../views/StaffCareerView.vue'),
          meta: { title: 'Riwayat Karir', levels: [3], menuKey: 'staff-career' },
        },
        {
          path: 'staff/letters',
          name: 'staff-letters',
          component: () => import('../views/StaffLetterView.vue'),
          meta: { title: 'Surat Keterangan Kerja', levels: [3], menuKey: 'staff-letters' },
        },
        {
          path: 'staff/overtime-history',
          name: 'staff-overtime-history',
          component: () => import('../views/StaffOvertimeHistoryView.vue'),
          meta: { title: 'Lembur Saya', levels: [3], menuKey: 'staff-overtime-history' },
        },
        {
          path: 'staff/kpi-templates',
          name: 'staff-kpi-templates',
          component: StaffKpiTemplateView,
          meta: {
            title: 'Template & Penugasan KPI Tim',
            levels: [3],
            menuKey: 'staff-kpi-templates',
          },
        },
        {
          path: 'account/change-password',
          name: 'account-change-password',
          component: ChangePasswordView,
          meta: { title: 'Ubah Password', passwordChange: true },
        },
        {
          path: 'access/roles',
          name: 'role-master',
          component: RoleMasterView,
          meta: { title: 'Role Master', levels: [0], menuKey: 'role-master' },
        },
        {
          path: 'access/menus',
          name: 'menu-access',
          component: MenuAccessView,
          meta: { title: 'Role Akses', levels: [0], menuKey: 'menu-access' },
        },
        {
          path: 'it/audit-logs',
          name: 'audit-logs',
          component: AuditLogView,
          meta: { title: 'Log Perubahan', levels: [0], menuKey: 'audit-logs' },
        },
        {
          path: 'it/fingerspot',
          name: 'it-fingerspot',
          component: () => import('../views/ItFingerspotView.vue'),
          meta: { title: 'Mesin Fingerspot', levels: [0], menuKey: 'it-fingerspot' },
        },
        {
          path: 'it/users',
          name: 'it-users',
          component: ItUserManagementView,
          meta: { title: 'Kelola User', levels: [0], menuKey: 'user-management' },
        },
        {
          path: 'it/push-notifications',
          name: 'it-push-notifications',
          component: ItPushNotificationView,
          meta: { title: 'Push Notification', levels: [0], menuKey: 'it-push-notifications' },
        },
        {
          path: 'it/service-toggles',
          name: 'it-service-toggles',
          component: ItServiceTogglesView,
          meta: { title: 'Layanan Terjadwal', levels: [0], menuKey: 'it-service-toggles' },
        },
        {
          path: 'it/active-sessions',
          name: 'it-active-sessions',
          component: ItActiveSessionsView,
          meta: { title: 'Sesi Login Aktif', levels: [0], menuKey: 'it-active-sessions' },
        },
        {
          path: 'it/event-absen',
          name: 'it-event-absen',
          component: () => import('../views/ItEventAbsenView.vue'),
          meta: { title: 'Absen Event', levels: [0, 1, 2, 3], menuKey: 'it-event-absen' },
        },
        {
          path: 'it/visitors',
          name: 'it-visitors',
          component: () => import('../views/ItVisitorLogView.vue'),
          meta: { title: 'Buku Tamu / Visitor', levels: [0, 1, 2], menuKey: 'it-visitors' },
        },
        {
          path: 'it/nova-knowledge',
          name: 'it-neo-knowledge',
          component: () => import('../views/ItNeoKnowledgeView.vue'),
          meta: { title: 'Nova Knowledge Hub', levels: [0, 2], menuKey: 'it-neo-knowledge' },
        },
        {
          path: 'it/neo-knowledge',
          redirect: '/it/nova-knowledge',
        },
        {
          path: 'ga/work-orders',
          name: 'ga-work-orders',
          component: () => import('../views/GaWorkOrderView.vue'),
          meta: { title: 'Work Order', levels: [0, 1, 2, 3], workOrderScope: 'all' },
        },
        {
          path: 'staff/work-order-approvals',
          name: 'staff-work-order-approvals',
          component: () => import('../views/GaWorkOrderView.vue'),
          meta: { title: 'Approval Work Order', levels: [0, 1, 2, 3], workOrderScope: 'approvals' },
        },
      ],
    },
  ],
})

function passwordChangeAvailableText(value) {
  if (!value) {
    return 'jadwal berikutnya.'
  }

  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(value))
}

router.beforeEach(async (to, from) => {
  const auth = useAuthStore()

  await auth.restore()

  if (to.meta.guestOnly) {
    return auth.isAuthenticated
      ? auth.user?.level === 3 && auth.user?.must_change_password
        ? '/change-password'
        : auth.dashboardPath
      : true
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  if (auth.user?.level === 3 && auth.user?.must_change_password && !to.meta.passwordChange) {
    return '/change-password'
  }

  if (
    to.name === 'force-change-password' &&
    !(auth.user?.level === 3 && auth.user?.must_change_password)
  ) {
    return '/account/change-password'
  }

  if (
    to.name === 'account-change-password' &&
    auth.user?.level === 3 &&
    auth.user?.must_change_password
  ) {
    return '/change-password'
  }

  if (
    to.name === 'account-change-password' &&
    !auth.user?.must_change_password &&
    auth.user?.can_change_password === false
  ) {
    notifier.warning(
      `Password dapat diganti kembali pada ${passwordChangeAvailableText(auth.user?.password_change_available_at)}.`,
      'Perubahan belum tersedia',
    )

    return from.name ? false : auth.dashboardPath
  }

  if (to.name === 'home') {
    return auth.dashboardPath
  }

  if (to.meta.menuKey && !auth.canAccess(to.meta.menuKey)) {
    return auth.dashboardPath
  }

  if (
    !to.meta.menuKey &&
    to.meta.levels &&
    auth.user?.level !== 0 &&
    !to.meta.levels.includes(auth.user?.level)
  ) {
    return auth.dashboardPath
  }

  return true
})

export default router
