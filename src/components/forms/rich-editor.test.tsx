import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';

import messages from '@/i18n/messages/en.json';

import { RichEditor } from './rich-editor';

const show = (onChange: (html: string) => void, value = '') =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <RichEditor value={value} onChange={onChange} />
    </NextIntlClientProvider>,
  );

describe('RichEditor', () => {
  it('gives plain text its paragraph tags', async () => {
    show(vi.fn(), 'First\n\nSecond');
    await waitFor(() => expect(screen.getByText('Second').tagName).toBe('P'));
  });

  it('reports what is typed as HTML, with bold on request', async () => {
    const onChange = vi.fn();
    show(onChange);
    const box = await screen.findByRole('textbox');
    box.focus();
    await userEvent.click(screen.getByRole('button', { name: 'Bold' }));
    box.focus();
    await userEvent.keyboard('Om');
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith('<p><strong>Om</strong></p>'));
  });
});
