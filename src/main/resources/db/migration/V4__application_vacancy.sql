-- Отклик можно создать из вакансии (S06 «Добавить в трекер»).
-- ON DELETE SET NULL: устаревшие вакансии удаляются при импорте, а отклик должен остаться
-- (компания, должность и ссылка скопированы в него при создании).
ALTER TABLE job_application
    ADD COLUMN vacancy_id BIGINT,
    ADD CONSTRAINT fk_job_application_vacancy FOREIGN KEY (vacancy_id) REFERENCES vacancy (id) ON DELETE SET NULL,
    -- Одну и ту же вакансию нельзя добавить в свой трекер дважды (NULL-ы не мешают друг другу).
    ADD CONSTRAINT uk_job_application_user_vacancy UNIQUE (user_id, vacancy_id);

-- Чтобы влезли значения, скопированные из вакансии (там title до 500, url до 1000 символов).
ALTER TABLE job_application
    ALTER COLUMN job_title TYPE VARCHAR(500),
    ALTER COLUMN job_url TYPE VARCHAR(1000);
