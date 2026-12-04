import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import Sidebar from '../pages/Sidebar';
import './Dashboard.css';

function lerUsuarioArmazenado() {
    const fontes = [
        localStorage.getItem('@RotaSegura:user'),
        sessionStorage.getItem('@RotaSegura:user'),
    ];

    for (const bruto of fontes) {
        if (!bruto) continue;
        try {
            const parsed = JSON.parse(bruto);
            const usuario = parsed?.usuario ?? parsed?.user ?? parsed;
            if (usuario && typeof usuario === 'object' && (usuario.id || usuario.nome || usuario.email || usuario.perfil)) {
                return usuario;
            }
        } catch {
            // Ignora JSON malformado
        }
    }

    return null;
}

function obterFotoSalva(usuario = null) {
    const direta = localStorage.getItem('@RotaSegura:userPhoto');
    if (direta) return direta;

    if (usuario?.foto_url || usuario?.avatar_url) {
        return usuario.foto_url || usuario.avatar_url;
    }

    const armazenado = lerUsuarioArmazenado();
    return armazenado?.foto_url || armazenado?.avatar_url || '';
}

function formatarPerfilLabel(perfil) {
    if (!perfil || typeof perfil !== 'string') return 'Responsável';
    const normalizado = perfil.trim().toUpperCase();
    if (normalizado === 'RESPONSAVEL') return 'Responsável';
    if (normalizado === 'MOTORISTA') return 'Motorista';
    return perfil.toLowerCase();
}

function pertenceAoUsuario(aluno, usuarioId) {
    if (!usuarioId || !aluno || typeof aluno !== 'object') return false;

    const donoId =
        aluno.responsavel_id ??
        aluno.responsavelId ??
        aluno.usuario_id ??
        aluno.usuarioId ??
        aluno.user_id ??
        aluno.userId ??
        null;

    if (donoId === null || donoId === undefined || donoId === '') {
        return false;
    }

    return Number(donoId) === Number(usuarioId);
}

function extrairLista(payload, chaves = []) {
    if (Array.isArray(payload)) return payload;
    for (const chave of chaves) {
        if (Array.isArray(payload?.[chave])) return payload[chave];
    }
    if (Array.isArray(payload?.data)) return payload.data;
    return [];
}

function primeiroValor(...valores) {
    for (const v of valores) {
        if (v !== undefined && v !== null && String(v).trim() !== '') {
            return String(v).trim();
        }
    }
    return '';
}

