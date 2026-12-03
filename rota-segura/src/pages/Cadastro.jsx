import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authService } from '../services/authService';
import './Login.css';

export default function Cadastro({ redirectTo = '/selecionar-perfil', onSwitchToLogin }) {
    const navigate = useNavigate();

    const [nome, setNome] = useState('');
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [confirmarSenha, setConfirmarSenha] = useState('');
    const [mostrarSenha, setMostrarSenha] = useState(false);

    const [erro, setErro] = useState('');
    const [sucesso, setSucesso] = useState('');
    const [carregando, setCarregando] = useState(false);

    const validarEmail = (emailStr) => {
        const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return regex.test(emailStr.trim());
    };

    const validarSenhaSegura = (senhaStr) => {
        return senhaStr.length >= 8;
    };

    const handleTabLogin = () => {
        if (typeof onSwitchToLogin === 'function') {
            onSwitchToLogin();
            return;
        }
        navigate('/login');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErro('');
        setSucesso('');

        const nomeFormatado = nome.trim();
        const emailFormatado = email.trim().toLowerCase();

        if (!nomeFormatado || !emailFormatado || !senha || !confirmarSenha) {
            setErro('Por favor, preencha todos os campos obrigatórios.');
            return;
        }

        if (!validarEmail(emailFormatado)) {
            setErro('Informe um endereço de e-mail válido.');
            return;
        }

        if (!validarSenhaSegura(senha)) {
            setErro('A senha deve conter no mínimo 8 caracteres.');
            return;
        }

        if (senha !== confirmarSenha) {
            setErro('As senhas não coincidem. Verifique e tente novamente.');
            return;
        }

        try {
            setCarregando(true);

            const response = await authService.cadastrar({
                nome: nomeFormatado,
                email: emailFormatado,
                senha,
            });

            const payload = response?.data ?? response;
            const token = payload?.accesstoken || payload?.accessToken;

            if (token) {
                localStorage.setItem('@RotaSegura:token', token);
                localStorage.setItem('@RotaSegura:accessToken', token);
            }

            if (payload?.usuario) {
                localStorage.setItem('@RotaSegura:user', JSON.stringify(payload.usuario));
            }

            const destino = payload?.requiresProfileSelection === false
                ? '/dashboard'
                : redirectTo;

            setSucesso(
                payload?.message ||
                    'Conta criada com sucesso! Prosseguindo para escolher seu perfil...'
            );

            setTimeout(() => {
                navigate(destino, { replace: true });
            }, 1200);
        } catch (err) {
            if (err.response) {
                const status = err.response.status;

                if (status === 409) {
                    setErro(
                        err.response.data?.message ||
                            'Já existe um usuário cadastrado com este e-mail.'
                    );
                } else {
                    setErro(
                        err.response.data?.message ||
                            err.response.data?.erro ||
                            'Ocorreu um erro ao realizar o cadastro. Tente novamente.'
                    );
                }
            } else {
                setErro(
                    'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.'
                );
            }
        } finally {
            setCarregando(false);
        }
    };

    return (
        <div className="login-split-container">
            <div className="login-left-pane">
                <div className="brand-header">
                    <div className="logo-shield" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor">
                            <path d="M12 2L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-3zm0 2.18l7 2.33v4.99c0 4.67-3.13 9.01-7 10.18-3.87-1.17-7-5.51-7-10.18V6.51l7-2.33z"/>
                        </svg>
                    </div>
                    <span className="brand-title">RotaSegura</span>
                </div>

                <div className="hero-content">
                    <h1>
                        Crie sua conta. <br />
                        Junte-se à nossa rede.
                    </h1>
                    <p>
                        Cadastre-se para gerenciar e acompanhar o transporte escolar com praticidade e total segurança.
                    </p>
                </div>

                <div className="hero-illustration-box">
                    <div className="route-map-mock">
                        <div className="pin school" title="Escola">🏫</div>
                        <div className="route-line"></div>
                        <div className="van-icon" title="Van escolar">🚐</div>
                        <div className="pin home" title="Casa">🏠</div>
                    </div>
                </div>

                <div className="security-footer-badge">
                    <div className="lock-icon" aria-hidden="true">🔒</div>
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
                            aria-selected={false}
                            className="card-auth-tab"
                            onClick={handleTabLogin}
                            disabled={carregando}
                        >
                            Entrar
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={true}
                            className="card-auth-tab active"
                            disabled={carregando}
                        >
                            Criar conta
                        </button>
                    </div>

                    <div className="card-body-content">
                        <div className="card-titles">
                            <h3>Criar uma conta</h3>
                            <p>Preencha os dados abaixo para cadastrar-se no sistema.</p>
                        </div>

                        {sucesso && (
                            <div
                                className="alert-success"
                                role="status"
                                style={{
                                    backgroundColor: '#dcfce7',
                                    color: '#166534',
                                    padding: '0.75rem',
                                    borderRadius: '8px',
                                    marginBottom: '1.25rem',
                                    fontSize: '0.85rem',
                                    border: '1px solid #bbf7d0'
                                }}
                            >
                                {sucesso}
                            </div>
                        )}

                        {erro && (
                            <div className="alert-error" role="alert">
                                {erro}
                            </div>
                        )}

                        <form onSubmit={handleSubmit} noValidate className="form-panel-fade">
                            <div className="input-field-group">
                                <label htmlFor="nome">Nome Completo</label>
                                <div className="input-with-icon">
                                    <span className="field-icon" aria-hidden="true">👤</span>
                                    <input
                                        id="nome"
                                        name="nome"
                                        type="text"
                                        placeholder="Seu nome completo"
                                        value={nome}
                                        onChange={(e) => {
                                            setNome(e.target.value);
                                            if (erro) setErro('');
                                        }}
                                        disabled={carregando || !!sucesso}
                                        required
                                    />
                                </div>
                            </div>

                            <div className="input-field-group">
                                <label htmlFor="email">Email</label>
                                <div className="input-with-icon">
                                    <span className="field-icon" aria-hidden="true">✉️</span>
                                    <input
                                        id="email"
                                        name="email"
                                        type="email"
                                        placeholder="seu@email.com"
                                        autoComplete="email"
                                        value={email}
                                        onChange={(e) => {
                                            setEmail(e.target.value);
                                            if (erro) setErro('');
                                        }}
                                        disabled={carregando || !!sucesso}
                                        required
                                    />
                                </div>
                            </div>

                            <div className="input-field-group">
                                <label htmlFor="senha">Senha</label>
                                <div className="input-with-icon">
                                    <span className="field-icon" aria-hidden="true">🔒</span>
                                    <input
                                        id="senha"
                                        name="senha"
                                        type={mostrarSenha ? 'text' : 'password'}
                                        placeholder="Mínimo 8 caracteres"
                                        value={senha}
                                        onChange={(e) => {
                                            setSenha(e.target.value);
                                            if (erro) setErro('');
                                        }}
                                        disabled={carregando || !!sucesso}
                                        required
                                    />
                                    <button
                                        type="button"
                                        className="toggle-password-btn"
                                        onClick={() => setMostrarSenha((ant) => !ant)}
                                        aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                                        disabled={carregando || !!sucesso}
                                    >
                                        {mostrarSenha ? '🙈' : '👁️'}
                                    </button>
                                </div>
                            </div>

                            <div className="input-field-group">
                                <label htmlFor="confirmarSenha">Confirmar Senha</label>
                                <div className="input-with-icon">
                                    <span className="field-icon" aria-hidden="true">🔒</span>
                                    <input
                                        id="confirmarSenha"
                                        name="confirmarSenha"
                                        type={mostrarSenha ? 'text' : 'password'}
                                        placeholder="Repita sua senha"
                                        value={confirmarSenha}
                                        onChange={(e) => {
                                            setConfirmarSenha(e.target.value);
                                            if (erro) setErro('');
                                        }}
                                        disabled={carregando || !!sucesso}
                                        required
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                className="btn-login-primary"
                                disabled={carregando || !!sucesso}
                            >
                                {carregando ? 'Cadastrando...' : 'Criar Conta'}
                            </button>
                        </form>

                        <div className="divider-or" style={{ margin: '1.5rem 0 1rem 0' }}>ou</div>

                        <Link to="/login" className="btn-create-account-outline">
                            Já possui uma conta? Log in
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}