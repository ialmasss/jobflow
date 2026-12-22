-- Профиль пользователя (экран S11). Все новые поля необязательные, кроме языка.
ALTER TABLE users
    ADD COLUMN direction    VARCHAR(32),
    ADD COLUMN level        VARCHAR(32),
    ADD COLUMN city         VARCHAR(100),
    ADD COLUMN github_url   VARCHAR(255),
    ADD COLUMN linkedin_url VARCHAR(255),
    ADD COLUMN language     VARCHAR(2) NOT NULL DEFAULT 'ru';

-- Навыки — отдельная таблица: у одного пользователя их много.
-- position хранит порядок, в котором пользователь их указал.
CREATE TABLE user_skill (
    user_id  BIGINT      NOT NULL,
    position INTEGER     NOT NULL,
    skill    VARCHAR(50) NOT NULL,
    CONSTRAINT pk_user_skill PRIMARY KEY (user_id, position),
    CONSTRAINT fk_user_skill_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
