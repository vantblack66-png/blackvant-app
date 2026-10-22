import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MessageMarkdown } from './MessageMarkdown';

const html = (content: string, streaming = false): string =>
  renderToStaticMarkup(<MessageMarkdown content={content} streaming={streaming} />);

describe('MessageMarkdown', () => {
  it('render bold tanpa meninggalkan simbol bintang', () => {
    const output = html('Harga **BTCUSD** sedang naik.');
    expect(output).toContain('<strong');
    expect(output).toContain('BTCUSD');
    expect(output).not.toContain('**');
  });

  it('render bullet points sebagai senarai', () => {
    const output = html('- BTCUSD naik\n- ETHUSD turun');
    expect(output).toContain('<ul');
    expect(output.match(/<li/g)).toHaveLength(2);
    expect(output).not.toContain('- BTCUSD');
  });

  it('pisahkan perenggan dengan jarak blok', () => {
    const output = html('Perenggan satu.\n\nPerenggan dua.');
    expect(output.match(/<p/g)).toHaveLength(2);
  });

  it('render kod inline dan pautan selamat', () => {
    const output = html('Guna `RSI` dan [panduan](https://example.com).');
    expect(output).toContain('<code');
    expect(output).toContain('href="https://example.com"');
    expect(output).toContain('rel="noreferrer noopener"');
  });

  it('sembunyikan penanda bold yang belum ditutup semasa streaming', () => {
    const output = html('Harga **BTC', true);
    expect(output).toContain('Harga BTC');
    expect(output).not.toContain('**');
  });
});
