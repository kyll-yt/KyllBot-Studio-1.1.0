const els = {
  error: document.getElementById('authError'),
  stepEmail: document.getElementById('stepEmail'),
  stepCode: document.getElementById('stepCode'),
  stepSecurity: document.getElementById('stepSecurity'),
  stepForgot: document.getElementById('stepForgot'),
  stepRecovery: document.getElementById('stepRecovery'),
  emailForm: document.getElementById('emailForm'),
  email: document.getElementById('email'),
  emailSubmit: document.getElementById('emailSubmit'),
  emailCodeBox: document.getElementById('emailCodeBox'),
  mailNote: document.getElementById('mailNote'),
  passwordBox: document.getElementById('passwordBox'),
  passwordForm: document.getElementById('passwordForm'),
  passwordEmail: document.getElementById('passwordEmail'),
  password: document.getElementById('password'),
  passwordConfirm: document.getElementById('passwordConfirm'),
  passwordConfirmField: document.getElementById('passwordConfirmField'),
  passwordSecurityField: document.getElementById('passwordSecurityField'),
  passwordSecurityCode: document.getElementById('passwordSecurityCode'),
  passwordSubmit: document.getElementById('passwordSubmit'),
  passwordModeToggle: document.getElementById('passwordModeToggle'),
  passwordBack: document.getElementById('passwordBack'),
  passwordNote: document.getElementById('passwordNote'),
  showPassword: document.getElementById('showPassword'),
  emailDisplay: document.getElementById('emailDisplay'),
  codeForm: document.getElementById('codeForm'),
  codeRow: document.getElementById('codeRow'),
  codeSubmit: document.getElementById('codeSubmit'),
  resendBtn: document.getElementById('resendBtn'),
  changeEmail: document.getElementById('changeEmail'),
  securityForm: document.getElementById('securityForm'),
  securityCode: document.getElementById('securityCode'),
  securityConfirm: document.getElementById('securityConfirm'),
  securityConfirmField: document.getElementById('securityConfirmField'),
  securitySubmit: document.getElementById('securitySubmit'),
  securityTitle: document.getElementById('securityTitle'),
  securitySub: document.getElementById('securitySub'),
  securityModeLabel: document.getElementById('securityModeLabel'),
  securityEmailDisplay: document.getElementById('securityEmailDisplay'),
  securityCodeLabel: document.getElementById('securityCodeLabel'),
  recoveryToggle: document.getElementById('recoveryToggle'),
  forgotCodeLink: document.getElementById('forgotCodeLink'),
  forgotForm: document.getElementById('forgotForm'),
  forgotEmail: document.getElementById('forgotEmail'),
  forgotSubmit: document.getElementById('forgotSubmit'),
  resetForm: document.getElementById('resetForm'),
  resetNote: document.getElementById('resetNote'),
  resetCode: document.getElementById('resetCode'),
  resetNewCode: document.getElementById('resetNewCode'),
  resetConfirm: document.getElementById('resetConfirm'),
  resetSubmit: document.getElementById('resetSubmit'),
  resetResend: document.getElementById('resetResend'),
  forgotBack: document.getElementById('forgotBack'),
  recoveryFields: document.getElementById('recoveryFields'),
  recoveryCode: document.getElementById('recoveryCode'),
  recoveryNewCode: document.getElementById('recoveryNewCode'),
  recoveryConfirm: document.getElementById('recoveryConfirm'),
  securityBack: document.getElementById('securityBack'),
  recoveryCodeValue: document.getElementById('recoveryCodeValue'),
  copyRecovery: document.getElementById('copyRecovery'),
  recoveryDone: document.getElementById('recoveryDone'),
  googleBtn: document.getElementById('googleBtn'),
  discordBtn: document.getElementById('discordBtn'),
  githubBtn: document.getElementById('githubBtn'),
  socialDivider: document.getElementById('socialDivider'),
  devNote: document.getElementById('devNote'),
  devCode: document.getElementById('devCode'),
  demoLink: document.getElementById('demoLink'),
  demoCodeInput: document.getElementById('demoCodeInput'),
  demoCodeBtn: document.getElementById('demoCodeBtn'),
  ownerForm: document.getElementById('ownerForm'),
  ownerCode: document.getElementById('ownerCode'),
  ownerSubmit: document.getElementById('ownerSubmit'),
};

