import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../services/authService';
import './Login.css';

const ShieldIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

const MailIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="20" height="16" x="2" y="4" rx="2" />
    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
  </svg>
);

const LockIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

const UserIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const EyeIcon = ({ open }) =>
  open ? (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  ) : (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );

const ArrowRightIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m9 18 6-6-6-6" />
  </svg>
);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Login({
  onLogin,
  onRegister,
  onForgotPassword,
  defaultTab = 'login',
  profileRoute = '/selecionar-perfil',
  dashboardRoute = '/dashboard',
}) {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState(defaultTab);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [showLoginPass, setShowLoginPass] = useState(false);
  const [showRegPass, setShowRegPass] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);

  const [loginData, setLoginData] = useState({
    email: '',
    senha: '',
    rememberMe: false,
  });
  const [loginErrors, setLoginErrors] = useState({});

  const [registerData, setRegisterData] = useState({
    fullName: '',
    email: '',
    senha: '',
    confirmarSenha: '',
    acceptTerms: false,
  });
  const [registerErrors, setRegisterErrors] = useState({});

  const switchTab = (tab) => {
    setActiveTab(tab);
    setFeedback(null);
    setLoginErrors({});
    setRegisterErrors({});
  };

  const handleForgotClick = () => {
    if (typeof onForgotPassword === 'function') {
      onForgotPassword();
      return;
    }
    navigate('/recuperar-senha');
  };

  const validateLogin = () => {
    const errors = {};
    if (!loginData.email.trim()) {
      errors.email = 'Informe seu e-mail.';
    } else if (!EMAIL_REGEX.test(loginData.email.trim())) {
      errors.email = 'Digite um e-mail válido.';
    }

    if (!loginData.senha) {
      errors.senha = 'Informe sua senha.';
    }

    setLoginErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validateRegister = () => {
    const errors = {};
    if (!registerData.fullName.trim() || registerData.fullName.trim().split(/\s+/).length < 2) {
      errors.fullName = 'Informe seu nome completo.';
    }

    if (!registerData.email.trim()) {
      errors.email = 'Informe seu e-mail.';
    } else if (!EMAIL_REGEX.test(registerData.email.trim())) {
      errors.email = 'Digite um e-mail válido.';
    }

    if (!registerData.senha) {
      errors.senha = 'Crie uma senha.';
    } else if (registerData.senha.length < 8) {
      errors.senha = 'A senha deve conter no mínimo 8 caracteres.';
    }

    if (!registerData.confirmarSenha) {
      errors.confirmarSenha = 'Confirme sua senha.';
    } else if (registerData.senha !== registerData.confirmarSenha) {
      errors.confirmarSenha = 'As senhas não coincidem.';
    }

    if (!registerData.acceptTerms) {
      errors.acceptTerms = 'Aceite os termos de uso e política de privacidade.';
    }

    setRegisterErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const persistAuthData = (authPayload, email, rememberMe) => {
    const payload = authPayload?.data ?? authPayload;
    const storage = rememberMe ? localStorage : sessionStorage;
    storage.setItem('@RotaSegura:loginEmail', email);

    const accessToken = payload?.accesstoken || payload?.accessToken || payload?.token;
    if (accessToken) {
      storage.setItem('@RotaSegura:token', accessToken);
      storage.setItem('@RotaSegura:accessToken', accessToken);
      localStorage.setItem('@RotaSegura:token', accessToken);
      localStorage.setItem('@RotaSegura:accessToken', accessToken);
    }

    const userObj = payload?.user || payload?.usuario;
    if (userObj) {
      storage.setItem('@RotaSegura:user', JSON.stringify(userObj));
      localStorage.setItem('@RotaSegura:user', JSON.stringify(userObj));
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);
    if (!validateLogin()) return;

    const emailFormatado = loginData.email.trim().toLowerCase();

    try {
      setLoading(true);

      let data;
      if (typeof onLogin === 'function') {
        data = await onLogin({
          email: emailFormatado,
          senha: loginData.senha,
          password: loginData.senha,
          rememberMe: loginData.rememberMe,
        });
      } else if (typeof authService?.signin === 'function') {
        const res = await authService.signin({
          email: emailFormatado,
          senha: loginData.senha,
        });
        data = res?.data ?? res;
      } else if (typeof authService?.login === 'function') {
        const res = await authService.login({
          email: emailFormatado,
          senha: loginData.senha,
        });
        data = res?.data ?? res;
      } else {
        setFeedback({ type: 'error', message: 'Serviço de login não configurado.' });
        return;
      }

      persistAuthData(data, emailFormatado, loginData.rememberMe);
      navigate(dashboardRoute, { replace: true });
    } catch (err) {
      if (err?.response) {
        setFeedback({
          type: 'error',
          message:
            err.response.data?.message ||
            err.response.data?.erro ||
            'E-mail ou senha inválidos.',
        });
      } else {
        setFeedback({
          type: 'error',
          message: err?.message || 'Não foi possível conectar ao servidor. Tente novamente.',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);
    if (!validateRegister()) return;

    const nomeFormatado = registerData.fullName.trim();
    const emailFormatado = registerData.email.trim().toLowerCase();

    try {
      setLoading(true);

      let data;
      if (typeof onRegister === 'function') {
        data = await onRegister({
          nome: nomeFormatado,
          email: emailFormatado,
          senha: registerData.senha,
          password: registerData.senha,
        });
      } else if (typeof authService?.signup === 'function') {
        const res = await authService.signup({
          nome: nomeFormatado,
          email: emailFormatado,
          senha: registerData.senha,
        });
        data = res?.data ?? res;
      } else if (typeof authService?.cadastrar === 'function') {
        const res = await authService.cadastrar({
          nome: nomeFormatado,
          email: emailFormatado,
          senha: registerData.senha,
        });
        data = res?.data ?? res;
      } else {
        setFeedback({ type: 'error', message: 'Serviço de cadastro não configurado.' });
        return;
      }

      const payload = data?.data ?? data;
      const token = payload?.accesstoken || payload?.accessToken || payload?.token;
      if (token) {
        localStorage.setItem('@RotaSegura:token', token);
        localStorage.setItem('@RotaSegura:accessToken', token);
      }

      if (payload?.usuario) {
        localStorage.setItem('@RotaSegura:user', JSON.stringify(payload.usuario));
      }

      setRegisterData({
        fullName: '',
        email: '',
        senha: '',
        confirmarSenha: '',
        acceptTerms: false,
      });

      setFeedback({
        type: 'success',
        message: payload?.message || 'Conta criada com sucesso! Selecione seu perfil para continuar.',
      });

      setTimeout(() => {
        navigate(profileRoute, { replace: true });
      }, 1000);
    } catch (err) {
      if (err?.response) {
        const status = err.response.status;
        if (status === 409) {
          setFeedback({
            type: 'error',
            message:
              err.response.data?.message ||
              'Já existe um usuário cadastrado com este e-mail.',
          });
        } else {
          setFeedback({
            type: 'error',
            message:
              err.response.data?.message ||
              err.response.data?.erro ||
              'Não foi possível criar sua conta.',
          });
        }
      } else {
        setFeedback({
          type: 'error',
          message: err?.message || 'Não foi possível conectar ao servidor. Tente novamente.',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-split-container">
      <div className="login-left-pane">
        <div className="brand-header">
          <div className="logo-shield">
            <ShieldIcon />
          </div>
          <span className="brand-title">RotaSegura</span>
        </div>

        <div className="hero-content">
          <h1>
            Rotas seguras.
            <br />
            Alunos protegidos.
          </h1>
          <p>
            Gerencie o transporte escolar com mais segurança, organização e tranquilidade para todos.
          </p>

          <div className="hero-illustration-box">
            <div className="route-map-mock">
              <div className="route-line" />
              <div className="pin school" title="Escola">🏫</div>
              <div className="van-icon" title="Transporte Escolar">🚐</div>
              <div className="pin home" title="Residência">🏠</div>
            </div>
          </div>
        </div>

        <div className="security-footer-badge">
          <span className="lock-icon">🔒</span>
          <div className="security-text">
            <strong>Seu acesso é protegido com tecnologia segura e confiável.</strong>
            <span>Seus dados e informações estão sempre protegidos.</span>
          </div>
        </div>
      </div>

      <div className="login-right-pane">
        <div className="login-card-modern">
          <div className="card-auth-tabs" role="tablist" aria-label="Alternar entre entrar e criar conta">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'login'}
              className={`card-auth-tab ${activeTab === 'login' ? 'active' : ''}`}
              onClick={() => switchTab('login')}
              disabled={loading}
            >
              Entrar
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'register'}
              className={`card-auth-tab ${activeTab === 'register' ? 'active' : ''}`}
              onClick={() => switchTab('register')}
              disabled={loading}
            >
              Criar conta
            </button>
          </div>

          <div className="card-body-content">
            {feedback && (
              <div
                role="alert"
                className={feedback.type === 'error' ? 'alert-error' : 'alert-success'}
              >
                {feedback.message}
              </div>
            )}

            {activeTab === 'login' ? (
              <form onSubmit={handleLoginSubmit} noValidate className="form-panel-fade" key="login">
                <div className="card-titles">
                  <h3>Bem-vindo de volta!</h3>
                  <p>Entre para gerenciar seu transporte escolar</p>
                </div>

                <div className="input-field-group">
                  <label htmlFor="rs-login-email">E-mail</label>
                  <div className="input-with-icon">
                    <span className="field-icon">
                      <MailIcon />
                    </span>
                    <input
                      id="rs-login-email"
                      type="email"
                      autoComplete="email"
                      placeholder="seu@email.com"
                      value={loginData.email}
                      onChange={(e) => {
                        setLoginData({ ...loginData, email: e.target.value });
                        if (loginErrors.email) setLoginErrors({ ...loginErrors, email: null });
                      }}
                      className={loginErrors.email ? 'input-error' : ''}
                      disabled={loading}
                    />
                  </div>
                  {loginErrors.email && <span className="field-error-msg">{loginErrors.email}</span>}
                </div>

                <div className="input-field-group">
                  <label htmlFor="rs-login-password">Senha</label>
                  <div className="input-with-icon">
                    <span className="field-icon">
                      <LockIcon />
                    </span>
                    <input
                      id="rs-login-password"
                      type={showLoginPass ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Sua senha"
                      value={loginData.senha}
                      onChange={(e) => {
                        setLoginData({ ...loginData, senha: e.target.value });
                        if (loginErrors.senha) setLoginErrors({ ...loginErrors, senha: null });
                      }}
                      className={loginErrors.senha ? 'input-error' : ''}
                      disabled={loading}
                    />
                    <button
                      type="button"
                      className="toggle-password-btn"
                      onClick={() => setShowLoginPass((prev) => !prev)}
                      aria-label={showLoginPass ? 'Ocultar senha' : 'Mostrar senha'}
                      disabled={loading}
                    >
                      <EyeIcon open={showLoginPass} />
                    </button>
                  </div>
                  {loginErrors.senha && <span className="field-error-msg">{loginErrors.senha}</span>}
                </div>

                <div className="form-extra-options">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={loginData.rememberMe}
                      onChange={(e) => setLoginData({ ...loginData, rememberMe: e.target.checked })}
                      disabled={loading}
                    />
                    <span>Lembrar-me</span>
                  </label>

                  <button
                    type="button"
                    className="forgot-link"
                    onClick={handleForgotClick}
                    disabled={loading}
                  >
                    Esqueceu a senha?
                  </button>
                </div>

                <button type="submit" className="btn-login-primary" disabled={loading}>
                  {loading ? (
                    <>
                      <span className="btn-spinner" aria-hidden="true" />
                      <span>Entrando...</span>
                    </>
                  ) : (
                    <>
                      <span>Entrar</span>
                      <ArrowRightIcon />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} noValidate className="form-panel-fade" key="register">
                <div className="card-titles">
                  <h3>Crie sua conta</h3>
                  <p>Cadastre-se para acessar o RotaSegura</p>
                </div>

                <div className="input-field-group">
                  <label htmlFor="rs-reg-name">Nome completo</label>
                  <div className="input-with-icon">
                    <span className="field-icon">
                      <UserIcon />
                    </span>
                    <input
                      id="rs-reg-name"
                      type="text"
                      autoComplete="name"
                      placeholder="Seu nome completo"
                      value={registerData.fullName}
                      onChange={(e) => {
                        setRegisterData({ ...registerData, fullName: e.target.value });
                        if (registerErrors.fullName) setRegisterErrors({ ...registerErrors, fullName: null });
                      }}
                      className={registerErrors.fullName ? 'input-error' : ''}
                      disabled={loading}
                    />
                  </div>
                  {registerErrors.fullName && <span className="field-error-msg">{registerErrors.fullName}</span>}
                </div>

                <div className="input-field-group">
                  <label htmlFor="rs-reg-email">E-mail</label>
                  <div className="input-with-icon">
                    <span className="field-icon">
                      <MailIcon />
                    </span>
                    <input
                      id="rs-reg-email"
                      type="email"
                      autoComplete="email"
                      placeholder="seu@email.com"
                      value={registerData.email}
                      onChange={(e) => {
                        setRegisterData({ ...registerData, email: e.target.value });
                        if (registerErrors.email) setRegisterErrors({ ...registerErrors, email: null });
                      }}
                      className={registerErrors.email ? 'input-error' : ''}
                      disabled={loading}
                    />
                  </div>
                  {registerErrors.email && <span className="field-error-msg">{registerErrors.email}</span>}
                </div>

                <div className="input-field-group">
                  <label htmlFor="rs-reg-password">Senha</label>
                  <div className="input-with-icon">
                    <span className="field-icon">
                      <LockIcon />
                    </span>
                    <input
                      id="rs-reg-password"
                      type={showRegPass ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Mínimo de 8 caracteres"
                      value={registerData.senha}
                      onChange={(e) => {
                        setRegisterData({ ...registerData, senha: e.target.value });
                        if (registerErrors.senha) setRegisterErrors({ ...registerErrors, senha: null });
                      }}
                      className={registerErrors.senha ? 'input-error' : ''}
                      disabled={loading}
                    />
                    <button
                      type="button"
                      className="toggle-password-btn"
                      onClick={() => setShowRegPass((prev) => !prev)}
                      aria-label={showRegPass ? 'Ocultar senha' : 'Mostrar senha'}
                      disabled={loading}
                    >
                      <EyeIcon open={showRegPass} />
                    </button>
                  </div>
                  {registerErrors.senha && <span className="field-error-msg">{registerErrors.senha}</span>}
                </div>

                <div className="input-field-group">
                  <label htmlFor="rs-reg-confirm">Confirmar senha</label>
                  <div className="input-with-icon">
                    <span className="field-icon">
                      <LockIcon />
                    </span>
                    <input
                      id="rs-reg-confirm"
                      type={showRegConfirm ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Repita sua senha"
                      value={registerData.confirmarSenha}
                      onChange={(e) => {
                        setRegisterData({ ...registerData, confirmarSenha: e.target.value });
                        if (registerErrors.confirmarSenha) setRegisterErrors({ ...registerErrors, confirmarSenha: null });
                      }}
                      className={registerErrors.confirmarSenha ? 'input-error' : ''}
                      disabled={loading}
                    />
                    <button
                      type="button"
                      className="toggle-password-btn"
                      onClick={() => setShowRegConfirm((prev) => !prev)}
                      aria-label={showRegConfirm ? 'Ocultar confirmação de senha' : 'Mostrar confirmação de senha'}
                      disabled={loading}
                    >
                      <EyeIcon open={showRegConfirm} />
                    </button>
                  </div>
                  {registerErrors.confirmarSenha && (
                    <span className="field-error-msg">{registerErrors.confirmarSenha}</span>
                  )}
                </div>

                <div className="input-field-group">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={registerData.acceptTerms}
                      onChange={(e) => {
                        setRegisterData({ ...registerData, acceptTerms: e.target.checked });
                        if (registerErrors.acceptTerms) setRegisterErrors({ ...registerErrors, acceptTerms: null });
                      }}
                      disabled={loading}
                    />
                    <span>
                      Concordo com os{' '}
                      <a href="/termos" target="_blank" rel="noreferrer" className="forgot-link">
                        Termos de Uso
                      </a>{' '}
                      e a{' '}
                      <a href="/privacidade" target="_blank" rel="noreferrer" className="forgot-link">
                        Política de Privacidade
                      </a>
                      .
                    </span>
                  </label>
                  {registerErrors.acceptTerms && (
                    <span className="field-error-msg">{registerErrors.acceptTerms}</span>
                  )}
                </div>

                <button type="submit" className="btn-login-primary" disabled={loading}>
                  {loading ? (
                    <>
                      <span className="btn-spinner" aria-hidden="true" />
                      <span>Criando conta...</span>
                    </>
                  ) : (
                    <>
                      <span>Criar minha conta</span>
                      <ArrowRightIcon />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;