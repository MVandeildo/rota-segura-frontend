import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import api from '../services/api';
import './Dashboard.css';

function limparSessaoSidebar() {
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

export default function Sidebar() {
    const navigate = useNavigate();
    const location = useLocation();

    const handleLogout = async () => {
        let mensagem = 'Logout realizado com sucesso!';

        try {
            const res = await api.post('/api/auth/logout');
            if (res?.data?.message) {
                mensagem = res.data.message;
            }
        } catch {
            // Mantém o encerramento local mesmo se a API não responder
        }

        limparSessaoSidebar();
        sessionStorage.setItem('@RotaSegura:logoutMessage', mensagem);
        navigate('/', {
            replace: true,
            state: { logoutMessage: mensagem },
        });
    };

    const isActive = (path) => (location.pathname === path ? 'nav-item active' : 'nav-item');

    return (
        <aside className="dashboard-sidebar">
            <div className="sidebar-logo">
                <h2>RotaSegura</h2>
            </div>

            <nav className="sidebar-nav">
                <Link to="/dashboard" className={isActive('/dashboard')}>
                    <span className="nav-icon">🏠</span> Início
                </Link>
                <Link to="/rotas" className={isActive('/rotas')}>
                    <span className="nav-icon">🚌</span> Rotas
                </Link>
                <Link to="/escolas" className={isActive('/escolas')}>
                    <span className="nav-icon">🏫</span> Escolas
                </Link>
                <Link to="/estudantes" className={isActive('/estudantes')}>
                    <span className="nav-icon">👤</span> Estudantes
                </Link>
                <Link to="/historico" className={isActive('/historico')}>
                    <span className="nav-icon">📋</span> Histórico
                </Link>
                <Link to="/acompanhamento" className={isActive('/acompanhamento')}>
                    <span className="nav-icon">📍</span> Acompanhamento
                </Link>
                <Link to="/pagamentos" className={isActive('/pagamentos')}>
                    <span className="nav-icon">💳</span> Pagamentos
                </Link>
                <Link to="/notificacoes" className={isActive('/notificacoes')}>
                    <span className="nav-icon">🔔</span> Notificações
                </Link>
                <Link to="/perfil" className={isActive('/perfil')}>
                    <span className="nav-icon">⚙️</span> Perfil
                </Link>
                <Link to="/suporte" className={isActive('/suporte')}>
                    <span className="nav-icon">💬</span> Suporte
                </Link>

                <button
                    type="button"
                    onClick={handleLogout}
                    className="nav-item btn-logout"
                >
                    <span className="nav-icon">🚪</span> Sair
                </button>
            </nav>
        </aside>
    );
}