const state = {
  email: '',
  google: false,
  discord: false,
  github: false,
  mail: false,
  passwordSignup: false,
  passwordMode: false,
  passwordRegister: false,
  passwordNeedsSecurity: false,
  devLogin: false,
  timer: null,
  busy: false,
  ticket: '',
  mode: 'setup',
  recoveryActive: false,
  recoveryCode: '',
  emailVerified: false,
};
const inputs = [...els.codeRow.querySelectorAll('input')];

function showError(message) {
  els.error.textContent = message;
  els.error.classList.remove('success');
  els.error.classList.add('show');
}

function showNotice(message) {
  showError(message);
  els.error.classList.add('success');
}

function clearError() {
  els.error.classList.remove('show', 'success');
  els.error.textContent = '';
}

function showStep(name) {
  els.stepEmail.classList.toggle('active', name === 'email');
  els.stepCode.classList.toggle('active', name === 'code');
  els.stepSecurity.classList.toggle('active', name === 'security');
  els.stepForgot.classList.toggle('active', name === 'forgot');
  els.stepRecovery.classList.toggle('active', name === 'recovery');
  clearError();
  if (name === 'code') setTimeout(() => inputs[0].focus(), 120);
  else if (name === 'security') setTimeout(() => els.securityCode.focus(), 120);
  else if (name === 'email') (state.passwordMode ? els.passwordEmail : els.email).focus();
}

function renderPasswordMode() {
  const active = state.passwordMode;
  const register = active && state.passwordRegister;
  const needsSecurity = register && state.passwordNeedsSecurity;
  els.emailCodeBox.hidden = active;
  els.passwordBox.hidden = !active;
  els.showPassword.hidden = active;
  els.passwordBack.hidden = !state.mail;
  els.passwordModeToggle.hidden = !state.passwordSignup;
  els.passwordConfirmField.hidden = !register;
  els.passwordConfirm.required = register;
  els.passwordSecurityField.hidden = !needsSecurity;
  els.passwordSecurityCode.required = needsSecurity;
  els.password.autocomplete = register ? 'new-password' : 'current-password';
  els.passwordSubmit.textContent = register ? 'Créer mon compte' : 'Se connecter';
  els.passwordModeToggle.textContent = register ? 'J’ai déjà un compte' : 'Créer un compte';
  els.passwordNote.textContent = needsSecurity
    ? 'Entre ton code de sécurité ou ton code de secours, puis choisis un mot de passe.'
    : register
      ? '8 caractères minimum. Ton compte est prêt immédiatement.'
      : 'Entre ton email et ton mot de passe.';
}

function setPasswordMode(active, register = false) {
  state.passwordMode = active;
  state.passwordRegister = Boolean(active && register && state.passwordSignup);
  state.passwordNeedsSecurity = false;
  els.passwordSecurityCode.value = '';
  if (active && !els.passwordEmail.value && els.email.value) els.passwordEmail.value = els.email.value;
  renderPasswordMode();
  clearError();
  (active ? els.passwordEmail : els.email).focus();
}

function setBusy(button, busy, label) {
  state.busy = busy;
  button.disabled = busy;
  if (busy) {
    button.dataset.label = button.textContent;
    button.textContent = label || 'Un instant…';
  } else if (button.dataset.label) {
    button.textContent = button.dataset.label;
  }
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  let payload = {};
  try {
    payload = await response.json();
  } catch {
    /* réponse vide */
  }
  if (!response.ok) {
    const error = new Error(payload.error || 'Une erreur est survenue.');
    error.code = payload.code || '';
    throw error;
  }
  return payload;
}

function startCountdown(seconds = 30) {
  clearInterval(state.timer);
  let remaining = seconds;
  els.resendBtn.disabled = true;
  els.resendBtn.textContent = `Renvoyer le code (${remaining}s)`;
  state.timer = setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      clearInterval(state.timer);
      els.resendBtn.disabled = false;
      els.resendBtn.textContent = 'Renvoyer le code';
    } else {
      els.resendBtn.textContent = `Renvoyer le code (${remaining}s)`;
    }
  }, 1000);
}

