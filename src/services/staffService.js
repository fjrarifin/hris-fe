import api from './api'

export function getStaffDashboard() {
  return api.get('/staff/dashboard')
}

export function sendAbsenceCancellationNotification(payload) {
  return api.post('/staff/dashboard/absence-cancellation-notification', payload)
}

export function getStaffProfile() {
  return api.get('/staff/profile')
}

export function updateStaffProfilePhoto(payload) {
  return api.post('/staff/profile/photo', payload)
}

export function updateStaffProfileContact(payload) {
  return api.patch('/staff/profile/contact', payload)
}

export function requestStaffProfilePhoneOtp(payload) {
  return api.post('/staff/profile/contact/phone-otp', payload)
}

export function getStaffGateQrHistory(params) {
  return api.get('/staff/profile/gate-qr-usage', { params })
}

export function logStaffGateQrReason(payload) {
  return api.post('/staff/profile/gate-qr-usage', payload)
}

export function getStaffAttendance(params) {
  return api.get('/staff/attendance', { params })
}

export function submitStaffSelfAttendance(payload) {
  return api.post('/staff/attendance/selfie', payload)
}

export function getStaffContracts() {
  return api.get('/staff/contracts')
}

export function getStaffContractPdfPreview(id) {
  return api.get(`/staff/contracts/${id}/pdf-preview`)
}

export function getLeaves() {
  return api.get('/staff/leave')
}

export function createLeave(payload) {
  return api.post('/staff/leave', payload)
}

export function deleteLeave(id) {
  return api.delete(`/staff/leave/${id}`)
}

export function getPublicHolidays() {
  return api.get('/staff/public-holiday')
}

export function createPublicHoliday(payload) {
  return api.post('/staff/public-holiday', payload)
}

export function deletePublicHoliday(id) {
  return api.delete(`/staff/public-holiday/${id}`)
}

export function getExtraOffs() {
  return api.get('/staff/extra-off')
}

export function createExtraOff(payload) {
  return api.post('/staff/extra-off', payload)
}

export function deleteExtraOff(id) {
  return api.delete(`/staff/extra-off/${id}`)
}

export function getPermissions() {
  return api.get('/staff/permission')
}

export function createPermission(payload) {
  return api.post('/staff/permission', payload)
}

export function deletePermission(id) {
  return api.delete(`/staff/permission/${id}`)
}

export function getStaffApprovals() {
  return api.get('/staff/approvals')
}

export function decideStaffApproval(type, id, payload) {
  return api.post(`/staff/approvals/${type}/${id}`, payload)
}

export function getSelfieApprovalPhoto(id) {
  return api.get(`/staff/approvals/selfie-attendance/${id}/photo`, { responseType: 'blob' })
}

export function getOvertime() {
  return api.get('/staff/overtime')
}

export function createOvertime(payload) {
  return api.post('/staff/overtime', payload)
}

export function deleteOvertime(id) {
  return api.delete(`/staff/overtime/${id}`)
}

export function getTeamSchedules(params) {
  return api.get('/staff/team-schedules', { params })
}

export function downloadTeamScheduleTemplate(params) {
  return api.get('/staff/team-schedules/template', { params, responseType: 'blob' })
}

export function getTeamEmployeeSchedule(nik, params) {
  return api.get(`/staff/team-schedules/employees/${encodeURIComponent(nik)}`, { params })
}

export function saveTeamEmployeeSchedule(nik, payload) {
  return api.put(`/staff/team-schedules/employees/${encodeURIComponent(nik)}`, payload)
}

export function uploadTeamSchedule(payload) {
  return api.post('/staff/team-schedules/upload', payload)
}

export function getStaffPerformanceReviews() {
  return api.get('/staff/performance-reviews')
}

export function getStaffPerformanceReview(id) {
  return api.get(`/staff/performance-reviews/${id}`)
}

export function saveStaffPerformanceReview(id, payload) {
  return api.put(`/staff/performance-reviews/${id}`, payload)
}

export function submitStaffPerformanceReview(id) {
  return api.post(`/staff/performance-reviews/${id}/submit`)
}

export function getStaffTalent() {
  return api.get('/staff/talent')
}

