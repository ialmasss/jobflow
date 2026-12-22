// QA: S11 Профиль (задача F7) и вкладка «Профиль» для гостя на телефоне (D7).
import { expect, test, type Page } from '@playwright/test'
import { LANGS, apiGet, apiPut, apiRegister, fillLoginForm, layoutProblems, signIn, tokenInBrowser, tr, visible } from './helpers.test.util.ts'

type Me = {
  email: string
  username: string
  direction: string | null
  skills: string[]
  level: string | null
  city: string | null
  githubUrl: string | null
  linkedinUrl: string | null
  language: string
}

async function openEdit(page: Page) {
  await page.getByRole('link', { name: tr('ru', 'profile.edit'), exact: true }).click()
  await page.waitForURL((url) => url.pathname === '/profile/edit')
  await expect(page.getByText(tr('ru', 'profile.editTitle'))).toBeVisible()
}

async function save(page: Page) {
  await page.getByRole('button', { name: tr('ru', 'profile.save'), exact: true }).click()
}

// ---------------------------------------------------------------- просмотр
test('Новый пользователь: имя, email, подсказка «Заполните профиль», ссылки «Не указана»', async ({ page, request }) => {
  const auth = await apiRegister(request, 'profile-new', 'Арман')
  await signIn(page, auth, '/profile')

  await expect(page.getByText('Арман', { exact: true })).toBeVisible()
  await expect(page.getByText(auth.email)).toBeVisible()
  await expect(page.getByText(tr('ru', 'profile.fillTitle'))).toBeVisible()
  await expect(page.getByText(tr('ru', 'profile.noSkills'))).toBeVisible()
  await expect(page.getByText(tr('ru', 'profile.notSet'))).toHaveCount(2) // GitHub и LinkedIn
  expect(await layoutProblems(page)).toEqual([])
})

// ---------------------------------------------------------------- редактирование
test('Редактирование: все поля сохраняются, навыки без повторов, ссылки с https://', async ({ page, request }) => {
  const auth = await apiRegister(request, 'profile-edit', 'Old')
  await signIn(page, auth, '/profile')
  await openEdit(page)
  expect(await layoutProblems(page)).toEqual([])

  await page.getByLabel(`${tr('ru', 'profile.name')} *`).fill('  Алмас  ')
  await page.getByRole('button', { name: new RegExp(tr('ru', 'profile.direction')) }).click()
  await page.getByRole('option', { name: 'Backend', exact: true }).click()
  await page.getByRole('radio', { name: tr('ru', 'profile.levels.STUDENT') }).click()
  await page.getByLabel(tr('ru', 'profile.city')).fill('Алматы')

  const skills = page.getByLabel(tr('ru', 'profile.skills'))
  await skills.fill('Java')
  await skills.press('Enter')
  await skills.fill('Spring')
  await skills.press(',')
  await skills.fill('java') // повтор без учёта регистра — не добавится
  await skills.press('Enter')
  await expect(page.getByRole('button', { name: tr('ru', 'profile.removeSkill', { skill: 'Java' }) })).toBeVisible()
  await expect(page.getByRole('button', { name: /Убрать навык/ })).toHaveCount(2)

  await page.getByLabel('GitHub').fill('github.com/almas') // без https:// — фронтенд допишет
  await page.getByLabel('LinkedIn').fill('kz.linkedin.com/in/almas')
  await save(page)

  await page.waitForURL((url) => url.pathname === '/profile')
  await expect(visible(page.getByText(tr('ru', 'profile.saved')))).toBeVisible()
  await expect(page.getByText('Алмас', { exact: true })).toBeVisible()
  await expect(page.getByText('Backend', { exact: true })).toBeVisible()
  await expect(page.getByText(tr('ru', 'profile.levels.STUDENT'), { exact: true })).toBeVisible()
  await expect(page.getByText(tr('ru', 'profile.fillTitle'))).toHaveCount(0)

  const me = await apiGet<Me>(request, '/api/me', auth.token)
  expect(me).toMatchObject({
    username: 'Алмас',
    direction: 'BACKEND',
    level: 'STUDENT',
    city: 'Алматы',
    skills: ['Java', 'Spring'],
    githubUrl: 'https://github.com/almas',
    linkedinUrl: 'https://kz.linkedin.com/in/almas',
    language: 'ru',
  })

  // Ссылки на профиле открываются в новой вкладке, только https
  const github = page.locator('a[href="https://github.com/almas"]').first()
  await expect(github).toHaveAttribute('target', '_blank')
  await expect(github).toHaveAttribute('rel', /noopener/)

  // После перезагрузки всё на месте
  await page.reload()
  await expect(page.getByText('Алмас', { exact: true })).toBeVisible()
  await expect(page.getByText('Алматы')).toBeVisible()
})

test('Полная замена: очищенный город и убранный навык исчезают, язык не меняется', async ({ page, request }) => {
  const auth = await apiRegister(request, 'profile-clear', 'A')
  await apiPut(request, '/api/me', auth.token, { username: 'A', city: 'Астана', skills: ['Go', 'SQL'], language: 'kk' })
  await signIn(page, auth, '/profile/edit', 'kk')

  await page.getByLabel(tr('kk', 'profile.city')).fill('')
  await page.getByRole('button', { name: tr('kk', 'profile.removeSkill', { skill: 'Go' }) }).click()
  await page.getByRole('button', { name: tr('kk', 'profile.save'), exact: true }).click()
  await page.waitForURL((url) => url.pathname === '/profile')

  const me = await apiGet<Me>(request, '/api/me', auth.token)
  expect(me).toMatchObject({ city: null, skills: ['SQL'], language: 'kk' })
})