async function requestCode(email) {
  const payload = await api('/api/auth/request-code', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
  state.email = payload.email || email;
  els.emailDisplay.textContent = state.email;
  if (payload.transport === 'unconfigured') {
    showError("L'envoi d'email n'est pas configuré. Utilise le compte de démonstration ci-dessous.");
    return false;
  }
  if (payload.devCode) {
    els.devCode.textContent = payload.devCode;
    els.devNote.hidden = false;
  } else {
    els.devNote.hidden = true;
  }
  if (payload.transport === 'smtp' || payload.transport === 'resend') {
    showNotice(`Code envoyé à ${state.email}. Vérifiez aussi les spams.`);
  }
  startCountdown(30);
  return true;
}

els.passwordForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearError();
  const email = els.passwordEmail.value.trim();
  const password = els.password.value;
  const confirm = els.passwordConfirm.value;
  const securityCode = els.passwordSecurityCode.value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) {
    showError('Entrez une adresse email valide.');
    els.passwordEmail.focus();
    return;
  }
  if (password.length < 8) {
    showError('Le mot de passe doit contenir au moins 8 caractères.');
    els.password.focus();
    return;
  }
  if (state.passwordRegister && password !== confirm) {
    showError('Les deux mots de passe ne correspondent pas.');
    els.passwordConfirm.focus();
    return;
  }
  if (state.passwordNeedsSecurity && !securityCode) {
    showError('Entre ton code de sécurité ou ton code de secours.');
    els.passwordSecurityCode.focus();
    return;
  }
  setBusy(els.passwordSubmit, true, state.passwordRegister ? 'Création…' : 'Connexion…');
  try {
    await api('/api/auth/password', {
      method: 'POST',
      body: JSON.stringify({
        email,
        password,
        securityCode,
        mode: state.passwordRegister ? 'register' : 'login',
      }),
    });
    els.passwordSubmit.textContent = 'Bienvenue ! Redirection…';
    window.location.href = '/app';
  } catch (error) {
    setBusy(els.passwordSubmit, false);
    if (error.code === 'PASSWORD_NOT_SET' || error.code === 'SECURITY_CODE_REQUIRED') {
      state.passwordMode = true;
      state.passwordRegister = true;
      state.passwordNeedsSecurity = true;
      if (!els.passwordConfirm.value) els.passwordConfirm.value = password;
      renderPasswordMode();
      showError(error.message);
      els.passwordSecurityCode.focus();
      return;
    }
    if (error.code === 'ACCOUNT_EXISTS') {
      setPasswordMode(true, false);
      showError(error.message);
      return;
    }
    showError(error.message);
    if (error.code === 'INVALID_SECURITY_CODE') {
      els.passwordSecurityCode.focus();
      return;
    }
    els.password.focus();
  }
});

els.passwordModeToggle.addEventListener('click', () => setPasswordMode(true, !state.passwordRegister));

els.passwordBack.addEventListener('click', () => setPasswordMode(false, false));

els.showPassword.addEventListener('click', () => setPasswordMode(true, state.passwordSignup && !state.mail));

els.emailForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearError();
  const email = els.email.value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) {
    showError('Entrez une adresse email valide.');
    els.email.focus();
    return;
  }
  state.emailVerified = false;
  setBusy(els.emailSubmit, true, 'Envoi du code…');
  try {
    const ready = await requestCode(email);
    if (!ready) return;
    inputs.forEach((input) => {
      input.value = '';
      input.classList.remove('filled');
    });
    showStep('code');
  } catch (error) {
    showError(error.message);
  } finally {
    setBusy(els.emailSubmit, false);
  }
});

function codeValue() {
  return inputs.map((input) => input.value).join('');
}

