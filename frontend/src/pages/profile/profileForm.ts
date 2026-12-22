import type { TFunction } from 'i18next'
import type { Direction, Level, Profile, ProfileRequest } from '../../api/me'

// Значения формы S11 «Редактировать профиль». В тело PUT их превращает toBody().
export type ProfileValues = {
  username: string
  direction: Direction | null
  level: Level | null
  city: string
  skills: string[]
  githubUrl: string
  linkedinUrl: string
}

export type ProfileField = keyof ProfileValues
export type ProfileErrors = Partial<Record<ProfileField, string>>

export const PROFILE_FIELD_ORDER: ProfileField[] = ['username', 'direction', 'level', 'city', 'skills', 'githubUrl', 'linkedinUrl']
export const SKILLS_MAX = 30
export const SKILL_LENGTH_MAX = 50

// Правила ссылок — как на сервере (docs/api.md): только github.com и linkedin.com (в т.ч. kz.linkedin.com)
const GITHUB_RE = /^https:\/\/(www\.)?github\.com\/\S+$/i
const LINKEDIN_RE = /^https:\/\/([a-z]{2,3}\.|www\.)?linkedin\.com\/\S+$/i

export function valuesFrom(profile: Profile): ProfileValues {
  return {
    username: profile.username,
    direction: profile.direction,
    level: profile.level,
    city: profile.city ?? '',
    skills: profile.skills,
    githubUrl: profile.githubUrl ?? '',
    linkedinUrl: profile.linkedinUrl ?? '',
  }
}

// «github.com/almas» → «https://github.com/almas» (docs/api.md советует дописать https://)
export function normalizeUrl(value: string): string {
  const url = value.trim()
  if (!url) return ''
  return /^[a-z][a-z\d+.-]*:/i.test(url) ? url : `https://${url}`
}

// Новый навык: без пробелов по краям, не пустой, без повтора (без учёта регистра) — как сервер
export function addSkill(skills: string[], raw: string): string[] {
  const skill = raw.trim()
  if (!skill || skills.some((s) => s.toLowerCase() === skill.toLowerCase())) return skills
  return [...skills, skill]
}

export function validate(values: ProfileValues, t: TFunction): ProfileErrors {
  const errors: ProfileErrors = {}
  const name = values.username.trim()
  if (!name) errors.username = t('profile.errors.nameRequired')
  else if (name.length > 100) errors.username = t('profile.errors.nameTooLong')
  if (values.city.trim().length > 100) errors.city = t('profile.errors.cityTooLong')
  if (values.skills.length > SKILLS_MAX) errors.skills = t('profile.errors.skillsTooMany')
  else if (values.skills.some((s) => s.length > SKILL_LENGTH_MAX)) errors.skills = t('profile.errors.skillTooLong')
  const github = normalizeUrl(values.githubUrl)
  if (github && !GITHUB_RE.test(github)) errors.githubUrl = t('profile.errors.githubInvalid')
  const linkedin = normalizeUrl(values.linkedinUrl)
  if (linkedin && !LINKEDIN_RE.test(linkedin)) errors.linkedinUrl = t('profile.errors.linkedinInvalid')
  return errors
}

// 400 с ошибками полей: текст сервера не показываем, только своё по имени поля.
// Ошибка в навыке приходит с номером: «skills[0]».
export function serverErrors(fields: Record<string, string>, t: TFunction): ProfileErrors {
  const errors: ProfileErrors = {}
  if ('username' in fields) errors.username = t('profile.errors.nameRequired')
  if ('city' in fields) errors.city = t('profile.errors.cityTooLong')
  if (Object.keys(fields).some((key) => key === 'skills' || key.startsWith('skills['))) {
    errors.skills = t('profile.errors.skillsInvalid')
  }
  if ('githubUrl' in fields) errors.githubUrl = t('profile.errors.githubInvalid')
  if ('linkedinUrl' in fields) errors.linkedinUrl = t('profile.errors.linkedinInvalid')
  return errors
}

// PUT — полная замена: отправляем все поля, пустые — null (у навыков — []). language не шлём.
export function toBody(values: ProfileValues): ProfileRequest {
  const text = (value: string) => value.trim() || null
  return {
    username: values.username.trim(),
    direction: values.direction,
    level: values.level,
    city: text(values.city),
    skills: values.skills,
    githubUrl: normalizeUrl(values.githubUrl) || null,
    linkedinUrl: normalizeUrl(values.linkedinUrl) || null,
  }
}
