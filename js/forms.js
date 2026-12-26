import { $, $$, h } from './utils.js';

let nextId = 0;

/** A labelled control with a place for its error message. */
export function field(label, control, { hint, optional = false } = {}) {
  nextId += 1;
  const id = `field-${nextId}`;
  control.id = id;
  control.setAttribute('aria-describedby', `${id}-note`);
  return h('div', { class: 'field', dataset: { field: control.name } },
    h('label', { for: id }, label, optional && h('span', { class: 'field__optional' }, ' (optional)')),
    control,
    h('p', { class: 'field__note', id: `${id}-note`, dataset: { hint: hint ?? '' } }, hint ?? ''));
}

function setNote(wrapper, message) {
  const note = $('.field__note', wrapper);
  note.textContent = message || note.dataset.hint || '';
  wrapper.classList.toggle('has-error', Boolean(message));
  $$('input, textarea, select', wrapper).forEach((input) => (
    message ? input.setAttribute('aria-invalid', 'true') : input.removeAttribute('aria-invalid')));
}

/** Shows API errors beside their fields and returns those that have no matching field. */
export function showErrors(form, errors = []) {
  $$('[data-field]', form).forEach((wrapper) => setNote(wrapper, ''));
  const unplaced = errors.filter(({ field: name, message }) => {
    const wrapper = $(`[data-field="${CSS.escape(name)}"]`, form);
    if (wrapper) setNote(wrapper, message);
    return !wrapper;
  });
  $('.has-error input, .has-error textarea', form)?.focus();
  return unplaced;
}

/** Runs a submission: locks the button, reports progress, and turns failures into messages. */
export function onSubmit(form, { busy, submit }) {
  const button = $('[type="submit"]', form);
  const status = $('.form-status', form);
  form.noValidate = true;
  form.addEventListener('input', (e) => {
    const wrapper = e.target.closest('.has-error');
    if (wrapper) setNote(wrapper, '');
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (button.disabled) return;
    const label = button.textContent;
    button.disabled = true;
    button.textContent = busy;
    status.textContent = '';
    showErrors(form);
    try {
      await submit();
    } catch (error) {
      const unplaced = showErrors(form, error.errors);
      if (!error.errors?.length || unplaced.length) status.textContent = error.message;
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  });
}
