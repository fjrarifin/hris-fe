import axios from 'axios'
import api, { backendUrl } from './api'

const publicApi = axios.create({
  baseURL: `${backendUrl}/api`,
})

export function publicEmployeeCsatPhotoUrl(token) {
  return `${backendUrl}/api/public/employee-csat/${encodeURIComponent(token)}/photo`
}

export function getPublicEmployeeCsat(token) {
  return publicApi.get(`/public/employee-csat/${encodeURIComponent(token)}`)
}

export function submitPublicEmployeeCsat(token, payload) {
  return publicApi.post(`/public/employee-csat/${encodeURIComponent(token)}/submit`, payload)
}

// HRD Endpoints
export function getHrCsatSummary(params) {
  return api.get('/hr/csat/summary', { params })
}

export function getHrCsatResponses(params) {
  return api.get('/hr/csat/responses', { params })
}

export function getHrCsatEmployeeReference(nik, params) {
  return api.get(`/hr/csat/employees/${encodeURIComponent(nik)}/reference`, { params })
}

export function auditHrCsatResponse(id, payload) {
  return api.patch(`/hr/csat/responses/${id}/audit`, payload)
}

export function followUpHrCsatResponse(id, payload) {
  return api.patch(`/hr/csat/responses/${id}/follow-up`, payload)
}

export function reevaluateHrCsat(payload) {
  return api.post('/hr/csat/reevaluate', payload)
}

export function getHrCsatQrCards(params) {
  return api.get('/hr/csat/qr-cards', { params })
}

export function generateMissingHrCsatQrCards() {
  return api.post('/hr/csat/qr-cards/generate-missing')
}

export function rotateHrCsatQrCard(nik) {
  return api.post(`/hr/csat/qr-cards/${encodeURIComponent(nik)}/rotate`)
}

export function toggleHrCsatQrCard(nik) {
  return api.patch(`/hr/csat/qr-cards/${encodeURIComponent(nik)}/toggle`)
}

export function getHrCsatIndicators() {
  return api.get('/hr/csat/indicators')
}

export function createHrCsatIndicator(payload) {
  return api.post('/hr/csat/indicators', payload)
}

export function updateHrCsatIndicator(id, payload) {
  return api.put(`/hr/csat/indicators/${id}`, payload)
}

export function deleteHrCsatIndicator(id) {
  return api.delete(`/hr/csat/indicators/${id}`)
}

export function getHrCsatTargets(params) {
  return api.get('/hr/csat/targets', { params })
}

export function assignHrCsatTargets(payload) {
  return api.post('/hr/csat/targets/assign', payload)
}

export function notifyHrCsatUnderTargets(payload) {
  return api.post('/hr/csat/targets/notify', payload)
}

// Supervisor / Team Endpoints
export function getStaffTeamCsatSummary(params) {
  return api.get('/staff/team-csat/summary', { params })
}

export function getStaffTeamCsatResponses(params) {
  return api.get('/staff/team-csat/responses', { params })
}

export function getStaffTeamCsatTargets(params) {
  return api.get('/staff/team-csat/targets', { params })
}

export function followUpStaffTeamCsatResponse(id, payload) {
  return api.patch(`/staff/team-csat/responses/${id}/follow-up`, payload)
}
