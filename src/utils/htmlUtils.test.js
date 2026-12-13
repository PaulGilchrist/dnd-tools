// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { renderHtmlContent } from './htmlUtils';

describe('renderHtmlContent', () => {
   it.each([null, undefined, 123, ''])(
      'returns an empty __html object for non-renderable input %p',
      (input) => {
         expect(renderHtmlContent(input)).toEqual({ __html: '' });
      }
   );

   it('passes plain text through for dangerouslySetInnerHTML', () => {
      expect(renderHtmlContent('Hello')).toEqual({ __html: 'Hello' });
   });

   it.each([
      ['<b>Bold</b>', ['<b>', 'Bold']],
      ['<i>Italic</i>', ['<i>', 'Italic']],
      ['<p>Paragraph</p>', ['<p>', 'Paragraph']],
      ['<ul><li>Item</li></ul>', ['<ul>', '<li>', 'Item']],
      [
         '<table><tr><th>Header</th></tr><tr><td>Data</td></tr></table>',
         ['<table>', '<th>', '<td>'],
      ],
   ])('preserves allowed markup: %s', (input, expectedTokens) => {
      const { __html } = renderHtmlContent(input);
      expectedTokens.forEach((token) => {
         expect(__html).toContain(token);
      });
   });

   it('preserves links with href', () => {
      const { __html } = renderHtmlContent('<a href="https://example.com">Link</a>');
      expect(__html).toContain('href="https://example.com"');
      expect(__html).toContain('Link');
   });

   it.each([
      ['<script>alert("xss")</script>Hello', ['<script>', 'alert']],
      ['<div onclick="alert(1)">Click</div>', ['onclick']],
      ['<img src="x" onerror="alert(1)">', ['<img', 'onerror']],
   ])('strips dangerous markup from: %s', (input, forbiddenTokens) => {
      const { __html } = renderHtmlContent(input);
      forbiddenTokens.forEach((token) => {
         expect(__html).not.toContain(token);
      });
   });
});
