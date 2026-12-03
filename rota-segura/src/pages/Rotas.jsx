import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../pages/Sidebar';
import MapaMonteiro from '../pages/MapaMonteiro';
import RotasWizardModal from '../pages/RotasWizardModal';
import api from '../services/api';
import './Dashboard.css';
import './Rotas.css';

const STORAGE_KEYS = {
    user: '@RotaSegura:user',
    role: '@RotaSegura:userRole',
    name: '@RotaSegura:userName',
    photo: '@RotaSegura:userPhoto',
};

const PERFIS = {
    MOTORISTA: 'MOTORISTA',
    RESPONSAVEL: 'RESPONSAVEL',
};

const mensagemErro = (error, padrao) =>
    error?.response?.data?.erro || error?.response?.data?.message || padrao;

function lerUsuarioArmazenado() {
    const fontes = [
        localStorage.getItem(STORAGE_KEYS.user),
        sessionStorage.getItem(STORAGE_KEYS.user),
    ];

    for (const bruto of fontes) {
        if (!bruto) continue;
        try {
            const parsed = JSON.parse(bruto);
            const usuario = parsed?.usuario ?? parsed?.user ?? parsed;
            if (usuario && (usuario.id || usuario.nome || usuario.email || usuario.perfil)) {
                return usuario;
            }
        } catch {
            // Ignora JSON malformado
        }
    }

    return null;
}

function obterFotoSalva(usuarioSalvo = null) {
    const direta = localStorage.getItem(STORAGE_KEYS.photo);
    if (direta) return direta;

    if (usuarioSalvo?.foto_url || usuarioSalvo?.avatar_url) {
        return usuarioSalvo.foto_url || usuarioSalvo.avatar_url;
    }

    try {
        const rawUser =
            localStorage.getItem(STORAGE_KEYS.user) ||
            sessionStorage.getItem(STORAGE_KEYS.user);
        if (rawUser) {
            const parsed = JSON.parse(rawUser);
            const usuario = parsed?.usuario ?? parsed?.user ?? parsed;
            return usuario?.foto_url || usuario?.avatar_url || '';
        }
    } catch {
        // Ignora JSON malformado
    }

    return '';
}

function formatarPerfilLabel(perfil) {
    const normalizado = String(perfil || '').trim().toUpperCase();
    if (normalizado === PERFIS.RESPONSAVEL) return 'Responsável';
    if (normalizado === PERFIS.MOTORISTA) return 'Motorista';
    return normalizado ? normalizado.toLowerCase() : 'Responsável';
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

    return donoId !== null && donoId !== undefined && donoId !== '' && Number(donoId) === Number(usuarioId);
}

function extrairLista(data, chaves = []) {
    if (Array.isArray(data)) return data;
    for (const chave of chaves) {
        if (Array.isArray(data?.[chave])) return data[chave];
    }
    return null;
}

function normalizarParada(parada, rotaId, index) {
    const horarioCurto = (valor) => (typeof valor === 'string' ? valor.slice(0, 5) : '');

    return {
        id: parada.id ?? `${rotaId || 'p'}-${index}`,
        local: parada.endereco || parada.titulo || '',
        embarque:
            horarioCurto(parada.horario_embarque) ||
            (parada.acao === 'embarque' ? horarioCurto(parada.horario) : ''),
        desembarque:
            horarioCurto(parada.horario_desembarque) ||
            (parada.acao === 'chegada' || parada.acao === 'desembarque'
                ? horarioCurto(parada.horario)
                : ''),
    };
}

function normalizarRota(rota) {
    return {
        id: rota.id ?? Date.now(),
        nome: rota.nome,
        turno: rota.turno || 'MANHA',
        ativa: rota.ativa !== false,
        lat: rota.lat ?? rota.latitude ?? null,
        lng: rota.lng ?? rota.longitude ?? null,
        emAndamento: Boolean(
            rota.em_andamento || rota.emAndamento || rota.status_viagem === 'EM_ANDAMENTO'
        ),
        paradas: Array.isArray(rota.paradas)
            ? rota.paradas.map((parada, index) => normalizarParada(parada, rota.id, index))
            : [],
    };
}

function obterIniciais(nome) {
    return (
        nome
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((parte) => parte[0])
            .join('')
            .toUpperCase() || 'US'
    );
}

