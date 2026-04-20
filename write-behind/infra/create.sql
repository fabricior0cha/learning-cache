CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE
);

INSERT INTO users (name, email)
SELECT
    'Usuário ' || n,
    'usuario' || n || '@exemplo.com'
FROM generate_series(1, 500) AS n;