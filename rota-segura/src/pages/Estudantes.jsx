import React, { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import Sidebar from '../pages/Sidebar';
import AlunosModal from './AlunosModal';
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
            if (usuario && (usuario.id || usuario.nome || usuario.email || usuario.perfil)) {
                return usuario;
            }
        } catch {
            // Ignora JSON inválido
        }
    }

    return null;
}

function obterFotoSalva(usuarioSalvo = null) {
    const direta = localStorage.getItem('@RotaSegura:userPhoto');
    if (direta) return direta;

    if (usuarioSalvo?.foto_url || usuarioSalvo?.avatar_url) {
        return usuarioSalvo.foto_url || usuarioSalvo.avatar_url;
    }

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
        // Ignora JSON inválido
    }

    return '';
}

export default function Estudantes() {
    const usuarioSalvo = useMemo(() => lerUsuarioArmazenado(), []);

    const [alunos, setAlunos] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [modalAberto, setModalAberto] = useState(false);
    const [modalVisualizarAberto, setModalVisualizarAberto] = useState(false);
    const [alunoEmEdicao, setAlunoEmEdicao] = useState(null);
    const [alunoVisualizando, setAlunoVisualizando] = useState(null);
    const [excluindoId, setExcluindoId] = useState(null);
    const [termoBusca, setTermoBusca] = useState('');
    const [userPhoto, setUserPhoto] = useState(() => obterFotoSalva(usuarioSalvo));

    const userRole =
        usuarioSalvo?.perfil || localStorage.getItem('@RotaSegura:userRole') || 'responsavel';
    const userId = usuarioSalvo?.id || localStorage.getItem('@RotaSegura:userId') || '';
    const fullName =
        usuarioSalvo?.nome || localStorage.getItem('@RotaSegura:userName') || 'Usuário';

    const normalizedRole = userRole ? String(userRole).trim().toUpperCase() : '';
    const podeGerenciar = ['MOTORISTA', 'ADMIN', 'GESTOR', 'ADMINISTRADOR'].includes(
        normalizedRole
    );

    useEffect(() => {
        setUserPhoto(obterFotoSalva(usuarioSalvo));
    }, [usuarioSalvo]);

    const carregarAlunos = useCallback(async () => {
        try {
            setCarregando(true);
            const response = await api.get('/api/alunos');
            let lista =
                response.data?.alunos || response.data?.estudantes || response.data || [];

            if (!Array.isArray(lista)) {
                lista = [];
            }

            if (normalizedRole === 'RESPONSAVEL' && userId) {
                lista = lista.filter(
                    (aluno) => String(aluno.responsavel_id) === String(userId)
                );
            } else if (normalizedRole === 'ESTUDANTE' && userId) {
                lista = lista.filter(
                    (aluno) =>
                        String(aluno.usuario_id) === String(userId) ||
                        String(aluno.id) === String(userId)
                );
            }

            setAlunos(lista);
        } catch (error) {
            console.error('Erro ao carregar estudantes:', error);
        } finally {
            setCarregando(false);
        }
    }, [normalizedRole, userId]);

    useEffect(() => {
        carregarAlunos();
    }, [carregarAlunos]);

    const getInitials = (name) => {
        if (!name || name === 'Usuário') return 'US';
        const parts = name.trim().split(/\s+/);
        if (parts.length >= 2) {
            return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
        }
        return name.substring(0, 2).toUpperCase();
    };

    const abrirModal = (aluno = null) => {
        if (!podeGerenciar) return;
        setAlunoEmEdicao(aluno || null);
        setModalAberto(true);
    };

    const fecharModal = () => {
        setModalAberto(false);
        setAlunoEmEdicao(null);
    };

    const abrirModalVisualizar = (aluno) => {
        setAlunoVisualizando(aluno);
        setModalVisualizarAberto(true);
    };

    const fecharModalVisualizar = () => {
        setModalVisualizarAberto(false);
        setAlunoVisualizando(null);
    };

    const handleExcluir = async (id) => {
        if (!podeGerenciar || excluindoId) return;
        if (!window.confirm('Tem certeza que deseja remover este estudante?')) return;

        try {
            setExcluindoId(id);
            await api.delete(`/api/alunos/${id}`);
            await carregarAlunos();
        } catch (error) {
            console.error('Erro ao excluir estudante:', error);
            alert(
                error.response?.data?.erro ||
                    error.response?.data?.message ||
                    'Ocorreu um erro ao excluir o estudante.'
            );
        } finally {
            setExcluindoId(null);
        }
    };

    const alunosFiltrados = useMemo(() => {
        const termo = termoBusca.trim().toLowerCase();
        if (!termo) return alunos;
        return alunos.filter((aluno) => {
            const nomeMatch = aluno.nome?.toLowerCase().includes(termo);
            const serieMatch = (aluno.serie || aluno.turma)?.toLowerCase().includes(termo);
            const matriculaMatch = (aluno.matricula || aluno.Matricula)
                ?.toLowerCase()
                .includes(termo);
            return Boolean(nomeMatch || serieMatch || matriculaMatch);
        });
    }, [alunos, termoBusca]);

    return (
        <div className="dashboard-container">
            <Sidebar />

            <main className="dashboard-main">
                <header className="dashboard-header">
                    <div className="welcome-text">
                        <h1>Gerenciamento de Estudantes</h1>
                        <p>
                            {podeGerenciar
                                ? 'Cadastre, edite e gerencie todos os estudantes do sistema.'
                                : 'Visualize seus dados de transporte.'}
                        </p>
                    </div>
                    <div
                        className="header-user-actions"
                        style={{ display: 'flex', alignItems: 'center', gap: '15px' }}
                    >
                        {podeGerenciar && (
                            <button
                                type="button"
                                onClick={() => abrirModal()}
                                style={{
                                    padding: '10px 18px',
                                    background: '#0d6efd',
                                    color: '#fff',
                                    border: 'none',
                                    borderRadius: '6px',
                                    cursor: 'pointer',
                                    fontWeight: 'bold',
                                    fontSize: '14px',
                                }}
                            >
                                + Novo Estudante
                            </button>
                        )}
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

                <div className="card" style={{ marginTop: '20px', padding: '20px' }}>
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: '20px',
                            flexWrap: 'wrap',
                            gap: '10px',
                        }}
                    >
                        <input
                            type="text"
                            placeholder="Filtrar por matrícula, nome ou série..."
                            value={termoBusca}
                            onChange={(e) => setTermoBusca(e.target.value)}
                            style={{
                                padding: '8px 12px',
                                width: '100%',
                                maxWidth: '320px',
                                borderRadius: '6px',
                                border: '1px solid #ccc',
                                fontSize: '14px',
                            }}
                        />
                        <span style={{ fontSize: '13px', color: '#666' }}>
                            Total exibido: <strong>{alunosFiltrados.length}</strong> de{' '}
                            {alunos.length}
                        </span>
                    </div>

                    {carregando ? (
                        <p style={{ textAlign: 'center', padding: '20px', color: '#666' }}>
                            Carregando estudantes...
                        </p>
                    ) : alunos.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '30px' }}>
                            <p style={{ color: '#666', marginBottom: '15px' }}>
                                Nenhum estudante encontrado para a sua conta.
                            </p>
                            {podeGerenciar && (
                                <button
                                    type="button"
                                    onClick={() => abrirModal()}
                                    style={{
                                        padding: '10px 20px',
                                        background: '#0d6efd',
                                        color: '#fff',
                                        border: 'none',
                                        borderRadius: '6px',
                                        cursor: 'pointer',
                                        fontWeight: 'bold',
                                    }}
                                >
                                    + Cadastrar primeiro estudante
                                </button>
                            )}
                        </div>
                    ) : (
                        <div style={{ overflowX: 'auto' }}>
                            <table
                                style={{
                                    width: '100%',
                                    borderCollapse: 'collapse',
                                    textAlign: 'left',
                                }}
                            >
                                <thead>
                                    <tr style={{ borderBottom: '2px solid #eee', color: '#555' }}>
                                        <th style={{ padding: '12px' }}>Matrícula</th>
                                        <th style={{ padding: '12px' }}>Nome</th>
                                        <th style={{ padding: '12px' }}>Série</th>
                                        <th style={{ padding: '12px' }}>Responsável</th>
                                        <th style={{ padding: '12px' }}>Endereço</th>
                                        <th style={{ padding: '12px', textAlign: 'center' }}>
                                            Ações
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {alunosFiltrados.map((aluno) => (
                                        <tr
                                            key={aluno.id}
                                            style={{ borderBottom: '1px solid #f1f1f1' }}
                                        >
                                            <td style={{ padding: '12px', fontWeight: '500' }}>
                                                {aluno.matricula || aluno.Matricula || 'N/D'}
                                            </td>
                                            <td style={{ padding: '12px', fontWeight: '500' }}>
                                                {aluno.nome}
                                            </td>
                                            <td style={{ padding: '12px' }}>
                                                {aluno.serie || aluno.turma || 'Não informada'}
                                            </td>
                                            <td style={{ padding: '12px' }}>
                                                {aluno.email_responsavel ||
                                                    aluno.responsavel_email ||
                                                    aluno.responsaveis?.[0]?.email ||
                                                    'Não vinculado'}
                                            </td>
                                            <td style={{ padding: '12px' }}>
                                                {aluno.endereco_embarque || aluno.endereco || '—'}
                                                {aluno.numero ? `, ${aluno.numero}` : ''}
                                                {aluno.bairro ? ` - ${aluno.bairro}` : ''}
                                            </td>
                                            <td
                                                style={{
                                                    padding: '12px',
                                                    textAlign: 'center',
                                                    whiteSpace: 'nowrap',
                                                }}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => abrirModalVisualizar(aluno)}
                                                    title="Visualizar Detalhes"
                                                    style={{
                                                        marginRight: '6px',
                                                        padding: '6px 10px',
                                                        background: '#17a2b8',
                                                        color: '#fff',
                                                        border: 'none',
                                                        borderRadius: '4px',
                                                        cursor: 'pointer',
                                                    }}
                                                >
                                                    👁️ Visualizar
                                                </button>

                                                {podeGerenciar ? (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() => abrirModal(aluno)}
                                                            title="Editar Estudante"
                                                            style={{
                                                                marginRight: '6px',
                                                                padding: '6px 10px',
                                                                background: '#ffc107',
                                                                color: '#000',
                                                                border: 'none',
                                                                borderRadius: '4px',
                                                                cursor: 'pointer',
                                                                fontWeight: 'bold',
                                                            }}
                                                        >
                                                            ✏️ Editar
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={excluindoId === aluno.id}
                                                            onClick={() => handleExcluir(aluno.id)}
                                                            title="Excluir Estudante"
                                                            style={{
                                                                padding: '6px 10px',
                                                                background: '#dc3545',
                                                                color: '#fff',
                                                                border: 'none',
                                                                borderRadius: '4px',
                                                                cursor: 'pointer',
                                                            }}
                                                        >
                                                            {excluindoId === aluno.id
                                                                ? '...'
                                                                : '🗑️ Excluir'}
                                                        </button>
                                                    </>
                                                ) : (
                                                    <span
                                                        style={{
                                                            fontSize: '12px',
                                                            color: '#9ca3af',
                                                            fontStyle: 'italic',
                                                            marginLeft: '6px',
                                                        }}
                                                    >
                                                        Somente leitura
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </main>

            <AlunosModal
                aberto={modalAberto && podeGerenciar}
                alunoEmEdicao={alunoEmEdicao}
                onFechar={fecharModal}
                onSalvo={carregarAlunos}
            />

            {modalVisualizarAberto && alunoVisualizando && (
                <div
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) fecharModalVisualizar();
                    }}
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        width: '100vw',
                        height: '100vh',
                        backgroundColor: 'rgba(0,0,0,0.5)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 1000,
                    }}
                >
                    <div
                        style={{
                            background: '#fff',
                            padding: '25px 30px',
                            borderRadius: '8px',
                            width: '100%',
                            maxWidth: '480px',
                            maxHeight: '90vh',
                            overflowY: 'auto',
                        }}
                    >
                        <h2
                            style={{
                                marginBottom: '15px',
                                color: '#0B192C',
                                fontSize: '20px',
                            }}
                        >
                            Detalhes do Estudante
                        </h2>

                        <div
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '10px',
                                fontSize: '14px',
                                color: '#333',
                                marginBottom: '20px',
                            }}
                        >
                            <p>
                                <strong>Matrícula:</strong>{' '}
                                {alunoVisualizando.matricula ||
                                    alunoVisualizando.Matricula ||
                                    'Não informada'}
                            </p>
                            <p>
                                <strong>Nome:</strong> {alunoVisualizando.nome}
                            </p>
                            <p>
                                <strong>Data de Nascimento:</strong>{' '}
                                {alunoVisualizando.data_nascimento
                                    ? String(alunoVisualizando.data_nascimento).slice(0, 10)
                                    : 'Não informada'}
                            </p>
                            <p>
                                <strong>Série:</strong>{' '}
                                {alunoVisualizando.serie ||
                                    alunoVisualizando.turma ||
                                    'Não informada'}
                            </p>
                            <p>
                                <strong>E-mail do Responsável:</strong>{' '}
                                {alunoVisualizando.email_responsavel ||
                                    alunoVisualizando.responsavel_email ||
                                    'Não informado'}
                            </p>
                            <p>
                                <strong>Endereço de Embarque:</strong>{' '}
                                {alunoVisualizando.endereco_embarque ||
                                    alunoVisualizando.endereco ||
                                    'Não informado'}
                                {alunoVisualizando.numero ? `, nº ${alunoVisualizando.numero}` : ''}
                            </p>
                            {alunoVisualizando.bairro && (
                                <p>
                                    <strong>Bairro:</strong> {alunoVisualizando.bairro}
                                </p>
                            )}
                            {(alunoVisualizando.cidade || alunoVisualizando.estado) && (
                                <p>
                                    <strong>Cidade/Estado:</strong>{' '}
                                    {alunoVisualizando.cidade || ''}
                                    {alunoVisualizando.cidade && alunoVisualizando.estado
                                        ? ' - '
                                        : ''}
                                    {alunoVisualizando.estado || ''}
                                </p>
                            )}
                            {alunoVisualizando.cep && (
                                <p>
                                    <strong>CEP:</strong> {alunoVisualizando.cep}
                                </p>
                            )}
                            <p>
                                <strong>ID da Rota:</strong> {alunoVisualizando.rota_id || '—'}
                            </p>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                            <button
                                type="button"
                                onClick={fecharModalVisualizar}
                                style={{
                                    padding: '8px 16px',
                                    background: '#6c757d',
                                    color: '#fff',
                                    border: 'none',
                                    borderRadius: '4px',
                                    cursor: 'pointer',
                                    fontWeight: 'bold',
                                }}
                            >
                                Fechar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}