import './style.css'
import { publishReport, readLedger, reviewBudget, saveEvidence } from './ledger.js'
import { captureTarget } from './measurement.js'

const TARGETS = {
  graph: () => import('./targets/graph.js'),
  compat: () => import('./targets/compat.js'),
  catalogue: () => import('./targets/catalogue.js'),
}

const captureForm = document.querySelector('#capture-form')
const evidenceSelect = document.querySelector('#evidence-select')
const reviewSelect = document.querySelector('#review-select')
const reportList = document.querySelector('#report-list')

function setStatus(id, message) {
  document.getElementById(id).textContent = message
}

function textItems(element, labels) {
  element.replaceChildren(...labels.map(label => {
    const item = document.createElement('li')
    item.textContent = label
    return item
  }))
}

function reflectEvidence() {
  const record = readLedger().evidence.find(item => item.id === evidenceSelect.value)
  const result = document.querySelector('#result')
  const body = document.querySelector('#resources')
  body.replaceChildren()
  result.replaceChildren()
  if (!record) return

  const title = document.createElement('strong')
  title.textContent = `${record.registration} · ${record.label} · ${record.transferred} B`
  const facts = document.createElement('ul')
  textItems(facts, record.facts)
  result.append(title, facts)

  for (const resource of record.resources) {
    const row = body.insertRow()
    const path = new URL(resource.url).pathname
    const values = [path, resource.initiator, resource.started, resource.ended, resource.transferred, resource.body]
    for (const value of values) row.insertCell().textContent = value
  }
}

function loadSelections(evidenceId = evidenceSelect.value, reviewId = reviewSelect.value) {
  const state = readLedger()
  evidenceSelect.replaceChildren(...state.evidence.map(item => new Option(`${item.registration} · ${item.label} · ${item.transferred} B`, item.id)))
  reviewSelect.replaceChildren(...state.reviews.map(item => new Option(`${item.registration} · ${item.target} · ${item.approved ? '已通过' : '超限'}`, item.id)))
  if (state.evidence.some(item => item.id === evidenceId)) evidenceSelect.value = evidenceId
  if (state.reviews.some(item => item.id === reviewId)) reviewSelect.value = reviewId
  reflectEvidence()
  textItems(document.querySelector('#reviews'), state.reviews.map(
    item => `${item.registration} · ${item.target} · ${item.transferred} / ${item.limit} B · ${item.approved ? '通过' : '超限'}`,
  ))
  textItems(reportList, state.reports.map(
    item => `${item.registration} · ${item.target} · ${item.transferred} B · 签发编号 ${item.id}`,
  ))
}

captureForm.addEventListener('submit', async event => {
  event.preventDefault()
  const button = captureForm.querySelector('button')
  button.disabled = true
  setStatus('capture-status', '正在采集所选入口…')
  try {
    const input = new FormData(captureForm)
    const registration = input.get('registration').trim()
    const target = input.get('target')
    if (!registration) throw new Error('登记编号不能为空')
    const record = await captureTarget(TARGETS[target], { detail: input.has('detail'), registration, target })
    const stored = saveEvidence(record)
    loadSelections(stored.id)
    setStatus('capture-status', `已保存 ${stored.resources.length} 条资源请求`)
  } catch (error) {
    setStatus('capture-status', error.message)
  } finally {
    button.disabled = false
  }
})

document.querySelector('#review-form').addEventListener('submit', event => {
  event.preventDefault()
  try {
    const reviewed = reviewBudget(evidenceSelect.value, Number(document.querySelector('#limit').value))
    loadSelections(reviewed.evidenceId, reviewed.id)
    setStatus('review-status', reviewed.approved ? '预算复核通过' : '超过传输上限')
  } catch (error) {
    setStatus('review-status', error.message)
  }
})

document.querySelector('#publish-form').addEventListener('submit', event => {
  event.preventDefault()
  try {
    publishReport(reviewSelect.value)
    loadSelections()
    setStatus('publish-status', '已签发审计报告')
  } catch (error) {
    setStatus('publish-status', error.message)
  }
})

evidenceSelect.addEventListener('change', reflectEvidence)
loadSelections()
