-- Email теперь хранится без пробелов и в нижнем регистре (BUG-006).
-- Приводим к этому виду уже сохранённых пользователей.
-- Если после приведения два аккаунта совпали бы (Almas@x.com и almas@x.com), такие записи
-- не трогаем: иначе миграция упала бы на ограничении уникальности. Войти по-прежнему можно
-- в аккаунт, email которого уже был в нижнем регистре.
UPDATE users u
SET email = lower(trim(u.email))
WHERE u.email <> lower(trim(u.email))
  AND NOT EXISTS (
      SELECT 1 FROM users other
      WHERE other.id <> u.id
        AND lower(trim(other.email)) = lower(trim(u.email))
  );