inputs.forEach((input, index) => {
  input.addEventListener('input', () => {
    const digits = input.value.replace(/\D/g, '');
    if (digits.length > 1) {
      digits
        .slice(0, inputs.length - index)
        .split('')
        .forEach((digit, offset) => {
          const target = inputs[index + offset];
          target.value = digit;
          target.classList.add('filled');
        });
      inputs[Math.min(index + digits.length, inputs.length - 1)].focus();
    } else {
      const digit = digits.slice(-1);
      input.value = digit;
      input.classList.toggle('filled', Boolean(digit));
      if (digit && index < inputs.length - 1) inputs[index + 1].focus();
    }
    clearError();
    if (codeValue().length === 6) {
      setTimeout(() => {
        if (codeValue().length === 6) submitCode();
      }, 180);
    }
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Backspace' && !input.value && index > 0) {
      inputs[index - 1].focus();
      inputs[index - 1].value = '';
      inputs[index - 1].classList.remove('filled');
      event.preventDefault();
    }
    if (event.key === 'ArrowLeft' && index > 0) inputs[index - 1].focus();
    if (event.key === 'ArrowRight' && index < inputs.length - 1) inputs[index + 1].focus();
  });

  input.addEventListener('paste', (event) => {
    event.preventDefault();
    const digits = (event.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6).split('');
    digits.forEach((digit, i) => {
      if (inputs[i]) {
        inputs[i].value = digit;
        inputs[i].classList.add('filled');
      }
    });
    const next = inputs[Math.min(digits.length, 5)];
    next.focus();
    if (digits.length === 6) submitCode();
  });
});

async function submitCode() {
  if (state.busy || state.emailVerified) return;
  clearError();
  const code = codeValue();
  if (code.length !== 6) {
    showError('Le code doit contenir 6 chiffres.');
    return;
  }
  setBusy(els.codeSubmit, true, 'Vérification…');
  try {
    const payload = await api('/api/auth/verify-code', {
      method: 'POST',
      body: JSON.stringify({ email: state.email, code }),
    });
    if (payload.needsSecurityCode) {
      state.emailVerified = true;
      showSecurity(payload);
      setBusy(els.codeSubmit, false);
      return;
    }
    els.codeSubmit.textContent = 'Bienvenue ! Redirection…';
    window.location.href = '/app';
  } catch (error) {
    showError(error.message);
    inputs.forEach((input) => {
      input.value = '';
      input.classList.remove('filled');
    });
    inputs[0].focus();
    setBusy(els.codeSubmit, false);
  }
}

function setRecoveryMode(active) {
  state.recoveryActive = active;
  els.recoveryFields.hidden = !active;
  els.securityCode.closest('.field').hidden = active;
  els.securityConfirmField.hidden = active || state.mode !== 'setup';
  els.recoveryToggle.textContent = active ? 'Revenir à mon code de sécurité' : 'J’ai déjà un code de secours';
  els.securitySubmit.textContent = active ? 'Réinitialiser mon code' : state.mode === 'setup' ? 'Enregistrer mon code' : 'Déverrouiller mon studio';
  clearError();
  (active ? els.recoveryCode : els.securityCode).focus();
}

function showSecurity(payload) {
  state.ticket = payload.ticket || state.ticket;
  state.mode = payload.mode === 'verify' ? 'verify' : 'setup';
  state.recoveryActive = false;
  const setup = state.mode === 'setup';
  els.securityTitle.textContent = setup ? 'Crée ton code de sécurité' : 'Entre ton code de sécurité';
  els.securitySub.textContent = setup
    ? 'Choisis 6 chiffres. Ce code protège ton studio et tes sauvegardes quand tu te déconnectes.'
    : 'Saisis les 6 chiffres que tu as créés pour protéger ton studio.';
  els.securityModeLabel.textContent = setup ? 'Nouveau code à créer' : 'Studio protégé par un code';
  els.securityEmailDisplay.textContent = payload.email || state.email || 'Connexion sécurisée';
  els.securityCodeLabel.textContent = setup ? 'Choisis un code à 6 chiffres' : 'Code de sécurité (6 chiffres)';
  els.securityCode.value = '';
  els.securityConfirm.value = '';
  els.recoveryCode.value = '';
  els.recoveryNewCode.value = '';
  els.recoveryConfirm.value = '';
  els.recoveryToggle.hidden = setup;
  els.forgotCodeLink.hidden = setup;
  setRecoveryMode(false);
  showStep('security');
}

