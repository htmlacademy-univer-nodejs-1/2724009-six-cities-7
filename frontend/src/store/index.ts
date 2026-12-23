import { configureStore } from '@reduxjs/toolkit';
import type { AxiosError } from 'axios';

import { createAPI } from '../api';
import { ApiRoute, HttpCode } from '../const';
import { rootReducer } from './root-reducer';
import { fetchOffers, fetchFavoriteOffers, fetchUserStatus } from './action';
import { clearSession } from './user-process/user-process';
import history from '../history';
import { Token } from '../utils';

const api = createAPI();
const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) => getDefaultMiddleware({
    thunk: {
      extraArgument: {
        api,
        history
      },
    },
  }),
});

api.interceptors.response.use(undefined, (error: AxiosError) => {
  const token = Token.get();
  if (token && error.response?.status === HttpCode.NoAuth
    && error.config?.headers?.Authorization === `Bearer ${token}`) {
    Token.drop();
    store.dispatch(clearSession());
    if (error.config.url !== ApiRoute.Login || error.config.method !== 'get') {
      store.dispatch(fetchOffers());
    }
  }

  return Promise.reject(error);
});

store.dispatch(fetchUserStatus()).then((result) => {
  store.dispatch(fetchOffers());
  if (fetchUserStatus.fulfilled.match(result) && result.payload) {
    store.dispatch(fetchFavoriteOffers());
  }
});

export default store;
