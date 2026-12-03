import React, { useState, useEffect } from 'react';
import Sidebar from '../pages/Sidebar';
import api from '../services/api';
import './Dashboard.css';

const UFS = [
    'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO',
    'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI',
    'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
];

export default function Veiculos() {
    const [veiculos, setVeiculos] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [salvando, setSalvando] = useState(false);
    const [mensagem, setMensagem] = useState(null);

    const [form, setForm] = useState({
        modelo: '',
        cor: '',
        ano: '2026',
        placa: '',
        uf: 'PB',
        capacidade: '16',
        consumo_medio: '8',
        endereco_garagem: ''
    });

    const fullName = localStorage.getItem('@RotaSegura:userName') || 'Usuário';

    useEffect(() => {
        carregarVeiculos();
    }, []);

    const carregarVeiculos = async () => {
        try {
            setCarregando(true);
            const response = await api.get('/api/veiculos');
            const lista = Array.isArray(response.data)
                ? response.data
                : response.data?.veiculos || [];
            setVeiculos(lista);
        } catch (error) {
            console.error('Erro ao carregar veículos:', error);
            setVeiculos([]);
        } finally {
            setCarregando(false);
        }
    };

    const handleChange = (campo, valor) => {
        setMensagem(null);
        setForm((prev) => ({ ...prev, [campo]: valor }));
    };

    const handleCancelar = () => {
        setMensagem(null);
        setForm({
            modelo: '',
            cor: '',
            ano: '2026',
            placa: '',
            uf: 'PB',
            capacidade: '16',
            consumo_medio: '8',
            endereco_garagem: ''
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMensagem(null);

        const capacidadeNum = Number(form.capacidade);
        if (!form.modelo.trim() || !form.placa.trim() || !Number.isInteger(capacidadeNum) || capacidadeNum <= 0) {
            setMensagem({
                tipo: 'erro',
                texto: 'Preencha Modelo, Placa e uma Capacidade válida maior que zero.'
            });
            return;
        }

        try {
            setSalvando(true);
            const payload = {
                modelo: form.modelo.trim(),
                cor: form.cor.trim() || null,
                ano: form.ano ? Number(form.ano) : null,
                placa: form.placa.trim().toUpperCase(),
                uf: form.uf,
                capacidade: capacidadeNum,
                consumo_medio: form.consumo_medio ? Number(form.consumo_medio) : null,
                endereco_garagem: form.endereco_garagem.trim() || null
            };

            await api.post('/api/veiculos', payload);

            setMensagem({
                tipo: 'sucesso',
                texto: 'Veículo cadastrado com sucesso!'
            });

            handleCancelar();
            await carregarVeiculos();
        } catch (error) {
            console.error('Erro ao cadastrar veículo:', error);
            setMensagem({
                tipo: 'erro',
                texto: error.response?.data?.erro || 'Não foi possível cadastrar o veículo.'
            });
        } finally {
            setSalvando(false);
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

    const estiloInput = {
        width: '100%',
        padding: '10px 12px',
        borderRadius: '10px',
        border: '1px solid #e6dec8',
        fontSize: '14px',
        boxSizing: 'border-box',
        backgroundColor: '#ffffff',
        color: '#111827',
        WebkitTextFillColor: '#111827',
        caretColor: '#111827'
    };

    const estiloLabel = {
        display: 'block',
        fontSize: '13px',
        fontWeight: '600',
        color: '#1f2937',
        marginBottom: '6px'
    };

    const formularioValido =
        form.modelo.trim().length > 0 &&
        form.placa.trim().length > 0 &&
        Number(form.capacidade) > 0;

    return (
        <div className="dashboard-container">
            <Sidebar />

            <main className="dashboard-main">
                <header className="dashboard-header">
                    <div className="welcome-text">
                        <h1>Gestão de Veículos</h1>
                        <p>Cadastre e consulte os veículos vinculados às rotas escolares.</p>
                    </div>
                    <div className="header-user-actions">
                        <div className="user-avatar-initials">{getInitials(fullName)}</div>
                    </div>
                </header>

                {mensagem && (
                    <div
                        role={mensagem.tipo === 'erro' ? 'alert' : 'status'}
                        style={{
                            padding: '12px 16px',
                            borderRadius: '8px',
                            marginBottom: '16px',
                            fontSize: '14px',
                            fontWeight: '600',
                            background: mensagem.tipo === 'sucesso' ? '#dcfce7' : '#fee2e2',
                            color: mensagem.tipo === 'sucesso' ? '#166534' : '#991b1b'
                        }}
                    >
                        {mensagem.texto}
                    </div>
                )}

                <div className="card" style={{ padding: '24px', marginBottom: '24px', maxWidth: '780px' }}>
                    <h3 style={{ marginTop: 0, marginBottom: '16px' }}>Novo Veículo</h3>

                    <form onSubmit={handleSubmit}>
                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                                gap: '14px',
                                marginBottom: '14px'
                            }}
                        >
                            <div>
                                <label style={estiloLabel}>Modelo *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="Ex: Sprinter 415"
                                    value={form.modelo}
                                    onChange={(e) => handleChange('modelo', e.target.value)}
                                    style={estiloInput}
                                />
                            </div>

                            <div>
                                <label style={estiloLabel}>Placa *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="ABC1D23"
                                    value={form.placa}
                                    onChange={(e) => handleChange('placa', e.target.value)}
                                    style={estiloInput}
                                />
                            </div>

                            <div>
                                <label style={estiloLabel}>UF</label>
                                <select
                                    value={form.uf}
                                    onChange={(e) => handleChange('uf', e.target.value)}
                                    style={estiloInput}
                                >
                                    {UFS.map((uf) => (
                                        <option key={uf} value={uf}>
                                            {uf}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                                gap: '14px',
                                marginBottom: '14px'
                            }}
                        >
                            <div>
                                <label style={estiloLabel}>Cor</label>
                                <input
                                    type="text"
                                    placeholder="Branca"
                                    value={form.cor}
                                    onChange={(e) => handleChange('cor', e.target.value)}
                                    style={estiloInput}
                                />
                            </div>

                            <div>
                                <label style={estiloLabel}>Ano</label>
                                <input
                                    type="number"
                                    value={form.ano}
                                    onChange={(e) => handleChange('ano', e.target.value)}
                                    style={estiloInput}
                                />
                            </div>

                            <div>
                                <label style={estiloLabel}>Capacidade (lugares) *</label>
                                <input
                                    type="number"
                                    min="1"
                                    required
                                    value={form.capacidade}
                                    onChange={(e) => handleChange('capacidade', e.target.value)}
                                    style={estiloInput}
                                />
                            </div>

                            <div>
                                <label style={estiloLabel}>Consumo médio (km/l)</label>
                                <input
                                    type="number"
                                    step="0.1"
                                    value={form.consumo_medio}
                                    onChange={(e) => handleChange('consumo_medio', e.target.value)}
                                    style={estiloInput}
                                />
                            </div>
                        </div>

                        <div style={{ marginBottom: '18px' }}>
                            <label style={estiloLabel}>Endereço da garagem</label>
                            <input
                                type="text"
                                placeholder="Rua, número, bairro"
                                value={form.endereco_garagem}
                                onChange={(e) => handleChange('endereco_garagem', e.target.value)}
                                style={estiloInput}
                            />
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                            <button
                                type="button"
                                onClick={handleCancelar}
                                style={{
                                    padding: '10px 16px',
                                    borderRadius: '8px',
                                    border: '1px solid #d1d5db',
                                    background: '#fff',
                                    color: '#374151',
                                    cursor: 'pointer'
                                }}
                            >
                                Limpar
                            </button>
                            <button
                                type="submit"
                                disabled={salvando || !formularioValido}
                                style={{
                                    padding: '10px 20px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    background: '#0d6efd',
                                    color: '#fff',
                                    fontWeight: 'bold',
                                    cursor: salvando || !formularioValido ? 'not-allowed' : 'pointer',
                                    opacity: salvando || !formularioValido ? 0.7 : 1
                                }}
                            >
                                {salvando ? 'Salvando...' : 'Cadastrar Veículo'}
                            </button>
                        </div>
                    </form>
                </div>

                <div className="card" style={{ padding: '24px' }}>
                    <h3 style={{ marginTop: 0, marginBottom: '14px' }}>Veículos Cadastrados</h3>
                    {carregando ? (
                        <p style={{ color: '#6b7280' }}>Carregando veículos...</p>
                    ) : veiculos.length === 0 ? (
                        <p style={{ color: '#6b7280' }}>Nenhum veículo cadastrado ainda.</p>
                    ) : (
                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                <thead>
                                    <tr style={{ borderBottom: '2px solid #e5e7eb', color: '#4b5563' }}>
                                        <th style={{ padding: '10px' }}>Modelo</th>
                                        <th style={{ padding: '10px' }}>Placa</th>
                                        <th style={{ padding: '10px' }}>UF</th>
                                        <th style={{ padding: '10px' }}>Capacidade</th>
                                        <th style={{ padding: '10px' }}>Garagem</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {veiculos.map((v) => (
                                        <tr key={v.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                                            <td style={{ padding: '10px', fontWeight: '600' }}>{v.modelo}</td>
                                            <td style={{ padding: '10px' }}>{v.placa}</td>
                                            <td style={{ padding: '10px' }}>{v.uf || '—'}</td>
                                            <td style={{ padding: '10px' }}>{v.capacidade} lug.</td>
                                            <td style={{ padding: '10px' }}>{v.endereco_garagem || '—'}</td>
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