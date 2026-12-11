-- Up Migration
SET LOCAL lock_timeout = '5s';

SELECT $a1$'$a1$;
-- squawk-ignore ban-drop-column
ALTER TABLE players DROP COLUMN nickname;
SELECT 'x';

-- Down Migration
SET LOCAL lock_timeout = '5s';