test('Ошибки формы: пустое имя, опасная и чужая ссылка — запрос не отправляется', async ({ page, request }) => {
  const auth = await apiRegister(request, 'profile-errors', 'A')
  await signIn(page, auth, '/profile/edit')
  let puts = 0
  page.on('request', (r) => {
    if (r.method() === 'PUT' && r.url().endsWith('/api/me')) puts++
  })

  await page.getByLabel(`${tr('ru', 'profile.name')} *`).fill('   ')
  await page.getByLabel('GitHub').fill('javascript:alert(1)')
  await page.getByLabel('LinkedIn').fill('https://linkedin.com.evil.com/in/a')
  await save(page)

  await expect(page.getByText(tr('ru', 'profile.errors.nameRequired'))).toBeVisible()
  await expect(page.getByText(tr('ru', 'profile.errors.githubInvalid'))).toBeVisible()
  await expect(page.getByText(tr('ru', 'profile.errors.linkedinInvalid'))).toBeVisible()
  await expect(page.getByLabel(`${tr('ru', 'profile.name')} *`)).toBeFocused() // фокус на первом поле с ошибкой
  expect(puts).toBe(0)
  expect(page.url()).toContain('/profile/edit')
})

test('Ошибку ссылки, которую пропустил фронтенд, показывает ответ сервера', async ({ page, request }) => {
  // Регистр букв: фронтенд проверяет без учёта регистра, сервер — строго
  const auth = await apiRegister(request, 'profile-server-error', 'A')
  await signIn(page, auth, '/profile/edit')
  await page.getByLabel('GitHub').fill('https://GITHUB.com/almas')
  await save(page)
  await expect(page.getByText(tr('ru', 'profile.errors.githubInvalid'))).toBeVisible()
  expect(page.url()).toContain('/profile/edit')
})

test('Закрыть форму с изменениями → «Изменения не сохранятся» → «Выйти» → данные прежние', async ({ page, request }) => {
  const auth = await apiRegister(request, 'profile-leave', 'Before')
  await signIn(page, auth, '/profile')
  await openEdit(page)
  await page.getByLabel(`${tr('ru', 'profile.name')} *`).fill('After')
  await page.getByRole('button', { name: tr('ru', 'common.close') }).first().click()
  await expect(page.getByText(tr('ru', 'profile.leaveText'))).toBeVisible()
  await page.getByRole('button', { name: tr('ru', 'applicationForm.leave'), exact: true }).click()
  await page.waitForURL((url) => url.pathname === '/profile')
  await expect(page.getByText('Before', { exact: true })).toBeVisible()
  expect((await apiGet<Me>(request, '/api/me', auth.token)).username).toBe('Before')
})

test('«Выйти» из профиля → токен удалён, вкладка «Профиль» показывает гостя', async ({ page, request }) => {
  const auth = await apiRegister(request, 'profile-logout', 'A')
  await signIn(page, auth, '/profile')
  await page.getByRole('button', { name: tr('ru', 'profile.logout') }).click()
  await page.waitForURL((url) => url.pathname === '/')
  await expect.poll(() => tokenInBrowser(page), { message: 'токен удалён после выхода' }).toBeNull()
  await page.goto('/profile')
  await expect(page.getByText(tr('ru', 'profile.guest.title'))).toBeVisible()
})

// ---------------------------------------------------------------- гость на телефоне (D7)
for (const lang of LANGS) {
  test(`D7 [${lang}]: гость на вкладке «Профиль» — «Вы не вошли», вход/регистрация и KZ/RU/EN`, async ({ page }) => {
    await page.goto(`/profile?lang=${lang}`)
    expect(page.url()).toContain('/profile') // без перехода на вход
    await expect(page.getByText(tr(lang, 'profile.guest.title'))).toBeVisible()
    await expect(visible(page.getByRole('link', { name: tr(lang, 'profile.guest.login') }))).toBeVisible()
    await expect(visible(page.getByRole('link', { name: tr(lang, 'profile.guest.register') }))).toBeVisible()
    expect(await layoutProblems(page)).toEqual([])

    // Переключаем на другой язык — интерфейс меняется и запоминается
    const other = lang === 'kk' ? 'en' : 'kk'
    await page.getByRole('button', { name: tr(lang, `language.${other}`) }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', other)
    await expect(page.getByText(tr(other, 'profile.guest.title'))).toBeVisible()
    await page.goto('/vacancies')
    await expect(page.locator('html')).toHaveAttribute('lang', other)
  })
}

test('D7: гость → «Войти» с вкладки «Профиль» → после входа снова «Профиль»', async ({ page, request }) => {
  const auth = await apiRegister(request, 'guest-login', 'Aru')
  await page.goto('/profile?lang=ru')
  await visible(page.getByRole('link', { name: tr('ru', 'profile.guest.login') })).click()
  await page.waitForURL(/\/login/)
  await fillLoginForm(page, 'ru', auth.email)
  await page.waitForURL((url) => url.pathname === '/profile')
  await expect(page.getByText('Aru', { exact: true })).toBeVisible()
})

test.describe('Компьютер @desktop', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('гость /profile → вход → /profile', async ({ page, request }) => {
    const auth = await apiRegister(request, 'profile-desktop', 'Desk')
    await page.goto('/?lang=ru')
    await page.goto('/profile')
    await page.waitForURL(/\/login\?/)
    expect(new URL(page.url()).searchParams.get('next')).toBe('/profile')
    await fillLoginForm(page, 'ru', auth.email)
    await page.waitForURL((url) => url.pathname === '/profile')
    await expect(page.getByText('Desk', { exact: true }).first()).toBeVisible()
  })
})
