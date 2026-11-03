/**
 * Media filename helpers.
 *
 * SBS (side-by-side stereo) videos are detected from the file name: a `sbs`
 * token anywhere in the base name marks the media as stereoscopic (e.g.
 * `Trailer_SBS.mp4`, `clip-sbs-1080.mkv`). The native media optimizer appends
 * an explicit `__sbs` marker to its outputs (`Clip_sbs__sbs__sdr1080.mp4`) so
 * the tag is unambiguous and survives transcoding.
 */

const SBS_TOKEN = /(?:^|[^a-z0-9])sbs(?:[^a-z0-9]|$)/i;

/** Known optimizer output suffixes (format), applied after any `__sbs` marker. */
const OPTIMIZATION_SUFFIXES = [
  "__sbs__sdr1080",
  "__sbs__aac256",
  "__sdr1080",
  "__aac256",
];

function decode(url: string): string {
  try {
    return decodeURIComponent(url);
  } catch (e) {
    return url;
  }
}

/** Last path segment of a (possibly scheme-)URL, with query/hash removed. */
export function mediaBaseName(url: string): string {
  if (!url) return "";
  let name = decode(url);
  const q = name.search(/[?#]/);
  if (q >= 0) name = name.substring(0, q);
  const slash = Math.max(name.lastIndexOf("/"), name.lastIndexOf("\\"));
  if (slash >= 0) name = name.substring(slash + 1);
  return name;
}

/** Removes a known optimizer suffix and the file extension from a base name. */
export function stripOptimizationSuffix(baseName: string): string {
  let n = baseName;
  const dot = n.lastIndexOf(".");
  if (dot > 0) n = n.substring(0, dot);
  for (const suffix of OPTIMIZATION_SUFFIXES) {
    if (n.toLowerCase().endsWith(suffix)) {
      n = n.substring(0, n.length - suffix.length);
      break;
    }
  }
  return n;
}

/**
 * True when the media referenced by `url` is a side-by-side stereo source.
 * Tolerant of the native `__sbs` marker and of the `__sdr1080` suffix so it
 * works for both raw and optimized files.
 */
export function isSbsMedia(url: string): boolean {
  const base = mediaBaseName(url);
  if (!base) return false;
  // Token-match on the full base name (covers `Clip_sbs.mp4`,
  // `Clip_sbs__sbs__sdr1080.mp4`, and the raw `__sbs` marker) and on the
  // suffix-stripped stem for safety.
  return SBS_TOKEN.test(base) || SBS_TOKEN.test(stripOptimizationSuffix(base));
}
