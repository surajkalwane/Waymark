import test from 'node:test';
import assert from 'node:assert/strict';
import { detectContentTypeHint, extractWebpageMetadata } from './extractor';

test('detectContentTypeHint matches exact domains and subdomains without spoofing false positives', () => {
  assert.equal(detectContentTypeHint('https://github.com/facebook/react', 'React', null), 'tool');
  assert.equal(detectContentTypeHint('https://gist.github.com/user/123', 'Gist', null), 'tool');
  assert.equal(detectContentTypeHint('https://notgithub.com/home', 'Random site', null), 'website');
  assert.equal(detectContentTypeHint('https://github.com.evil.org/phish', 'Phish', null), 'website');
  assert.equal(detectContentTypeHint('https://youtu.be/abc', 'Demo', null), 'video');
});

test('extractWebpageMetadata ignores data-property when extracting meta property', () => {
  const html = `
    <html>
      <head>
        <meta data-property="wrong" property="og:title" content="Actual Page Title" />
        <meta name="description" content="Real meta description for testing." />
      </head>
      <body><main><p>Readable paragraph content for extraction testing that exceeds twenty-five chars.</p></main></body>
    </html>
  `;
  const extracted = extractWebpageMetadata(html, 'https://example.com/guide');
  assert.equal(extracted.title, 'Actual Page Title');
  assert.equal(extracted.description, 'Real meta description for testing.');
});
