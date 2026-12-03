import React, { useState, useEffect, useMemo } from 'react';
import Sidebar from '../pages/Sidebar';
import api from '../services/api';
import './Dashboard.css';

const CATEGORIAS = [
    { key: 'TODAS', label: 'Todas' },
    { key: 'ALERTAS_TRANSPORTE', label: 'Alertas de transporte' },
    { key: 'AVISOS_GERAIS', label: 'Avisos gerais' },
    { key: 'PENDENCIAS', label: 'Pendências' }
];

const PERFIS_AUTORIZADOS = ['ADMIN', 'GESTOR', 'ADMINISTRADOR'];

function obterFotoSalva() {
    const direta = localStorage.getItem('@RotaSegura:userPhoto');
    if (direta) return direta;

    try {
        const rawUser = localStorage.getItem('@RotaSegura:user') || sessionStorage.getItem('@RotaSegura:user');
        if (rawUser) {
            const parsed = JSON.parse(rawUser);
            const usuario = parsed?.usuario ?? parsed?.user ?? parsed;
            return usuario?.foto_url || usuario?.avatar_url || '';
        }
    } catch {
        // ignora erro de parse
    }
    return '';
}

function obterPerfilUsuario() {
    try {
        const rawUser = localStorage.getItem('@RotaSegura:user') || sessionStorage.getItem('@RotaSegura:user');
        if (rawUser) {
            const parsed = JSON.parse(rawUser);
            if (parsed?.perfil) return String(parsed.perfil).toUpperCase();
        }
    } catch {
        // ignora erro de parse
    }
    return String(localStorage.getItem('@RotaSegura:userRole') || '').toUpperCase();
}

