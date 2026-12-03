import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../pages/Sidebar';
import api from '../services/api';
import './Dashboard.css';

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

const persistirFotoLocalmente = (dataUrl) => {
    try {
        if (dataUrl) {
            localStorage.setItem('@RotaSegura:userPhoto', dataUrl);
        } else {
            localStorage.removeItem('@RotaSegura:userPhoto');
        }

        for (const storage of [localStorage, sessionStorage]) {
            const rawUser = storage.getItem('@RotaSegura:user');
            if (!rawUser) continue;
            try {
                const parsed = JSON.parse(rawUser);
                if (parsed?.usuario && typeof parsed.usuario === 'object') {
                    parsed.usuario.foto_url = dataUrl || null;
                    parsed.usuario.avatar_url = dataUrl || null;
                } else if (parsed?.user && typeof parsed.user === 'object') {
                    parsed.user.foto_url = dataUrl || null;
                    parsed.user.avatar_url = dataUrl || null;
                } else if (parsed && typeof parsed === 'object') {
                    parsed.foto_url = dataUrl || null;
                    parsed.avatar_url = dataUrl || null;
                }
                storage.setItem('@RotaSegura:user', JSON.stringify(parsed));
            } catch {
                // ignora erro de parse individual
            }
        }
    } catch (err) {
        console.warn('Não foi possível salvar foto no storage:', err);
    }
};

const STATUS_CONFIG = {
    PAGO: { label: 'Pago', bg: '#d1e7dd', color: '#0f5132', border: '#a3cfbb' },
    ATRASADO: { label: 'Atrasado', bg: '#fee2e2', color: '#991b1b', border: '#fecaca' },
    PENDENTE: { label: 'Pendente', bg: '#fef3c7', color: '#92400e', border: '#fde68a' },
    CANCELADO: { label: 'Cancelado', bg: '#e5e7eb', color: '#374151', border: '#d1d5db' }
};

