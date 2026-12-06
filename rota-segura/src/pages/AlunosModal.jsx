import React, { useEffect, useState } from 'react';
import api from '../services/api';
import './AlunosModal.css';

const DIAS_SEMANA = [
    { id: 'SEG', label: 'Seg' },
    { id: 'TER', label: 'Ter' },
    { id: 'QUA', label: 'Qua' },
    { id: 'QUI', label: 'Qui' },
    { id: 'SEX', label: 'Sex' },
    { id: 'SAB', label: 'Sab' },
];

const FORM_INICIAL = {
    matricula: '',
    nome: '',
    data_nascimento: '',
    serie: '',
    email_responsavel: '',
    responsavel_email: '',
    endereco_embarque: '',
    numero: '',
    bairro: '',
    cidade: '',
    estado: '',
    cep: '',
    rota_id: 1,
    turno: 'MANHA',
    dias_semana: ['SEG', 'TER', 'QUA', 'QUI', 'SEX'],
    mesmo_endereco_desembarque: true,
    endereco_desembarque: '',
    observacoes_medicas: '',
    status_financeiro: 'ATIVO',
    mensalidade: '0,00',
    dia_vencimento: 5,
};

function hidratarFormulario(aluno) {
    if (!aluno) return FORM_INICIAL;

    const emailResp = aluno.email_responsavel || aluno.responsavel_email || '';
    const enderecoEmb = aluno.endereco_embarque || aluno.endereco || '';

    return {
        ...FORM_INICIAL,
        matricula: aluno.matricula || aluno.Matricula || '',
        nome: aluno.nome || '',
        data_nascimento: aluno.data_nascimento
            ? String(aluno.data_nascimento).slice(0, 10)
            : '',
        serie: aluno.serie || aluno.turma || '',
        email_responsavel: emailResp,
        responsavel_email: emailResp,
        endereco_embarque: enderecoEmb,
        numero: aluno.numero || '',
        bairro: aluno.bairro || '',
        cidade: aluno.cidade || '',
        estado: aluno.estado || '',
        cep: aluno.cep || '',
        rota_id: aluno.rota_id || 1,
        turno: String(aluno.turno || 'MANHA').toUpperCase(),
        dias_semana:
            Array.isArray(aluno.dias_semana) && aluno.dias_semana.length > 0
                ? aluno.dias_semana
                : ['SEG', 'TER', 'QUA', 'QUI', 'SEX'],
        endereco_desembarque: aluno.endereco_desembarque || '',
        observacoes_medicas: aluno.observacoes_medicas || aluno.observacoes || '',
        status_financeiro: String(
            aluno.status_financeiro || aluno.status || 'ATIVO'
        ).toUpperCase(),
        mensalidade:
            aluno.mensalidade !== undefined && aluno.mensalidade !== null
                ? String(aluno.mensalidade)
                : '0,00',
        dia_vencimento: aluno.dia_vencimento ?? 5,
    };
}

