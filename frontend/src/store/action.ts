import type { History } from 'history';
import type { AxiosInstance, AxiosError } from 'axios';
import { createAsyncThunk } from '@reduxjs/toolkit';

import { adaptComment, adaptOffer, adaptOfferPreview, serializeOffer } from '../api-adapters';
import { ApiRoute, AppRoute, HttpCode } from '../const';
import type { ApiComment, ApiLogin, ApiOffer, ApiOfferPreview, ApiUser } from '../types/api';
import type { UserAuth, Offer, OfferCard, Comment, CommentAuth, FavoriteAuth, UserRegister, NewOffer } from '../types/types';
import { Token } from '../utils';

type Extra = {
  api: AxiosInstance;
  history: History;
};

export const Action = {
  FETCH_OFFERS: 'offers/fetch',
  FETCH_OFFER: 'offer/fetch',
  POST_OFFER: 'offer/post-offer',
  EDIT_OFFER: 'offer/edit-offer',
  DELETE_OFFER: 'offer/delete-offer',
  FETCH_FAVORITE_OFFERS: 'offers/fetch-favorite',
  FETCH_PREMIUM_OFFERS: 'offers/fetch-premium',
  FETCH_COMMENTS: 'offer/fetch-comments',
  POST_COMMENT: 'offer/post-comment',
  POST_FAVORITE: 'offer/post-favorite',
  LOGIN_USER: 'user/login',
  LOGOUT_USER: 'user/logout',
  FETCH_USER_STATUS: 'user/fetch-status',
  REGISTER_USER: 'user/register',
};

export const fetchOffers = createAsyncThunk<OfferCard[], undefined, { extra: Extra }>(
  Action.FETCH_OFFERS,
  async (_, { extra: { api } }) => {
    const { data } = await api.get<ApiOfferPreview[]>(ApiRoute.Offers);

    return data.map(adaptOfferPreview);
  },
);

export const fetchFavoriteOffers = createAsyncThunk<OfferCard[], undefined, { extra: Extra }>(
  Action.FETCH_FAVORITE_OFFERS,
  async (_, { extra: { api } }) => {
    const { data } = await api.get<ApiOfferPreview[]>(ApiRoute.Favorite);

    return data.map(adaptOfferPreview);
  },
);

export const fetchOffer = createAsyncThunk<Offer, Offer['id'], { extra: Extra }>(
  Action.FETCH_OFFER,
  async (id, { extra: { api, history }, signal }) => {
    try {
      const { data } = await api.get<ApiOffer>(`${ApiRoute.Offers}/${id}`);

      return adaptOffer(data);
    } catch (error) {
      const axiosError = error as AxiosError;
      if (!signal.aborted && axiosError.response?.status === HttpCode.NotFound) {
        history.replace(AppRoute.NotFound);
      }

      throw error;
    }
  },
);

export const postOffer = createAsyncThunk<void, NewOffer, { extra: Extra }>(
  Action.POST_OFFER,
  async (offer, { extra: { api, history }, dispatch }) => {
    const { data } = await api.post<ApiOffer>(ApiRoute.Offers, {
      ...serializeOffer(offer),
      publishedAt: new Date().toISOString(),
    });
    dispatch(fetchOffers());
    history.push(`${AppRoute.Property}/${data.id}`);
  },
);

export const editOffer = createAsyncThunk<void, { id: string; offer: NewOffer }, { extra: Extra }>(
  Action.EDIT_OFFER,
  async ({ id, offer }, { extra: { api, history }, dispatch }) => {
    await api.patch(`${ApiRoute.Offers}/${id}`, serializeOffer(offer));
    dispatch(fetchOffers());
    dispatch(fetchFavoriteOffers());
    history.push(`${AppRoute.Property}/${id}`);
  },
);