function resetNoteText(payload, email) {
  if (payload.delivered) return `Code envoyé à ${email}. Il expire dans 10 minutes.`;
  if (payload.devCode) return `Mode démonstration : aucun email envoyé. Ton code est ${payload.devCode}.`;
  if (payload.transport === 'unknown') return 'Si un compte existe avec cette adresse, un code vient d’être envoyé.';
  return "L'envoi d'emails n'est pas configuré sur cette instance : ajoute RESEND_API_KEY (ou SMTP) puis réessaie.";
}

async function sendResetCode() {
  const email = els.forgotEmail.value.trim();
  if (!email) {
    showError('Entre ton adresse email.');
    els.forgotEmail.focus();
    throw new Error('email manquant');
  }
  return api('/api/auth/reset-code/request', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

els.forgotCodeLink.addEventListener('click', () => {
  els.forgotForm.hidden = false;
  els.resetForm.hidden = true;
  els.resetNote.hidden = true;
  if (state.email) els.forgotEmail.value = state.email;
  showStep('forgot');
  setTimeout(() => els.forgotEmail.focus(), 120);
});

els.forgotForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearError();
  setBusy(els.forgotSubmit, true, 'Envoi…');
  try {
    const payload = await sendResetCode();
    els.resetNote.hidden = false;
    els.resetNote.textContent = resetNoteText(payload, els.forgotEmail.value.trim());
    if (payload.delivered || payload.devCode) {
      els.forgotForm.hidden = true;
      els.resetForm.hidden = false;
      setTimeout(() => els.resetCode.focus(), 120);
    }
  } catch (error) {
    if (error.message !== 'email manquant') showError(error.message);
  } finally {
    setBusy(els.forgotSubmit, false, 'Recevoir un code');
  }
});

els.resetForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearError();
  const emailCode = els.resetCode.value.replace(/\D/g, '');
  const code = els.resetNewCode.value.replace(/\D/g, '');
  const confirm = els.resetConfirm.value.replace(/\D/g, '');
  if (emailCode.length !== 6) {
    showError('Le code reçu doit contenir 6 chiffres.');
    els.resetCode.focus();
    return;
  }
  if (code.length !== 6) {
    showError('Le nouveau code doit contenir 6 chiffres.');
    els.resetNewCode.focus();
    return;
  }
  if (code !== confirm) {
    showError('Les deux codes ne correspondent pas.');
    els.resetConfirm.focus();
    return;
  }
  setBusy(els.resetSubmit, true, 'Réinitialisation…');
  try {
    const payload = await api('/api/auth/reset-code', {
      method: 'POST',
      body: JSON.stringify({ email: els.forgotEmail.value.trim(), emailCode, code, confirm }),
    });
    if (payload.recoveryCode) {
      state.recoveryCode = payload.recoveryCode;
      els.recoveryCodeValue.textContent = payload.recoveryCode;
      showStep('recovery');
      els.recoveryDone.focus();
      setBusy(els.resetSubmit, false);
      return;
    }
    window.location.href = '/app';
  } catch (error) {
    showError(error.message);
    els.resetCode.value = '';
    setBusy(els.resetSubmit, false, 'Choisir ce nouveau code');
  }
});

els.resetResend.addEventListener('click', async () => {
  clearError();
  els.resetResend.disabled = true;
  try {
    const payload = await sendResetCode();
    els.resetNote.hidden = false;
    els.resetNote.textContent = resetNoteText(payload, els.forgotEmail.value.trim());
    els.resetCode.value = '';
    els.resetCode.focus();
  } catch (error) {
    if (error.message !== 'email manquant') showError(error.message);
  } finally {
    els.resetResend.disabled = false;
  }
});

els.forgotBack.addEventListener('click', () => showStep('security'));