function formatarMoeda(valor) {
    const num = Number(valor);
    if (!Number.isFinite(num)) return 'R$ 0,00';
    return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatarData(dataIso) {
    if (!dataIso) return '—';
    const d = new Date(dataIso);
    if (Number.isNaN(d.getTime())) return String(dataIso).slice(0, 10);
    return d.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
}

function gerarUrlQrCode(payloadPix) {
    if (!payloadPix) return '';
    return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(payloadPix)}`;
}

export default function Pagamentos() {
    const navigate = useNavigate();
    const fileInputRef = useRef(null);

    const fullName = localStorage.getItem('@RotaSegura:userName') || 'Usuário';
    const [userPhoto, setUserPhoto] = useState(() => obterFotoSalva());
    const [atualizandoFoto, setAtualizandoFoto] = useState(false);

    const [mensalidades, setMensalidades] = useState([]);
    const [filtroStatus, setFiltroStatus] = useState('TODAS');
    const [carregando, setCarregando] = useState(true);
    const [acaoId, setAcaoId] = useState(null);
    const [feedback, setFeedback] = useState(null);

    const [mensalidadePixAtiva, setMensalidadePixAtiva] = useState(null);
    const [copiado, setCopiado] = useState(false);
    const [qrErro, setQrErro] = useState(false);

    const carregarMensalidades = useCallback(async () => {
        try {
            setCarregando(true);
            setFeedback(null);
            const res = await api.get('/api/pagamentos');
            const lista = Array.isArray(res.data)
                ? res.data
                : res.data?.mensalidades || res.data?.pagamentos || [];
            setMensalidades(lista);
        } catch (err) {
            console.error('Erro ao carregar mensalidades:', err);
            const status = err?.response?.status ? ` (HTTP ${err.response.status})` : '';
            setFeedback({
                tipo: 'erro',
                texto:
                    err?.response?.data?.erro ||
                    `Não foi possível carregar as mensalidades${status}.`
            });
        } finally {
            setCarregando(false);
        }
    }, []);

    useEffect(() => {
        setUserPhoto(obterFotoSalva());
        carregarMensalidades();
    }, [carregarMensalidades]);

    const getInitials = (name) => {
        if (!name || name === 'Usuário') return 'US';
        const parts = name.trim().split(' ');
        if (parts.length >= 2) {
            return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
        }
        return name.substring(0, 2).toUpperCase();
    };

    const sincronizarFotoNoServidor = async (fotoDataUrl) => {
        try {
            await api.patch('/api/perfil/foto', { foto_url: fotoDataUrl });
        } catch {
            try {
                await api.put('/api/perfil', { foto_url: fotoDataUrl });
            } catch {
                // Mantém atualização local visível mesmo se o endpoint específico não existir
            }
        }
    };

    const handleSelecionarFoto = (e) => {
        const arquivo = e.target.files?.[0];
        e.target.value = '';
        if (!arquivo) return;

        if (!arquivo.type.startsWith('image/')) {
            setFeedback({
                tipo: 'erro',
                texto: 'Selecione um arquivo de imagem válido (PNG, JPG ou WEBP).'
            });
            return;
        }

        if (arquivo.size > 2 * 1024 * 1024) {
            setFeedback({
                tipo: 'erro',
                texto: 'A imagem deve ter no máximo 2 MB.'
            });
            return;
        }

        setAtualizandoFoto(true);
        setFeedback(null);

        const reader = new FileReader();
        reader.onload = async () => {
            const resultado = typeof reader.result === 'string' ? reader.result : '';
            setUserPhoto(resultado);
            persistirFotoLocalmente(resultado);
            await sincronizarFotoNoServidor(resultado);
            setAtualizandoFoto(false);
            setFeedback({
                tipo: 'sucesso',
                texto: 'Foto de perfil atualizada com sucesso!'
            });
        };
        reader.onerror = () => {
            setAtualizandoFoto(false);
            setFeedback({
                tipo: 'erro',
                texto: 'Não foi possível ler a imagem selecionada.'
            });
        };
        reader.readAsDataURL(arquivo);
    };

    const handleRemoverFoto = async () => {
        setAtualizandoFoto(true);
        setFeedback(null);
        setUserPhoto('');
        persistirFotoLocalmente('');
        await sincronizarFotoNoServidor(null);
        setAtualizandoFoto(false);
        setFeedback({
            tipo: 'sucesso',
            texto: 'Foto de perfil removida.'
        });
    };

    const handleGerarPix = async (mensalidade) => {
        setFeedback(null);
        setCopiado(false);
        setQrErro(false);

        try {
            setAcaoId(`pix-${mensalidade.id}`);
            const res = await api.post(`/api/pagamentos/${mensalidade.id}/gerar-pix`);
            const pixCode =
                res.data?.pix_copia_cola ||
                res.data?.mensalidade?.pix_copia_cola ||
                mensalidade.pix_copia_cola ||
                '';

            const atualizada = {
                ...mensalidade,
                ...(res.data?.mensalidade || {}),
                pix_copia_cola: pixCode,
                pix_txid: res.data?.pix_txid || res.data?.mensalidade?.pix_txid || mensalidade.pix_txid
            };

            setMensalidades((prev) =>
                prev.map((item) => (item.id === mensalidade.id ? atualizada : item))
            );
            setMensalidadePixAtiva(atualizada);
        } catch (err) {
            console.error('Erro ao gerar Pix:', err);
            setFeedback({
                tipo: 'erro',
                texto: err?.response?.data?.erro || 'Não foi possível gerar o código Pix.'
            });
        } finally {
            setAcaoId(null);
        }
    };

    const handleCopiarPix = async (codigo) => {
        if (!codigo) return;
        try {
            await navigator.clipboard.writeText(codigo);
            setCopiado(true);
            setTimeout(() => setCopiado(false), 2500);
        } catch {
            setFeedback({
                tipo: 'erro',
                texto: 'Não foi possível copiar automaticamente. Selecione o código e copie manualmente.'
            });
        }
    };

    const handleConfirmarPagamento = async (mensalidade) => {
        setFeedback(null);
        try {
            setAcaoId(`confirmar-${mensalidade.id}`);
            const res = await api.post(`/api/pagamentos/${mensalidade.id}/confirmar`);
            const atualizada = {
                ...mensalidade,
                ...(res.data?.mensalidade || {}),
                status: 'PAGO',
                pago_em: res.data?.mensalidade?.pago_em || new Date().toISOString()
            };

            setMensalidades((prev) =>
                prev.map((item) => (item.id === mensalidade.id ? atualizada : item))
            );

            if (mensalidadePixAtiva?.id === mensalidade.id) {
                setMensalidadePixAtiva(atualizada);
            }

            setFeedback({
                tipo: 'sucesso',
                texto:
                    res.data?.mensagem ||
                    'Pagamento confirmado! O status agora é Pago e uma notificação foi enviada.'
            });
        } catch (err) {
            console.error('Erro ao confirmar pagamento:', err);
            setFeedback({
                tipo: 'erro',
                texto: err?.response?.data?.erro || 'Não foi possível confirmar o pagamento.'
            });
        } finally {
            setAcaoId(null);
        }
    };

    const mensalidadesFiltradas =
        filtroStatus === 'TODAS'
            ? mensalidades
            : mensalidades.filter(
                  (m) => String(m.status || '').toUpperCase() === filtroStatus
              );

    return (
        <div className="dashboard-container">
            <Sidebar />

            <main className="dashboard-main">
                <header className="dashboard-header">
                    <div className="welcome-text">
                        <h1>Pagamentos e Mensalidades</h1>
                        <p>Gere o código Pix Copia e Cola, leia o QR Code e acompanhe o status do transporte.</p>
                    </div>
                    <div
                        className="header-user-actions"
                        style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}
                    >
                        <button
                            type="button"
                            onClick={() => navigate('/notificacoes')}
                            style={{
                                padding: '7px 13px',
                                borderRadius: '8px',
                                border: '1px solid #bfdbfe',
                                background: '#eff6ff',
                                color: '#0d6efd',
                                fontSize: '13px',
                                fontWeight: '600',
                                cursor: 'pointer'
                            }}
                        >
                            🔔 Notificações
                        </button>

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleSelecionarFoto}
                            style={{ display: 'none' }}
                        />

                        <button
                            type="button"
                            disabled={atualizandoFoto}
                            onClick={() => fileInputRef.current?.click()}
                            style={{
                                padding: '7px 11px',
                                borderRadius: '8px',
                                border: '1px solid #d1d5db',
                                background: '#ffffff',
                                color: '#374151',
                                fontSize: '12px',
                                fontWeight: '600',
                                cursor: atualizandoFoto ? 'not-allowed' : 'pointer'
                            }}
                        >
                            {atualizandoFoto ? 'Salvando...' : '📷 Alterar foto'}
                        </button>

                        {userPhoto && (
                            <button
                                type="button"
                                disabled={atualizandoFoto}
                                onClick={handleRemoverFoto}
                                title="Remover foto de perfil"
                                style={{
                                    padding: '7px 9px',
                                    borderRadius: '8px',
                                    border: '1px solid #fecaca',
                                    background: '#fef2f2',
                                    color: '#dc2626',
                                    fontSize: '12px',
                                    fontWeight: '600',
                                    cursor: atualizandoFoto ? 'not-allowed' : 'pointer'
                                }}
                            >
                                ✕
                            </button>
                        )}

                        <div
                            className="user-avatar-initials"
                            title={fullName}
                            onClick={() => fileInputRef.current?.click()}
                            style={{ overflow: 'hidden', cursor: 'pointer' }}
                        >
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
                            border: `1px solid ${
                                feedback.tipo === 'sucesso' ? '#bbf7d0' : '#fecaca'
                            }`
                        }}
                    >
                        {feedback.texto}
                    </div>
                )}

                {mensalidadePixAtiva && (
                    <div
                        className="card"
                        style={{
                            marginTop: '20px',
                            padding: '22px',
                            border: '1px solid #93c5fd',
                            background: '#f8fbff'
                        }}
                    >
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: '12px',
                                flexWrap: 'wrap',
                                marginBottom: '16px'
                            }}
                        >
                            <div>
                                <h3 style={{ margin: 0, color: '#0B192C' }}>
                                    Pagamento via Pix — {mensalidadePixAtiva.descricao || `Competência ${mensalidadePixAtiva.competencia}`}
                                </h3>
                                <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#4b5563' }}>
                                    Aluno: <strong>{mensalidadePixAtiva.aluno_nome || `#${mensalidadePixAtiva.aluno_id}`}</strong> • Valor:{' '}
                                    <strong>{formatarMoeda(mensalidadePixAtiva.valor)}</strong>
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => setMensalidadePixAtiva(null)}
                                style={{
                                    padding: '6px 12px',
                                    borderRadius: '6px',
                                    border: '1px solid #d1d5db',
                                    background: '#ffffff',
                                    color: '#374151',
                                    fontSize: '12px',
                                    fontWeight: '600',
                                    cursor: 'pointer'
                                }}
                            >
                                Fechar Pix
                            </button>
                        </div>

                        {String(mensalidadePixAtiva.status).toUpperCase() === 'PAGO' ? (
                            <div
                                style={{
                                    padding: '14px 16px',
                                    borderRadius: '8px',
                                    background: '#d1e7dd',
                                    color: '#0f5132',
                                    fontWeight: '700',
                                    fontSize: '14px'
                                }}
                            >
                                ✅ Pagamento confirmado! Esta mensalidade está com status Pago.
                            </div>
                        ) : (
                            <div
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                                    gap: '20px',
                                    alignItems: 'center'
                                }}
                            >
                                <div
                                    style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        padding: '16px',
                                        background: '#ffffff',
                                        borderRadius: '10px',
                                        border: '1px solid #e5e7eb'
                                    }}
                                >
                                    {mensalidadePixAtiva.pix_copia_cola && !qrErro ? (
                                        <img
                                            src={gerarUrlQrCode(mensalidadePixAtiva.pix_copia_cola)}
                                            alt="QR Code Pix da mensalidade"
                                            style={{ width: '200px', height: '200px', display: 'block' }}
                                            onError={() => setQrErro(true)}
                                        />
                                    ) : (
                                        <div
                                            style={{
                                                padding: '20px',
                                                textAlign: 'center',
                                                fontSize: '12px',
                                                color: '#4b5563'
                                            }}
                                        >
                                            QR Code indisponível no modo offline. Utilize o código Pix Copia e Cola ao lado.
                                        </div>
                                    )}
                                    <span style={{ fontSize: '12px', color: '#6b7280', marginTop: '8px' }}>
                                        Escaneie com o app do seu banco
                                    </span>
                                </div>

                                <div>
                                    <label
                                        style={{
                                            display: 'block',
                                            fontSize: '13px',
                                            fontWeight: '700',
                                            color: '#111827',
                                            marginBottom: '6px'
                                        }}
                                    >
                                        Pix Copia e Cola
                                    </label>
                                    <textarea
                                        readOnly
                                        rows="4"
                                        value={mensalidadePixAtiva.pix_copia_cola || ''}
                                        style={{
                                            width: '100%',
                                            padding: '10px 12px',
                                            borderRadius: '8px',
                                            border: '1px solid #d1d5db',
                                            background: '#ffffff',
                                            color: '#111827',
                                            fontSize: '12px',
                                            fontFamily: 'monospace',
                                            boxSizing: 'border-box',
                                            resize: 'none'
                                        }}
                                    />

                                    <div
                                        style={{
                                            display: 'flex',
                                            gap: '10px',
                                            marginTop: '12px',
                                            flexWrap: 'wrap'
                                        }}
                                    >
                                        <button
                                            type="button"
                                            onClick={() => handleCopiarPix(mensalidadePixAtiva.pix_copia_cola)}
                                            style={{
                                                padding: '10px 14px',
                                                borderRadius: '8px',
                                                border: '1px solid #0d6efd',
                                                background: '#eff6ff',
                                                color: '#0d6efd',
                                                fontWeight: '700',
                                                fontSize: '13px',
                                                cursor: 'pointer'
                                            }}
                                        >
                                            {copiado ? '✓ Código copiado!' : '📋 Copiar Pix Copia e Cola'}
                                        </button>

                                        <button
                                            type="button"
                                            disabled={acaoId === `confirmar-${mensalidadePixAtiva.id}`}
                                            onClick={() => handleConfirmarPagamento(mensalidadePixAtiva)}
                                            style={{
                                                padding: '10px 16px',
                                                borderRadius: '8px',
                                                border: 'none',
                                                background: '#198754',
                                                color: '#ffffff',
                                                fontWeight: '700',
                                                fontSize: '13px',
                                                cursor:
                                                    acaoId === `confirmar-${mensalidadePixAtiva.id}`
                                                        ? 'not-allowed'
                                                        : 'pointer'
                                            }}
                                        >
                                            {acaoId === `confirmar-${mensalidadePixAtiva.id}`
                                                ? 'Confirmando...'
                                                : '✅ Confirmar pagamento'}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                <div className="card" style={{ marginTop: '20px', padding: '22px' }}>
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '12px',
                            flexWrap: 'wrap',
                            marginBottom: '16px'
                        }}
                    >
                        <h3 style={{ margin: 0 }}>Minhas Mensalidades ({mensalidadesFiltradas.length})</h3>

                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            {[
                                { key: 'TODAS', label: 'Todas' },
                                { key: 'PENDENTE', label: 'Pendentes' },
                                { key: 'ATRASADO', label: 'Atrasadas' },
                                { key: 'PAGO', label: 'Pagas' }
                            ].map((aba) => {
                                const ativa = filtroStatus === aba.key;
                                return (
                                    <button
                                        key={aba.key}
                                        type="button"
                                        onClick={() => setFiltroStatus(aba.key)}
                                        style={{
                                            padding: '6px 12px',
                                            borderRadius: '20px',
                                            border: ativa
                                                ? '1px solid #0d6efd'
                                                : '1px solid #d1d5db',
                                            background: ativa ? '#0d6efd' : '#f9fafb',
                                            color: ativa ? '#ffffff' : '#374151',
                                            fontSize: '12px',
                                            fontWeight: '600',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        {aba.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {carregando ? (
                        <p style={{ color: '#6b7280', padding: '16px 0' }}>Carregando mensalidades...</p>
                    ) : mensalidadesFiltradas.length === 0 ? (
                        <p style={{ color: '#6b7280', padding: '16px 0', margin: 0 }}>
                            Nenhuma mensalidade encontrada neste filtro.
                        </p>
                    ) : (
                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                                gap: '16px'
                            }}
                        >
                            {mensalidadesFiltradas.map((m) => {
                                const statusKey = String(m.status || 'PENDENTE').toUpperCase();
                                const badge = STATUS_CONFIG[statusKey] || STATUS_CONFIG.PENDENTE;
                                const estaPago = statusKey === 'PAGO';

                                return (
                                    <div
                                        key={m.id}
                                        style={{
                                            border: `1px solid ${badge.border}`,
                                            borderRadius: '10px',
                                            padding: '18px',
                                            background: '#fafafa',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            justifyContent: 'space-between',
                                            gap: '14px'
                                        }}
                                    >
                                        <div>
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'center',
                                                    gap: '8px',
                                                    marginBottom: '8px'
                                                }}
                                            >
                                                <strong style={{ color: '#0B192C', fontSize: '15px' }}>
                                                    {m.descricao || `Mensalidade ${m.competencia}`}
                                                </strong>
                                                <span
                                                    style={{
                                                        background: badge.bg,
                                                        color: badge.color,
                                                        padding: '4px 10px',
                                                        borderRadius: '999px',
                                                        fontSize: '11px',
                                                        fontWeight: '700'
                                                    }}
                                                >
                                                    {badge.label}
                                                </span>
                                            </div>

                                            <p style={{ margin: '0 0 6px 0', fontSize: '13px', color: '#4b5563' }}>
                                                <strong>Aluno:</strong> {m.aluno_nome || `#${m.aluno_id}`}
                                            </p>
                                            <p style={{ margin: '0 0 6px 0', fontSize: '13px', color: '#4b5563' }}>
                                                <strong>Competência:</strong> {m.competencia} • <strong>Vencimento:</strong>{' '}
                                                {formatarData(m.vencimento)}
                                            </p>
                                            <p style={{ margin: '0', fontSize: '16px', fontWeight: '700', color: '#111827' }}>
                                                {formatarMoeda(m.valor)}
                                            </p>
                                            {estaPago && m.pago_em && (
                                                <p style={{ margin: '6px 0 0 0', fontSize: '12px', color: '#0f5132' }}>
                                                    Pago em: {formatarData(m.pago_em)}
                                                </p>
                                            )}
                                        </div>

                                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                            {!estaPago ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        disabled={acaoId === `pix-${m.id}`}
                                                        onClick={() => handleGerarPix(m)}
                                                        style={{
                                                            flex: 1,
                                                            padding: '9px 12px',
                                                            borderRadius: '8px',
                                                            border: 'none',
                                                            background: '#0d6efd',
                                                            color: '#ffffff',
                                                            fontWeight: '700',
                                                            fontSize: '13px',
                                                            cursor:
                                                                acaoId === `pix-${m.id}`
                                                                    ? 'not-allowed'
                                                                    : 'pointer'
                                                        }}
                                                    >
                                                        {acaoId === `pix-${m.id}` ? 'Gerando...' : '💠 Gerar Pix'}
                                                    </button>

                                                    <button
                                                        type="button"
                                                        disabled={acaoId === `confirmar-${m.id}`}
                                                        onClick={() => handleConfirmarPagamento(m)}
                                                        style={{
                                                            padding: '9px 12px',
                                                            borderRadius: '8px',
                                                            border: '1px solid #198754',
                                                            background: '#ffffff',
                                                            color: '#198754',
                                                            fontWeight: '700',
                                                            fontSize: '12px',
                                                            cursor:
                                                                acaoId === `confirmar-${m.id}`
                                                                    ? 'not-allowed'
                                                                    : 'pointer'
                                                        }}
                                                    >
                                                        Confirmar
                                                    </button>
                                                </>
                                            ) : (
                                                <span
                                                    style={{
                                                        fontSize: '12px',
                                                        fontWeight: '700',
                                                        color: '#0f5132'
                                                    }}
                                                >
                                                    ✓ Mensalidade quitada
                                                </span>
                                            )}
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