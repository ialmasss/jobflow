import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { HomePage } from './pages/home/HomePage'
import { RegisterPage } from './pages/auth/RegisterPage'
import { LoginPage } from './pages/auth/LoginPage'
import { RequireAuth } from './auth/RequireAuth'
import { VacanciesPage } from './pages/vacancies/VacanciesPage'
import { VacancyPage } from './pages/vacancy/VacancyPage'
import { TrackerPage } from './pages/tracker/TrackerPage'
import { ApplicationFormPage } from './pages/tracker/ApplicationFormPage'
import { ResumeBuilderPage } from './pages/ResumeBuilderPage'
import { ResumeResultPage } from './pages/ResumeResultPage'
import { ProfileRoute } from './pages/profile/ProfileRoute'
import { ProfileEditPage } from './pages/profile/ProfileEditPage'
import { FavoritesPage } from './pages/FavoritesPage'
import { SettingsPage } from './pages/SettingsPage'
import { EventsPage } from './pages/EventsPage'
import { InternshipsPage } from './pages/InternshipsPage'
import { UniversitiesPage } from './pages/UniversitiesPage'
import { FreelancePage } from './pages/FreelancePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { paths } from './paths'

// /dev/ui есть только в режиме разработки: в сборку для пользователей (npm run build) она не попадает.
const DevUiPage = import.meta.env.DEV ? lazy(() => import('./pages/DevUiPage')) : null

// Роутинг экранов (docs/product/screens.md). Адреса — в paths.ts;
// для страниц с параметром react-router требует шаблон с ":id".
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path={paths.home} element={<HomePage />} />
          <Route path={paths.register} element={<RegisterPage />} />
          <Route path={paths.login} element={<LoginPage />} />
          <Route path={paths.vacancies} element={<VacanciesPage />} />
          <Route path="/vacancies/:id" element={<VacancyPage />} />

          {/* 🔒 Нужен вход: гостя RequireAuth отправит на S03, после входа вернёт сюда */}
          {/* Форма S08 вложена в трекер S07: на компьютере она открывается окном поверх канбана */}
          <Route path={paths.tracker} element={<RequireAuth><TrackerPage /></RequireAuth>}>
            <Route path="new" element={<ApplicationFormPage />} />
            <Route path=":id/edit" element={<ApplicationFormPage />} />
          </Route>
          <Route path={paths.resume} element={<RequireAuth><ResumeBuilderPage /></RequireAuth>} />
          <Route path={paths.resumeResult} element={<RequireAuth><ResumeResultPage /></RequireAuth>} />
          {/* Редактирование профиля вложено в S11 так же, как форма S08 в трекер.
              Гость на телефоне видит S11 «Вы не вошли» + выбор языка (D7), см. ProfileRoute */}
          <Route path={paths.profile} element={<ProfileRoute />}>
            <Route path="edit" element={<ProfileEditPage />} />
          </Route>
          <Route path={paths.favorites} element={<RequireAuth><FavoritesPage /></RequireAuth>} />
          <Route path={paths.settings} element={<RequireAuth><SettingsPage /></RequireAuth>} />

          {/* P1 / P2 — заглушки */}
          <Route path={paths.internships} element={<InternshipsPage />} />
          <Route path={paths.events} element={<EventsPage />} />
          <Route path={paths.universities} element={<UniversitiesPage />} />
          <Route path={paths.freelance} element={<FreelancePage />} />

          {DevUiPage && (
            <Route
              path={paths.devUi}
              element={
                <Suspense>
                  <DevUiPage />
                </Suspense>
              }
            />
          )}

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
