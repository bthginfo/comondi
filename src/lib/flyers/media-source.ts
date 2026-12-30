// Address of a private clip or music file of the studio: /api/admin/flyers/media/<uuid>.<ext> (see media.ts).
export const FLYER_MEDIA_SOURCE =
  /^\/api\/admin\/flyers\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:mp4|webm|mov|mp3|m4a|aac|wav|ogg)$/;