async function buscarIdsRotasDoResponsavel(usuarioId) {
    if (!usuarioId) return new Set();

    try {
        const resposta = await api.get('/api/alunos');
        const listaAlunos = extrairLista(resposta.data, ['alunos', 'estudantes', 'data']) || [];
        const alunosDoResponsavel = listaAlunos.filter((aluno) =>
            pertenceAoUsuario(aluno, usuarioId)
        );

        return new Set(
            alunosDoResponsavel
                .map((aluno) => Number(aluno.rota_id))
                .filter((id) => Number.isInteger(id) && id > 0)
        );
    } catch {
        return new Set();
    }
}

export default function Rotas() {
    const navigate = useNavigate();
    const usuarioSalvo = useMemo(() => lerUsuarioArmazenado(), []);

    const perfilUpper = String(
        usuarioSalvo?.perfil || localStorage.getItem(STORAGE_KEYS.role) || PERFIS.RESPONSAVEL
    )
        .trim()
        .toUpperCase();

    const userRole = formatarPerfilLabel(perfilUpper);
    const userName =
        usuarioSalvo?.nome || localStorage.getItem(STORAGE_KEYS.name) || 'Usuário';
    const [userPhoto, setUserPhoto] = useState(() => obterFotoSalva(usuarioSalvo));
    const podeGerenciar = perfilUpper === PERFIS.MOTORISTA;
    const iniciais = useMemo(() => obterIniciais(userName), [userName]);

    const [rotas, setRotas] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');
    const [busca, setBusca] = useState('');
    const [filtro, setFiltro] = useState('ativas');
    const [modalAberto, setModalAberto] = useState(false);

    useEffect(() => {
        setUserPhoto(obterFotoSalva(usuarioSalvo));
    }, [usuarioSalvo]);

    useEffect(() => {
        let ativo = true;

        const carregarDados = async () => {
            setCarregando(true);
            setErro('');

            try {
                let idsRotasPermitidas = null;

                if (perfilUpper === PERFIS.RESPONSAVEL) {
                    idsRotasPermitidas = await buscarIdsRotasDoResponsavel(usuarioSalvo?.id);
                    if (idsRotasPermitidas.size === 0) {
                        if (ativo) setRotas([]);
                        return;
                    }
                }

                const respostaRotas = await api.get('/api/rotas');
                if (!ativo) return;

                const listaRotasBruta = extrairLista(respostaRotas.data, ['rotas']);
                if (!listaRotasBruta) {
                    throw new Error('A API retornou um formato inválido para as rotas.');
                }

                const rotasNormalizadas = listaRotasBruta.map(normalizarRota);
                const rotasFiltradas = idsRotasPermitidas
                    ? rotasNormalizadas.filter((rota) => idsRotasPermitidas.has(Number(rota.id)))
                    : rotasNormalizadas;

                setRotas(rotasFiltradas);
            } catch (error) {
                console.error('Não foi possível carregar os dados das rotas:', error);
                if (ativo) {
                    setErro(
                        mensagemErro(error, 'Não foi possível carregar as rotas. Tente novamente.')
                    );
                }
            } finally {
                if (ativo) setCarregando(false);
            }
        };

        carregarDados();
        return () => {
            ativo = false;
        };
    }, [perfilUpper, usuarioSalvo?.id]);

    const rotasVisiveis = useMemo(() => {
        const termo = busca.trim().toLocaleLowerCase('pt-BR');

        return rotas.filter((rota) => {
            if (!podeGerenciar && !rota.ativa) return false;
            if (filtro === 'ativas' && !rota.ativa) return false;
            if (filtro === 'inativas' && rota.ativa) return false;
            if (!termo) return true;

            const conteudo = [rota.nome, ...rota.paradas.map((parada) => parada.local)]
                .join(' ')
                .toLocaleLowerCase('pt-BR');

            return conteudo.includes(termo);
        });
    }, [busca, filtro, podeGerenciar, rotas]);

    const rotasAtivasVisiveis = useMemo(
        () => rotasVisiveis.filter((rota) => rota.ativa),
        [rotasVisiveis]
    );

    const totalParadasAtivas = useMemo(
        () => rotasAtivasVisiveis.reduce((total, rota) => total + rota.paradas.length, 0),
        [rotasAtivasVisiveis]
    );

    const vansEmRota = useMemo(
        () =>
            rotasAtivasVisiveis
                .filter((rota) => rota.emAndamento && rota.lat !== null && rota.lng !== null)
                .map((rota) => ({
                    id: rota.id,
                    nome: rota.nome,
                    lat: rota.lat,
                    lng: rota.lng,
                    status: `Turno: ${rota.turno}`,
                })),
        [rotasAtivasVisiveis]
    );

    const abrirCadastro = useCallback(() => {
        if (!podeGerenciar) return;
        setErro('');
        setModalAberto(true);
    }, [podeGerenciar]);

    const fecharCadastro = useCallback(() => {
        setModalAberto(false);
    }, []);

    const handleRotaCriada = useCallback((rotaCriada) => {
        const rotaNormalizada = normalizarRota({
            ativa: true,
            ...rotaCriada,
            paradas: rotaCriada?.paradas || [],
        });
        setRotas((atuais) => [...atuais, rotaNormalizada]);
    }, []);

    const alternarStatus = useCallback(
        async (rota) => {
            if (!podeGerenciar) return;
            setErro('');

            try {
                const resposta = await api.patch(`/api/rotas/${rota.id}/status`, {
                    ativa: !rota.ativa,
                });
                const atualizada = normalizarRota(resposta.data?.rota ?? resposta.data);
                setRotas((atuais) =>
                    atuais.map((item) => (item.id === atualizada.id ? atualizada : item))
                );
            } catch (error) {
                console.error('Não foi possível atualizar o status da rota:', error);
                setErro(mensagemErro(error, 'Não foi possível atualizar o status da rota.'));
            }
        },
        [podeGerenciar]
    );

    const mensagemVazia = busca
        ? 'Tente ajustar sua busca ou os filtros.'
        : perfilUpper === PERFIS.RESPONSAVEL
            ? 'Não há rotas vinculadas aos estudantes da sua conta ainda.'
            : 'As rotas cadastradas aparecerão aqui.';

    return (
        <div className="dashboard-container">
            <Sidebar />

            <main className="dashboard-main rotas-main">
                <header className="dashboard-header rotas-header">
                    <div className="welcome-text">
                        <h1>Rotas escolares</h1>
                        <p>Consulte itinerários e horários.</p>
                    </div>
                    <div className="header-user-actions">
                        <span className="rotas-role">{userRole}</span>
                        <div
                            className="user-avatar-initials"
                            aria-label={`Usuário ${userName}`}
                            style={{ overflow: 'hidden' }}
                        >
                            {userPhoto ? (
                                <img
                                    src={userPhoto}
                                    alt={`Foto de ${userName}`}
                                    style={{
                                        width: '100%',
                                        height: '100%',
                                        objectFit: 'cover',
                                        display: 'block'
                                    }}
                                    onError={() => setUserPhoto('')}
                                />
                            ) : (
                                iniciais
                            )}
                        </div>
                    </div>
                </header>

                {erro && (
                    <div className="rotas-alert" role="alert">
                        {erro}
                    </div>
                )}

                <section className="rotas-summary" aria-label="Resumo das rotas">
                    <div className="rotas-summary-card">
                        <span className="rotas-summary-icon">🚌</span>
                        <div>
                            <strong>{rotasAtivasVisiveis.length}</strong>
                            <span>Rotas ativas</span>
                        </div>
                    </div>
                    <div className="rotas-summary-card">
                        <span className="rotas-summary-icon">📍</span>
                        <div>
                            <strong>{totalParadasAtivas}</strong>
                            <span>Pontos de parada</span>
                        </div>
                    </div>
                </section>

                <section className="rotas-toolbar" aria-label="Filtros de rotas">
                    <div className="rotas-search">
                        <span aria-hidden="true">⌕</span>
                        <input
                            type="search"
                            value={busca}
                            onChange={(event) => setBusca(event.target.value)}
                            placeholder="Buscar rota ou parada..."
                            aria-label="Buscar rotas"
                        />
                    </div>
                    {podeGerenciar && (
                        <div className="rotas-toolbar-actions">
                            <select
                                value={filtro}
                                onChange={(event) => setFiltro(event.target.value)}
                                aria-label="Filtrar por status"
                            >
                                <option value="ativas">Rotas ativas</option>
                                <option value="inativas">Rotas inativas</option>
                                <option value="todas">Todas as rotas</option>
                            </select>
                            <button
                                type="button"
                                className="rotas-primary-button"
                                onClick={abrirCadastro}
                            >
                                <span aria-hidden="true">＋</span> Nova rota
                            </button>
                        </div>
                    )}
                </section>

                {carregando ? (
                    <div className="rotas-empty">
                        <span aria-hidden="true">⏳</span>
                        <h2>Carregando rotas...</h2>
                    </div>
                ) : rotasVisiveis.length === 0 ? (
                    <div className="rotas-empty">
                        <span aria-hidden="true">🧭</span>
                        <h2>Nenhuma rota encontrada</h2>
                        <p>{mensagemVazia}</p>
                    </div>
                ) : (
                    <section className="rotas-list" aria-label="Itinerários">
                        {rotasVisiveis.map((rota) => (
                            <article
                                className={`rota-card${rota.ativa ? '' : ' rota-card-inativa'}`}
                                key={rota.id}
                            >
                                <div className="rota-card-header">
                                    <div className="rota-heading">
                                        <span className="rota-bus-icon" aria-hidden="true">
                                            🚌
                                        </span>
                                        <div>
                                            <div className="rota-title-line">
                                                <h2>{rota.nome}</h2>
                                                <span
                                                    className={`rota-status ${
                                                        rota.ativa ? 'status-ativa' : 'status-inativa'
                                                    }`}
                                                >
                                                    {rota.ativa ? 'Ativa' : 'Inativa'}
                                                </span>
                                            </div>
                                            <p>Turno: {rota.turno}</p>
                                        </div>
                                    </div>
                                    {podeGerenciar && (
                                        <div className="rota-actions">
                                            <button
                                                type="button"
                                                className={`rota-status-button ${
                                                    rota.ativa
                                                        ? 'status-button-disable'
                                                        : 'status-button-enable'
                                                }`}
                                                onClick={() => alternarStatus(rota)}
                                            >
                                                {rota.ativa ? 'Inativar' : 'Reativar'}
                                            </button>
                                        </div>
                                    )}
                                </div>

                                <div className="rota-itinerary">
                                    <div className="rota-itinerary-title">
                                        <h3>Itinerário completo</h3>
                                        <span>
                                            {rota.paradas.length}{' '}
                                            {rota.paradas.length === 1 ? 'parada' : 'paradas'}
                                        </span>
                                    </div>
                                    <ol>
                                        {rota.paradas.map((parada, index) => {
                                            const ehDestinoFinal =
                                                index === rota.paradas.length - 1;
                                            return (
                                                <li key={parada.id}>
                                                    <span
                                                        className={`rota-stop-marker${
                                                            ehDestinoFinal ? ' rota-stop-final' : ''
                                                        }`}
                                                    >
                                                        {ehDestinoFinal ? '🏫' : index + 1}
                                                    </span>
                                                    <div className="rota-stop-location">
                                                        <strong>{parada.local}</strong>
                                                        <span>
                                                            {ehDestinoFinal
                                                                ? 'Destino'
                                                                : 'Ponto de embarque'}
                                                        </span>
                                                    </div>
                                                    <div className="rota-stop-times">
                                                        <span>
                                                            <small>Embarque</small>
                                                            <strong>{parada.embarque || '—'}</strong>
                                                        </span>
                                                        <span>
                                                            <small>Desembarque</small>
                                                            <strong>{parada.desembarque || '—'}</strong>
                                                        </span>
                                                    </div>
                                                </li>
                                            );
                                        })}
                                    </ol>
                                </div>
                            </article>
                        ))}
                    </section>
                )}

                <MapaMonteiro vansAtivas={vansEmRota} />
            </main>

            <RotasWizardModal
                aberto={modalAberto}
                onFechar={fecharCadastro}
                onRotaCriada={handleRotaCriada}
                onAbrirNovaEscola={() => {
                    fecharCadastro();
                    navigate('/escolas');
                }}
                motoristaNome={userName}
            />
        </div>
    );
}