import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { RichText } from '../index';
import type { RichTextField } from '@prismicio/client';

// Helper: create a Prismic RichTextField from paragraph nodes
const makeField = (...paragraphs: Array<{ text: string; spans?: Array<{ start: number; end: number; type: string }> }>): RichTextField =>
  paragraphs.map(p => ({
    type: 'paragraph' as const,
    text: p.text,
    spans: (p.spans ?? []) as RichTextField[number]['spans'],
  })) as RichTextField;

describe('RichText paragraph rendering', () => {
  // --- SPACES BETWEEN WORDS ---

  it('preserves spaces between words in a simple paragraph', () => {
    const field = makeField({ text: 'Hello world foo bar' });
    const { container } = render(<RichText field={field} config={{ animated: false }} />);
    const p = container.querySelector('p');
    expect(p).not.toBeNull();
    expect(p!.textContent).toBe('Hello world foo bar');
  });

  it('preserves spaces between plain and bold text', () => {
    const field = makeField({
      text: 'Hello world',
      spans: [{ start: 0, end: 5, type: 'strong' }],
    });
    const { container } = render(<RichText field={field} config={{ animated: false }} />);
    const p = container.querySelector('p');
    expect(p).not.toBeNull();
    // Should have "Hello" in bold + " world" with the space preserved
    expect(p!.textContent).toBe('Hello world');
    expect(p!.querySelector('strong')).not.toBeNull();
  });

  it('preserves spaces between bold and italic text', () => {
    const field = makeField({
      text: 'Bold text and italic text',
      spans: [
        { start: 0, end: 9, type: 'strong' },
        { start: 14, end: 25, type: 'em' },
      ],
    });
    const { container } = render(<RichText field={field} config={{ animated: false }} />);
    const p = container.querySelector('p');
    expect(p).not.toBeNull();
    expect(p!.textContent).toBe('Bold text and italic text');
  });

  it('preserves spaces in multiple paragraphs', () => {
    const field = makeField(
      { text: 'First paragraph with spaces' },
      { text: 'Second paragraph with spaces' },
    );
    const { container } = render(<RichText field={field} config={{ animated: false }} />);
    const paragraphs = container.querySelectorAll('p');
    expect(paragraphs.length).toBe(2);
    expect(paragraphs[0]!.textContent).toBe('First paragraph with spaces');
    expect(paragraphs[1]!.textContent).toBe('Second paragraph with spaces');
  });

  // --- BLANK LINE / EMPTY PARAGRAPH ---

  it('renders visible spacing for an empty paragraph between two text paragraphs', () => {
    const field = makeField(
      { text: 'Before blank line' },
      { text: '' },  // empty paragraph = blank line in Prismic
      { text: 'After blank line' },
    );
    const { container } = render(<RichText field={field} config={{ animated: false }} />);

    // Should have 2 real paragraphs
    const paragraphs = container.querySelectorAll('p');
    expect(paragraphs.length).toBe(2);
    expect(paragraphs[0]!.textContent).toBe('Before blank line');
    expect(paragraphs[1]!.textContent).toBe('After blank line');

    // The empty paragraph should render as <br> (not an empty <p>)
    const brs = container.querySelectorAll('br');
    expect(brs.length).toBeGreaterThanOrEqual(1);
  });

  it('renders visible spacing for multiple consecutive empty paragraphs', () => {
    const field = makeField(
      { text: 'Before' },
      { text: '' },
      { text: '' },
      { text: 'After' },
    );
    const { container } = render(<RichText field={field} config={{ animated: false }} />);

    const paragraphs = container.querySelectorAll('p');
    expect(paragraphs.length).toBe(2);
    expect(paragraphs[0]!.textContent).toBe('Before');
    expect(paragraphs[1]!.textContent).toBe('After');

    // Should have at least 2 <br> elements for the 2 empty paragraphs
    const brs = container.querySelectorAll('br');
    expect(brs.length).toBeGreaterThanOrEqual(2);
  });

  // --- BOTH TOGETHER: spaces preserved AND blank lines work ---

  it('preserves word spaces AND renders blank line spacing together', () => {
    const field = makeField(
      { text: 'Hello beautiful world' },
      { text: '' },
      { text: 'Goodbye cruel world' },
    );
    const { container } = render(<RichText field={field} config={{ animated: false }} />);

    const paragraphs = container.querySelectorAll('p');
    expect(paragraphs.length).toBe(2);
    // Spaces between words must be intact
    expect(paragraphs[0]!.textContent).toBe('Hello beautiful world');
    expect(paragraphs[1]!.textContent).toBe('Goodbye cruel world');

    // Blank line must produce a <br>
    const brs = container.querySelectorAll('br');
    expect(brs.length).toBeGreaterThanOrEqual(1);
  });

  it('preserves word spaces in formatted text AND renders blank line spacing', () => {
    const field = makeField(
      {
        text: 'Bold start and normal end',
        spans: [{ start: 0, end: 10, type: 'strong' }],
      },
      { text: '' },
      {
        text: 'Normal start and italic end',
        spans: [{ start: 17, end: 27, type: 'em' }],
      },
    );
    const { container } = render(<RichText field={field} config={{ animated: false }} />);

    const paragraphs = container.querySelectorAll('p');
    expect(paragraphs.length).toBe(2);
    expect(paragraphs[0]!.textContent).toBe('Bold start and normal end');
    expect(paragraphs[1]!.textContent).toBe('Normal start and italic end');

    const brs = container.querySelectorAll('br');
    expect(brs.length).toBeGreaterThanOrEqual(1);
  });

  // --- SOFT LINE BREAKS (newline within a paragraph) ---

  it('renders soft line breaks within a paragraph', () => {
    const field = makeField({ text: 'Line one\nLine two' });
    const { container } = render(<RichText field={field} config={{ animated: false }} />);
    const p = container.querySelector('p');
    expect(p).not.toBeNull();
    // Should contain a <br> for the \n
    const brs = p!.querySelectorAll('br');
    expect(brs.length).toBeGreaterThanOrEqual(1);
    expect(p!.textContent).toContain('Line one');
    expect(p!.textContent).toContain('Line two');
  });
});
