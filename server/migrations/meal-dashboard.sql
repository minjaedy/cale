CREATE TABLE IF NOT EXISTS meal_photos(uid TEXT NOT NULL,meal_id TEXT NOT NULL,date TEXT NOT NULL,photo TEXT NOT NULL,bytes INTEGER NOT NULL,created_at INTEGER NOT NULL,PRIMARY KEY(uid,meal_id));
CREATE INDEX IF NOT EXISTS meal_photos_date ON meal_photos(date);
CREATE INDEX IF NOT EXISTS meal_photos_owner_date ON meal_photos(uid,date);
CREATE TABLE IF NOT EXISTS meal_reminder_times(uid TEXT PRIMARY KEY,times TEXT NOT NULL);
-- Replace only derived notification schedules. Original user records are untouched.
DELETE FROM routine_events WHERE uid NOT IN (SELECT uid FROM meal_reminder_times);
INSERT OR IGNORE INTO routine_events(uid,id,day,minute,title)
SELECT s.uid,'meal-'||m.key||'-'||d.value,d.value,m.minute,m.title
FROM routine_settings s
CROSS JOIN (SELECT 'breakfast' AS key,480 AS minute,'아침 식단을 기록해 주세요' AS title UNION ALL SELECT 'lunch',780,'점심 식단을 기록해 주세요' UNION ALL SELECT 'dinner',1140,'저녁 식단을 기록해 주세요') m
CROSS JOIN json_each('[0,1,2,3,4,5,6]') d
WHERE s.uid NOT IN (SELECT uid FROM meal_reminder_times);
INSERT OR IGNORE INTO meal_reminder_times(uid,times) SELECT uid,'{"breakfast":"08:00","lunch":"13:00","dinner":"19:00"}' FROM routine_settings;

CREATE INDEX IF NOT EXISTS meal_photos_expiry ON meal_photos(created_at);
