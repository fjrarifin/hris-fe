import api from './api'

export function getMenuAccess() {
  return api.get('/navigation/access')
}

export function saveAccessRole(payload) {
  return api.post('/navigation/access/roles', payload)
}

export function deleteAccessRole(roleId) {
  return api.delete(`/navigation/access/roles/${roleId}`)
}

export function assignUserAccessRole(userId, payload) {
  return api.put(`/navigation/access/users/${userId}/role`, payload)
}

export function bulkAssignUserAccessRole(payload) {
  return api.post('/navigation/access/users/bulk-role', payload)
}

export function updateMenuAccess(menuId, payload) {
  return api.put(`/navigation/access/${menuId}`, payload)
}

export function updateUserMenuAccess(menuId, userId, isAllowed) {
  return api.put(`/navigation/access/${menuId}/users/${userId}`, {
    is_allowed: isAllowed,
  })
}

export function getAuditLogs(params) {
  return api.get('/audit-logs', { params })
}

export function getItDashboard(params) {
  return api.get('/it/dashboard', { params })
}

export function forceLogoutItDashboardSession(sessionId) {
  return api.delete(`/it/dashboard/active-sessions/${sessionId}`)
}

export function forceLogoutItDashboardUserSessions(userId) {
  return api.delete(`/it/dashboard/active-sessions/users/${userId}`)
}

export function resetItDashboardUserPassword(userId) {
  return api.post(`/it/dashboard/users/${userId}/reset-password`)
}

export function resetItDashboardUserPasswordLimit(userId) {
  return api.post(`/it/dashboard/users/${userId}/reset-password-limit`)
}

export function resetItDashboardUserPhotoLimit(userId) {
  return api.post(`/it/dashboard/users/${userId}/reset-photo-limit`)
}

export function getItUsers(params) {
  return api.get('/it/users', { params })
}

export function createItUser(payload) {
  return api.post('/it/users', payload)
}

export function updateItUser(userId, payload) {
  return api.put(`/it/users/${userId}`, payload)
}

export function resetItUserPassword(userId) {
  return api.post(`/it/users/${userId}/reset-password`)
}

export function resetItUserPhotoLimit(userId) {
  return api.post(`/it/users/${userId}/reset-photo-limit`)
}

export function resetItUserEmailLimit(userId) {
  return api.post(`/it/users/${userId}/reset-email-limit`)
}

export function resetItUserPasswordLimit(userId) {
  return api.post(`/it/users/${userId}/reset-password-limit`)
}

export function getItPushNotifications(params) {
  return api.get('/it/push-notifications', { params })
}

export function getItPushNotificationRecipients(params) {
  return api.get('/it/push-notifications/recipients', { params })
}

export function sendItPushNotification(payload) {
  return api.post('/it/push-notifications', payload)
}

export function getItServiceToggles() {
  return api.get('/it/service-toggles')
}

export function updateItServiceToggle(toggleId, payload) {
  return api.put(`/it/service-toggles/${toggleId}`, payload)
}

export function getItActiveSessions(params) {
  return api.get('/it/active-sessions', { params })
}

export function forceLogoutItSession(sessionId) {
  return api.delete(`/it/active-sessions/${sessionId}`)
}

export function forceLogoutItUserSessions(userId) {
  return api.delete(`/it/active-sessions/users/${userId}`)
}

export function getItFingerspot(params) {
  return api.get('/it/fingerspot', { params })
}

export function pullAllItFingerspot(payload) {
  return api.post('/it/fingerspot/pull-all', payload)
}

export function sendAllItFingerspot(payload) {
  return api.post('/it/fingerspot/send-all', payload)
}

export function pullAttlogItFingerspot(payload) {
  return api.post('/it/fingerspot/pull-attlog', payload)
}

export function pullEmployeeItFingerspot(nik, payload) {
  return api.post(`/it/fingerspot/employees/${encodeURIComponent(nik)}/pull`, payload)
}

export function sendEmployeeItFingerspot(nik, payload) {
  return api.post(`/it/fingerspot/employees/${encodeURIComponent(nik)}/send`, payload)
}
