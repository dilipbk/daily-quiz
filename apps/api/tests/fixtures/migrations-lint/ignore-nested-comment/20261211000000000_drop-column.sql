-- Up Migration
SET LOCAL lock_timeout = '5s';

/* outer /* inner */ ' */
-- squawk-ignore ban-drop-column
ALTER TABLE players DROP COLUMN nickname;
SELECT 'x';

-- Down Migration
SET LOCAL lock_timeout = '5s';
