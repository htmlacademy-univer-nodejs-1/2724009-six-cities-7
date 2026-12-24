import { createSlice, isAnyOf } from '@reduxjs/toolkit';

import type { SiteData } from '../../types/state';
import { MAX_COMMENTS, StoreSlice, SubmitStatus } from '../../const';
import { fetchOffers, fetchOffer, fetchPremiumOffers, fetchComments, postComment, postFavorite, fetchFavoriteOffers, logoutUser } from '../action';
import { clearSession } from '../user-process/user-process';

const initialState: SiteData = {
  offers: [],
  isOffersLoading: false,
  offer: null,
  offerId: null,
  isOfferLoading: false,
  favoriteOffers: [],
  isFavoriteOffersLoading: false,
  premiumOffers: [],
  comments: [],
  commentStatus: SubmitStatus.Still,
};

export const siteData = createSlice({
  name: StoreSlice.SiteData,
  initialState,
  reducers: {},
  extraReducers(builder) {
    builder
      .addCase(fetchOffers.pending, (state) => {
        state.isOffersLoading = true;
      })
      .addCase(fetchOffers.fulfilled, (state, action) => {
        state.offers = action.payload;
        state.isOffersLoading = false;
      })
      .addCase(fetchOffers.rejected, (state) => {
        state.isOffersLoading = false;
      })
      .addCase(fetchFavoriteOffers.pending, (state) => {
        state.isFavoriteOffersLoading = true;
      })
      .addCase(fetchFavoriteOffers.fulfilled, (state, action) => {
        state.favoriteOffers = action.payload;
        state.isFavoriteOffersLoading = false;
      })
      .addCase(fetchFavoriteOffers.rejected, (state) => {
        state.isFavoriteOffersLoading = false;
      })
      .addCase(fetchOffer.pending, (state, action) => {
        if (state.offerId !== action.meta.arg) {
          state.offer = null;
          state.comments = [];
          state.premiumOffers = [];
          state.commentStatus = SubmitStatus.Still;
        }
        state.offerId = action.meta.arg;
        state.isOfferLoading = true;
      })
      .addCase(fetchOffer.fulfilled, (state, action) => {
        if (state.offerId === action.meta.arg) {
          state.offer = action.payload;
          state.isOfferLoading = false;
        }
      })
      .addCase(fetchOffer.rejected, (state, action) => {
        if (state.offerId === action.meta.arg) {
          state.isOfferLoading = false;
        }
      })
      .addCase(fetchPremiumOffers.fulfilled, (state, action) => {
        if (state.offer?.city.name === action.meta.arg) {
          state.premiumOffers = action.payload;
        }
      })
      .addCase(fetchComments.fulfilled, (state, action) => {
        if (state.offerId === action.meta.arg) {
          state.comments = action.payload;
        }
      })
      .addCase(postComment.pending, (state, action) => {
        if (state.offerId === action.meta.arg.id) {
          state.commentStatus = SubmitStatus.Pending;
        }
      })
      .addCase(postComment.fulfilled, (state, action) => {
        if (state.offerId === action.meta.arg.id) {
          const previous = state.comments.filter(({ id }) => id !== action.payload.id);
          state.comments = [action.payload, ...previous].slice(0, MAX_COMMENTS);
          state.commentStatus = SubmitStatus.Fullfilled;
        }
      })
      .addCase(postComment.rejected, (state, action) => {
        if (state.offerId === action.meta.arg.id) {
          state.commentStatus = SubmitStatus.Rejected;
        }
      })
      .addCase(postFavorite.fulfilled, (state, action) => {
        const { id, offer } = action.payload;
        const isFavorite = Boolean(offer);
        const setFavorite = <T extends { id: string; isFavorite: boolean }>(item: T): T =>
          item.id === id ? { ...item, isFavorite } : item;

        state.offers = state.offers.map(setFavorite);
        state.premiumOffers = state.premiumOffers.map(setFavorite);

        if (state.offer) {
          state.offer = setFavorite(state.offer);
        }

        const favorites = state.favoriteOffers.filter((item) => item.id !== id);
        state.favoriteOffers = offer ? [...favorites, offer] : favorites;
      })
      .addMatcher(
        isAnyOf(logoutUser.fulfilled, clearSession),
        (state) => {
          state.favoriteOffers = [];
          for (const offer of [...state.offers, ...state.premiumOffers]) {
            offer.isFavorite = false;
          }
          if (state.offer) {
            state.offer.isFavorite = false;
          }
        },
      );
  }
});
