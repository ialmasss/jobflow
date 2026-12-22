// Все адреса страниц в одном месте. В компонентах пишем paths.vacancies,
// а не строку '/vacancies' — так адрес легко поменять, и опечатки ловит TypeScript.
export const paths = {
  // P0
  home: '/', // S01
  register: '/register', // S02
  login: '/login', // S03
  vacancies: '/vacancies', // S05
  vacancy: (id: number | string) => `/vacancies/${id}`, // S06
  tracker: '/tracker', // S07 🔒
  applicationNew: '/tracker/new', // S08 🔒 создание
  applicationEdit: (id: number | string) => `/tracker/${id}/edit`, // S08 🔒 редактирование
  resume: '/resume', // S09 🔒
  resumeResult: '/resume/result', // S10 🔒
  profile: '/profile', // S11 🔒
  profileEdit: '/profile/edit', // S11 🔒 редактирование
  // P1 / P2 — пока заглушки, чтобы ссылки из шапки и нижней навигации не вели на 404
  internships: '/internships', // S13
  events: '/events', // S15
  universities: '/universities', // S17
  freelance: '/freelance', // S19
  favorites: '/favorites', // S12 🔒 (P1)
  settings: '/settings', // S22 🔒 (P1)
  // Служебная страница с компонентами, только в режиме разработки (npm run dev)
  devUi: '/dev/ui',
} as const
