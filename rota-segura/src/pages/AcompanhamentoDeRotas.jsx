import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../pages/Sidebar';
import api from '../services/api';
import './Dashboard.css';

const STORAGE_VIAGENS_ATIVAS = '@RotaSegura:viagensAtivas';

const obterFotoSalva = () => {
    const direta = localStorage.getItem('@RotaSegura:userPhoto');
    if (direta) return direta;

    try {
        const rawUser =
            localStorage.getItem('@RotaSegura:user') ||
            sessionStorage.getItem('@RotaSegura:user');
        if (rawUser) {
            const parsed = JSON.parse(rawUser);
            const usuario = parsed?.usuario ?? parsed?.user ?? parsed;
            return usuario?.foto_url || usuario?.avatar_url || '';
        }
    } catch {
        // ignora erro de parse
    }
    return '';
};

const lerViagensAtivasStorage = () => {
    try {
        const bruto = localStorage.getItem(STORAGE_VIAGENS_ATIVAS);
        if (!bruto) return {};
        const parsed = JSON.parse(bruto);
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
};

const salvarViagensAtivasStorage = (mapa) => {
    try {
        localStorage.setItem(STORAGE_VIAGENS_ATIVAS, JSON.stringify(mapa));
    } catch {
        // ignora erro de storage
    }
};

const extrairRotaIdDaViagem = (viagem) => {
    if (!viagem || typeof viagem !== 'object') return null;
    const id =
        viagem.rota_id ??
        viagem.rotaId ??
        viagem.id_rota ??
        viagem.rota?.id ??
        null;
    const numero = Number(id);
    return Number.isFinite(numero) && numero > 0 ? numero : null;
};

const statusEhEmAndamento = (status) => {
    if (!status) return false;
    const normalizado = String(status).trim().toUpperCase().replace(/\s+/g, '_');
    return ['EM_ANDAMENTO', 'ATIVA', 'INICIADA', 'ABERTA'].includes(normalizado);
};

export default function AcompanhamentoRotas() {
    const navigate = useNavigate();
    const [rotas, setRotas] = useState([]);
    const [veiculos, setVeiculos] = useState([]);
    const [veiculoSelecionado, setVeiculoSelecionado] = useState({});
    const [viagensAtivas, setViagensAtivas] = useState(() => lerViagensAtivasStorage());
    const [carregando, setCarregando] = useState(true);
    const [acaoEmAndamento, setAcaoEmAndamento] = useState(null);
    const [mensagem, setMensagem] = useState(null);
    const [userPhoto, setUserPhoto] = useState(() => obterFotoSalva());

    const fullName = localStorage.getItem('@RotaSegura:userName') || 'Usuário';

    const atualizarViagensAtivas = useCallback((updater) => {
        setViagensAtivas((prev) => {
            const proximo = typeof updater === 'function' ? updater(prev) : updater;
            salvarViagensAtivasStorage(proximo);
            return proximo;
        });
    }, []);

    const carregarDados = useCallback(async () => {
        try {
            setCarregando(true);

            const [resRotas, resVeiculos] = await Promise.all([
                api.get('/api/rotas'),
                api.get('/api/veiculos').catch(() => ({ data: [] }))
            ]);

            const listaRotas = Array.isArray(resRotas.data)
                ? resRotas.data
                : resRotas.data?.rotas || [];

            const rotasAtivas = listaRotas.filter((r) => r.ativa !== false);
            setRotas(rotasAtivas);

            const listaVeiculos = Array.isArray(resVeiculos.data)
                ? resVeiculos.data
                : resVeiculos.data?.veiculos || [];
            const veiculosAtivos = listaVeiculos.filter((v) => v.status !== 'INATIVO');
            setVeiculos(veiculosAtivos);

            if (veiculosAtivos.length > 0) {
                setVeiculoSelecionado((prev) => {
                    const atualizado = { ...prev };
                    for (const r of rotasAtivas) {
                        if (!atualizado[r.id]) {
                            atualizado[r.id] = r.veiculo_id || veiculosAtivos[0].id;
                        }
                    }
                    return atualizado;
                });
            }

            const mapaStorage = lerViagensAtivasStorage();
            const mapaDaApi = {};
            let apiRespondeuComSucesso = false;

            for (const r of rotasAtivas) {
                if (
                    r.em_andamento ||
                    r.emAndamento ||
                    statusEhEmAndamento(r.status_viagem) ||
                    r.viagem_ativa
                ) {
                    mapaDaApi[Number(r.id)] = r.viagem_ativa || {
                        rota_id: Number(r.id),
                        status: 'EM_ANDAMENTO'
                    };
                }
            }

            try {
                const resViagens = await api.get('/api/viagens', {
                    params: { status: 'EM_ANDAMENTO' }
                });
                apiRespondeuComSucesso = true;

                const listaViagens = Array.isArray(resViagens.data)
                    ? resViagens.data
                    : resViagens.data?.viagens || resViagens.data?.data || [];

                for (const v of listaViagens) {
                    const rId = extrairRotaIdDaViagem(v);
                    if (!rId) continue;

                    const statusValido = !v.status || statusEhEmAndamento(v.status);
                    const jaFinalizada = Boolean(v.finalizada_em || v.data_fim || v.encerrada_em);

                    if (statusValido && !jaFinalizada && !mapaDaApi[rId]) {
                        mapaDaApi[rId] = v;
                    }
                }
            } catch (errViagens) {
                console.warn('Não foi possível consultar viagens em andamento:', errViagens.message);
            }

            const idsRotasValidas = new Set(rotasAtivas.map((r) => Number(r.id)));
            const mapaMesclado = {};

            for (const [rotaIdStr, viagemLocal] of Object.entries(mapaStorage)) {
                const rId = Number(rotaIdStr);
                if (!idsRotasValidas.has(rId)) continue;

                if (apiRespondeuComSucesso) {
                    if (mapaDaApi[rId]) {
                        mapaMesclado[rId] = mapaDaApi[rId];
                    }
                } else {
                    mapaMesclado[rId] = viagemLocal;
                }
            }

            for (const [rotaIdStr, viagemApi] of Object.entries(mapaDaApi)) {
                const rId = Number(rotaIdStr);
                if (idsRotasValidas.has(rId)) {
                    mapaMesclado[rId] = viagemApi;
                }
            }

            atualizarViagensAtivas(mapaMesclado);
        } catch (error) {
            console.error('Erro ao carregar dados de acompanhamento:', error);
            setRotas([]);
        } finally {
            setCarregando(false);
        }
    }, [atualizarViagensAtivas]);

    useEffect(() => {
        setUserPhoto(obterFotoSalva());
        carregarDados();
    }, [carregarDados]);

    const handleIniciarViagem = async (rota) => {
        setMensagem(null);
        const veiculoId = veiculoSelecionado[rota.id] || rota.veiculo_id || veiculos[0]?.id || null;

        try {
            setAcaoEmAndamento(`iniciar-${rota.id}`);
            const response = await api.post(`/api/viagens/rota/${rota.id}/iniciar`, {
                turno: rota.turno || 'MANHA',
                ...(veiculoId ? { veiculo_id: Number(veiculoId) } : {})
            });

            const viagemCriada = response.data?.viagem || {
                rota_id: Number(rota.id),
                status: 'EM_ANDAMENTO'
            };

            atualizarViagensAtivas((prev) => ({
                ...prev,
                [Number(rota.id)]: viagemCriada
            }));

            setMensagem({
                tipo: 'sucesso',
                texto: response.data?.mensagem || `Viagem da rota "${rota.nome}" iniciada!`
            });
        } catch (error) {
            console.error('Erro ao iniciar viagem:', error.response?.data || error);
            const erroApi = error.response?.data?.erro || '';

            if (erroApi.toLowerCase().includes('andamento')) {
                atualizarViagensAtivas((prev) => ({
                    ...prev,
                    [Number(rota.id)]: { rota_id: Number(rota.id), status: 'EM_ANDAMENTO' }
                }));
                setMensagem(null);
            } else {
                setMensagem({
                    tipo: 'erro',
                    texto: erroApi || 'Não foi possível iniciar a viagem.'
                });
            }
        } finally {
            setAcaoEmAndamento(null);
        }
    };

    const handleEncerrarViagem = async (rota) => {
        if (!window.confirm(`Deseja encerrar a viagem da rota "${rota.nome}"?`)) {
            return;
        }

        setMensagem(null);
        try {
            setAcaoEmAndamento(`finalizar-${rota.id}`);
            const response = await api.post(`/api/viagens/rota/${rota.id}/finalizar`, {
                turno: rota.turno || 'MANHA'
            });

            atualizarViagensAtivas((prev) => {
                const copia = { ...prev };
                delete copia[Number(rota.id)];
                return copia;
            });

            setMensagem({
                tipo: 'sucesso',
                texto: response.data?.mensagem || 'Viagem encerrada com sucesso!'
            });
        } catch (error) {
            console.error('Erro ao encerrar viagem:', error.response?.data || error);
            setMensagem({
                tipo: 'erro',
                texto: error.response?.data?.erro || 'Não foi possível encerrar a viagem.'
            });
        } finally {
            setAcaoEmAndamento(null);
        }
    };

    const handleInativarRota = async (rota) => {
        if (viagensAtivas[Number(rota.id)]) {
            setMensagem({
                tipo: 'erro',
                texto: 'Encerre a viagem em andamento antes de inativar esta rota.'
            });
            return;
        }

        if (!window.confirm(`Tem certeza que deseja inativar a rota "${rota.nome}"?`)) {
            return;
        }

        setMensagem(null);
        try {
            await api.patch(`/api/rotas/${rota.id}/status`, { ativa: false });
            setMensagem({ tipo: 'sucesso', texto: 'Rota inativada com sucesso.' });
            carregarDados();
        } catch (error) {
            console.error('Erro ao inativar rota:', error);
            setMensagem({ tipo: 'erro', texto: 'Não foi possível inativar a rota.' });
        }
    };

    const getInitials = (name) => {
        if (!name || name === 'Usuário') return 'US';
        const parts = name.trim().split(' ');
        if (parts.length >= 2) {
            return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
        }
        return name.substring(0, 2).toUpperCase();
    };

    return (
        <div className="dashboard-container">
            <Sidebar />

            <main className="dashboard-main">
                <header className="dashboard-header">
                    <div className="welcome-text">
                        <h1>Acompanhamento de Rotas</h1>
                        <p>Inicie, monitore e encerre viagens para alimentar o histórico e relatórios.</p>
                    </div>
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
                </header>

                <div className="card" style={{ marginTop: '20px', padding: '20px' }}>
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: '10px'
                        }}
                    >
                        <h3 style={{ margin: 0 }}>Rotas Operacionais Cadastradas</h3>
                        <button
                            type="button"
                            onClick={() => navigate('/notificacoes')}
                            style={{
                                padding: '7px 14px',
                                background: '#eff6ff',
                                color: '#0d6efd',
                                border: '1px solid #bfdbfe',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontWeight: '600',
                                fontSize: '13px'
                            }}
                        >
                            🔔 Ver Notificações
                        </button>
                    </div>

                    {mensagem && (
                        <div
                            style={{
                                padding: '12px 14px',
                                borderRadius: '8px',
                                marginTop: '14px',
                                marginBottom: '12px',
                                fontSize: '13px',
                                fontWeight: '600',
                                background: mensagem.tipo === 'sucesso' ? '#d1e7dd' : '#f8d7da',
                                color: mensagem.tipo === 'sucesso' ? '#0f5132' : '#842029'
                            }}
                        >
                            {mensagem.texto}
                        </div>
                    )}

                    {carregando ? (
                        <p style={{ textAlign: 'center', padding: '20px', color: '#666' }}>Carregando rotas...</p>
                    ) : rotas.length === 0 ? (
                        <p style={{ textAlign: 'center', padding: '20px', color: '#666' }}>Nenhuma rota ativa encontrada no sistema.</p>
                    ) : (
                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))',
                                gap: '15px',
                                marginTop: '15px'
                            }}
                        >
                            {rotas.map((rota) => {
                                const viagemAberta = viagensAtivas[Number(rota.id)];
                                const emAndamento = Boolean(viagemAberta);

                                return (
                                    <div
                                        key={rota.id}
                                        style={{
                                            border: emAndamento ? '1px solid #f59e0b' : '1px solid #e0e0e0',
                                            borderRadius: '8px',
                                            padding: '18px',
                                            background: emAndamento ? '#fffbeb' : '#fafafa',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            justifyContent: 'space-between'
                                        }}
                                    >
                                        <div>
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'center',
                                                    marginBottom: '8px',
                                                    gap: '8px'
                                                }}
                                            >
                                                <h4 style={{ color: '#0B192C', margin: 0 }}>{rota.nome}</h4>
                                                <span
                                                    style={{
                                                        background: emAndamento ? '#fef3c7' : '#e5e7eb',
                                                        color: emAndamento ? '#92400e' : '#374151',
                                                        padding: '4px 10px',
                                                        borderRadius: '999px',
                                                        fontSize: '11px',
                                                        fontWeight: 'bold'
                                                    }}
                                                >
                                                    {emAndamento ? '🚌 Em Andamento' : '⏸️ Parada'}
                                                </span>
                                            </div>
                                            <p style={{ fontSize: '13px', color: '#555', marginBottom: '5px' }}>
                                                <strong>ID da Rota:</strong> {rota.id}
                                            </p>
                                            <p style={{ fontSize: '13px', color: '#555', marginBottom: '5px' }}>
                                                <strong>Turno:</strong> {rota.turno || 'N/D'}
                                            </p>
                                            <p style={{ fontSize: '13px', color: '#555', marginBottom: '10px' }}>
                                                <strong>Paradas:</strong> {Array.isArray(rota.paradas) ? rota.paradas.length : 0}
                                            </p>

                                            {!emAndamento && veiculos.length > 0 && (
                                                <div style={{ marginBottom: '12px' }}>
                                                    <label
                                                        style={{
                                                            display: 'block',
                                                            fontSize: '12px',
                                                            fontWeight: '600',
                                                            color: '#374151',
                                                            marginBottom: '4px'
                                                        }}
                                                    >
                                                        Veículo da viagem
                                                    </label>
                                                    <select
                                                        value={veiculoSelecionado[rota.id] || ''}
                                                        onChange={(e) =>
                                                            setVeiculoSelecionado((prev) => ({
                                                                ...prev,
                                                                [rota.id]: e.target.value
                                                            }))
                                                        }
                                                        style={{
                                                            width: '100%',
                                                            padding: '7px 10px',
                                                            borderRadius: '6px',
                                                            border: '1px solid #d1d5db',
                                                            backgroundColor: '#ffffff',
                                                            color: '#111827',
                                                            fontSize: '13px'
                                                        }}
                                                    >
                                                        {veiculos.map((v) => (
                                                            <option key={v.id} value={v.id}>
                                                                {v.modelo} — {v.placa} ({v.capacidade} lug.)
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            )}
                                        </div>

                                        <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
                                            {!emAndamento ? (
                                                <button
                                                    type="button"
                                                    disabled={acaoEmAndamento === `iniciar-${rota.id}`}
                                                    onClick={() => handleIniciarViagem(rota)}
                                                    style={{
                                                        flex: 1,
                                                        padding: '9px 12px',
                                                        background: '#0d6efd',
                                                        color: '#fff',
                                                        border: 'none',
                                                        borderRadius: '6px',
                                                        cursor: 'pointer',
                                                        fontWeight: 'bold',
                                                        fontSize: '12px'
                                                    }}
                                                >
                                                    {acaoEmAndamento === `iniciar-${rota.id}`
                                                        ? 'Iniciando...'
                                                        : '▶️ Iniciar Viagem'}
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    disabled={acaoEmAndamento === `finalizar-${rota.id}`}
                                                    onClick={() => handleEncerrarViagem(rota)}
                                                    style={{
                                                        flex: 1,
                                                        padding: '9px 12px',
                                                        background: '#198754',
                                                        color: '#fff',
                                                        border: 'none',
                                                        borderRadius: '6px',
                                                        cursor: 'pointer',
                                                        fontWeight: 'bold',
                                                        fontSize: '12px'
                                                    }}
                                                >
                                                    {acaoEmAndamento === `finalizar-${rota.id}`
                                                        ? 'Encerrando...'
                                                        : '⏹️ Encerrar Viagem'}
                                                </button>
                                            )}

                                            <button
                                                type="button"
                                                onClick={() => handleInativarRota(rota)}
                                                style={{
                                                    padding: '9px 12px',
                                                    background: '#dc3545',
                                                    color: '#fff',
                                                    border: 'none',
                                                    borderRadius: '6px',
                                                    cursor: 'pointer',
                                                    fontWeight: '600',
                                                    fontSize: '12px'
                                                }}
                                            >
                                                Inativar
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}