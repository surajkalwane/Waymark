import net from 'node:net';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata',
  'instance-data',
]);

function ipv4WordsToString(hi: number, lo: number): string {
  return `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
}

/**
 * Expands any valid IPv6 address (including compressed `::`, padded hex, and
 * embedded IPv4 tail like `::ffff:127.0.0.1` or `0:0:0:0:0:ffff:127.0.0.1`)
 * into eight 16-bit integer words. Returns null if malformed.
 */
function expandIpv6ToWords(rawIp: string): number[] | null {
  const withoutZone = rawIp.split('%')[0];
  if (!withoutZone || !net.isIPv6(withoutZone)) return null;

  let working = withoutZone.toLowerCase();

  // Convert trailing dotted IPv4 segment (e.g. ::ffff:127.0.0.1) to two hex groups
  const lastColon = working.lastIndexOf(':');
  if (lastColon !== -1 && working.slice(lastColon + 1).includes('.')) {
    const ipv4Part = working.slice(lastColon + 1);
    if (!net.isIPv4(ipv4Part)) return null;
    const octets = ipv4Part.split('.').map(Number);
    const hi = ((octets[0] << 8) | octets[1]).toString(16);
    const lo = ((octets[2] << 8) | octets[3]).toString(16);
    working = `${working.slice(0, lastColon + 1)}${hi}:${lo}`;
  }

  const doubleColonParts = working.split('::');
  if (doubleColonParts.length > 2) return null;

  let groups: string[];
  if (doubleColonParts.length === 2) {
    const left = doubleColonParts[0] ? doubleColonParts[0].split(':') : [];
    const right = doubleColonParts[1] ? doubleColonParts[1].split(':') : [];
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    groups = [...left, ...Array(missing).fill('0'), ...right];
  } else {
    groups = working.split(':');
  }

  if (groups.length !== 8) return null;
  const words = groups.map((g) => (/^[0-9a-f]{1,4}$/.test(g) ? parseInt(g, 16) : NaN));
  if (words.some((w) => Number.isNaN(w) || w < 0 || w > 0xffff)) return null;
  return words;
}

/**
 * Checks whether an IPv4 or IPv6 address belongs to a private, loopback,
 * link-local, multicast, or reserved address range.
 */
export function isBlockedIp(rawIp: string): boolean {
  const cleaned = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, '');
  const zoneIdx = cleaned.indexOf('%');
  const ip = zoneIdx === -1 ? cleaned : cleaned.slice(0, zoneIdx);

  if (net.isIPv4(ip)) {
    const octets = ip.split('.').map((part) => Number(part));
    if (octets.length !== 4 || octets.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b, c] = octets;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8 private
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
    if (a === 127) return true; // Loopback 127.0.0.0/8
    if (a === 169 && b === 254) return true; // Link-local / cloud metadata 169.254.0.0/16
    if (a === 172 && b >= 16 && b <= 31) return true; // Private 172.16.0.0/12
    if (a === 192 && b === 0 && c === 0) return true; // IETF protocol assignments
    if (a === 192 && b === 0 && c === 2) return true; // TEST-NET-1
    if (a === 192 && b === 168) return true; // Private 192.168.0.0/16
    if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
    if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
    if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  const words = expandIpv6ToWords(ip);
  if (words) {
    const isAllZeroPrefix = words.slice(0, 5).every((w) => w === 0);

    // Unspecified (::) and loopback (::1) in any representation
    if (isAllZeroPrefix && words[5] === 0 && words[6] === 0 && (words[7] === 0 || words[7] === 1)) {
      return true;
    }

    // Deprecated IPv4-compatible IPv6 (::/96)
    if (isAllZeroPrefix && words[5] === 0) {
      return isBlockedIp(ipv4WordsToString(words[6], words[7]));
    }

    // IPv4-mapped IPv6 (::ffff:0:0/96) in compressed or expanded form
    if (isAllZeroPrefix && words[5] === 0xffff) {
      return isBlockedIp(ipv4WordsToString(words[6], words[7]));
    }

    // NAT64 local-use (64:ff9b:1::/48) and well-known (64:ff9b::/96)
    if (words[0] === 0x0064 && words[1] === 0xff9b) {
      if (words[2] === 1) return true;
      if (words[2] === 0 && words[3] === 0 && words[4] === 0 && words[5] === 0) {
        return isBlockedIp(ipv4WordsToString(words[6], words[7]));
      }
    }

    // 6to4 (2002::/16) carrying embedded IPv4 in words 1..2
    if (words[0] === 0x2002) {
      return isBlockedIp(ipv4WordsToString(words[1], words[2]));
    }

    if ((words[0] & 0xfe00) === 0xfc00) return true; // Unique local fc00::/7
    if ((words[0] & 0xffc0) === 0xfe80) return true; // Link-local fe80::/10
    if ((words[0] & 0xffc0) === 0xfec0) return true; // Deprecated site-local fec0::/10
    if ((words[0] & 0xff00) === 0xff00) return true; // Multicast ff00::/8
    if (words[0] === 0x2001 && words[1] === 0x0db8) return true; // Documentation 2001:db8::/32
    if (words[0] === 0x2001 && words[1] === 0x0002 && words[2] === 0) return true; // Benchmarking
    if (words[0] === 0x0100 && words[1] === 0 && words[2] === 0 && words[3] === 0) return true; // Discard 100::/64
    return false;
  }

  // Reject unparseable addresses defensively
  return true;
}

export function isBlockedHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '');
  if (!host) return true;
  if (BLOCKED_HOSTNAMES.has(host)) return true;
  if (host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.localhost')) {
    return true;
  }
  const stripped = host.replace(/^\[|\]$/g, '').split('%')[0];
  if (net.isIP(stripped) !== 0) {
    return isBlockedIp(host);
  }
  return false;
}
