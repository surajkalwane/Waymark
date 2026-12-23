import test from 'node:test';
import assert from 'node:assert/strict';
import { isBlockedHostname, isBlockedIp, validatePublicUrl } from './ssrf';

test('isBlockedIp blocks loopback, private, link-local, metadata, and IPv6 local/mapped/tunneled addresses', () => {
  assert.equal(isBlockedIp('127.0.0.1'), true);
  assert.equal(isBlockedIp('127.0.0.2'), true);
  assert.equal(isBlockedIp('100.64.0.1'), true);
  assert.equal(isBlockedIp('10.0.0.5'), true);
  assert.equal(isBlockedIp('172.16.0.1'), true);
  assert.equal(isBlockedIp('192.168.1.42'), true);
  assert.equal(isBlockedIp('169.254.169.254'), true);
  assert.equal(isBlockedIp('::1'), true);
  assert.equal(isBlockedIp('0:0:0:0:0:0:0:1'), true);
  assert.equal(isBlockedIp('0000:0000:0000:0000:0000:0000:0000:0001'), true);
  assert.equal(isBlockedIp('::0001'), true);
  assert.equal(isBlockedIp('::1%lo0'), true);
  assert.equal(isBlockedIp('::127.0.0.1'), true);
  assert.equal(isBlockedIp('::7f00:1'), true);
  assert.equal(isBlockedIp('0:0:0:0:0:ffff:127.0.0.1'), true);
  assert.equal(isBlockedIp('0:0:0:0:0:ffff:169.254.169.254'), true);
  assert.equal(isBlockedIp('64:ff9b::127.0.0.1'), true);
  assert.equal(isBlockedIp('2002:7f00:0001::1'), true);
  assert.equal(isBlockedIp('fe80::1'), true);
  assert.equal(isBlockedIp('fe80::1%eth0'), true);
  assert.equal(isBlockedIp('fc00::1'), true);
  assert.equal(isBlockedIp('::ffff:127.0.0.1'), true);
  assert.equal(isBlockedIp('93.184.216.34'), false);
  assert.equal(isBlockedIp('2606:2800:220:1:248:1893:25c8:1946'), false);
});

test('isBlockedHostname blocks localhost and cloud metadata hostnames', () => {
  assert.equal(isBlockedHostname('localhost'), true);
  assert.equal(isBlockedHostname('metadata.google.internal'), true);
  assert.equal(isBlockedHostname('service.local'), true);
  assert.equal(isBlockedHostname('[0:0:0:0:0:0:0:1]'), true);
  assert.equal(isBlockedHostname('[::ffff:169.254.169.254]'), true);
  assert.equal(isBlockedHostname('example.com'), false);
});

test('validatePublicUrl rejects unsafe schemes, credentials, and private hosts', () => {
  assert.throws(() => validatePublicUrl('file:///etc/passwd'));
  assert.throws(() => validatePublicUrl('http://user:pass@example.com'));
  assert.throws(() => validatePublicUrl('http://169.254.169.254/latest/meta-data'));
  assert.throws(() => validatePublicUrl('http://example.com:22/'));
  const ok = validatePublicUrl('https://example.com/article');
  assert.equal(ok.hostname, 'example.com');
});
