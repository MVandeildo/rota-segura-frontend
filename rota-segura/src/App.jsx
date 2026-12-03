import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation, NavLink } from 'react-router-dom';
import Login from './pages/Login';
import Cadastro from './pages/Cadastro';
import SelecionarPerfil from './pages/SelecionarPerfil';
import RecuperarSenha from './pages/RecuperarSenha';
import NovaSenha from './pages/NovaSenha';
import Dashboard from './pages/Dashboard';
import Estudantes from './pages/Estudantes';
import Historico from './pages/Historico';
import AcompanhamentoRotas from './pages/AcompanhamentoDeRotas';
import Pagamentos from './pages/Pagamentos';
import Notificacoes from './pages/Notificacoes';
import Perfil from './pages/Perfil';
import Suporte from './pages/Suporte';
import Rotas from './pages/Rotas';
import Escolas from './pages/Escolas';
import Veiculos from './pages/Veiculos';
import api from './services/api';
import { authService } from './services/authService';
import './App.css';

function limparSessaoLocal() {
  const chavesLocal = [
    '@RotaSegura:token',
    '@RotaSegura:accessToken',
    '@RotaSegura:user',
    '@RotaSegura:userName',
    '@RotaSegura:userRole',
    '@RotaSegura:userPhoto',
    '@RotaSegura:loginEmail',
  ];
  const chavesSession = [
    '@RotaSegura:token',
    '@RotaSegura:accessToken',
    '@RotaSegura:user',
    '@RotaSegura:userName',
    '@RotaSegura:userRole',
    '@RotaSegura:loginEmail',
  ];

  chavesLocal.forEach((chave) => localStorage.removeItem(chave));
  chavesSession.forEach((chave) => sessionStorage.removeItem(chave));
}

function salvarSessao(data, rememberMe = true) {
  const storage = rememberMe ? localStorage : sessionStorage;
  const payload = data?.data ?? data;
  const token = payload?.accesstoken || payload?.accessToken || payload?.token;
  const usuario = payload?.usuario || payload?.user;

  sessionStorage.removeItem('@RotaSegura:logoutMessage');

  if (token) {
    storage.setItem('@RotaSegura:token', token);
    storage.setItem('@RotaSegura:accessToken', token);
    localStorage.setItem('@RotaSegura:token', token);
    localStorage.setItem('@RotaSegura:accessToken', token);
  }

  if (usuario) {
    storage.setItem('@RotaSegura:user', JSON.stringify(usuario));
    localStorage.setItem('@RotaSegura:user', JSON.stringify(usuario));
  }

  return payload;
}

export function MenuNavegacao({ onLogout }) {
  const navigate = useNavigate();

  const handleSair = async () => {
    if (onLogout) {
      onLogout();
      return;
    }

    let mensagem = 'Logout realizado com sucesso!';
    try {
      const res = await api.post('/api/auth/logout');
      if (res?.data?.message) {
        mensagem = res.data.message;
      }
    } catch {
      // Prossegue com o encerramento local mesmo se a API não responder
    }

    limparSessaoLocal();
    sessionStorage.setItem('@RotaSegura:logoutMessage', mensagem);
    navigate('/', {
      replace: true,
      state: { logoutMessage: mensagem },
    });
  };

  const itensMenu = [
    { to: '/dashboard', icon: '🏠', label: 'Início' },
    { to: '/rotas', icon: '🚌', label: 'Rotas' },
    { to: '/escolas', icon: '🏫', label: 'Escolas' },
    { to: '/estudantes', icon: '👤', label: 'Estudantes' },
    { to: '/historico', icon: '📋', label: 'Histórico' },
    { to: '/acompanhamento', icon: '📍', label: 'Acompanhamento' },
    { to: '/pagamentos', icon: '💳', label: 'Pagamentos' },
    { to: '/notificacoes', icon: '🔔', label: 'Notificações' },
    { to: '/perfil', icon: '⚙️', label: 'Perfil' },
    { to: '/suporte', icon: '💬', label: 'Suporte' },
  ];

  return (
    <aside className="dashboard-sidebar">
      <div className="sidebar-logo">
        <h2>RotaSegura</h2>
      </div>
      <nav className="sidebar-nav">
        {itensMenu.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
          >
            <span className="nav-icon">{item.icon}</span> {item.label}
          </NavLink>
        ))}

        <button
          type="button"
          onClick={handleSair}
          className="nav-item btn-logout"
          style={{
            background: 'none',
            border: 'none',
            width: '100%',
            textAlign: 'left',
            cursor: 'pointer',
            color: '#ff6b6b',
            marginTop: 'auto',
            display: 'flex',
            alignItems: 'center',
            padding: '12px 16px',
          }}
        >
          <span className="nav-icon">🚪</span> Sair
        </button>
      </nav>
    </aside>
  );
}

