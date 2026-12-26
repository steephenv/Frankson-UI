import { apiRequest } from '../api.js';
import { $, h } from '../utils.js';
import { field, onSubmit } from '../forms.js';

const email = h('input', { type: 'email', name: 'email', autocomplete: 'username', required: true });
const password = h('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true });
const form = h('form', { method: 'post' },
  h('h1', {}, 'Welcome back'),
  field('Email', email), field('Password', password),
  h('p', { class: 'form-status', role: 'alert' }),
  h('button', { class: 'btn btn--main', type: 'submit' }, 'Sign in'));

onSubmit(form, {
  busy: 'Signing in',
  async submit() {
    await apiRequest('/admin/login', { method: 'POST', body: { email: email.value, password: password.value } });
    // Confirms the browser kept the cookie, which some refuse when the API is on an unrelated domain.
    try { await apiRequest('/admin/session'); } catch {
      throw new Error('Your browser blocked the sign-in cookie. Put the website and API on the same domain (see the README).');
    }
    window.location.replace('dashboard.html');
  },
});
$('#main').replaceChildren(form);
email.focus();