export default function AlunosModal({ aberto, alunoEmEdicao, onFechar, onSalvo }) {
    const [etapa, setEtapa] = useState(1);
    const [form, setForm] = useState(FORM_INICIAL);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState('');

    useEffect(() => {
        if (!aberto) return;
        setEtapa(1);
        setErro('');
        setForm(hidratarFormulario(alunoEmEdicao));
    }, [aberto, alunoEmEdicao]);

    if (!aberto) return null;

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        const novoValor = type === 'checkbox' ? checked : value;

        setForm((prev) => ({
            ...prev,
            [name]: novoValor,
            ...(name === 'email_responsavel' ? { responsavel_email: novoValor } : {}),
            ...(name === 'responsavel_email' ? { email_responsavel: novoValor } : {}),
        }));
    };

    const toggleDia = (diaId) => {
        setForm((prev) => {
            const existe = prev.dias_semana.includes(diaId);
            const proximos = existe
                ? prev.dias_semana.filter((d) => d !== diaId)
                : [...prev.dias_semana, diaId];
            return { ...prev, dias_semana: proximos };
        });
    };

    const avancar = () => {
        setErro('');
        if (
            !form.nome.trim() ||
            !form.matricula.trim() ||
            !form.data_nascimento ||
            !form.serie.trim()
        ) {
            setErro(
                'Preencha nome completo, matrícula, data de nascimento e série/turma antes de avançar.'
            );
            return;
        }
        setEtapa(2);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (salvando) return;

        if (etapa === 1) {
            avancar();
            return;
        }

        setSalvando(true);
        setErro('');

        const emailResp = (form.email_responsavel || form.responsavel_email || '').trim();
        const enderecoEmb = form.endereco_embarque.trim();
        const enderecoDesemb = form.mesmo_endereco_desembarque
            ? enderecoEmb
            : (form.endereco_desembarque || enderecoEmb).trim();
        const diasSelecionados =
            Array.isArray(form.dias_semana) && form.dias_semana.length > 0
                ? form.dias_semana
                : ['SEG', 'TER', 'QUA', 'QUI', 'SEX'];

        const payload = {
            matricula: form.matricula.trim(),
            nome: form.nome.trim(),
            data_nascimento: form.data_nascimento || null,
            serie: form.serie.trim(),
            email_responsavel: emailResp,
            responsavel_email: emailResp,
            endereco_embarque: enderecoEmb,
            endereco_desembarque: enderecoDesemb,
            numero: form.numero.trim(),
            bairro: form.bairro.trim(),
            cidade: form.cidade.trim(),
            estado: form.estado.trim().toUpperCase(),
            cep: form.cep.trim(),
            rota_id: Number(form.rota_id) || 1,
            turno: form.turno,
            dias_semana: diasSelecionados,
            observacoes_medicas: form.observacoes_medicas.trim() || null,
            status_financeiro: form.status_financeiro,
            mensalidade: form.mensalidade,
            dia_vencimento: Number(form.dia_vencimento) || 5,
        };

        try {
            const resposta = alunoEmEdicao
                ? await api.put(`/api/alunos/${alunoEmEdicao.id}`, payload)
                : await api.post('/api/alunos', payload);

            await onSalvo?.(resposta.data, Boolean(alunoEmEdicao));
            onFechar?.();
        } catch (err) {
            const msg =
                err.response?.data?.erro ||
                err.response?.data?.message ||
                'Não foi possível salvar os dados do estudante.';
            setErro(msg);
        } finally {
            setSalvando(false);
        }
    };

    return (
        <div
            className="aluno-modal-backdrop"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onFechar?.();
            }}
        >
            <div
                className="aluno-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="aluno-modal-title"
            >
                <header className="aluno-modal-header">
                    <div className="aluno-modal-avatar">👤</div>
                    <div className="aluno-modal-heading">
                        <h2 id="aluno-modal-title">
                            {alunoEmEdicao ? 'Editar Estudante' : 'Novo Aluno'}
                        </h2>
                        <p>
                            {alunoEmEdicao
                                ? 'Atualize os dados do estudante'
                                : 'Cadastro do aluno — siga os campos em destaque'}
                        </p>
                        <span className="aluno-modal-substep">
                            {etapa === 1 ? 'Dados do aluno' : 'Endereço, Responsável e Financeiro'}
                        </span>
                    </div>
                    <button
                        type="button"
                        className="aluno-modal-close"
                        onClick={onFechar}
                        aria-label="Fechar"
                    >
                        ×
                    </button>
                </header>

                <div className="aluno-modal-progress">
                    <div
                        className="aluno-modal-progress-fill"
                        style={{ width: etapa === 1 ? '50%' : '100%' }}
                    />
                </div>

                {erro && (
                    <div className="aluno-modal-error" role="alert">
                        {erro}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="aluno-modal-body">
                    {etapa === 1 ? (
                        <div className="aluno-step-stack">
                            <div className="aluno-highlight-card">
                                <div className="aluno-photo-box">
                                    <div className="photo-placeholder">📷</div>
                                    <span>Foto</span>
                                    <small>Opcional</small>
                                </div>

                                <div className="aluno-basic-fields">
                                    <label className="aluno-field">
                                        <span>Nome Completo *</span>
                                        <input
                                            type="text"
                                            name="nome"
                                            required
                                            value={form.nome}
                                            onChange={handleChange}
                                            placeholder="Nome do aluno"
                                        />
                                    </label>

                                    <div className="aluno-grid-2">
                                        <label className="aluno-field">
                                            <span>Matrícula *</span>
                                            <input
                                                type="text"
                                                name="matricula"
                                                required
                                                value={form.matricula}
                                                onChange={handleChange}
                                                placeholder="Ex: 20261234"
                                            />
                                        </label>

                                        <label className="aluno-field">
                                            <span>Data de Nascimento *</span>
                                            <input
                                                type="date"
                                                name="data_nascimento"
                                                required
                                                value={form.data_nascimento}
                                                onChange={handleChange}
                                            />
                                        </label>
                                    </div>
                                </div>
                            </div>

                            <div className="aluno-grid-2">
                                <label className="aluno-field">
                                    <span>Série / Turma *</span>
                                    <input
                                        type="text"
                                        name="serie"
                                        required
                                        value={form.serie}
                                        onChange={handleChange}
                                        placeholder="Ex: 5º Ano"
                                    />
                                </label>

                                <label className="aluno-field">
                                    <span>ID da Rota *</span>
                                    <input
                                        type="number"
                                        name="rota_id"
                                        required
                                        value={form.rota_id}
                                        onChange={handleChange}
                                    />
                                </label>
                            </div>

                            <div className="aluno-field">
                                <span>Turno *</span>
                                <div className="aluno-turno-grid">
                                    {[
                                        { id: 'MANHA', icon: '🌅', titulo: 'Manha', sub: '06h - 12h' },
                                        { id: 'TARDE', icon: '☀️', titulo: 'Tarde', sub: '12h - 18h' },
                                        { id: 'INTEGRAL', icon: '📚', titulo: 'Integral', sub: '06h - 18h' },
                                        {
                                            id: 'PERSONALIZADO',
                                            icon: '⚙️',
                                            titulo: 'Personalizado',
                                            sub: 'Horários específicos',
                                        },
                                    ].map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            className={`aluno-turno-card ${
                                                form.turno === item.id ? 'active' : ''
                                            }`}
                                            onClick={() =>
                                                setForm((prev) => ({ ...prev, turno: item.id }))
                                            }
                                        >
                                            <span className="turno-icon">{item.icon}</span>
                                            <strong>{item.titulo}</strong>
                                            <small>{item.sub}</small>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="aluno-field">
                                <span>Dias da Semana *</span>
                                <div className="aluno-dias-row">
                                    {DIAS_SEMANA.map((dia) => {
                                        const ativo = form.dias_semana.includes(dia.id);
                                        return (
                                            <button
                                                key={dia.id}
                                                type="button"
                                                className={`aluno-dia-btn ${ativo ? 'active' : ''}`}
                                                onClick={() => toggleDia(dia.id)}
                                            >
                                                {dia.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="aluno-step-stack">
                            <label className="aluno-field">
                                <span>E-mail do Responsável</span>
                                <input
                                    type="email"
                                    name="email_responsavel"
                                    value={form.email_responsavel}
                                    onChange={handleChange}
                                    placeholder="responsavel@email.com"
                                />
                            </label>

                            <label className="aluno-field">
                                <span>Endereco de Embarque *</span>
                                <input
                                    type="text"
                                    name="endereco_embarque"
                                    required
                                    value={form.endereco_embarque}
                                    onChange={handleChange}
                                    placeholder="Rua / Ponto"
                                />
                            </label>

                            <label className="aluno-checkbox-row">
                                <input
                                    type="checkbox"
                                    name="mesmo_endereco_desembarque"
                                    checked={form.mesmo_endereco_desembarque}
                                    onChange={handleChange}
                                />
                                <span>Mesmo endereco para embarque e desembarque</span>
                            </label>

                            {!form.mesmo_endereco_desembarque && (
                                <label className="aluno-field">
                                    <span>Endereco de Desembarque</span>
                                    <input
                                        type="text"
                                        name="endereco_desembarque"
                                        value={form.endereco_desembarque}
                                        onChange={handleChange}
                                        placeholder="Rua / Ponto de desembarque"
                                    />
                                </label>
                            )}

                            <div className="aluno-grid-2">
                                <label className="aluno-field">
                                    <span>Número *</span>
                                    <input
                                        type="text"
                                        name="numero"
                                        required
                                        value={form.numero}
                                        onChange={handleChange}
                                    />
                                </label>

                                <label className="aluno-field">
                                    <span>Bairro *</span>
                                    <input
                                        type="text"
                                        name="bairro"
                                        required
                                        value={form.bairro}
                                        onChange={handleChange}
                                    />
                                </label>
                            </div>

                            <div className="aluno-grid-3">
                                <label className="aluno-field">
                                    <span>CEP *</span>
                                    <input
                                        type="text"
                                        name="cep"
                                        required
                                        value={form.cep}
                                        onChange={handleChange}
                                        placeholder="00000-000"
                                    />
                                </label>

                                <label className="aluno-field">
                                    <span>Cidade *</span>
                                    <input
                                        type="text"
                                        name="cidade"
                                        required
                                        value={form.cidade}
                                        onChange={handleChange}
                                    />
                                </label>

                                <label className="aluno-field">
                                    <span>UF *</span>
                                    <input
                                        type="text"
                                        name="estado"
                                        maxLength="2"
                                        required
                                        value={form.estado}
                                        onChange={handleChange}
                                        placeholder="PB"
                                    />
                                </label>
                            </div>

                            <label className="aluno-field">
                                <span>🤍 Observacoes Medicas / Alertas</span>
                                <textarea
                                    rows={3}
                                    maxLength={500}
                                    name="observacoes_medicas"
                                    value={form.observacoes_medicas}
                                    onChange={handleChange}
                                    placeholder="Alergias, condicoes de saude, medicamentos, etc."
                                />
                                <small className="aluno-char-count">
                                    {form.observacoes_medicas.length}/500
                                </small>
                            </label>

                            <div className="aluno-financeiro-box">
                                <div className="aluno-financeiro-title">$ Financeiro</div>

                                <label className="aluno-field">
                                    <span>Status do aluno</span>
                                    <select
                                        name="status_financeiro"
                                        value={form.status_financeiro}
                                        onChange={handleChange}
                                    >
                                        <option value="ATIVO">Ativo</option>
                                        <option value="INATIVO">Inativo</option>
                                    </select>
                                </label>

                                <div className="aluno-grid-2">
                                    <label className="aluno-field">
                                        <span>Mensalidade (R$)</span>
                                        <input
                                            type="text"
                                            name="mensalidade"
                                            value={form.mensalidade}
                                            onChange={handleChange}
                                        />
                                    </label>

                                    <label className="aluno-field">
                                        <span>Dia de vencimento</span>
                                        <input
                                            type="number"
                                            min="1"
                                            max="31"
                                            name="dia_vencimento"
                                            value={form.dia_vencimento}
                                            onChange={handleChange}
                                        />
                                    </label>
                                </div>
                            </div>
                        </div>
                    )}

                    <footer className="aluno-modal-footer">
                        {etapa === 1 ? (
                            <button
                                type="button"
                                className="aluno-btn-secondary"
                                onClick={onFechar}
                            >
                                Cancelar
                            </button>
                        ) : (
                            <button
                                type="button"
                                className="aluno-btn-secondary"
                                onClick={() => setEtapa(1)}
                            >
                                ‹ Voltar
                            </button>
                        )}

                        {etapa === 1 ? (
                            <button
                                type="button"
                                className="aluno-btn-primary"
                                onClick={avancar}
                            >
                                Proximo ›
                            </button>
                        ) : (
                            <button
                                type="submit"
                                className="aluno-btn-save"
                                disabled={salvando}
                            >
                                ✓ {salvando ? 'Salvando...' : 'Salvar'}
                            </button>
                        )}
                    </footer>
                </form>
            </div>
        </div>
    );
}