export const deleteOffer = createAsyncThunk<void, string, { extra: Extra }>(
  Action.DELETE_OFFER,
  async (id, { extra: { api, history }, dispatch }) => {
    await api.delete(`${ApiRoute.Offers}/${id}`);
    dispatch(fetchOffers());
    dispatch(fetchFavoriteOffers());
    history.push(AppRoute.Root);
  },
);

export const fetchPremiumOffers = createAsyncThunk<OfferCard[], string, { extra: Extra }>(
  Action.FETCH_PREMIUM_OFFERS,
  async (city, { extra: { api } }) => {
    const { data } = await api.get<ApiOfferPreview[]>(ApiRoute.Premium, { params: { city } });

    return data.map(adaptOfferPreview);
  },
);

export const fetchComments = createAsyncThunk<Comment[], Offer['id'], { extra: Extra }>(
  Action.FETCH_COMMENTS,
  async (id, { extra: { api } }) => {
    const { data } = await api.get<ApiComment[]>(`${ApiRoute.Offers}/${id}/comments`);

    return data.map(adaptComment);
  },
);

export const fetchUserStatus = createAsyncThunk<UserAuth['email'] | null, undefined, { extra: Extra }>(
  Action.FETCH_USER_STATUS,
  async (_, { extra: { api } }) => {
    if (!Token.get()) {
      return null;
    }

    try {
      const { data } = await api.get<ApiUser>(ApiRoute.Login);

      return data.email;
    } catch (error) {
      const axiosError = error as AxiosError;
      if (axiosError.response?.status === HttpCode.NoAuth) {
        return null;
      }

      throw error;
    }
  },
);

export const loginUser = createAsyncThunk<UserAuth['email'], UserAuth, { extra: Extra }>(
  Action.LOGIN_USER,
  async (credentials, { extra: { api, history }, dispatch }) => {
    const { data } = await api.post<ApiLogin>(ApiRoute.Login, credentials);
    Token.save(data.token);
    dispatch(fetchOffers());
    dispatch(fetchFavoriteOffers());
    history.push(AppRoute.Root);

    return data.user.email;
  },
);

export const logoutUser = createAsyncThunk<void, undefined, { extra: Extra }>(
  Action.LOGOUT_USER,
  async (_, { extra: { api }, dispatch }) => {
    await api.delete(ApiRoute.Login);
    Token.drop();
    dispatch(fetchOffers());
  },
);

export const registerUser = createAsyncThunk<void, UserRegister, { extra: Extra }>(
  Action.REGISTER_USER,
  async ({ email, password, name, avatar, isPro }, { extra: { api, history } }) => {
    const payload = new FormData();
    payload.append('email', email);
    payload.append('password', password);
    payload.append('name', name);
    payload.append('type', isPro ? 'pro' : 'regular');
    if (avatar) {
      payload.append('avatar', avatar);
    }

    await api.post(ApiRoute.Register, payload);
    history.push(AppRoute.Login);
  },
);

export const postComment = createAsyncThunk<Comment, CommentAuth, { extra: Extra }>(
  Action.POST_COMMENT,
  async ({ id, comment, rating }, { extra: { api, history }, dispatch }) => {
    const { data } = await api.post<ApiComment>(`${ApiRoute.Offers}/${id}/comments`, { text: comment, rating });
    if (history.location.pathname === `${AppRoute.Property}/${id}`) {
      dispatch(fetchOffer(id));
    }

    return adaptComment(data);
  },
);

export const postFavorite = createAsyncThunk<{ id: string; offer?: OfferCard }, FavoriteAuth, { extra: Extra }>(
  Action.POST_FAVORITE,
  async ({ id, status }, { extra: { api, history } }) => {
    if (!Token.get()) {
      history.push(AppRoute.Login);
      throw new Error('Войдите в аккаунт, чтобы сохранять предложения');
    }

    const path = `${ApiRoute.Favorite}/${id}`;
    if (status === 0) {
      await api.delete(path);
      return { id };
    }

    const { data } = await api.put<ApiOfferPreview>(path);

    return { id, offer: adaptOfferPreview(data) };
  },
);