els.securityForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearError();
  const code = (state.recoveryActive ? els.recoveryNewCode.value : els.securityCode.value).replace(/\D/g, '');
  const confirm = (state.recoveryActive ? els.recoveryConfirm.value : els.securityConfirm.value).replace(/\D/g, '');
  if (code.length !== 6) {
    showError('Le code de sécurité doit contenir 6 chiffres.');
    (state.recoveryActive ? els.recoveryNewCode : els.securityCode).focus();
    return;
  }
  if ((state.mode === 'setup' || state.recoveryActive) && code !== confirm) {
    showError('Les deux codes ne correspondent pas.');
    (state.recoveryActive ? els.recoveryConfirm : els.securityConfirm).focus();
    return;
  }
  const body = { ticket: state.ticket, code };
  if (state.mode === 'setup' || state.recoveryActive) body.confirm = confirm;
  if (state.recoveryActive) body.recoveryCode = els.recoveryCode.value.trim();
  if (state.recoveryActive && !body.recoveryCode) {
    showError('Entre ton code de secours.');
    els.recoveryCode.focus();
    return;
  }
  setBusy(els.securitySubmit, true, 'Vérification…');
  try {
    const payload = await api('/api/auth/security-code', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    if (payload.recoveryCode) {
      state.recoveryCode = payload.recoveryCode;
      els.recoveryCodeValue.textContent = payload.recoveryCode;
      els.recoveryDone.focus();
      showStep('recovery');
      setBusy(els.securitySubmit, false);
      return;
    }
    window.location.href = '/app';
  } catch (error) {
    showError(error.message);
    els.securityCode.value = '';
    els.securityConfirm.value = '';
    els.recoveryNewCode.value = '';
    els.recoveryConfirm.value = '';
    setBusy(els.securitySubmit, false);
  }
});

els.recoveryToggle.addEventListener('click', () => setRecoveryMode(!state.recoveryActive));

els.securityBack.addEventListener('click', () => {
  clearInterval(state.timer);
  state.ticket = '';
  showStep('email');
});

els.copyRecovery.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(state.recoveryCode || els.recoveryCodeValue.textContent);
    els.copyRecovery.textContent = 'Copié !';
    setTimeout(() => {
      els.copyRecovery.textContent = 'Copier';
    }, 1800);
  } catch {
    showError('Copie impossible. Note le code à la main.');
  }
});

els.recoveryDone.addEventListener('click', () => {
  window.location.href = '/app';
});

els.codeForm.addEventListener('submit', (event) => {
  event.preventDefault();
  submitCode();
});

els.resendBtn.addEventListener('click', async () => {
  if (els.resendBtn.disabled) return;
  clearError();
  els.resendBtn.disabled = true;
  els.resendBtn.textContent = 'Envoi…';
  try {
    await requestCode(state.email);
    els.error.textContent = 'Un nouveau code vient d’être envoyé.';
    els.error.classList.add('show');
    els.error.style.borderColor = 'rgba(163,230,53,.4)';
    els.error.style.background = 'rgba(163,230,53,.08)';
    els.error.style.color = '#d9f99d';
    setTimeout(() => {
      els.error.style.borderColor = '';
      els.error.style.background = '';
      els.error.style.color = '';
    }, 2600);
  } catch (error) {
    showError(error.message);
    els.resendBtn.disabled = false;
    els.resendBtn.textContent = 'Renvoyer le code';
  }
});

els.changeEmail.addEventListener('click', () => {
  clearInterval(state.timer);
  els.devNote.hidden = true;
  showStep('email');
});

function socialButton(button, provider, label) {
  if (!button) return;
  button.addEventListener('click', () => {
    clearError();
    if (state[provider]) {
      window.location.href = `/api/auth/${provider}`;
      return;
    }
    showError(
      `La connexion ${label} n'est pas configurée sur cette instance. Utilisez votre adresse email ou le compte de démonstration ci-dessous.`,
    );
  });
}

socialButton(els.googleBtn, 'google', 'Google');
socialButton(els.discordBtn, 'discord', 'Discord');
socialButton(els.githubBtn, 'github', 'GitHub');

function applySocialButtons() {
  if (els.googleBtn) els.googleBtn.hidden = !state.google;
  if (els.discordBtn) els.discordBtn.hidden = !state.discord;
  if (els.githubBtn) els.githubBtn.hidden = !state.github;
  if (els.socialDivider) els.socialDivider.hidden = !(state.google || state.discord || state.github);
}

