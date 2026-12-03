import api from './api';

export const authService = {
    login: async (emailOrPayload, senhaArg) => {
        const isObject = typeof emailOrPayload === 'object' && emailOrPayload !== null;
        const email = isObject ? emailOrPayload.email : emailOrPayload;
        const senha = isObject
            ? (emailOrPayload.senha ?? emailOrPayload.password)
            : senhaArg;

        const response = await api.post('/api/auth/signin', {
            email,
            senha,
        });

        return response.data;
    },

    cadastrar: async (dadosUsuario = {}) => {
        const senha = dadosUsuario.senha ?? dadosUsuario.password;

        const response = await api.post('/api/auth/signup', {
            nome: dadosUsuario.nome,
            email: dadosUsuario.email,
            senha,
        });

        return response.data;
    },

    definirPerfil: async (perfil, usuarioIdArg) => {
        const usuarioSalvo = JSON.parse(localStorage.getItem('@RotaSegura:user') || 'null');
        const usuarioId = usuarioIdArg ?? usuarioSalvo?.id;
        const perfilNormalizado = String(perfil || '').trim().toUpperCase();

        if (!usuarioId) {
            throw new Error('Usuário não identificado para definir o perfil.');
        }

        const response = await api.patch(`/api/usuarios/${usuarioId}/perfil`, {
            perfil: perfilNormalizado,
        });

        return response.data;
    },
};