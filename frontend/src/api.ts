import axios, { AxiosInstance, AxiosRequestConfig, AxiosError } from 'axios';
import { toast } from 'react-toastify';

import { ApiRoute, HttpCode } from './const';
import { Token } from './utils';

export const BACKEND_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000';
const REQUEST_TIMEOUT = 5000;

export const createAPI = (): AxiosInstance => {
  const api = axios.create({
    baseURL: BACKEND_URL,
    timeout: REQUEST_TIMEOUT,
  });

  api.interceptors.request.use(
    (config: AxiosRequestConfig) => {
      const token = Token.get();

      const isLoginOrRegistration = config.method === 'post'
        && (config.url === ApiRoute.Login || config.url === ApiRoute.Register);

      if (token && !isLoginOrRegistration) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      return config;
    }
  );

  api.interceptors.response.use(
    (response) => response,
    (error: AxiosError) => {
      const isSessionCheck = error.config?.method === 'get' && error.config.url === ApiRoute.Login;
      if (!isSessionCheck || error.response?.status !== HttpCode.NoAuth) {
        toast.warn(error.response?.data?.message ?? error.message);
      }

      return Promise.reject(error);
    }
  );

  return api;
};