export default function Notificacoes() {
    const fullName = localStorage.getItem('@RotaSegura:userName') || 'Usuário';
    const [userPhoto, setUserPhoto] = useState(() => obterFotoSalva());
    const perfilUsuario = obterPerfilUsuario();
    const podeEnviar = PERFIS_AUTORIZADOS.includes(perfilUsuario);

    const [notificacoes, setNotificacoes] = useState([]);
    const [rotas, setRotas] = useState([]);
    const [categoriaFiltro, setCategoriaFiltro] = useState('TODAS');
    const [carregando, setCarregando] = useState(true);
    const [enviando, setEnviando] = useState(false);
    const [feedback, setFeedback] = useState(null); // { tipo: 'sucesso' | 'erro', texto: string }

    const [form, setForm] = useState({
        titulo: '',
        mensagem: '',
        categoria: 'ALERTAS_TRANSPORTE',
        escopo: 'GLOBAL',
        rota_id: '',
        turma_id: ''
    });

    useEffect(() => {
        setUserPhoto(obterFotoSalva());
        carregarDados();
    }, []);

    const carregarDados = async () => {
        try {
            setCarregando(true);
            const [resNotif, resRotas] = await Promise.all([
                api.get('/api/notificacoes'),
                podeEnviar ? api.get('/api/rotas').catch(() => ({ data: [] })) : Promise.resolve({ data: [] })
            ]);

            const listaNotif = Array.isArray(resNotif.data)
                ? resNotif.data
                : resNotif.data?.notificacoes || [];

            const ordenada = [...listaNotif].sort(
                (a, b) => new Date(b.criado_em || 0) - new Date(a.criado_em || 0)
            );
            setNotificacoes(ordenada);

            const listaRotas = Array.isArray(resRotas.data)
                ? resRotas.data
                : resRotas.data?.rotas || [];
            setRotas(listaRotas);
        } catch (error) {
            console.error('Erro ao carregar notificações:', error);
            setFeedback({
                tipo: 'erro',
                texto: 'Não foi possível carregar as notificações. Verifique a conexão com o servidor.'
            });
        } finally {
            setCarregando(false);
        }
    };

    const notificacoesFiltradas = useMemo(() => {
        const base =
            categoriaFiltro === 'TODAS'
                ? notificacoes
                : notificacoes.filter((n) => n.categoria === categoriaFiltro);

        return [...base].sort(
            (a, b) => new Date(b.criado_em || 0) - new Date(a.criado_em || 0)
        );
    }, [notificacoes, categoriaFiltro]);

    const totalNaoLidas = useMemo(
        () => notificacoes.filter((n) => !n.lida).length,
        [notificacoes]
    );

    const handleMarcarLida = async (id) => {
        setFeedback(null);
        try {
            await api.patch(`/api/notificacoes/${id}/lida`);
            setNotificacoes((prev) =>
                prev.map((n) => (n.id === id ? { ...n, lida: true } : n))
            );
            setFeedback({ tipo: 'sucesso', texto: 'Notificação marcada como lida.' });
        } catch (error) {
            console.error('Erro ao marcar como lida:', error);
            setFeedback({
                tipo: 'erro',
                texto: error.response?.data?.erro || 'Erro ao marcar notificação como lida.'
            });
        }
    };

    const handleMarcarTodasLidas = async () => {
        setFeedback(null);
        try {
            await api.patch('/api/notificacoes/ler-todas');
            setNotificacoes((prev) => prev.map((n) => ({ ...n, lida: true })));
            setFeedback({ tipo: 'sucesso', texto: 'Todas as notificações foram marcadas como lidas.' });
        } catch (error) {
            console.error('Erro ao marcar todas como lidas:', error);
            setFeedback({
                tipo: 'erro',
                texto: error.response?.data?.erro || 'Erro ao marcar todas as notificações como lidas.'
            });
        }
    };

    const handleExcluir = async (id) => {
        if (!window.confirm('Deseja realmente excluir este alerta?')) return;
        setFeedback(null);

        try {
            await api.delete(`/api/notificacoes/${id}`);
            setNotificacoes((prev) => prev.filter((n) => n.id !== id));
            setFeedback({ tipo: 'sucesso', texto: 'Alerta excluído com sucesso!' });
        } catch (error) {
            console.error('Erro ao excluir notificação:', error);
            setFeedback({
                tipo: 'erro',
                texto: error.response?.data?.erro || 'Não foi possível excluir o alerta.'
            });
        }
    };

    const handleEnviarComunicado = async (e) => {
        e.preventDefault();
        setFeedback(null);

        if (!podeEnviar) {
            setFeedback({
                tipo: 'erro',
                texto: 'Seu perfil não possui permissão para enviar comunicados.'
            });
            return;
        }

        if (!form.titulo.trim() || !form.mensagem.trim()) {
            setFeedback({ tipo: 'erro', texto: 'Preencha o título e a mensagem do comunicado.' });
            return;
        }

        try {
            setEnviando(true);
            const payload = {
                titulo: form.titulo.trim(),
                mensagem: form.mensagem.trim(),
                categoria: form.categoria,
                escopo: form.escopo,
                rota_id: form.escopo === 'ROTA' && form.rota_id ? Number(form.rota_id) : null,
                turma_id: form.escopo === 'TURMA' && form.turma_id ? Number(form.turma_id) : null
            };

            const res = await api.post('/api/notificacoes/comunicados', payload);
            const criada = res.data?.notificacao;

            if (criada) {
                setNotificacoes((prev) => [criada, ...prev]);
            } else {
                await carregarDados();
            }

            setForm({
                titulo: '',
                mensagem: '',
                categoria: 'ALERTAS_TRANSPORTE',
                escopo: 'GLOBAL',
                rota_id: '',
                turma_id: ''
            });
            setFeedback({
                tipo: 'sucesso',
                texto: res.data?.mensagem || 'Comunicado enviado com sucesso!'
            });
        } catch (error) {
            console.error('Erro ao enviar comunicado:', error);
            setFeedback({
                tipo: 'erro',
                texto:
                    error.response?.data?.erro ||
                    'Falha de conexão ao enviar comunicado. Tente novamente.'
            });
        } finally {
            setEnviando(false);
        }
    };

    const getInitials = (name) => {
        if (!name || name === 'Usuário') return 'US';
        const parts = name.trim().split(' ');
        if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
        return name.substring(0, 2).toUpperCase();
    };

    const formatarData = (iso) => {
        if (!iso) return '';
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return iso;
        return d.toLocaleString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const estiloInput = {
        width: '100%',
        padding: '10px 12px',
        borderRadius: '8px',
        border: '1px solid #d1d5db',
        backgroundColor: '#ffffff',
        color: '#111827',
        WebkitTextFillColor: '#111827',
        fontSize: '14px',
        boxSizing: 'border-box'
    };

    return (
        <div className="dashboard-container">
            <Sidebar />

            <main className="dashboard-main">
                <header className="dashboard-header">
                    <div className="welcome-text">
                        <h1>Central de Notificações</h1>
                        <p>Acompanhe alertas do transporte, comunicados gerais e pendências.</p>
                    </div>
                    <div className="header-user-actions" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                        <div
                            title={`${totalNaoLidas} notificação(ões) não lida(s)`}
                            style={{
                                position: 'relative',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: '40px',
                                height: '40px',
                                borderRadius: '50%',
                                background: '#f3f4f6',
                                fontSize: '18px'
                            }}
                        >
                            🔔
                            {totalNaoLidas > 0 && (
                                <span
                                    style={{
                                        position: 'absolute',
                                        top: '-4px',
                                        right: '-4px',
                                        background: '#dc2626',
                                        color: '#ffffff',
                                        borderRadius: '999px',
                                        minWidth: '20px',
                                        height: '20px',
                                        padding: '0 5px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '11px',
                                        fontWeight: '700'
                                    }}
                                >
                                    {totalNaoLidas}
                                </span>
                            )}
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
                    </div>
                </header>

                {feedback && (
                    <div
                        role={feedback.tipo === 'erro' ? 'alert' : 'status'}
                        style={{
                            marginTop: '16px',
                            padding: '12px 16px',
                            borderRadius: '8px',
                            fontSize: '14px',
                            fontWeight: '600',
                            background: feedback.tipo === 'sucesso' ? '#dcfce7' : '#fee2e2',
                            color: feedback.tipo === 'sucesso' ? '#166534' : '#991b1b',
                            border: `1px solid ${feedback.tipo === 'sucesso' ? '#bbf7d0' : '#fecaca'}`
                        }}
                    >
                        {feedback.texto}
                    </div>
                )}

                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: podeEnviar ? '1.35fr 1fr' : '1fr',
                        gap: '20px',
                        marginTop: '20px',
                        alignItems: 'start'
                    }}
                >
                    {/* Lista de Notificações */}
                    <div className="card" style={{ padding: '22px' }}>
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                                gap: '10px',
                                marginBottom: '14px'
                            }}
                        >
                            <h3 style={{ margin: 0 }}>Avisos Recebidos ({notificacoesFiltradas.length})</h3>

                            {totalNaoLidas > 0 && (
                                <button
                                    type="button"
                                    onClick={handleMarcarTodasLidas}
                                    style={{
                                        padding: '7px 12px',
                                        borderRadius: '8px',
                                        border: '1px solid #0d6efd',
                                        background: '#eff6ff',
                                        color: '#0d6efd',
                                        fontWeight: '600',
                                        fontSize: '12px',
                                        cursor: 'pointer'
                                    }}
                                >
                                    Marcar todas como lidas
                                </button>
                            )}
                        </div>

                        {/* Filtros por categoria */}
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
                            {CATEGORIAS.map((cat) => {
                                const ativa = categoriaFiltro === cat.key;
                                return (
                                    <button
                                        key={cat.key}
                                        type="button"
                                        onClick={() => setCategoriaFiltro(cat.key)}
                                        style={{
                                            padding: '6px 12px',
                                            borderRadius: '20px',
                                            border: ativa ? '1px solid #0d6efd' : '1px solid #d1d5db',
                                            background: ativa ? '#0d6efd' : '#f9fafb',
                                            color: ativa ? '#ffffff' : '#374151',
                                            fontSize: '12px',
                                            fontWeight: '600',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        {cat.label}
                                    </button>
                                );
                            })}
                        </div>

                        {carregando ? (
                            <p style={{ color: '#6b7280', padding: '16px 0' }}>Carregando notificações...</p>
                        ) : notificacoesFiltradas.length === 0 ? (
                            <p style={{ color: '#6b7280', padding: '16px 0', margin: 0 }}>
                                Nenhuma notificação encontrada nesta categoria.
                            </p>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                {notificacoesFiltradas.map((item) => (
                                    <div
                                        key={item.id}
                                        style={{
                                            padding: '14px 16px',
                                            borderRadius: '10px',
                                            border: item.lida ? '1px solid #e5e7eb' : '1px solid #93c5fd',
                                            background: item.lida ? '#ffffff' : '#f0f7ff'
                                        }}
                                    >
                                        <div
                                            style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                gap: '8px',
                                                flexWrap: 'wrap',
                                                marginBottom: '6px'
                                            }}
                                        >
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                {!item.lida && (
                                                    <span
                                                        style={{
                                                            width: '8px',
                                                            height: '8px',
                                                            borderRadius: '50%',
                                                            background: '#0d6efd',
                                                            display: 'inline-block'
                                                        }}
                                                    />
                                                )}
                                                <strong style={{ color: '#111827', fontSize: '14px' }}>
                                                    {item.titulo}
                                                </strong>
                                            </div>

                                            <span
                                                style={{
                                                    fontSize: '11px',
                                                    fontWeight: '700',
                                                    padding: '2px 8px',
                                                    borderRadius: '6px',
                                                    background: '#e5e7eb',
                                                    color: '#374151'
                                                }}
                                            >
                                                {item.categoria}
                                            </span>
                                        </div>

                                        <p style={{ margin: '0 0 8px 0', fontSize: '13px', color: '#374151', lineHeight: 1.45 }}>
                                            {item.mensagem}
                                        </p>

                                        <div
                                            style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                gap: '10px',
                                                flexWrap: 'wrap'
                                            }}
                                        >
                                            <span style={{ fontSize: '12px', color: '#6b7280' }}>
                                                {formatarData(item.criado_em)}
                                                {item.escopo && item.escopo !== 'INDIVIDUAL' ? ` • ${item.escopo}` : ''}
                                            </span>

                                            <div style={{ display: 'flex', gap: '8px' }}>
                                                {!item.lida && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleMarcarLida(item.id)}
                                                        style={{
                                                            padding: '5px 10px',
                                                            borderRadius: '6px',
                                                            border: '1px solid #0d6efd',
                                                            background: '#ffffff',
                                                            color: '#0d6efd',
                                                            fontSize: '12px',
                                                            fontWeight: '600',
                                                            cursor: 'pointer'
                                                        }}
                                                    >
                                                        Marcar como lida
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => handleExcluir(item.id)}
                                                    style={{
                                                        padding: '5px 10px',
                                                        borderRadius: '6px',
                                                        border: '1px solid #fecaca',
                                                        background: '#fef2f2',
                                                        color: '#dc2626',
                                                        fontSize: '12px',
                                                        fontWeight: '600',
                                                        cursor: 'pointer'
                                                    }}
                                                >
                                                    Excluir
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Envio de Comunicados (restrito a perfis autorizados) */}
                    {podeEnviar && (
                        <div className="card" style={{ padding: '22px' }}>
                            <h3 style={{ marginTop: 0, marginBottom: '14px' }}>Enviar Comunicado</h3>

                            <form onSubmit={handleEnviarComunicado}>
                                <div style={{ marginBottom: '12px' }}>
                                    <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '6px' }}>
                                        Categoria
                                    </label>
                                    <select
                                        value={form.categoria}
                                        onChange={(e) => setForm((p) => ({ ...p, categoria: e.target.value }))}
                                        style={estiloInput}
                                    >
                                        <option value="ALERTAS_TRANSPORTE">Alertas de transporte</option>
                                        <option value="AVISOS_GERAIS">Avisos gerais</option>
                                        <option value="PENDENCIAS">Pendências</option>
                                    </select>
                                </div>

                                <div style={{ marginBottom: '12px' }}>
                                    <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '6px' }}>
                                        Destinatários
                                    </label>
                                    <select
                                        value={form.escopo}
                                        onChange={(e) => setForm((p) => ({ ...p, escopo: e.target.value }))}
                                        style={estiloInput}
                                    >
                                        <option value="GLOBAL">Todos os usuários (Global)</option>
                                        <option value="ROTA">Rota específica</option>
                                        <option value="TURMA">Turma específica</option>
                                    </select>
                                </div>

                                {form.escopo === 'ROTA' && (
                                    <div style={{ marginBottom: '12px' }}>
                                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '6px' }}>
                                            Rota
                                        </label>
                                        <select
                                            value={form.rota_id}
                                            onChange={(e) => setForm((p) => ({ ...p, rota_id: e.target.value }))}
                                            style={estiloInput}
                                        >
                                            <option value="">Selecione uma rota...</option>
                                            {rotas.map((r) => (
                                                <option key={r.id} value={r.id}>
                                                    {r.nome} ({r.turno || 'Turno'})
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                {form.escopo === 'TURMA' && (
                                    <div style={{ marginBottom: '12px' }}>
                                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '6px' }}>
                                            ID da Turma
                                        </label>
                                        <input
                                            type="number"
                                            placeholder="Ex: 1"
                                            value={form.turma_id}
                                            onChange={(e) => setForm((p) => ({ ...p, turma_id: e.target.value }))}
                                            style={estiloInput}
                                        />
                                    </div>
                                )}

                                <div style={{ marginBottom: '12px' }}>
                                    <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '6px' }}>
                                        Título do aviso
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="Ex: Início do trajeto da manhã ou reunião de pais"
                                        value={form.titulo}
                                        onChange={(e) => setForm((p) => ({ ...p, titulo: e.target.value }))}
                                        style={estiloInput}
                                    />
                                </div>

                                <div style={{ marginBottom: '16px' }}>
                                    <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '6px' }}>
                                        Mensagem
                                    </label>
                                    <textarea
                                        rows="4"
                                        placeholder="Escreva o comunicado para os usuários..."
                                        value={form.mensagem}
                                        onChange={(e) => setForm((p) => ({ ...p, mensagem: e.target.value }))}
                                        style={{ ...estiloInput, resize: 'vertical' }}
                                    />
                                </div>

                                <button
                                    type="submit"
                                    disabled={enviando}
                                    style={{
                                        width: '100%',
                                        padding: '11px 16px',
                                        borderRadius: '8px',
                                        border: 'none',
                                        background: '#0d6efd',
                                        color: '#ffffff',
                                        fontWeight: '700',
                                        fontSize: '14px',
                                        cursor: enviando ? 'not-allowed' : 'pointer',
                                        opacity: enviando ? 0.7 : 1
                                    }}
                                >
                                    {enviando ? 'Enviando...' : 'Enviar Comunicado'}
                                </button>
                            </form>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}