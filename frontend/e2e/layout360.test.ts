// QA: экраны P0 на телефоне 360 px на трёх языках (BUG-010 и общий контроль).
// Нет горизонтальной прокрутки, нет «сырых» ключей переводов, подписи не обрезаны многоточием.
import { expect, test } from '@playwright/test'
import { API, LANGS, apiRegister, layoutProblems, signIn, someVacancies, visible } from './helpers.test.util.ts'

for (const lang of LANGS) {
  test(`360 px [${lang}]: S05, S06, S07, S08, S11 без обрезанных подписей`, async ({ page, request }) => {
    const [vacancy] = await someVacancies(request, 1)
    const auth = await apiRegister(request, `layout-${lang}`, 'QA')
    await request.post(`${API}/api/applications`, {
      headers: { Authorization: `Bearer ${auth.token}` },
      data: { vacancyId: vacancy.id },
    })

    const problems: Record<string, string[]> = {}
    await signIn(page, auth, '/vacancies', lang)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    problems['S05 + нижняя навигация'] = await layoutProblems(page)

    await page.goto(`/vacancies/${vacancy.id}`)
    await expect(page.locator('h1')).toBeVisible()
    problems.S06 = await layoutProblems(page)

    await page.goto('/tracker')
    await expect(visible(page.getByText(vacancy.title))).toBeVisible()
    problems['S07 трекер'] = await layoutProblems(page)

    await page.goto('/tracker/new')
    await expect(page.locator('input[type="datetime-local"]')).toBeVisible()
    problems['S08 форма'] = await layoutProblems(page)

    await page.goto('/profile')
    await expect(page.getByText('QA', { exact: true })).toBeVisible()
    problems.S11 = await layoutProblems(page)

    const found = Object.entries(problems).filter(([, list]) => list.length > 0)
    expect(Object.fromEntries(found), 'проблемы вёрстки на 360 px').toEqual({})
  })

  test(`BUG-010 [${lang}]: поле «Собеседование» в S08 на всю ширину формы`, async ({ page, request }) => {
    const auth = await apiRegister(request, `s08-${lang}`)
    await signIn(page, auth, '/tracker/new', lang)
    const interview = page.locator('input[type="datetime-local"]')
    await expect(interview).toBeVisible()
    const applied = page.locator('input[type="date"]')
    const [i, a] = [await interview.boundingBox(), await applied.boundingBox()]
    const formWidth = await page.locator('form').first().evaluate((f) => f.getBoundingClientRect().width)
    // Было: два поля в ряд по ~155 px, время не помещалось. Ожидаем поле на всю ширину формы.
    expect(i!.width, `ширина поля ${Math.round(i!.width)} px из ${Math.round(formWidth)} px`).toBeGreaterThanOrEqual(formWidth * 0.9)
    expect(a).not.toBeNull()
  })
}
