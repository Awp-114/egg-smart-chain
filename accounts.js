/* 本地静态站体验账号。云端部署需由服务端承担身份认证和权限校验。 */
class LocalAccounts {
  constructor(persistent = window.localStorage, temporary = window.sessionStorage) {
    this.persistent = persistent;
    this.temporary = temporary;
    this.usersKey = 'egg-accounts-v1';
    this.sessionKey = 'egg-session-v1';
  }

  readUsers() {
    const users = JSON.parse(this.persistent.getItem(this.usersKey) || '[]');
    if (!Array.isArray(users)) throw new Error('账号数据读取失败，请使用原浏览器重新打开。');
    return users;
  }

  async digest(password, salt) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bytes = new Uint8Array(await crypto.subtle.deriveBits({
      name: 'PBKDF2', hash: 'SHA-256', iterations: 600000,
      salt: Uint8Array.from(atob(salt), (character) => character.charCodeAt(0)),
    }, key, 256));
    return btoa(String.fromCharCode(...bytes));
  }

  async register(email, password) {
    email = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error('请输入有效的邮箱地址。');
    if (password.length < 8 || password.length > 128) throw new Error('密码长度需为 8–128 位。');
    if (this.readUsers().some((user) => user.email === email)) throw new Error('此邮箱已注册，请切换到登录。');
    const salt = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
    const passwordHash = await this.digest(password, salt);
    // 密码派生期间可能有其他标签页注册账号，写入前重新读取。
    const users = this.readUsers();
    if (users.some((user) => user.email === email)) throw new Error('此邮箱已注册，请切换到登录。');
    const user = {id: crypto.randomUUID(), email, salt, passwordHash, username: '', phone: ''};
    users.push(user);
    this.persistent.setItem(this.usersKey, JSON.stringify(users));
    return user;
  }

  async login(email, password) {
    const user = this.readUsers().find((account) => account.email === email.trim().toLowerCase());
    if (!user || await this.digest(password, user.salt) !== user.passwordHash) throw new Error('邮箱或密码有误，请重新输入。');
    return user;
  }

  startSession(user, remember) {
    const session = {userId: user.id, expiresAt: Date.now() + (remember ? 30 : 1) * 86400000};
    this.logout();
    (remember ? this.persistent : this.temporary).setItem(this.sessionKey, JSON.stringify(session));
  }

  currentUser() {
    const raw = this.temporary.getItem(this.sessionKey) || this.persistent.getItem(this.sessionKey);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session || !Number.isFinite(session.expiresAt) || session.expiresAt <= Date.now()) {
      this.logout();
      return null;
    }
    return this.readUsers().find((user) => user.id === session.userId) || null;
  }

  saveProfile(username, phone) {
    const current = this.currentUser();
    if (!current) throw new Error('登录已过期，请重新登录。');
    username = username.trim();
    phone = phone.trim();
    if (!username || username.length > 30) throw new Error('用户名需为 1–30 个字符。');
    if (phone && !/^\+?[\d\s()\-]{5,30}$/.test(phone)) throw new Error('请检查联系电话，支持数字、空格、括号和连字符。');
    const users = this.readUsers();
    const user = users.find((account) => account.id === current.id);
    user.username = username;
    user.phone = phone;
    this.persistent.setItem(this.usersKey, JSON.stringify(users));
    return user;
  }

  logout() {
    this.persistent.removeItem(this.sessionKey);
    this.temporary.removeItem(this.sessionKey);
  }
}
