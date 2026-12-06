import { useEffect, useMemo, useState } from 'react';
import Sidebar from '../pages/Sidebar';
import api from '../services/api';
import './Dashboard.css';
import './Escolas.css';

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
            if (usuario && (usuario.id || usuario.nome || usuario.perfil)) return usuario;
        } catch {
            // Ignora JSON inválido
        }
    }
    return null;
}

const formInicial = {
    nome: '',
    endereco: '',
    telefone: '',
    horario_chegada: '07:00',
    horario_saida: '12:00',
};

function formatarTelefone(valor) {
    const digitos = valor.replace(/\D/g, '').slice(0, 11);
    if (digitos.length <= 2) return digitos;
    if (digitos.length <= 7) return `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`;
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`;
}

export default function Escolas() {
    const usuario = useMemo(() => lerUsuarioArmazenado(), []);
    const perfilUpper = String(usuario?.perfil || '').trim().toUpperCase();
    const podeGerenciar = perfilUpper === 'MOTORISTA';

    const [escolas, setEscolas] = useState([]);
    const [busca, setBusca] = useState('');
    const [carregando, setCarregando] = useState(true);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState('');

    const [modalAberto, setModalAberto] = useState(false);
    const [escolaEmEdicao, setEscolaEmEdicao] = useState(null);
    const [formulario, setFormulario] = useState(formInicial);

    useEffect(() => {
        let ativo = true;

        const carregarEscolas = async () => {
            setCarregando(true);
            setErro('');
            try {
                const res = await api.get('/api/escolas');
                const lista = res.data?.escolas ?? res.data ?? [];
                if (ativo) setEscolas(Array.isArray(lista) ? lista : []);
            } catch (error) {
                console.error('Erro ao carregar escolas:', error);
                if (ativo) {
                    setErro(error.response?.data?.erro || 'Não foi possível carregar as escolas.');
                }
            } finally {
                if (ativo) setCarregando(false);
            }
        };

        carregarEscolas();
        return () => {
            ativo = false;
        };
    }, []);

    const escolasFiltradas = useMemo(() => {
        const termo = busca.trim().toLocaleLowerCase('pt-BR');
        if (!termo) return escolas;
        return escolas.filter((esc) =>
            [esc.nome, esc.endereco, esc.telefone]
                .filter(Boolean)
                .join(' ')
                .toLocaleLowerCase('pt-BR')
                .includes(termo)
        );
    }, [busca, escolas]);

    const abrirModal = (escola = null) => {
        if (!podeGerenciar) return;
        setErro('');
        setEscolaEmEdicao(escola);
        setFormulario(
            escola
                ? {
                      nome: escola.nome || '',
                      endereco: escola.endereco || '',
                      telefone: escola.telefone || '',
                      horario_chegada: escola.horario_chegada?.slice(0, 5) || '07:00',
                      horario_saida: escola.horario_saida?.slice(0, 5) || '12:00',
                  }
                : formInicial
        );
        setModalAberto(true);
    };

    const fecharModal = () => {
        setModalAberto(false);
        setEscolaEmEdicao(null);
        setFormulario(formInicial);
    };

    const handleSalvar = async (e) => {
        e.preventDefault();
        if (!podeGerenciar || salvando) return;

        setSalvando(true);
        setErro('');

        try {
            if (escolaEmEdicao) {
                const res = await api.put(`/api/escolas/${escolaEmEdicao.id}`, formulario);
                const atualizada = res.data?.escola ?? res.data;
                setEscolas((prev) => prev.map((item) => (item.id === atualizada.id ? atualizada : item)));
            } else {
                const res = await api.post('/api/escolas', formulario);
                const criada = res.data?.escola ?? res.data;
                setEscolas((prev) => [...prev, criada]);
            }
            fecharModal();
        } catch (error) {
            if (error.code === 'ECONNABORTED') {
                setErro('O servidor demorou para responder. Verifique a conexão com o backend e o banco.');
            } else {
                setErro(error.response?.data?.erro || 'Erro ao salvar escola.');
            }
        } finally {
            setSalvando(false);
        }
    };

    const handleExcluir = async (escola) => {
        if (!podeGerenciar) return;
        if (!window.confirm(`Deseja realmente excluir "${escola.nome}"?`)) return;

        try {
            await api.delete(`/api/escolas/${escola.id}`);
            setEscolas((prev) => prev.filter((item) => item.id !== escola.id));
        } catch (error) {
            setErro(error.response?.data?.erro || 'Não foi possível excluir a escola.');
        }
    };

    return (
        <div className="dashboard-container">
            <Sidebar />

            <main className="dashboard-main escolas-main">
                <header className="escolas-header">
                    <div>
                        <h1>Gestão de Escolas</h1>
                        <p>
                            {escolas.length}{' '}
                            {escolas.length === 1 ? 'escola cadastrada' : 'escolas cadastradas'}
                        </p>
                    </div>

                    {podeGerenciar && (
                        <button type="button" className="btn-escola-primary" onClick={() => abrirModal()}>
                            <span>+</span> Nova Escola
                        </button>
                    )}
                </header>

                <div className="escolas-search-box">
                    <span className="search-icon" aria-hidden="true">🔍</span>
                    <input
                        type="search"
                        value={busca}
                        onChange={(e) => setBusca(e.target.value)}
                        placeholder="Buscar escola por nome ou endereço..."
                        aria-label="Buscar escola por nome ou endereço"
                    />
                </div>

                {erro && <div className="escolas-alert" role="alert">{erro}</div>}

                {carregando ? (
                    <div className="escolas-empty-state">
                        <p>Carregando escolas...</p>
                    </div>
                ) : escolasFiltradas.length === 0 ? (
                    <div className="escolas-empty-state">
                        <div className="empty-school-icon" aria-hidden="true">🏫</div>
                        <h2>
                            {busca
                                ? 'Nenhuma escola encontrada para a busca'
                                : 'Nenhuma escola cadastrada ainda'}
                        </h2>
                        <p>
                            {busca
                                ? 'Tente buscar por outro nome ou endereço.'
                                : podeGerenciar
                                    ? 'Clique em "Nova Escola" para começar'
                                    : 'As escolas atendidas aparecerão aqui assim que forem cadastradas.'}
                        </p>
                        {podeGerenciar && !busca && (
                            <button type="button" className="btn-escola-primary" onClick={() => abrirModal()}>
                                <span>+</span> Nova Escola
                            </button>
                        )}
                    </div>
                ) : (
                    <section className="escolas-grid" aria-label="Lista de escolas">
                        {escolasFiltradas.map((escola) => (
                            <article key={escola.id} className="escola-card">
                                <div className="escola-card-top">
                                    <div className="escola-icon-badge" aria-hidden="true">🏫</div>
                                    <div className="escola-card-info">
                                        <h3>{escola.nome}</h3>
                                        <p>{escola.endereco || 'Endereço não informado'}</p>
                                    </div>
                                </div>

                                <div className="escola-card-meta">
                                    <span>📞 {escola.telefone || 'Sem telefone'}</span>
                                    <span>
                                        🕒 Chegada: <strong>{escola.horario_chegada?.slice(0, 5) || '07:00'}</strong> •
                                        Saída: <strong>{escola.horario_saida?.slice(0, 5) || '12:00'}</strong>
                                    </span>
                                </div>

                                {podeGerenciar && (
                                    <div className="escola-card-actions">
                                        <button type="button" className="btn-card-edit" onClick={() => abrirModal(escola)}>
                                            Editar
                                        </button>
                                        <button type="button" className="btn-card-delete" onClick={() => handleExcluir(escola)}>
                                            Excluir
                                        </button>
                                    </div>
                                )}
                            </article>
                        ))}
                    </section>
                )}
            </main>

            {modalAberto && (
                <div
                    className="escola-modal-backdrop"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) fecharModal();
                    }}
                >
                    <div className="escola-modal" role="dialog" aria-modal="true" aria-labelledby="modal-escola-titulo">
                        <div className="escola-modal-header">
                            <div className="modal-title-group">
                                <div className="modal-school-badge" aria-hidden="true">🏫</div>
                                <div>
                                    <h2 id="modal-escola-titulo">
                                        {escolaEmEdicao ? 'Editar Escola' : 'Nova Escola'}
                                    </h2>
                                    <p>
                                        {escolaEmEdicao
                                            ? 'Atualize os dados da instituição'
                                            : 'Cadastre uma nova escola'}
                                    </p>
                                </div>
                            </div>
                            <button type="button" className="modal-close-btn" onClick={fecharModal} aria-label="Fechar">
                                ×
                            </button>
                        </div>

                        <form onSubmit={handleSalvar} className="escola-modal-form">
                            <label className="escola-field">
                                <span>Nome da Escola *</span>
                                <div className="input-with-icon">
                                    <span aria-hidden="true">🏢</span>
                                    <input
                                        type="text"
                                        required
                                        value={formulario.nome}
                                        onChange={(e) => setFormulario((f) => ({ ...f, nome: e.target.value }))}
                                        placeholder="Ex: Colégio Santa Maria"
                                    />
                                </div>
                            </label>

                            <label className="escola-field">
                                <span>Endereço</span>
                                <div className="input-with-icon">
                                    <span aria-hidden="true">📍</span>
                                    <input
                                        type="text"
                                        value={formulario.endereco}
                                        onChange={(e) => setFormulario((f) => ({ ...f, endereco: e.target.value }))}
                                        placeholder="Rua, número, bairro"
                                    />
                                </div>
                            </label>

                            <label className="escola-field">
                                <span>Telefone</span>
                                <div className="input-with-icon">
                                    <span aria-hidden="true">📞</span>
                                    <input
                                        type="text"
                                        value={formulario.telefone}
                                        onChange={(e) =>
                                            setFormulario((f) => ({
                                                ...f,
                                                telefone: formatarTelefone(e.target.value),
                                            }))
                                        }
                                        placeholder="(83) 99999-9999"
                                    />
                                </div>
                            </label>

                            <div className="escola-time-row">
                                <label className="escola-field">
                                    <span>Horário de Chegada</span>
                                    <div className="input-with-icon">
                                        <span aria-hidden="true">🕒</span>
                                        <input
                                            type="time"
                                            value={formulario.horario_chegada}
                                            onChange={(e) =>
                                                setFormulario((f) => ({ ...f, horario_chegada: e.target.value }))
                                            }
                                        />
                                    </div>
                                </label>

                                <label className="escola-field">
                                    <span>Horário de Saída</span>
                                    <div className="input-with-icon">
                                        <span aria-hidden="true">🕒</span>
                                        <input
                                            type="time"
                                            value={formulario.horario_saida}
                                            onChange={(e) =>
                                                setFormulario((f) => ({ ...f, horario_saida: e.target.value }))
                                            }
                                        />
                                    </div>
                                </label>
                            </div>

                            <div className="escola-modal-footer">
                                <button type="button" className="btn-escola-cancel" onClick={fecharModal}>
                                    Cancelar
                                </button>
                                <button type="submit" className="btn-escola-submit" disabled={salvando}>
                                    ✓ {salvando ? 'Salvando...' : escolaEmEdicao ? 'Salvar Alterações' : 'Cadastrar Escola'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}