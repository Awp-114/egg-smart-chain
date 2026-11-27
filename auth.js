(() => {
  const select = (selector) => document.querySelector(selector);
  const form = select('#auth-form');
  const dialog = select('#profile-dialog');
  let mode = 'login';
  let user = null;
  let accounts;

  function setMode(nextMode) {
    mode = nextMode;
    const registering = mode === 'register';
    select('#auth-title').textContent = registering ? '创建你的账号' : '欢迎回来';
    select('#auth-subtitle').textContent = registering ? '使用邮箱注册，开始你的共益经营。' : '登录账号，继续管理你的经营计划。';
    select('#login-tab').setAttribute('aria-pressed', String(!registering));
    select('#register-tab').setAttribute('aria-pressed', String(registering));
    select('#confirm-field').hidden = !registering;
    select('#auth-confirm').required = registering;
    select('#auth-password').autocomplete = registering ? 'new-password' : 'current-password';
    select('#auth-password').value = '';
    select('#auth-confirm').value = '';
    select('#auth-message').textContent = '';
    select('#auth-submit').textContent = registering ? '注册并继续' : '登录';
  }

  function renderIdentity() {
    const name = user.username || user.email.split('@')[0];
    select('#welcome-username').textContent = name;
    select('#sidebar-username').textContent = name;
    select('#sidebar-email').textContent = user.email;
    document.querySelectorAll('[data-user-avatar]').forEach((avatar) => {
      avatar.textContent = [...name][0].toUpperCase();
    });
  }

  function openProfile() {
    select('#profile-email').value = user.email;
    select('#profile-username').value = user.username;
    select('#profile-phone').value = user.phone;
    select('#profile-message').textContent = '';
    select('#profile-description').textContent = user.username ? '更新你的称呼与联系方式。' : '填写用户名，首页将展示你的专属欢迎语。';
    select('#close-profile').hidden = !user.username;
    select('#profile-submit').textContent = user.username ? '保存资料' : '保存并进入系统';
    if (!dialog.open) dialog.showModal();
    select('#profile-username').focus();
  }

  function enterWorkspace() {
    select('#auth-screen').hidden = true;
    select('#workspace').hidden = false;
    select('#workspace').inert = false;
    form.reset();
    renderIdentity();
    if (!user.username) openProfile();
  }

  function showLogin() {
    user = null;
    if (dialog.open) dialog.close();
    select('#ai-drawer').classList.remove('open');
    select('#workspace').hidden = true;
    select('#workspace').inert = true;
    select('#auth-screen').hidden = false;
    select('#auth-password').type = 'password';
    select('#toggle-password').textContent = '显示';
    select('#toggle-password').setAttribute('aria-pressed', 'false');
    select('#toggle-password').setAttribute('aria-label', '显示密码');
    form.reset();
    setMode('login');
    select('#auth-email').focus();
  }

  select('#login-tab').addEventListener('click', () => setMode('login'));
  select('#register-tab').addEventListener('click', () => setMode('register'));
  select('#toggle-password').addEventListener('click', () => {
    const input = select('#auth-password');
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    select('#toggle-password').textContent = visible ? '隐藏' : '显示';
    select('#toggle-password').setAttribute('aria-label', visible ? '隐藏密码' : '显示密码');
    select('#toggle-password').setAttribute('aria-pressed', String(visible));
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    select('#auth-message').textContent = '';
    const password = select('#auth-password').value;
    if (mode === 'register' && password !== select('#auth-confirm').value) {
      select('#auth-message').textContent = '两次输入的密码不一致。';
      return;
    }
    const controls = [...form.querySelectorAll('input, button'), select('#login-tab'), select('#register-tab')];
    controls.forEach((control) => { control.disabled = true; });
    select('#auth-submit').textContent = '正在处理…';
    try {
      if (!accounts) throw new Error('当前浏览器存储不可用，请允许网站存储后重试。');
      if (!window.crypto?.subtle) throw new Error('请使用 HTTPS 网站地址或 localhost 打开，以启用账号密码保护。');
      const email = select('#auth-email').value;
      const account = mode === 'register' ? await accounts.register(email, password) : await accounts.login(email, password);
      accounts.startSession(account, select('#remember-login').checked);
      user = account;
      enterWorkspace();
    } catch (error) {
      select('#auth-message').textContent = error.message || '操作失败，请重试。';
    } finally {
      controls.forEach((control) => { control.disabled = false; });
      select('#auth-submit').textContent = mode === 'register' ? '注册并继续' : '登录';
    }
  });

  select('#profile-form').addEventListener('submit', (event) => {
    event.preventDefault();
    try {
      user = accounts.saveProfile(select('#profile-username').value, select('#profile-phone').value);
      renderIdentity();
      dialog.close();
      showToast('个人资料已保存');
    } catch (error) {
      select('#profile-message').textContent = error.message || '保存失败，请重试。';
    }
  });
  select('#close-profile').addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', (event) => { if (!user?.username) event.preventDefault(); });
  select('#edit-profile').addEventListener('click', openProfile);
  select('#top-profile').addEventListener('click', openProfile);
  select('#logout-button').addEventListener('click', () => {
    try {
      accounts.logout();
      showLogin();
    } catch (error) { showToast('退出失败，请允许浏览器存储后重试。'); }
  });
  window.addEventListener('storage', (event) => {
    if (![accounts?.usersKey, accounts?.sessionKey].includes(event.key) && event.key !== null) return;
    try {
      user = accounts.currentUser();
      if (user) { enterWorkspace(); } else { showLogin(); }
    } catch (error) { showLogin(); }
  });

  window.setInterval(() => {
    if (!user) return;
    try {
      if (!accounts.currentUser()) showLogin();
    } catch (error) { showLogin(); }
  }, 60000);

  try {
    accounts = new LocalAccounts();
    user = accounts.currentUser();
    if (user) enterWorkspace();
  } catch (error) {
    select('#auth-message').textContent = '账号数据暂时无法读取，请检查浏览器存储设置。';
  }
})();
