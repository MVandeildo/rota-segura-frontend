import axios from 'axios';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000',
    withCredentials: true,
});

const obterToken = () => {
    return (
        localStorage.getItem('@RotaSegura:token') ||
        localStorage.getItem('@RotaSegura:accessToken') ||
        sessionStorage.getItem('@RotaSegura:token') ||
        sessionStorage.getItem('@RotaSegura:accessToken')
    );
};

api.interceptors.request.use(
    (config) => {
        const token = obterToken();
        if (token) {
            config.headers = config.headers || {};
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

export default api;