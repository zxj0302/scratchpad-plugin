/**
 * Merge two conflicting versions of a note without dropping either side's edits.
 * Preserves identical leading and trailing lines and wraps only the differing hunk
 * in familiar conflict markers.
 */
export function mergeConflictingTexts(
  localText,
  remoteText,
  labels = { local: 'Local', remote: 'Remote' },
) {
  const local = String(localText ?? '');
  const remote = String(remoteText ?? '');

  if (local === remote) {
    return local;
  }
  if (!local.trim()) {
    return remote;
  }
  if (!remote.trim()) {
    return local;
  }

  const localLines = local.split(/\r?\n/);
  const remoteLines = remote.split(/\r?\n/);

  let prefixLen = 0;
  while (
    prefixLen < localLines.length &&
    prefixLen < remoteLines.length &&
    localLines[prefixLen] === remoteLines[prefixLen]
  ) {
    prefixLen += 1;
  }

  let suffixLen = 0;
  while (
    suffixLen < localLines.length - prefixLen &&
    suffixLen < remoteLines.length - prefixLen &&
    localLines[localLines.length - 1 - suffixLen] ===
      remoteLines[remoteLines.length - 1 - suffixLen]
  ) {
    suffixLen += 1;
  }

  const prefix = localLines.slice(0, prefixLen);
  const localMid = localLines.slice(prefixLen, localLines.length - suffixLen);
  const remoteMid = remoteLines.slice(prefixLen, remoteLines.length - suffixLen);
  const suffix = suffixLen > 0 ? localLines.slice(localLines.length - suffixLen) : [];

  return [
    ...prefix,
    `<<<<<<< ${labels.local}`,
    ...localMid,
    '=======',
    ...remoteMid,
    `>>>>>>> ${labels.remote}`,
    ...suffix,
  ].join('\n');
}
