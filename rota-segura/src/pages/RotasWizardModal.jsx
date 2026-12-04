import React, { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import './RotasWizardModal.css';

const FORM_INICIAL = {
    nome: '',
    escolasIds: [],
    turno: 'Manhã',
    tipoTrajeto: 'Ida',
    motoristaVolta: 'MESMO', // 'MESMO' | 'OUTRO'
    horarioPartida: '07:00',
    horarioVolta: '12:00',
    tempoParadaMin: 1,
    alunosIds: [],
    pontoPartida: 'R. Pref. Inácio José Feitosa, Monteiro - PB, 58500-000',
};

function horaParaMinutos(horaStr = '07:00') {
    const [h = 7, m = 0] = String(horaStr).split(':').map(Number);
    return (Number.isFinite(h) ? h : 7) * 60 + (Number.isFinite(m) ? m : 0);
}

function minutosParaHora(totalMin) {
    const normalizado = ((Math.round(totalMin) % 1440) + 1440) % 1440;
    const h = String(Math.floor(normalizado / 60)).padStart(2, '0');
    const m = String(normalizado % 60).padStart(2, '0');
    return `${h}:${m}`;
}

function extrairIdsPresentes(dadosPresencas) {
    const lista = Array.isArray(dadosPresencas)
        ? dadosPresencas
        : dadosPresencas?.presencas ?? dadosPresencas?.registros ?? dadosPresencas?.data ?? [];

    if (!Array.isArray(lista)) return new Set();

    const ids = new Set();
    for (const item of lista) {
        if (!item) continue;
        const tipo = String(item.tipo ?? item.status ?? '').trim().toUpperCase();
        const ehAusencia = ['FALTA', 'AUSENTE', 'AUSENCIA', 'CANCELADO', 'FALTOU'].includes(tipo);
        const alunoId = Number(item.aluno_id ?? item.alunoId ?? item.id_aluno ?? item.id);
        if (!ehAusencia && Number.isInteger(alunoId) && alunoId > 0) {
            ids.add(alunoId);
        }
    }
    return ids;
}

export default function RotasWizardModal({
    aberto,
    onFechar,
    onRotaCriada,
    onAbrirNovaEscola,
    motoristaNome = 'Motorista responsável',
}) {
    const [passo, setPasso] = useState(1);
    const [form, setForm] = useState(FORM_INICIAL);

    const [escolas, setEscolas] = useState([]);
    const [alunos, setAlunos] = useState([]);
    const [idsNaListaPresenca, setIdsNaListaPresenca] = useState(null);
    const [buscaAluno, setBuscaAluno] = useState('');
    const [abaResumo, setAbaResumo] = useState('IDA');

    const [carregandoDados, setCarregandoDados] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState('');

    useEffect(() => {
        if (!aberto) return;
        let ativo = true;

        const carregarAuxiliares = async () => {
            setCarregandoDados(true);
            setErro('');
            try {
                const [resEscolas, resAlunos, resPresencas] = await Promise.all([
                    api.get('/api/escolas').catch(() => ({ data: { escolas: [] } })),
                    api.get('/api/alunos').catch(() => ({ data: { alunos: [] } })),
                    api.get('/api/presencas').catch(() => null),
                ]);

                const listaEscolas =
                    resEscolas.data?.escolas ?? resEscolas.data?.data ?? resEscolas.data ?? [];
                const listaAlunos =
                    resAlunos.data?.alunos ??
                    resAlunos.data?.estudantes ??
                    resAlunos.data?.data ??
                    resAlunos.data ??
                    [];

                const presentesSet = resPresencas ? extrairIdsPresentes(resPresencas.data) : null;

                if (ativo) {
                    setEscolas(Array.isArray(listaEscolas) ? listaEscolas : []);
                    setAlunos(Array.isArray(listaAlunos) ? listaAlunos : []);
                    setIdsNaListaPresenca(presentesSet);
                }
            } catch (err) {
                console.error('Erro ao carregar dados auxiliares da rota:', err);
            } finally {
                if (ativo) setCarregandoDados(false);
            }
        };

        carregarAuxiliares();
        return () => {
            ativo = false;
        };
    }, [aberto]);

    const alunosDisponiveis = useMemo(() => {
        if (!idsNaListaPresenca || idsNaListaPresenca.size === 0) {
            return alunos;
        }
        const filtrados = alunos.filter((a) => idsNaListaPresenca.has(Number(a.id)));
        return filtrados.length > 0 ? filtrados : alunos;
    }, [alunos, idsNaListaPresenca]);

    const escolasSelecionadas = useMemo(
        () => escolas.filter((e) => form.escolasIds.includes(e.id)),
        [escolas, form.escolasIds]
    );

    const alunosSelecionados = useMemo(
        () => alunosDisponiveis.filter((a) => form.alunosIds.includes(a.id)),
        [alunosDisponiveis, form.alunosIds]
    );

    const alunosFiltrados = useMemo(() => {
        const termo = buscaAluno.trim().toLocaleLowerCase('pt-BR');
        if (!termo) return alunosDisponiveis;
        return alunosDisponiveis.filter((a) =>
            [a.nome, a.escola, a.endereco_embarque, a.endereco, a.serie]
                .filter(Boolean)
                .join(' ')
                .toLocaleLowerCase('pt-BR')
                .includes(termo)
        );
    }, [alunosDisponiveis, buscaAluno]);

    const itinerarioIda = useMemo(() => {
        const intervalo = Math.max(1, Number(form.tempoParadaMin) || 1);
        let minutoAtual = horaParaMinutos(form.horarioPartida);
        const itens = [];

        alunosSelecionados.forEach((aluno, idx) => {
            const horarioItem = minutosParaHora(minutoAtual);
            itens.push({
                tipo: 'ALUNO',
                ordem: idx + 1,
                titulo: aluno.nome,
                endereco: aluno.endereco_embarque || aluno.endereco || 'Rua Projetada',
                horario: horarioItem,
                horario_embarque: horarioItem,
                horario_desembarque: horarioItem,
                acao: 'embarque',
            });
            minutoAtual += intervalo;
        });

        escolasSelecionadas.forEach((escola) => {
            const horarioEscola =
                escola.horario_chegada?.slice(0, 5) || minutosParaHora(minutoAtual);
            itens.push({
                tipo: 'ESCOLA',
                titulo: escola.nome,
                endereco: escola.endereco || 'Monteiro - PB',
                horario: horarioEscola,
                horario_embarque: horarioEscola,
                horario_desembarque: horarioEscola,
                acao: 'chegada',
            });
            minutoAtual += intervalo;
        });

        return {
            itens,
            horarioFim: minutosParaHora(minutoAtual),
            duracaoMin: Math.max(1, itens.length * intervalo),
        };
    }, [alunosSelecionados, escolasSelecionadas, form.horarioPartida, form.tempoParadaMin]);

    const itinerarioVolta = useMemo(() => {
        const intervalo = Math.max(1, Number(form.tempoParadaMin) || 1);
        const escolaBase = escolasSelecionadas[0];
        const inicioVolta = escolaBase?.horario_saida?.slice(0, 5) || form.horarioVolta || '12:00';
        let minutoAtual = horaParaMinutos(inicioVolta);

        const itens = [];
        if (escolaBase) {
            const horaBusca = minutosParaHora(minutoAtual);
            itens.push({
                tipo: 'ESCOLA',
                titulo: escolaBase.nome,
                endereco: escolaBase.endereco || 'Monteiro - PB',
                horario: horaBusca,
                horario_embarque: horaBusca,
                horario_desembarque: horaBusca,
                acao: 'busca',
            });
            minutoAtual += intervalo;
        }

        [...alunosSelecionados].reverse().forEach((aluno) => {
            const horaDesemb = minutosParaHora(minutoAtual);
            itens.push({
                tipo: 'ALUNO',
                titulo: aluno.nome,
                endereco: aluno.endereco_embarque || aluno.endereco || 'Rua Projetada',
                horario: horaDesemb,
                horario_embarque: horaDesemb,
                horario_desembarque: horaDesemb,
                acao: 'desembarque',
            });
            minutoAtual += intervalo;
        });

        return {
            itens,
            horarioFim: minutosParaHora(minutoAtual),
            duracaoMin: Math.max(1, itens.length * intervalo),
        };
    }, [alunosSelecionados, escolasSelecionadas, form.horarioVolta, form.tempoParadaMin]);

    if (!aberto) return null;

    const toggleEscola = (id) => {
        setForm((prev) => {
            const existe = prev.escolasIds.includes(id);
            return {
                ...prev,
                escolasIds: existe
                    ? prev.escolasIds.filter((item) => item !== id)
                    : [...prev.escolasIds, id],
            };
        });
    };

    const toggleAluno = (id) => {
        setForm((prev) => {
            const existe = prev.alunosIds.includes(id);
            return {
                ...prev,
                alunosIds: existe
                    ? prev.alunosIds.filter((item) => item !== id)
                    : [...prev.alunosIds, id],
            };
        });
    };

    const avancarPasso = () => {
        setErro('');
        if (passo === 1) {
            if (!form.nome.trim()) {
                setErro('Informe o nome da rota.');
                return;
            }
            if (form.escolasIds.length === 0) {
                setErro('Selecione ao menos uma escola de destino.');
                return;
            }
        }
        setPasso((p) => Math.min(4, p + 1));
    };

    const voltarPasso = () => {
        setErro('');
        setPasso((p) => Math.max(1, p - 1));
    };

    const handleConcluir = async () => {
        if (salvando) return;
        setSalvando(true);
        setErro('');

        const paradasPayload = itinerarioIda.itens.map((item) => ({
            endereco: String(item.endereco || item.titulo || 'Monteiro - PB').trim(),
            horario_embarque: item.horario_embarque || form.horarioPartida || '07:00',
            horario_desembarque: item.horario_desembarque || item.horario_embarque || form.horarioPartida || '07:00',
            titulo: item.titulo,
            acao: item.acao,
        }));

        const payload = {
            nome: form.nome.trim(),
            turno: form.turno,
            tipo_trajeto: form.tipoTrajeto,
            motorista_volta: form.tipoTrajeto === 'Ida e Volta' ? form.motoristaVolta : null,
            horario_partida: form.horarioPartida,
            tempo_parada_min: Number(form.tempoParadaMin) || 1,
            ponto_partida: form.pontoPartida.trim(),
            escolas_ids: form.escolasIds,
            alunos_ids: form.alunosIds,
            paradas: paradasPayload,
        };

        try {
            const res = await api.post('/api/rotas', payload);
            const criada = res.data?.rota ?? res.data ?? { ...payload, paradas: paradasPayload };
            setForm(FORM_INICIAL);
            setPasso(1);
            onRotaCriada?.(criada);
            onFechar?.();
        } catch (err) {
            setErro(
                err.response?.data?.erro ||
                    err.response?.data?.message ||
                    'Não foi possível salvar a rota.'
            );
        } finally {
            setSalvando(false);
        }
    };

    return (
        <div
            className="wizard-backdrop"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onFechar?.();
            }}
        >
            <div className="wizard-modal" role="dialog" aria-modal="true" aria-labelledby="wizard-titulo">
                <header className="wizard-header">
                    <div className="wizard-header-center">
                        <h2 id="wizard-titulo">Nova Rota</h2>
                        <p>
                            Passo {passo} de 4
                            {passo === 1 && ' — Defina o nome, escolas e tipo de trajeto'}
                            {passo === 2 && ' — Escolha os alunos que farão parte desta rota'}
                            {passo === 3 && ' — Defina a partida e acompanhe o itinerário'}
                            {passo === 4 && ' — Revise o resumo e o trajeto no mapa'}
                        </p>
                    </div>
                    <button type="button" className="wizard-close" onClick={onFechar} aria-label="Fechar">
                        ×
                    </button>
                </header>

                <div className="wizard-progress-track">
                    <div
                        className="wizard-progress-fill"
                        style={{ width: `${(passo / 4) * 100}%` }}
                    />
                </div>

                {erro && (
                    <div className="wizard-error" role="alert">
                        {erro}
                    </div>
                )}

                <div className="wizard-body">
                    {passo === 1 && (
                        <div className="wizard-step-content">
                            <label className="wizard-field">
                                <span>Nome da Rota *</span>
                                <input
                                    type="text"
                                    value={form.nome}
                                    onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
                                    placeholder="Rota Centro"
                                />
                            </label>

                            <div className="wizard-field">
                                <div className="wizard-label-row">
                                    <span>Escolas de destino *</span>
                                    {onAbrirNovaEscola && (
                                        <button
                                            type="button"
                                            className="wizard-link-btn"
                                            onClick={onAbrirNovaEscola}
                                        >
                                            + Nova Escola
                                        </button>
                                    )}
                                </div>

                                {carregandoDados ? (
                                    <p className="wizard-muted">Carregando escolas...</p>
                                ) : escolas.length === 0 ? (
                                    <button
                                        type="button"
                                        className="wizard-dashed-empty"
                                        onClick={() => onAbrirNovaEscola?.()}
                                    >
                                        <span>🏫</span>
                                        <span>Nenhuma escola cadastrada — clique para adicionar</span>
                                    </button>
                                ) : (
                                    <div className="wizard-chips-list">
                                        {escolas.map((esc) => {
                                            const ativa = form.escolasIds.includes(esc.id);
                                            return (
                                                <button
                                                    key={esc.id}
                                                    type="button"
                                                    className={`wizard-chip ${ativa ? 'selected' : ''}`}
                                                    onClick={() => toggleEscola(esc.id)}
                                                >
                                                    🏫 {esc.nome}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <div className="wizard-field">
                                <span>Turno (Manhã ou Tarde)</span>
                                <div className="wizard-cards-3">
                                    {[
                                        { id: 'Manhã', icon: '☀️', label: 'Manhã' },
                                        { id: 'Tarde', icon: '🌅', label: 'Tarde' },
                                        { id: 'Integral', icon: '⇅', label: 'Integral' },
                                    ].map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            className={`wizard-option-card ${form.turno === item.id ? 'active' : ''}`}
                                            onClick={() => setForm((f) => ({ ...f, turno: item.id }))}
                                        >
                                            <span className="option-icon">{item.icon}</span>
                                            <span>{item.label}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="wizard-field">
                                <span>Tipo de Trajeto</span>
                                <div className="wizard-cards-3">
                                    {[
                                        { id: 'Ida', icon: '☀️', label: 'Ida' },
                                        { id: 'Volta', icon: '🌇', label: 'Volta' },
                                        { id: 'Ida e Volta', icon: '⇅', label: 'Ida e Volta' },
                                    ].map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            className={`wizard-option-card ${form.tipoTrajeto === item.id ? 'active' : ''}`}
                                            onClick={() => setForm((f) => ({ ...f, tipoTrajeto: item.id }))}
                                        >
                                            <span className="option-icon">{item.icon}</span>
                                            <span>{item.label}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {form.tipoTrajeto === 'Ida e Volta' && (
                                <div className="wizard-subbox">
                                    <span>Motorista na volta</span>
                                    <div className="wizard-cards-2">
                                        <button
                                            type="button"
                                            className={`wizard-pill-btn ${form.motoristaVolta === 'MESMO' ? 'active' : ''}`}
                                            onClick={() => setForm((f) => ({ ...f, motoristaVolta: 'MESMO' }))}
                                        >
                                            Mesmo da ida
                                        </button>
                                        <button
                                            type="button"
                                            className={`wizard-pill-btn ${form.motoristaVolta === 'OUTRO' ? 'active' : ''}`}
                                            onClick={() => setForm((f) => ({ ...f, motoristaVolta: 'OUTRO' }))}
                                        >
                                            Outro motorista
                                        </button>
                                    </div>
                                </div>
                            )}

                            <div className="wizard-row-2">
                                <label className="wizard-field">
                                    <span>Horário de Partida</span>
                                    <input
                                        type="time"
                                        value={form.horarioPartida}
                                        onChange={(e) =>
                                            setForm((f) => ({ ...f, horarioPartida: e.target.value }))
                                        }
                                    />
                                </label>

                                <label className="wizard-field">
                                    <span>Tempo por Parada (min)</span>
                                    <input
                                        type="number"
                                        min="1"
                                        max="60"
                                        value={form.tempoParadaMin}
                                        onChange={(e) =>
                                            setForm((f) => ({ ...f, tempoParadaMin: e.target.value }))
                                        }
                                    />
                                </label>
                            </div>
                        </div>
                    )}

                    {passo === 2 && (
                        <div className="wizard-step-content">
                            <div className="wizard-step2-hero">
                                <h3 className="wizard-section-title">Selecionar Alunos</h3>
                                <p className="wizard-section-sub">
                                    Escolha os alunos que farão parte desta rota
                                </p>
                                <div className="wizard-counter-badge">
                                    👥 {alunosSelecionados.length}{' '}
                                    {alunosSelecionados.length === 1 ? 'aluno selecionado' : 'alunos selecionados'}
                                </div>
                            </div>

                            <input
                                type="search"
                                className="wizard-search-input"
                                value={buscaAluno}
                                onChange={(e) => setBuscaAluno(e.target.value)}
                                placeholder="Buscar aluno..."
                            />

                            {carregandoDados ? (
                                <p className="wizard-muted">Carregando lista de presença...</p>
                            ) : alunosFiltrados.length === 0 ? (
                                <div className="wizard-empty-box">
                                    <div className="wizard-empty-icon">👥</div>
                                    <p>
                                        {buscaAluno
                                            ? 'Nenhum aluno encontrado para a busca.'
                                            : 'Nenhum aluno na lista de presença'}
                                    </p>
                                </div>
                            ) : (
                                <div className="wizard-selectable-list">
                                    {alunosFiltrados.map((aluno) => {
                                        const marcada = form.alunosIds.includes(aluno.id);
                                        return (
                                            <label
                                                key={aluno.id}
                                                className={`wizard-selectable-item ${marcada ? 'checked' : ''}`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={marcada}
                                                    onChange={() => toggleAluno(aluno.id)}
                                                />
                                                <div className="wizard-student-info">
                                                    <strong>{aluno.nome}</strong>
                                                    <span>
                                                        {aluno.endereco_embarque || aluno.endereco || 'Rua Projetada'}
                                                    </span>
                                                </div>
                                            </label>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {passo === 3 && (
                        <div className="wizard-step-content">
                            <div className="wizard-subbox">
                                <label className="wizard-field">
                                    <span>🚐 Ponto de partida (garagem) *</span>
                                    <input
                                        type="text"
                                        value={form.pontoPartida}
                                        onChange={(e) =>
                                            setForm((f) => ({ ...f, pontoPartida: e.target.value }))
                                        }
                                        placeholder="Rua, número, Monteiro - PB"
                                    />
                                </label>

                                <label className="wizard-field" style={{ maxWidth: '220px' }}>
                                    <span>🕒 Horário de saída (ida)</span>
                                    <input
                                        type="time"
                                        value={form.horarioPartida}
                                        onChange={(e) =>
                                            setForm((f) => ({ ...f, horarioPartida: e.target.value }))
                                        }
                                    />
                                </label>
                                <small className="wizard-hint">
                                    Alterar o horário recalcula automaticamente todas as previsões
                                </small>
                            </div>

                            <div className="wizard-banner-info">
                                ✨ Itinerário calculado automaticamente para Monteiro - PB
                            </div>

                            <div className="wizard-stop-card start-stop">
                                <div>
                                    <strong>Saída da garagem</strong>
                                    <p>{form.pontoPartida || 'Ponto de partida'}</p>
                                </div>
                                <span className="stop-time-green">{form.horarioPartida}</span>
                            </div>

                            <div className="wizard-timeline">
                                {itinerarioIda.itens.map((item, idx) => (
                                    <div
                                        key={`${item.tipo}-${idx}`}
                                        className={`wizard-stop-card ${item.tipo === 'ESCOLA' ? 'school-stop' : ''}`}
                                    >
                                        <div className="stop-order">{item.tipo === 'ALUNO' ? item.ordem : '🏫'}</div>
                                        <div className="stop-info">
                                            <strong>{item.titulo}</strong>
                                            <p>{item.endereco}</p>
                                        </div>
                                        <div className="stop-right">
                                            <strong>{item.horario}</strong>
                                            <span>{item.acao}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {passo === 4 && (
                        <div className="wizard-step-content">
                            <div className="wizard-summary-top">
                                <div>
                                    <h3>{form.nome || 'Rota sem nome'}</h3>
                                    <p>
                                        {escolasSelecionadas.map((e) => e.nome).join(', ') ||
                                            'Escola não informada'}
                                    </p>
                                </div>
                                <span className="wizard-badge-opt">✨ {form.turno}</span>
                            </div>

                            <div className="wizard-kpi-grid">
                                <div className="wizard-kpi-card">
                                    <strong>{alunosSelecionados.length}</strong>
                                    <span>Alunos</span>
                                </div>
                                <div className="wizard-kpi-card">
                                    <strong>{form.horarioPartida}</strong>
                                    <span>Partida</span>
                                </div>
                                <div className="wizard-kpi-card">
                                    <strong>{escolasSelecionadas.length}</strong>
                                    <span>Escola(s)</span>
                                </div>
                            </div>

                            <div className="wizard-driver-box">
                                <span>👑</span>
                                <div>
                                    <strong>{motoristaNome}</strong>
                                    <p>Motorista responsável pela rota</p>
                                </div>
                            </div>

                            <div className="wizard-resume-ida">
                                <div className="resume-head">
                                    <strong>☀️ Resumo — Ida</strong>
                                    <span>{itinerarioIda.duracaoMin} min</span>
                                </div>
                                <div className="resume-line">
                                    <span>Saída da garagem</span>
                                    <strong>{form.horarioPartida}</strong>
                                </div>
                                <div className="resume-line">
                                    <span>{escolasSelecionadas[0]?.nome || 'Destino'}</span>
                                    <strong>{itinerarioIda.horarioFim}</strong>
                                </div>
                            </div>

                            {form.tipoTrajeto === 'Ida e Volta' && (
                                <div className="wizard-resume-volta">
                                    <div className="resume-head">
                                        <strong>🌇 Resumo — Volta</strong>
                                        <span>{itinerarioVolta.duracaoMin} min</span>
                                    </div>
                                    <div className="resume-line">
                                        <span>Saída da escola ({escolasSelecionadas[0]?.nome || 'Destino'})</span>
                                        <strong>{itinerarioVolta.itens[0]?.horario || form.horarioVolta}</strong>
                                    </div>
                                    <div className="resume-line">
                                        <span>Último desembarque</span>
                                        <strong>{itinerarioVolta.horarioFim}</strong>
                                    </div>
                                </div>
                            )}

                            <div className="wizard-tabs">
                                <button
                                    type="button"
                                    className={abaResumo === 'IDA' ? 'active' : ''}
                                    onClick={() => setAbaResumo('IDA')}
                                >
                                    ☀️ Ida
                                </button>
                                <button
                                    type="button"
                                    className={abaResumo === 'VOLTA' ? 'active' : ''}
                                    onClick={() => setAbaResumo('VOLTA')}
                                >
                                    🌇 Volta
                                </button>
                            </div>

                            <div className="wizard-map-placeholder">
                                <div className="wizard-map-legend">
                                    <span>🟢 Garagem</span>
                                    <span>🟡 Aluno</span>
                                    <span>🔵 Escola</span>
                                </div>
                                <p>
                                    Trajeto de {abaResumo === 'IDA' ? 'Ida' : 'Volta'} —{' '}
                                    {form.pontoPartida || 'Monteiro - PB'}
                                </p>
                            </div>

                            <div className="wizard-order-list">
                                <span>Ordem ({abaResumo === 'IDA' ? 'Ida' : 'Volta'}):</span>
                                {(abaResumo === 'IDA' ? itinerarioIda.itens : itinerarioVolta.itens).map(
                                    (item, idx) => (
                                        <div key={`res-${idx}`} className="wizard-order-row">
                                            <span>
                                                {item.ordem ? `${item.ordem}. ` : '🏫 '}
                                                <strong>{item.titulo}</strong> ({item.acao})
                                            </span>
                                            <span>{item.horario}</span>
                                        </div>
                                    )
                                )}
                            </div>
                        </div>
                    )}
                </div>

                <footer className="wizard-footer">
                    {passo === 1 ? (
                        <button type="button" className="btn-wizard-secondary" onClick={onFechar}>
                            Cancelar
                        </button>
                    ) : (
                        <button type="button" className="btn-wizard-secondary" onClick={voltarPasso}>
                            ‹ Voltar
                        </button>
                    )}

                    <div className="wizard-dots" aria-hidden="true">
                        {[1, 2, 3, 4].map((n) => (
                            <span key={n} className={`dot ${passo === n ? 'current' : ''}`} />
                        ))}
                    </div>

                    {passo < 4 ? (
                        <button type="button" className="btn-wizard-primary" onClick={avancarPasso}>
                            Próximo ›
                        </button>
                    ) : (
                        <button
                            type="button"
                            className="btn-wizard-finish"
                            onClick={handleConcluir}
                            disabled={salvando}
                        >
                            ✓ {salvando ? 'Salvando...' : 'Concluir Rota'}
                        </button>
                    )}
                </footer>
            </div>
        </div>
    );
}