function formatarMoeda(valor) {
    const num = Number(valor);
    if (!Number.isFinite(num)) return 'R$ 0,00';
    return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatarDataCurta(dataIso) {
    if (!dataIso) return '—';
    const d = new Date(dataIso);
    if (Number.isNaN(d.getTime())) return String(dataIso).slice(0, 10);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function Dashboard() {
    const navigate = useNavigate();

    const [userName, setUserName] = useState('Usuário');
    const [fullName, setFullName] = useState('Usuário');
    const [userRole, setUserRole] = useState('Responsável');
    const [userPhoto, setUserPhoto] = useState(() => obterFotoSalva());

    const [naoLidas, setNaoLidas] = useState(0);
    const [ultimaNotificacao, setUltimaNotificacao] = useState(null);

    const [estudantes, setEstudantes] = useState([]);
    const [alunoSelecionado, setAlunoSelecionado] = useState(null);
    const [rotaAtual, setRotaAtual] = useState(null);
    const [viagemAtiva, setViagemAtiva] = useState(null);
    const [mensalidades, setMensalidades] = useState([]);

    const [carregandoEstudantes, setCarregandoEstudantes] = useState(true);
    const [carregandoRota, setCarregandoRota] = useState(false);

    useEffect(() => {
        let ativo = true;

        const aplicarDadosUsuario = (usuario) => {
            if (!usuario || typeof usuario !== 'object' || !ativo) return null;

            if (usuario.perfil) {
                setUserRole(formatarPerfilLabel(usuario.perfil));
            }

            const nomeBruto = usuario.nome || usuario.name;
            if (typeof nomeBruto === 'string' && nomeBruto.trim()) {
                const limpo = nomeBruto.trim();
                setFullName(limpo);
                setUserName(limpo.split(/\s+/)[0]);
            }

            const foto = obterFotoSalva(usuario);
            setUserPhoto(foto);
            if (foto) {
                localStorage.setItem('@RotaSegura:userPhoto', foto);
            }

            return usuario;
        };

        const carregarDados = async () => {
            setCarregandoEstudantes(true);

            let usuarioAtual = aplicarDadosUsuario(lerUsuarioArmazenado());

            if (!usuarioAtual?.id || !usuarioAtual?.nome) {
                try {
                    const resMe = await api.get('/api/usuarios/me');
                    const dadosMe = resMe?.data?.usuario ?? resMe?.data?.user ?? resMe?.data;
                    if (dadosMe && typeof dadosMe === 'object') {
                        usuarioAtual = aplicarDadosUsuario(dadosMe);
                        localStorage.setItem('@RotaSegura:user', JSON.stringify(dadosMe));
                    }
                } catch (error) {
                    console.error('Não foi possível carregar os dados do usuário:', error);
                }
            }

            try {
                const resNotif = await api.get('/api/notificacoes');
                if (ativo) {
                    const listaNotif = extrairLista(resNotif?.data, ['notificacoes']);
                    const count =
                        typeof resNotif?.data?.naoLidas === 'number'
                            ? resNotif.data.naoLidas
                            : listaNotif.filter((n) => !n.lida).length;
                    setNaoLidas(count);
                    setUltimaNotificacao(listaNotif[0] || null);
                }
            } catch {
                // Ignora se endpoint de notificações não responder
            }

            try {
                const resPag = await api.get('/api/pagamentos');
                if (ativo) {
                    setMensalidades(extrairLista(resPag?.data, ['mensalidades', 'pagamentos']));
                }
            } catch {
                if (ativo) {
                    setMensalidades([]);
                }
            }

            try {
                const response = await api.get('/api/alunos');
                const listaBruta = extrairLista(response?.data, ['alunos', 'estudantes']);

                const perfilUpper =
                    typeof usuarioAtual?.perfil === 'string'
                        ? usuarioAtual.perfil.trim().toUpperCase()
                        : '';

                const listaFiltrada =
                    perfilUpper === 'MOTORISTA'
                        ? listaBruta
                        : usuarioAtual?.id
                            ? listaBruta.filter((item) => pertenceAoUsuario(item, usuarioAtual.id))
                            : listaBruta;

                if (!ativo) return;
                setEstudantes(listaFiltrada);
                setAlunoSelecionado(listaFiltrada.length > 0 ? listaFiltrada[0] : null);
            } catch (error) {
                console.error('Erro ao carregar estudantes:', error);
                if (!ativo) return;
                setEstudantes([]);
                setAlunoSelecionado(null);
            } finally {
                if (ativo) {
                    setCarregandoEstudantes(false);
                }
            }
        };

        carregarDados();

        return () => {
            ativo = false;
        };
    }, []);

    useEffect(() => {
        let ativo = true;
        const rotaId = alunoSelecionado?.rota_id ? Number(alunoSelecionado.rota_id) : null;

        if (!rotaId || rotaId <= 0) {
            setRotaAtual(null);
            setViagemAtiva(null);
            return;
        }

        const carregarDetalhesRota = async () => {
            setCarregandoRota(true);
            try {
                let rotaEncontrada = null;

                try {
                    const resRotas = await api.get('/api/rotas');
                    const listaRotas = extrairLista(resRotas?.data, ['rotas']);
                    rotaEncontrada =
                        listaRotas.find((r) => Number(r.id) === rotaId) || null;
                } catch {
                    // Tenta rota individual logo abaixo
                }

                if (!rotaEncontrada) {
                    try {
                        const resRotaUnica = await api.get(`/api/rotas/${rotaId}`);
                        rotaEncontrada =
                            resRotaUnica?.data?.rota ??
                            resRotaUnica?.data?.data ??
                            (resRotaUnica?.data?.id ? resRotaUnica.data : null);
                    } catch {
                        // Mantém null se não existir endpoint individual
                    }
                }

                if (ativo) {
                    setRotaAtual(rotaEncontrada);
                }

                try {
                    const resViagens = await api.get('/api/viagens');
                    const listaViagens = extrairLista(resViagens?.data, ['viagens']);
                    const emAndamento = listaViagens.find(
                        (v) =>
                            Number(v.rota_id) === rotaId &&
                            String(v.status || '').toUpperCase() === 'EM_ANDAMENTO'
                    );
                    if (ativo) {
                        setViagemAtiva(emAndamento || null);
                    }
                } catch {
                    if (ativo) {
                        setViagemAtiva(null);
                    }
                }
            } finally {
                if (ativo) {
                    setCarregandoRota(false);
                }
            }
        };

        carregarDetalhesRota();

        return () => {
            ativo = false;
        };
    }, [alunoSelecionado]);

    const getInitials = (name) => {
        if (!name || typeof name !== 'string' || name === 'Usuário') return 'US';
        const parts = name.trim().split(/\s+/).filter(Boolean);
        if (parts.length >= 2) {
            return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
        }
        return name.trim().substring(0, 2).toUpperCase();
    };

    const possuiRotaVinculada = Boolean(
        alunoSelecionado &&
        alunoSelecionado.rota_id &&
        Number(alunoSelecionado.rota_id) > 0
    );

    const pontoEmbarque = primeiroValor(
        alunoSelecionado?.endereco_embarque,
        alunoSelecionado?.ponto_embarque,
        alunoSelecionado?.endereco,
        rotaAtual?.ponto_embarque,
        rotaAtual?.origem
    ) || 'Não informado';

    const tituloRota = primeiroValor(
        rotaAtual?.nome,
        rotaAtual?.titulo,
        possuiRotaVinculada ? `Rota #${alunoSelecionado.rota_id}` : ''
    );

    const turnoRota = primeiroValor(
        viagemAtiva?.turno,
        rotaAtual?.turno,
        alunoSelecionado?.turno
    );

    const mensalidadeDoAluno = alunoSelecionado
        ? mensalidades.find((m) => Number(m.aluno_id) === Number(alunoSelecionado.id)) || mensalidades[0] || null
        : mensalidades[0] || null;

    const statusMensalidade = String(mensalidadeDoAluno?.status || '').toUpperCase();

    const handleRastrearTransporte = () => {
        if (possuiRotaVinculada) {
            navigate('/acompanhamento');
        }
    };

    return (
        <div className="dashboard-container">
            <Sidebar />

            <main className="dashboard-main">
                <header className="dashboard-header">
                    <div className="welcome-text">
                        <h1>
                            Olá, {userName}{' '}
                            <span
                                style={{
                                    fontSize: '12px',
                                    background: '#e2e8f0',
                                    padding: '2px 8px',
                                    borderRadius: '12px',
                                    color: '#475569',
                                }}
                            >
                                {userRole}
                            </span>
                        </h1>
                    </div>
                    <div className="header-user-actions">
                        <button
                            type="button"
                            className="notification-btn"
                            aria-label="Notificações"
                            onClick={() => navigate('/notificacoes')}
                        >
                            🔔 <span className="badge">{naoLidas}</span>
                        </button>
                        <div className="user-avatar-initials" style={{ overflow: 'hidden' }}>
                            {userPhoto ? (
                                <img
                                    src={userPhoto}
                                    alt={`Foto de ${fullName}`}
                                    style={{
                                        width: '100%',
                                        height: '100%',
                                        objectFit: 'cover',
                                        display: 'block'
                                    }}
                                    onError={() => setUserPhoto('')}
                                />
                            ) : (
                                getInitials(fullName)
                            )}
                        </div>
                    </div>
                </header>

                <section className="student-select-card">
                    {carregandoEstudantes ? (
                        <p style={{ padding: '20px', color: '#666' }}>Carregando dados...</p>
                    ) : estudantes.length === 0 ? (
                        <div style={{ padding: '20px' }}>
                            <p style={{ color: '#666', margin: 0 }}>
                                Nenhum estudante cadastrado ou vinculado à sua conta ainda.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="student-info-left">
                                <div className="student-avatar">👦</div>
                                <div>
                                    <h2>{alunoSelecionado?.nome}</h2>
                                    <p className="student-grade">
                                        Série: {alunoSelecionado?.serie || 'Não informada'}
                                    </p>
                                    <p className="student-school">
                                        Ponto: {pontoEmbarque}
                                    </p>
                                    <span className="status-badge active">
                                        {viagemAtiva
                                            ? 'Viagem em andamento'
                                            : possuiRotaVinculada
                                                ? 'Transporte ativo'
                                                : 'Sem rota vinculada'}
                                    </span>
                                </div>
                            </div>

                            {estudantes.length > 1 && (
                                <div className="student-info-right">
                                    <label
                                        htmlFor="select-aluno"
                                        style={{
                                            fontSize: '13px',
                                            color: '#475569',
                                            marginBottom: '4px',
                                            display: 'block',
                                        }}
                                    >
                                        Selecionar estudante
                                    </label>
                                    <div
                                        className="dropdown-box"
                                        style={{
                                            backgroundColor: '#ffffff',
                                            color: '#111827',
                                        }}
                                    >
                                        <select
                                            id="select-aluno"
                                            value={alunoSelecionado?.id || ''}
                                            onChange={(e) => {
                                                const alunoEncontrado = estudantes.find(
                                                    (item) => Number(item.id) === Number(e.target.value)
                                                );
                                                setAlunoSelecionado(alunoEncontrado || null);
                                            }}
                                            style={{
                                                border: 'none',
                                                backgroundColor: '#ffffff',
                                                color: '#111827',
                                                outline: 'none',
                                                cursor: 'pointer',
                                                width: '100%',
                                                fontWeight: 'bold',
                                            }}
                                        >
                                            {estudantes.map((aluno) => (
                                                <option
                                                    key={aluno.id}
                                                    value={aluno.id}
                                                    style={{
                                                        backgroundColor: '#ffffff',
                                                        color: '#111827',
                                                    }}
                                                >
                                                    {aluno.nome}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </section>

                {!carregandoEstudantes && (
                    <div className="dashboard-grid">
                        {/* Card 1: Status da Rota e Acompanhamento em Tempo Real */}
                        <div className="card next-board-card">
                            <div className="card-header-icon">
                                <span>🚌 Status do Transporte</span>
                            </div>

                            {carregandoRota ? (
                                <p style={{ color: '#666', margin: '16px 0' }}>
                                    Carregando dados da rota...
                                </p>
                            ) : possuiRotaVinculada ? (
                                <>
                                    <div style={{ margin: '12px 0 16px 0' }}>
                                        <span
                                            style={{
                                                display: 'inline-block',
                                                padding: '6px 14px',
                                                borderRadius: '999px',
                                                fontSize: '13px',
                                                fontWeight: '700',
                                                background: viagemAtiva ? '#dcfce7' : '#eff6ff',
                                                color: viagemAtiva ? '#166534' : '#1d4ed8',
                                                border: `1px solid ${viagemAtiva ? '#bbf7d0' : '#bfdbfe'}`
                                            }}
                                        >
                                            {viagemAtiva ? '🟢 Viagem em andamento' : '🔵 Aguardando início da viagem'}
                                        </span>
                                    </div>

                                    <div className="board-detail-row">
                                        <span className="icon">🚐</span>
                                        <div>
                                            <p className="label">Rota vinculada</p>
                                            <p className="value">
                                                {tituloRota}{turnoRota ? ` • Turno ${turnoRota}` : ''}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="board-detail-row">
                                        <span className="icon">📍</span>
                                        <div>
                                            <p className="label">Ponto de embarque</p>
                                            <p className="value">{pontoEmbarque}</p>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        className="track-transport-btn"
                                        onClick={handleRastrearTransporte}
                                    >
                                        📍 Acompanhar no mapa
                                    </button>
                                </>
                            ) : (
                                <p style={{ color: '#666', margin: '16px 0' }}>
                                    Não há rotas vinculadas a este estudante ainda.
                                </p>
                            )}
                        </div>

                        {/* Card 2: Situação Financeira e Último Aviso */}
                        <div className="card route-summary-card">
                            <h3>Situação Financeira e Avisos</h3>

                            <div className="summary-item">
                                <div>
                                    <p className="summary-title">Mensalidade</p>
                                    <p className="summary-desc">
                                        {mensalidadeDoAluno
                                            ? `${mensalidadeDoAluno.descricao || `Competência ${mensalidadeDoAluno.competencia}`} • Venc.: ${formatarDataCurta(mensalidadeDoAluno.vencimento)}`
                                            : 'Nenhuma cobrança registrada no momento'}
                                    </p>
                                </div>
                                {mensalidadeDoAluno ? (
                                    <span
                                        style={{
                                            padding: '4px 10px',
                                            borderRadius: '999px',
                                            fontSize: '12px',
                                            fontWeight: '700',
                                            background:
                                                statusMensalidade === 'PAGO'
                                                    ? '#d1e7dd'
                                                    : statusMensalidade === 'ATRASADO'
                                                        ? '#fee2e2'
                                                        : '#fef3c7',
                                            color:
                                                statusMensalidade === 'PAGO'
                                                    ? '#0f5132'
                                                    : statusMensalidade === 'ATRASADO'
                                                        ? '#991b1b'
                                                        : '#92400e',
                                            whiteSpace: 'nowrap'
                                        }}
                                    >
                                        {statusMensalidade === 'PAGO'
                                            ? 'Pago'
                                            : statusMensalidade === 'ATRASADO'
                                                ? `Atrasado (${formatarMoeda(mensalidadeDoAluno.valor)})`
                                                : `Pendente (${formatarMoeda(mensalidadeDoAluno.valor)})`}
                                    </span>
                                ) : (
                                    <span className="summary-time">Em dia</span>
                                )}
                            </div>

                            <div className="summary-item">
                                <div>
                                    <p className="summary-title">Último aviso</p>
                                    <p className="summary-desc">
                                        {ultimaNotificacao
                                            ? `${ultimaNotificacao.titulo}: ${ultimaNotificacao.mensagem}`
                                            : 'Nenhuma notificação recente.'}
                                    </p>
                                </div>
                            </div>

                            <div style={{ display: 'flex', gap: '10px', marginTop: '16px', flexWrap: 'wrap' }}>
                                <button
                                    type="button"
                                    onClick={() => navigate('/pagamentos')}
                                    style={{
                                        flex: 1,
                                        padding: '10px 14px',
                                        borderRadius: '8px',
                                        border: 'none',
                                        background: '#0d6efd',
                                        color: '#ffffff',
                                        fontWeight: '700',
                                        fontSize: '13px',
                                        cursor: 'pointer'
                                    }}
                                >
                                    💳 Ver pagamentos
                                </button>
                                <button
                                    type="button"
                                    onClick={() => navigate('/notificacoes')}
                                    style={{
                                        padding: '10px 14px',
                                        borderRadius: '8px',
                                        border: '1px solid #d1d5db',
                                        background: '#ffffff',
                                        color: '#374151',
                                        fontWeight: '600',
                                        fontSize: '13px',
                                        cursor: 'pointer'
                                    }}
                                >
                                    🔔 Avisos ({naoLidas})
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}