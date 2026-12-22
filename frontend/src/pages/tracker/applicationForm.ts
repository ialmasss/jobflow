import type { TFunction } from 'i18next'
import type { Application, ApplicationRequest, ApplicationStatus } from '../../api/types'
import { isHttpUrl, todayIso } from '../../lib/format'

// Значения формы S08 — строки, как в полях ввода. В тело запроса их превращает toBody().
export type FormValues = {
  companyName: string
  jobTitle: string
  jobUrl: string
  status: ApplicationStatus
  appliedDate: string // YYYY-MM-DD — так же отдаёт <input type="date">
  interviewDate: string // YYYY-MM-DDTHH:mm — так отдаёт <input type="datetime-local">; пусто — не назначено
  notes: string
}

export type Field = keyof FormValues
export type FormErrors = Partial<Record<Field, string>>

// Порядок полей на экране — чтобы поставить фокус в первое поле с ошибкой
export const FIELD_ORDER: Field[] = ['companyName', 'jobTitle', 'jobUrl', 'status', 'appliedDate', 'interviewDate', 'notes']

export const NOTES_MAX = 2000
const COMPANY_MAX = 255
const TITLE_MAX = 500
const URL_MAX = 1000

export function emptyValues(): FormValues {
  return {
    companyName: '',
    jobTitle: '',
    jobUrl: '',
    status: 'APPLIED', // по умолчанию — «Отправлено»
    appliedDate: todayIso(), // по умолчанию — сегодня
    interviewDate: '',
    notes: '',
  }
}

export function valuesFrom(app: Application): FormValues {
  return {
    companyName: app.companyName ?? '',
    jobTitle: app.jobTitle,
    jobUrl: app.jobUrl ?? '',
    status: app.status,
    appliedDate: app.appliedDate,
    interviewDate: app.interviewDate ? app.interviewDate.slice(0, 16) : '', // без секунд для поля ввода
    notes: app.notes ?? '',
  }
}

// «kolesa.kz/job» → «https://kolesa.kz/job» (docs/api.md советует дописать схему на фронтенде)
export function normalizeUrl(value: string): string {
  const url = value.trim()
  if (!url) return ''
  return /^[a-z][a-z\d+.-]*:/i.test(url) ? url : `https://${url}`
}

// Проверка до отправки — те же правила, что на сервере (docs/api.md).
// fromVacancy: у отклика из вакансии компания необязательна.
export function validate(values: FormValues, fromVacancy: boolean, t: TFunction): FormErrors {
  const errors: FormErrors = {}
  const company = values.companyName.trim()
  if (!company && !fromVacancy) errors.companyName = t('applicationForm.errors.companyRequired')
  else if (company.length > COMPANY_MAX) errors.companyName = t('applicationForm.errors.companyTooLong')

  const title = values.jobTitle.trim()
  if (!title) errors.jobTitle = t('applicationForm.errors.jobTitleRequired')
  else if (title.length > TITLE_MAX) errors.jobTitle = t('applicationForm.errors.jobTitleTooLong')

  const url = normalizeUrl(values.jobUrl)
  if (url.length > URL_MAX) errors.jobUrl = t('applicationForm.errors.jobUrlTooLong')
  else if (url && !isHttpUrl(url)) errors.jobUrl = t('applicationForm.errors.jobUrlInvalid')

  if (!values.appliedDate) errors.appliedDate = t('applicationForm.errors.appliedDateRequired')
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(values.appliedDate)) errors.appliedDate = t('applicationForm.errors.dateInvalid')

  if (values.interviewDate && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(values.interviewDate)) {
    errors.interviewDate = t('applicationForm.errors.dateInvalid')
  }
  if (values.notes.length > NOTES_MAX) errors.notes = t('applicationForm.errors.notesTooLong')
  return errors
}

// Ошибки полей от сервера (400): текст сервера не показываем, только своё по имени поля
export function serverFieldErrors(fields: Record<string, string>, values: FormValues, t: TFunction): FormErrors {
  const errors: FormErrors = {}
  if ('companyName' in fields) {
    errors.companyName =
      values.companyName.trim().length > COMPANY_MAX
        ? t('applicationForm.errors.companyTooLong')
        : t('applicationForm.errors.companyRequired')
  }
  if ('jobTitle' in fields) {
    errors.jobTitle =
      values.jobTitle.trim().length > TITLE_MAX
        ? t('applicationForm.errors.jobTitleTooLong')
        : t('applicationForm.errors.jobTitleRequired')
  }
  if ('jobUrl' in fields) errors.jobUrl = t('applicationForm.errors.jobUrlInvalid')
  if ('appliedDate' in fields) errors.appliedDate = t('applicationForm.errors.appliedDateRequired')
  if ('interviewDate' in fields) errors.interviewDate = t('applicationForm.errors.dateInvalid')
  if ('notes' in fields) errors.notes = t('applicationForm.errors.notesTooLong')
  return errors
}

// Тело POST / PUT. PUT — полная замена, поэтому отправляем все поля; пустые — null.
export function toBody(values: FormValues): ApplicationRequest {
  const text = (value: string) => value.trim() || null
  return {
    companyName: text(values.companyName),
    jobTitle: values.jobTitle.trim(),
    jobUrl: normalizeUrl(values.jobUrl) || null,
    status: values.status,
    appliedDate: values.appliedDate,
    interviewDate: values.interviewDate ? `${values.interviewDate}:00` : null, // формат API: YYYY-MM-DDTHH:mm:ss
    notes: text(values.notes),
  }
}
