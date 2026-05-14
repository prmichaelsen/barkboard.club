-- Migration 0013: fix photo_url from broken r2.dev URL to Worker-served URL
-- pub-bark-photos.r2.dev was never accessible (CnamesOnly bucket policy + wrong publicId).
-- Worker now serves photos at https://barkboard.club/photos/<key>. Update any stored URLs.

UPDATE dogs
SET photo_url = REPLACE(photo_url, 'https://pub-bark-photos.r2.dev/', 'https://barkboard.club/photos/')
WHERE photo_url LIKE 'https://pub-bark-photos.r2.dev/%';

UPDATE posts
SET photo_url = REPLACE(photo_url, 'https://pub-bark-photos.r2.dev/', 'https://barkboard.club/photos/')
WHERE photo_url LIKE 'https://pub-bark-photos.r2.dev/%';

UPDATE reports
SET photo_url = REPLACE(photo_url, 'https://pub-bark-photos.r2.dev/', 'https://barkboard.club/photos/')
WHERE photo_url LIKE 'https://pub-bark-photos.r2.dev/%';