export function getStaffJobdeskPdfPreview(id) {
  return api.get(`/staff/talent/jobdesks/${id}/pdf-preview`)
}

export function getStaffRecruitmentRequests() {
  return api.get('/staff/recruitment/requests')
}

export function getStaffRecruitmentRequestOptions() {
  return api.get('/staff/recruitment/requests/options')
}

export function createStaffRecruitmentRequest(payload) {
  return api.post('/staff/recruitment/requests', payload)
}

export function getSubordinateCandidates() {
  return api.get('/staff/subordinate-candidates')
}

export function getTeamAttendances(params) {
  return api.get('/staff/team-attendances', { params })
}

export function downloadTeamAttendanceReport(params) {
  return api.get('/staff/team-attendances/export', {
    params,
    responseType: 'blob',
  })
}

export function getTeamAttendanceLogLocation(logId) {
  return api.get(`/staff/team-attendances/logs/${logId}/location`)
}

export function getTeamAttendanceLogPhoto(logId) {
  return api.get(`/staff/team-attendances/logs/${logId}/photo`, { responseType: 'blob' })
}

export function getStaffKpiTemplates() {
  return api.get('/staff/kpi-templates')
}

export function getStaffKpiTemplateOptions() {
  return api.get('/staff/kpi-templates/options')
}

export function getStaffKpiSubordinates() {
  return api.get('/staff/kpi-templates/subordinates')
}

export function getStaffKpiTemplate(id) {
  return api.get(`/staff/kpi-templates/${id}`)
}

export function createStaffKpiTemplate(payload) {
  return api.post('/staff/kpi-templates', payload)
}

export function updateStaffKpiTemplate(id, payload) {
  return api.put(`/staff/kpi-templates/${id}`, payload)
}

export function deleteStaffKpiTemplate(id) {
  return api.delete(`/staff/kpi-templates/${id}`)
}

export function submitStaffKpiTemplate(id) {
  return api.post(`/staff/kpi-templates/${id}/submit`)
}

export function decideStaffKpiTemplate(id, payload) {
  return api.post(`/staff/kpi-templates/${id}/decide`, payload)
}

export function assignStaffKpiTemplate(id, payload) {
  return api.post(`/staff/kpi-templates/${id}/assign`, payload)
}

export function unassignStaffKpiTemplate(assignmentId) {
  return api.delete(`/staff/kpi-templates/assignments/${assignmentId}`)
}

export function verifyStaffPayslipAccess(password) {
  return api.post('/staff/payslips/verify', { password })
}

export function verifyStaffPayslipOtp(challengeToken, otp) {
  return api.post('/staff/payslips/verify-otp', {
    challenge_token: challengeToken,
    otp,
  })
}

export function lockStaffPayslipAccess(unlockToken) {
  return api.post(
    '/staff/payslips/lock',
    {},
    unlockToken ? { headers: { 'X-Payslip-Unlock-Token': unlockToken } } : undefined,
  )
}

export function getStaffPayslips(params, unlockToken) {
  return api.get('/staff/payslips', {
    params,
    headers: unlockToken ? { 'X-Payslip-Unlock-Token': unlockToken } : undefined,
  })
}

export function getStaffPayslipDetail(id, unlockToken) {
  return api.get(`/staff/payslips/${id}`, {
    headers: unlockToken ? { 'X-Payslip-Unlock-Token': unlockToken } : undefined,
  })
}

export function downloadStaffPayslipPdf(id, unlockToken) {
  return api.get(`/staff/payslips/${id}/pdf`, {
    headers: unlockToken ? { 'X-Payslip-Unlock-Token': unlockToken } : undefined,
  })
}

export function createStaffPayslipInquiry(id, payload) {
  return api.post(`/staff/payslips/${id}/inquiries`, payload)
}

export function getStaffCareerTimeline() {
  return api.get('/staff/career')
}

export function getStaffLetters() {
  return api.get('/staff/letters')
}

export function createStaffLetter(payload) {
  return api.post('/staff/letters', payload)
}

export function downloadStaffLetterPdf(id) {
  return api.get(`/staff/letters/${id}/pdf`)
}

export function getStaffOvertimeHistory(params) {
  return api.get('/staff/overtime-history', { params })
}

