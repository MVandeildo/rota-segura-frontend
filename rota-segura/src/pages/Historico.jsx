import { useEffect, useState } from 'react';
import Sidebar from '../pages/Sidebar';
import api from '../services/api';
import './Dashboard.css';

const formatarMoeda = (valor) => {
    const numero = Number(valor || 0);
    return numero.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });
};

const formatarDiasSemana = (dias) => {
    if (Array.isArray(dias)) {
        return dias.length ? dias.join(', ') : 'N/D';
    }
    if (typeof dias === 'string' && dias.trim()) {
        return dias;
    }
    return 'N/D';
};

const obterFotoSalva = () => {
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
};

export default function Historico() {
    const [fullName, setFullName] = useState('Usuário');
    const [userPhoto, setUserPhoto] = useState('');
    const [abaAtiva, setAbaAtiva] = useState('viagens'); // 'viagens' | 'por_aluno' | 'financeiro'

    const [viagens, setViagens] = useState([]);
    const [resumoAlunos, setResumoAlunos] = useState([]);
    const [alunosFinanceiro, setAlunosFinanceiro] = useState([]);
    const [indicadoresFinanceiros, setIndicadoresFinanceiros] = useState({
        total_alunos: 0,
        receita_prevista: '0.00',
        total_em_dia: '0.00',
        total_pendente: '0.00',
        total_atrasado: '0.00',
        qtd_em_dia: 0,
        qtd_pendente: 0,
        qtd_atrasado: 0
    });

    const [carregando, setCarregando] = useState(true);
    const [baixandoCsv, setBaixandoCsv] = useState(false);

    const [dataInicio, setDataInicio] = useState('');
    const [dataFim, setDataFim] = useState('');
    const [rotaId, setRotaId] = useState('');
    const [motoristaId, setMotoristaId] = useState('');
    const [statusFinanceiro, setStatusFinanceiro] = useState('');

    useEffect(() => {
        const savedName = localStorage.getItem('@RotaSegura:userName');
        if (savedName) {
            setFullName(savedName);
        }
        setUserPhoto(obterFotoSalva());
    }, []);

    useEffect(() => {
        carregarRelatorio(false, abaAtiva);
    }, [abaAtiva]);

    const montarParams = (limpar = false, tipoAtual = abaAtiva) => {
        const params = { tipo: tipoAtual };
        if (!limpar) {
            if (dataInicio) params.data_inicio = dataInicio;
            if (dataFim) params.data_fim = dataFim;
            if (rotaId) params.rota_id = rotaId;
            if (motoristaId) params.motorista_id = motoristaId;
            if (statusFinanceiro && tipoAtual === 'financeiro') {
                params.status_financeiro = statusFinanceiro;
            }
        }
        return params;
    };

    const carregarRelatorio = async (limpar = false, tipoAtual = abaAtiva) => {
        try {
            setCarregando(true);
            const params = montarParams(limpar, tipoAtual);
            const response = await api.get('/api/relatorios/auditoria', { params });
            const data = response.data || {};

            if (tipoAtual === 'por_aluno') {
                setResumoAlunos(data.alunos || []);
            } else if (tipoAtual === 'financeiro') {
                setAlunosFinanceiro(data.alunos || []);
                if (data.indicadores) {
                    setIndicadoresFinanceiros(data.indicadores);
                }
            } else {
                setViagens(data.viagens || []);
            }
        } catch (error) {
            console.error('Erro ao carregar relatório:', error);
            if (tipoAtual === 'por_aluno') {
                setResumoAlunos([]);
            } else if (tipoAtual === 'financeiro') {
                setAlunosFinanceiro([]);
            } else {
                setViagens([]);
            }
        } finally {
            setCarregando(false);
        }
    };

    const handleLimparFiltros = () => {
        setDataInicio('');
        setDataFim('');
        setRotaId('');
        setMotoristaId('');
        setStatusFinanceiro('');
        carregarRelatorio(true, abaAtiva);
    };

    const handleDownloadCsv = async () => {
        try {
            setBaixandoCsv(true);
            const params = {
                ...montarParams(false, abaAtiva),
                formato: 'csv'
            };

            const response = await api.get('/api/relatorios/auditoria', {
                params,
                responseType: 'blob'
            });

            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute(
                'download',
                `relatorio-${abaAtiva}-${new Date().toISOString().slice(0, 10)}.csv`
            );
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } catch (error) {
            console.error('Erro ao baixar CSV:', error);
            alert('Não foi possível gerar o arquivo CSV.');
        } finally {
            setBaixandoCsv(false);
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

    const estiloAba = (ativa) => ({
        padding: '8px 16px',
        borderRadius: '6px',
        border: '1px solid #dee2e6',
        background: ativa ? '#0d6efd' : '#fff',
        color: ativa ? '#fff' : '#333',
        fontWeight: ativa ? 'bold' : 'normal',
        cursor: 'pointer',
        fontSize: '13px'
    });

    return (
        <div className="dashboard-container">
            <Sidebar />

            <main className="dashboard-main">
                <header className="dashboard-header">
                    <div className="welcome-text">
                        <h1>Relatórios e Histórico</h1>
                        <p>Acompanhe viagens realizadas, resumo de rotas por aluno e situação financeira.</p>
                    </div>
                    <div className="header-user-actions" style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <button
                            onClick={handleDownloadCsv}
                            disabled={baixandoCsv}
                            style={{
                                padding: '10px 18px',
                                background: '#198754',
                                color: '#fff',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontWeight: 'bold',
                                fontSize: '14px'
                            }}
                        >
                            {baixandoCsv ? 'Gerando CSV...' : '📥 Baixar Relatório CSV'}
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

                <div className="card" style={{ marginTop: '20px', padding: '20px' }}>
                    {/* Abas de navegação */}
                    <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
                        <button
                            type="button"
                            style={estiloAba(abaAtiva === 'viagens')}
                            onClick={() => setAbaAtiva('viagens')}
                        >
                            Histórico de Viagens
                        </button>
                        <button
                            type="button"
                            style={estiloAba(abaAtiva === 'por_aluno')}
                            onClick={() => setAbaAtiva('por_aluno')}
                        >
                            Resumo por Aluno
                        </button>
                        <button
                            type="button"
                            style={estiloAba(abaAtiva === 'financeiro')}
                            onClick={() => setAbaAtiva('financeiro')}
                        >
                            Financeiro
                        </button>
                    </div>

                    {/* Barra de Filtros */}
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: '20px',
                            flexWrap: 'wrap',
                            gap: '15px',
                            background: '#f8f9fa',
                            padding: '15px',
                            borderRadius: '8px'
                        }}
                    >
                        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                            {abaAtiva !== 'financeiro' && (
                                <>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '3px' }}>
                                            Data Início:
                                        </label>
                                        <input
                                            type="date"
                                            value={dataInicio}
                                            onChange={(e) => setDataInicio(e.target.value)}
                                            style={{ padding: '6px 10px', borderRadius: '4px', border: '1px solid #ccc', fontSize: '13px' }}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '3px' }}>
                                            Data Fim:
                                        </label>
                                        <input
                                            type="date"
                                            value={dataFim}
                                            onChange={(e) => setDataFim(e.target.value)}
                                            style={{ padding: '6px 10px', borderRadius: '4px', border: '1px solid #ccc', fontSize: '13px' }}
                                        />
                                    </div>
                                </>
                            )}

                            <div>
                                <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '3px' }}>
                                    ID da Rota:
                                </label>
                                <input
                                    type="number"
                                    placeholder="Ex: 1"
                                    value={rotaId}
                                    onChange={(e) => setRotaId(e.target.value)}
                                    style={{ padding: '6px 10px', borderRadius: '4px', border: '1px solid #ccc', fontSize: '13px', width: '90px' }}
                                />
                            </div>

                            {abaAtiva === 'viagens' && (
                                <div>
                                    <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '3px' }}>
                                        ID do Motorista:
                                    </label>
                                    <input
                                        type="number"
                                        placeholder="Ex: 2"
                                        value={motoristaId}
                                        onChange={(e) => setMotoristaId(e.target.value)}
                                        style={{ padding: '6px 10px', borderRadius: '4px', border: '1px solid #ccc', fontSize: '13px', width: '90px' }}
                                    />
                                </div>
                            )}

                            {abaAtiva === 'financeiro' && (
                                <div>
                                    <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '3px' }}>
                                        Status Financeiro:
                                    </label>
                                    <select
                                        value={statusFinanceiro}
                                        onChange={(e) => setStatusFinanceiro(e.target.value)}
                                        style={{ padding: '6px 10px', borderRadius: '4px', border: '1px solid #ccc', fontSize: '13px' }}
                                    >
                                        <option value="">Todos</option>
                                        <option value="PAGO">Pago / Em dia</option>
                                        <option value="PENDENTE">Pendente</option>
                                        <option value="ATRASADO">Atrasado</option>
                                    </select>
                                </div>
                            )}
                        </div>

                        <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
                            <button
                                type="button"
                                onClick={() => carregarRelatorio(false, abaAtiva)}
                                style={{
                                    padding: '8px 16px',
                                    background: '#0d6efd',
                                    color: '#fff',
                                    border: 'none',
                                    borderRadius: '4px',
                                    cursor: 'pointer',
                                    fontWeight: 'bold',
                                    fontSize: '13px'
                                }}
                            >
                                Filtrar
                            </button>
                            <button
                                type="button"
                                onClick={handleLimparFiltros}
                                style={{
                                    padding: '8px 16px',
                                    background: '#6c757d',
                                    color: '#fff',
                                    border: 'none',
                                    borderRadius: '4px',
                                    cursor: 'pointer',
                                    fontSize: '13px'
                                }}
                            >
                                Limpar
                            </button>
                        </div>
                    </div>

                    {/* Cards financeiros quando na aba Financeiro */}
                    {abaAtiva === 'financeiro' && (
                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                                gap: '12px',
                                marginBottom: '20px'
                            }}
                        >
                            <div style={{ background: '#f8f9fa', padding: '14px', borderRadius: '8px', border: '1px solid #e9ecef' }}>
                                <div style={{ fontSize: '12px', color: '#666' }}>Receita Prevista</div>
                                <div style={{ fontSize: '18px', fontWeight: 'bold', marginTop: '4px' }}>
                                    {formatarMoeda(indicadoresFinanceiros.receita_prevista)}
                                </div>
                            </div>
                            <div style={{ background: '#f8f9fa', padding: '14px', borderRadius: '8px', border: '1px solid #e9ecef' }}>
                                <div style={{ fontSize: '12px', color: '#666' }}>Em Dia ({indicadoresFinanceiros.qtd_em_dia})</div>
                                <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#198754', marginTop: '4px' }}>
                                    {formatarMoeda(indicadoresFinanceiros.total_em_dia)}
                                </div>
                            </div>
                            <div style={{ background: '#f8f9fa', padding: '14px', borderRadius: '8px', border: '1px solid #e9ecef' }}>
                                <div style={{ fontSize: '12px', color: '#666' }}>Pendente ({indicadoresFinanceiros.qtd_pendente})</div>
                                <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#b45309', marginTop: '4px' }}>
                                    {formatarMoeda(indicadoresFinanceiros.total_pendente)}
                                </div>
                            </div>
                            <div style={{ background: '#f8f9fa', padding: '14px', borderRadius: '8px', border: '1px solid #e9ecef' }}>
                                <div style={{ fontSize: '12px', color: '#666' }}>Atrasado ({indicadoresFinanceiros.qtd_atrasado})</div>
                                <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#dc3545', marginTop: '4px' }}>
                                    {formatarMoeda(indicadoresFinanceiros.total_atrasado)}
                                </div>
                            </div>
                        </div>
                    )}

                    {carregando ? (
                        <p style={{ textAlign: 'center', padding: '20px', color: '#666' }}>Carregando dados...</p>
                    ) : abaAtiva === 'viagens' ? (
                        viagens.length === 0 ? (
                            <p style={{ textAlign: 'center', padding: '20px', color: '#666' }}>
                                Nenhum registro encontrado para os filtros selecionados.
                            </p>
                        ) : (
                            <div style={{ overflowX: 'auto' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                    <thead>
                                        <tr>
                                            <th>Data</th>
                                            <th>Turno</th>
                                            <th>Rota</th>
                                            <th>Motorista</th>
                                            <th>Status</th>
                                            <th>Início</th>
                                            <th>Término</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {viagens.map((item) => (
                                            <tr key={item.viagem_id}>
                                                <td>
                                                    {item.data
                                                        ? new Date(item.data).toLocaleDateString('pt-BR', { timeZone: 'UTC' })
                                                        : 'N/D'}
                                                </td>
                                                <td>{item.turno || 'N/D'}</td>
                                                <td>{item.rota_nome ? `${item.rota_nome} (ID: ${item.rota_id})` : `Rota #${item.rota_id}`}</td>
                                                <td>{item.motorista_nome || 'N/D'}</td>
                                                <td>{item.status || 'N/D'}</td>
                                                <td>
                                                    {item.iniciada_em
                                                        ? new Date(item.iniciada_em).toLocaleString('pt-BR')
                                                        : 'Não iniciada'}
                                                </td>
                                                <td>
                                                    {item.finalizada_em
                                                        ? new Date(item.finalizada_em).toLocaleString('pt-BR')
                                                        : 'Não finalizada'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )
                    ) : abaAtiva === 'por_aluno' ? (
                        resumoAlunos.length === 0 ? (
                            <p style={{ textAlign: 'center', padding: '20px', color: '#666' }}>
                                Nenhum aluno encontrado para os filtros selecionados.
                            </p>
                        ) : (
                            <div style={{ overflowX: 'auto' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                    <thead>
                                        <tr>
                                            <th>Aluno</th>
                                            <th>Rota</th>
                                            <th>Turno</th>
                                            <th>Dias</th>
                                            <th>Desembarque</th>
                                            <th>Viagens Rota</th>
                                            <th>Última Viagem</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {resumoAlunos.map((aluno) => (
                                            <tr key={aluno.aluno_id}>
                                                <td>{aluno.aluno_nome}</td>
                                                <td>{aluno.rota_nome || (aluno.rota_id ? `Rota #${aluno.rota_id}` : 'Sem rota')}</td>
                                                <td>{aluno.turno || 'N/D'}</td>
                                                <td>{formatarDiasSemana(aluno.dias_semana)}</td>
                                                <td>{aluno.endereco_desembarque || 'N/D'}</td>
                                                <td>{aluno.total_viagens_rota ?? 0}</td>
                                                <td>
                                                    {aluno.ultima_viagem_data
                                                        ? new Date(aluno.ultima_viagem_data).toLocaleDateString('pt-BR', { timeZone: 'UTC' })
                                                        : 'N/D'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )
                    ) : alunosFinanceiro.length === 0 ? (
                        <p style={{ textAlign: 'center', padding: '20px', color: '#666' }}>
                            Nenhum registro financeiro encontrado para os filtros selecionados.
                        </p>
                    ) : (
                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                <thead>
                                    <tr>
                                        <th>Aluno</th>
                                        <th>Rota</th>
                                        <th>Responsável</th>
                                        <th>Mensalidade</th>
                                        <th>Vencimento</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {alunosFinanceiro.map((item) => (
                                        <tr key={item.aluno_id}>
                                            <td>{item.aluno_nome}</td>
                                            <td>{item.rota_nome || (item.rota_id ? `Rota #${item.rota_id}` : 'Sem rota')}</td>
                                            <td>{item.responsavel_nome || 'N/D'}</td>
                                            <td>{formatarMoeda(item.mensalidade)}</td>
                                            <td>{item.dia_vencimento ? `Dia ${item.dia_vencimento}` : 'N/D'}</td>
                                            <td>{item.status_financeiro || 'PENDENTE'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}