function AuthRouteView({ defaultTab = 'login' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [avisoLogout, setAvisoLogout] = useState('');

  useEffect(() => {
    const msgState = location.state?.logoutMessage;
    const msgStorage = sessionStorage.getItem('@RotaSegura:logoutMessage');
    const mensagemFinal = msgState || msgStorage || '';

    if (mensagemFinal) {
      setAvisoLogout(mensagemFinal);
      sessionStorage.removeItem('@RotaSegura:logoutMessage');
      if (msgState) {
        navigate(location.pathname, { replace: true, state: {} });
      }
    }
  }, [location.pathname, location.state, navigate]);

  const handleLogin = async ({ email, senha, password, rememberMe = true }) => {
    setAvisoLogout('');
    const senhaFinal = senha ?? password;
    const response = await authService.login({ email, senha: senhaFinal });
    salvarSessao(response, rememberMe);

    const storage = rememberMe ? localStorage : sessionStorage;
    storage.setItem('@RotaSegura:loginEmail', email);

    navigate('/dashboard', { replace: true });
    return response;
  };

  const handleRegister = async ({ nome, email, senha, password }) => {
    setAvisoLogout('');
    const senhaFinal = senha ?? password;
    const response = await authService.cadastrar({
      nome,
      email,
      senha: senhaFinal,
    });
    salvarSessao(response, true);

    navigate('/selecionar-perfil', { replace: true });
    return response;
  };

  const handleForgotPassword = () => {
    navigate('/recuperar-senha');
  };

  return (
    <div>
      {avisoLogout && (
        <div
          role="status"
          style={{
            maxWidth: '420px',
            margin: '16px auto 0',
            padding: '12px 16px',
            borderRadius: '8px',
            backgroundColor: '#dcfce7',
            color: '#166534',
            border: '1px solid #bbf7d0',
            fontSize: '14px',
            fontWeight: '600',
            textAlign: 'center',
          }}
        >
          {avisoLogout}
        </div>
      )}

      <Login
        defaultTab={defaultTab}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onForgotPassword={handleForgotPassword}
      />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Autenticação unificada em abas */}
        <Route path="/" element={<AuthRouteView defaultTab="login" />} />
        <Route path="/login" element={<AuthRouteView defaultTab="login" />} />
        <Route path="/cadastro" element={<AuthRouteView defaultTab="register" />} />

        {/* Seleção de perfil após cadastro (redireciona para /login ao concluir) */}
        <Route path="/selecionar-perfil" element={<SelecionarPerfil />} />

        {/* Rotas legadas */}
        <Route path="/login-legado" element={<Login />} />
        <Route path="/cadastro-legado" element={<Cadastro />} />

        {/* Recuperação e redefinição de senha */}
        <Route path="/recuperar-senha" element={<RecuperarSenha />} />
        <Route path="/redefinir-senha" element={<NovaSenha />} />

        {/* Rotas principais */}
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/rotas" element={<Rotas />} />
        <Route path="/escolas" element={<Escolas />} />
        <Route path="/estudantes" element={<Estudantes />} />
        <Route path="/acompanhamento" element={<AcompanhamentoRotas />} />
        <Route path="/pagamentos" element={<Pagamentos />} />
        <Route path="/veiculos" element={<Veiculos />} />
        <Route path="/historico" element={<Historico />} />
        <Route path="/notificacoes" element={<Notificacoes />} />
        <Route path="/perfil" element={<Perfil />} />
        <Route path="/suporte" element={<Suporte />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}