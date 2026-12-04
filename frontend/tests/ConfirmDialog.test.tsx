import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfirmDialog } from '../src/components/ConfirmDialog';

const renderDialog = (onConfirm = jest.fn(), onCancel = jest.fn()) => {
  render(<ConfirmDialog title="Delete this note?" message="This cannot be undone." onConfirm={onConfirm} onCancel={onCancel} />);
  return { onConfirm, onCancel };
};

describe('ConfirmDialog', () => {
  test('is an accessible dialog with its title and message', () => {
    renderDialog();
    const dialog = screen.getByRole('dialog', { name: /delete this note/i });
    expect(dialog).toHaveAccessibleDescription(/cannot be undone/i);
  });

  test('moves focus to the safe action when it opens', () => {
    renderDialog();
    expect(screen.getByRole('button', { name: /cancel/i })).toHaveFocus();
  });

  test('Escape cancels', () => {
    const { onCancel } = renderDialog();
    return userEvent.keyboard('{Escape}').then(() => expect(onCancel).toHaveBeenCalledTimes(1));
  });

  test('confirm button calls onConfirm', () => {
    const { onConfirm } = renderDialog();
    return userEvent.click(screen.getByRole('button', { name: /^delete$/i })).then(() => {
      expect(onConfirm).toHaveBeenCalledTimes(1);
    });
  });

  test('Tab keeps focus inside the dialog', () => {
    renderDialog();
    return userEvent
      .tab()
      .then(() => expect(screen.getByRole('button', { name: /^delete$/i })).toHaveFocus())
      .then(() => userEvent.tab())
      .then(() => expect(screen.getByRole('button', { name: /cancel/i })).toHaveFocus())
      .then(() => userEvent.tab({ shift: true }))
      .then(() => expect(screen.getByRole('button', { name: /^delete$/i })).toHaveFocus());
  });
});
