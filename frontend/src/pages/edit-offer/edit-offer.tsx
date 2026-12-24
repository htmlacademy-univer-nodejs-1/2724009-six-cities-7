import { useParams } from 'react-router-dom';
import { useEffect } from 'react';

import Spinner from '../../components/spinner/spinner';
import OfferForm from '../../components/offer-form/offer-form';
import { useAppDispatch, useAppSelector } from '../../hooks';
import { editOffer, fetchOffer } from '../../store/action';
import { getIsOfferLoading, getOffer } from '../../store/site-data/selectors';
import type { NewOffer } from '../../types/types';

const EditOffer = (): JSX.Element | null => {
  const { id } = useParams();
  const dispatch = useAppDispatch();
  const isOfferLoading = useAppSelector(getIsOfferLoading);
  const offer = useAppSelector(getOffer);

  useEffect(() => {
    if (id) {
      const request = dispatch(fetchOffer(id));
      return () => request.abort();
    }
  }, [id, dispatch]);

  if (isOfferLoading) {
    return <Spinner />;
  }

  if (!offer || offer.id !== id) {
    return null;
  }

  const handleFormSubmit = async (offerData: NewOffer) => {
    await dispatch(editOffer({ id, offer: offerData }));
  };

  return (
    <main className="page__main">
      <div className="container">
        <section>
          <h1>Edit offer</h1>
          <OfferForm offer={offer} onSubmit={handleFormSubmit} />
        </section>
      </div>
    </main>
  );
};

export default EditOffer;
