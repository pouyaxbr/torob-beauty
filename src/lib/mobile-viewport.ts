// Safari preserves pinch zoom while respecting its focus-zoom viewport limit.
// https://webkit.org/blog/7367/new-interaction-behaviors-in-ios-10/
// https://bugs.webkit.org/show_bug.cgi?id=162471
export function mobileInputPolicy(userAgent: string) {
  const ios = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && /Mobile\//.test(userAgent));
  const version = Number(userAgent.match(/Version\/(\d+)/)?.[1] || 0);
  const safari = ios && /Safari\//.test(userAgent) && version >= 10 && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent);
  // Other iOS WebViews can enforce scale limits, so keep their inputs zoom-safe.
  return { safariFocusLimit: safari, fieldSize: ios && !safari ? 16 : 14 };
}
