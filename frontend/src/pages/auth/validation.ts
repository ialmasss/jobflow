// Проверки форм входа и регистрации на фронтенде — те же правила, что на сервере (docs/api.md),
// чтобы пользователь сразу видел ошибку и не ждал ответа.
// Ключи — из переводов auth.errors.*

export type AuthErrorKey =
  | 'emailRequired'
  | 'emailInvalid'
  | 'emailTooLong'
  | 'emailTaken'
  | 'passwordRequired'
  | 'passwordTooShort'
  | 'passwordTooLong'
  | 'passwordInvalid'
  | 'nameRequired'
  | 'nameTooLong'
  | 'nameInvalid'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function checkEmail(email: string): AuthErrorKey | null {
  const value = email.trim()
  if (!value) return 'emailRequired'
  if (value.length > 255) return 'emailTooLong'
  if (!EMAIL_RE.test(value)) return 'emailInvalid'
  return null
}

// Пароль: от 8 символов и не больше 72 БАЙТ (так работает шифрование BCrypt на сервере).
// Русская или казахская буква — 2 байта, поэтому кириллицей влезает только 36 букв (BUG-004).
export function checkNewPassword(password: string): AuthErrorKey | null {
  if (!password) return 'passwordRequired'
  if (password.length < 8) return 'passwordTooShort'
  if (new TextEncoder().encode(password).length > 72) return 'passwordTooLong'
  return null
}

export function checkName(name: string): AuthErrorKey | null {
  const value = name.trim()
  if (!value) return 'nameRequired'
  if (value.length > 100) return 'nameTooLong'
  return null
}
