import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../services/authService';
import './Login.css';

const OPCOES_PERFIL = [
    {
        valor: 'RESPONSAVEL',
        titulo: 'Sou Responsável',
        icone: '👨‍👩‍👧',
        descricao:
            'Acompanhe o trajeto da van, embarque e desembarque dos alunos e notificações em tempo real.',
    },
    {
        valor: 'MOTORISTA',
        titulo: 'Sou Motorista',
        icone: '🚐',
        descricao:
            'Gerencie rotas, registre presença dos estudantes e compartilhe a localização do veículo durante as viagens.',
    },
];

export default function SelecionarPerfil() {
    const navigate = useNavigate();

    const [perfilSelecionado, setPerfilSelecionado] = useState('');
    const [erro, setErro] = useState('');
    const [salvando, setSalvando] = useState(false);

    const handleConfirmar = async (e) => {
        e.preventDefault();
        setErro('');

        if (!perfilSelecionado) {
            setErro('Selecione se você é Responsável ou Motorista para continuar.');
            return;
        }

        try {
            setSalvando(true);

            const resposta = await authService.definirPerfil(perfilSelecionado);
            const payload = resposta?.data ?? resposta;

            const usuarioAtual = JSON.parse(localStorage.getItem('@RotaSegura:user') || '{}');
            const usuarioAtualizado = {
                ...usuarioAtual,
                ...(payload?.usuario || {}),
                perfil: payload?.usuario?.perfil || perfilSelecionado,
            };
            localStorage.setItem('@RotaSegura:user', JSON.stringify(usuarioAtualizado));
            localStorage.removeItem('@RotaSegura:token');
            localStorage.removeItem('@RotaSegura:accessToken');
            navigate('/login', { replace: true });
        } catch (err) {
            const mensagemServidor =
                err?.response?.data?.message ||
                err?.response?.data?.erro ||
                err?.message;

            setErro(
                mensagemServidor ||
                    'Não foi possível salvar o perfil selecionado. Tente novamente.'
            );
        } finally {
            setSalvando(false);
        }
    };

    return (
        <div className="login-split-container">
            <div className="login-left-pane">
                <div className="brand-header">
                    <div className="logo-shield" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor">
                            <path d="M12 2L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-3zm0 2.18l7 2.33v4.99c0 4.67-3.13 9.01-7 10.18-3.87-1.17-7-5.51-7-10.18V6.51l7-2.33z" />
                        </svg>
                    </div>
                    <span className="brand-title">RotaSegura</span>
                </div>

                <div className="hero-content">
                    <h1>
                        Escolha o seu perfil. <br />
                        Personalize sua experiência.
                    </h1>
                    <p>
                        Defina como você utilizará o RotaSegura antes de acessar sua conta na tela de login.
                    </p>
                </div>

                <div className="security-footer-badge">
                    <div className="lock-icon" aria-hidden="true">🔒</div>
                    <div className="security-text">
                        <strong>Seu acesso é protegido com tecnologia segura e confiável.</strong>
                        <span>Você poderá prosseguir para o login assim que confirmar o perfil.</span>
                    </div>
                </div>
            </div>

            <div className="login-right-pane">
                <div className="login-card-modern">
                    <div className="card-body-content">
                        <div className="card-titles">
                            <h3>Como você vai usar o RotaSegura?</h3>
                            <p>Selecione uma das opções abaixo para concluir seu cadastro inicial.</p>
                        </div>

                        {erro && (
                            <div className="alert-error" role="alert">
                                {erro}
                            </div>
                        )}

                        <form onSubmit={handleConfirmar} className="form-panel-fade">
                            <div
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.85rem',
                                    marginBottom: '1.25rem',
                                }}
                            >
                                {OPCOES_PERFIL.map((opcao) => {
                                    const ativa = perfilSelecionado === opcao.valor;

                                    return (
                                        <button
                                            key={opcao.valor}
                                            type="button"
                                            onClick={() => {
                                                setPerfilSelecionado(opcao.valor);
                                                if (erro) setErro('');
                                            }}
                                            disabled={salvando}
                                            aria-pressed={ativa}
                                            style={{
                                                textAlign: 'left',
                                                padding: '1rem',
                                                borderRadius: '10px',
                                                cursor: 'pointer',
                                                border: ativa
                                                    ? '2px solid #2563EB'
                                                    : '1px solid #cbd5e1',
                                                backgroundColor: ativa ? '#eff6ff' : '#ffffff',
                                                transition: 'all 0.15s ease',
                                            }}
                                        >
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '0.5rem',
                                                    fontWeight: 700,
                                                    fontSize: '1rem',
                                                    color: '#142D4E',
                                                    marginBottom: '0.35rem',
                                                }}
                                            >
                                                <span aria-hidden="true">{opcao.icone}</span>
                                                <span>{opcao.titulo}</span>
                                            </div>
                                            <p
                                                style={{
                                                    margin: 0,
                                                    fontSize: '0.875rem',
                                                    lineHeight: 1.45,
                                                    color: '#475569',
                                                }}
                                            >
                                                {opcao.descricao}
                                            </p>
                                        </button>
                                    );
                                })}
                            </div>

                            <button
                                type="submit"
                                className="btn-login-primary"
                                disabled={salvando || !perfilSelecionado}
                            >
                                {salvando ? 'Salvando perfil...' : 'Confirmar e ir para o login'}
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}