els.demoLink.addEventListener('click', async (event) => {
  event.preventDefault();
  try {
    await api('/api/auth/demo', { method: 'POST' });
    window.location.href = '/app';
  } catch (error) {
    showError(error.message);
  }
});

els.demoCodeBtn?.addEventListener('click', async () => {
  clearError();
  const code = String(els.demoCodeInput?.value || '').replace(/[^a-z0-9]/gi, '');
  if (code.length < 16) {
    showError('Entre le code de récupération complet (au moins 16 caractères).');
    els.demoCodeInput?.focus();
    return;
  }
  els.demoCodeBtn.disabled = true;
  try {
    await api('/api/auth/demo', { method: 'POST', body: JSON.stringify({ code }) });
    window.location.href = '/app';
  } catch (error) {
    showError(error.message);
    els.demoCodeBtn.disabled = false;
  }
});

els.ownerForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearError();
  const code = els.ownerCode.value.trim();
  if (!code) {
    showError('Entrez le code d’accès créateur.');
    els.ownerCode.focus();
    return;
  }
  setBusy(els.ownerSubmit, true, 'Déverrouillage…');
  try {
    await api('/api/owner/unlock', { method: 'POST', body: JSON.stringify({ code }) });
    window.location.href = '/app';
  } catch (error) {
    showError(error.message);
  } finally {
    setBusy(els.ownerSubmit, false);
  }
});

(async function init() {
  const params = new URLSearchParams(window.location.search);
  const googleStatus = params.get('google');
  if (googleStatus === 'unconfigured') {
    showError("Google OAuth n'est pas configuré. Utilisez l'email ou la démo.");
  } else if (googleStatus === 'error') {
    showError('La connexion Google a échoué. Réessayez avec votre adresse email.');
  } else if (googleStatus === 'cancelled') {
    showError('Connexion Google annulée.');
  }

  const socialStatus = [
    ['discord', 'Discord'],
    ['github', 'GitHub'],
  ];
  for (const [provider, label] of socialStatus) {
    const status = params.get(provider);
    if (!status) continue;
    if (status === 'cancelled') showError(`Connexion ${label} annulée.`);
    else if (status === 'noemail') showError(`${label} n'a pas partagé d'adresse email vérifiée. Choisis une autre méthode.`);
    else if (status === 'unconfigured') showError(`La connexion ${label} n'est pas configurée sur cette instance.`);
    else showError(`La connexion ${label} a échoué. Réessayez avec une autre méthode.`);
  }

  try {
    const response = await fetch('/api/me');
    if (response.ok) {
      window.location.replace('/app');
      return;
    }
  } catch {
    /* serveur indisponible : on laisse le formulaire */
  }

  const securityTicket = params.get('security');
  if (securityTicket) {
    state.ticket = securityTicket;
    state.mode = params.get('mode') === 'verify' ? 'verify' : 'setup';
    showSecurity({ ticket: securityTicket, mode: state.mode, email: '' });
    return;
  }

  try {
    const config = await api('/api/auth/config');
    state.google = Boolean(config.google);
    state.discord = Boolean(config.discord);
    state.github = Boolean(config.github);
    applySocialButtons();
    state.mail = Boolean(config.mail);
    state.passwordSignup = Boolean(config.passwordSignup);
    state.devLogin = Boolean(config.devLogin);
    els.googleBtn.title = state.google
      ? 'Se connecter avec Google'
      : 'Google OAuth non configuré sur cette instance';
    if (!state.mail) {
      state.passwordMode = true;
      state.passwordRegister = state.passwordSignup;
    }
    renderPasswordMode();
    if (els.mailNote) {
      els.mailNote.hidden = false;
      els.mailNote.classList.toggle('warn', !state.mail);
      els.mailNote.textContent = state.mail
        ? 'Le code à 6 chiffres sera envoyé par email.'
        : state.devLogin
          ? "L'envoi réel n'est pas configuré sur cette instance : le code s'affichera après validation."
          : "L'envoi d'email n'est pas configuré. Utilise le compte de démonstration ci-dessous.";
    }
  } catch {
    state.google = false;
    state.discord = false;
    state.github = false;
    applySocialButtons();
  }

  (state.passwordMode ? els.passwordEmail : els.email).focus();
})();
