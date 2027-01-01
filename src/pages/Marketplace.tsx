import ProgressiveList from '@/components/ProgressiveList';
import LargeTitle from '@/components/LargeTitle';
import BackLink from '@/components/BackLink';
import EmptyState from '@/components/EmptyState';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Plus, MapPin, Phone, Mail, Shapes, LayoutGrid } from 'lucide-react';
import { MARKETPLACE_CATEGORIES, getMarketplaceCategory } from '@/lib/marketplaceCategories';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import ListingPlaceholder from '@/components/ListingPlaceholder';
import ShimmerImage from '@/components/ShimmerImage';
import { GridCardSkeleton } from '@/components/PageSkeleton';
import { softCase } from '@/lib/softCase';
import { usePageMeta } from '@/hooks/usePageMeta';

type CategoryKey = string;

const Marketplace = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  // Catégorie dans l'adresse (?cat=…) : on la retrouve en revenant d'une annonce
  const [params, setParams] = useSearchParams();
  const selectedCategory = (params.get('cat') as CategoryKey | null) ?? 'all';
  const setSelectedCategory = (key: CategoryKey | 'all') =>
    setParams(key === 'all' ? {} : { cat: key }, { replace: true, preventScrollReset: true });
  usePageMeta('Prestataires et services à Abidjan', "DJ, traiteurs, photographes, matériel, location : trouve les prestataires pour tes événements à Abidjan sur Upvibe.");

  const { data: listings, isLoading } = useQuery({
    queryKey: ['marketplace-listings', selectedCategory],
    queryFn: async () => {
      let query = supabase
        .from('marketplace_listings')
        .select('*')
        .eq('is_published', true)
        .order('created_at', { ascending: false });

      if (selectedCategory !== 'all') {
        query = query.eq('category', selectedCategory as never);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    staleTime: 3 * 60 * 1000,
  });

  const handleCreateListing = () => {
    if (!user) {
      navigate('/auth');
    } else {
      navigate('/create-listing');
    }
  };

  return (
    <div className="relative mx-auto flex min-h-screen max-w-md flex-col bg-canvas page-enter">

      {/* Header */}
      <div className="relative z-10 flex items-center justify-between px-4 pb-6" style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 16px)' }}>
        <BackLink
          to="/"
          className="inline-flex size-12 btn-float items-center justify-center rounded-full bg-parchment text-ink active:scale-95 transition-transform"
        >
          <ArrowLeft size={20} strokeWidth={1.75} className="text-ink" />
        </BackLink>
        <button
          onClick={handleCreateListing}
          aria-label={t('market.newListing')}
          className="inline-flex size-12 btn-float items-center justify-center rounded-full bg-lime text-ink hover:bg-lime-deep active:scale-95 transition-transform"
        >
          <Plus size={20} strokeWidth={1.75} />
        </button>
      </div>
      <LargeTitle
        className="relative z-10 px-4 pb-5 text-[40px] leading-[0.95] tracking-tighter text-ink"
        backTo="/"
        right={
          <button
            onClick={handleCreateListing}
            aria-label={t('market.newListing')}
            className="inline-flex size-12 btn-float items-center justify-center rounded-full bg-lime text-ink active:scale-95 transition-transform"
          >
            <Plus size={20} strokeWidth={1.75} />
          </button>
        }
      >
        {t('market.title')}
      </LargeTitle>

      {/* Filtres de catégorie — sans animation d'entrée : Safari iOS pouvait
          laisser la rangée bloquée à opacity 0 (animation retardée + défilement). */}
      <div className="sticky-chips">
        <div className="flex gap-2 overflow-x-auto px-4 scroll-px-4 pt-2 pb-7 -mt-2 -mb-6 scrollbar-hide snap-x">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`snap-start flex-shrink-0 inline-flex items-center gap-2 h-12 rounded-full pl-1.5 pr-4 text-[13px] font-medium btn-float transition-colors duration-200 active:scale-95 ${
              selectedCategory === 'all'
                ? 'bg-ink text-parchment'
                : 'bg-parchment text-ink'
            }`}
          >
            <span className={`flex size-9 flex-shrink-0 items-center justify-center rounded-full text-ink ${selectedCategory === 'all' ? 'bg-lime' : 'bg-canvas'}`}>
              <LayoutGrid size={19} strokeWidth={1.9} />
            </span>
            {t('market.all')}
          </button>
          {MARKETPLACE_CATEGORIES.map((config) => {
            const key = config.value;
            const Icon = config.icon;
            const active = selectedCategory === key;
            return (
              <button
                key={key}
                onClick={() => setSelectedCategory(key)}
                className={`snap-start flex-shrink-0 inline-flex items-center gap-2 h-12 rounded-full pl-1.5 pr-4 text-[13px] font-medium btn-float transition-colors duration-200 active:scale-95 ${
                  active
                    ? 'bg-ink text-parchment'
                    : 'bg-parchment text-ink'
                }`}
              >
                <span className={`flex size-9 flex-shrink-0 items-center justify-center rounded-full ${active ? 'bg-lime text-ink' : 'bg-canvas text-ink'}`}>
                  <Icon size={20} strokeWidth={1.75} />
                </span>
                {/* Nom sur deux lignes, comme les pages événements */}
                <span className="max-w-[92px] whitespace-normal text-left leading-[1.15]">
                  {lang === 'en' ? config.en : config.fr}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Listings */}
      <div className="flex-1 px-4 pt-1 pb-24">
        {isLoading ? (
          <div className="grid grid-cols-2 gap-3">
            {[1, 2, 3, 4].map((i) => <GridCardSkeleton key={i} />)}
          </div>
        ) : listings && listings.length > 0 ? (
          <div key={selectedCategory} className="grid grid-cols-2 gap-3">
            <ProgressiveList items={listings} initial={8}>
              {listing => {
                const config = getMarketplaceCategory(listing.category);
                return (
                  <Link
                    key={listing.id}
                    to={`/listing/${listing.id}`}
                    className="group block h-full no-press"
                  >
                    {/* Carte compacte sur deux colonnes : photo carrée, prix, puis titre et lieu */}
                    <article className="card-shadow flex h-full flex-col overflow-hidden rounded-[22px] bg-parchment p-1.5">
                      <div className="relative aspect-square overflow-hidden rounded-[17px] bg-[#e8e8e8]">
                        {listing.image_url ? (
                          <ShimmerImage
                            src={listing.image_url}
                            alt={listing.title}
                            className="h-full w-full"
                          />
                        ) : (
                          <ListingPlaceholder category={listing.category} className="h-full w-full" />
                        )}
                        <span className="absolute right-2 top-2 inline-flex h-6 max-w-[calc(100%-16px)] items-center rounded-full bg-lime px-2.5 text-[11px] font-semibold text-ink tabular">
                          <span className="truncate">
                            {listing.price !== null
                              ? `${listing.price.toLocaleString('fr-FR')} F${listing.price_type === 'hourly' ? ' / h' : listing.price_type === 'daily' ? ' / jour' : ''}`
                              : t('market.negotiable')}
                          </span>
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col px-1.5 pb-1.5 pt-2.5">
                        <span className="line-clamp-2 text-[11px] font-semibold uppercase leading-tight tracking-[0.05em] text-ink">
                          {lang === 'en' ? config.en : config.fr}
                        </span>
                        <h3 className="mt-1 font-display text-[16px] leading-[1.1] tracking-tight text-ink line-clamp-2">{softCase(listing.title)}</h3>
                        {listing.location && (
                          <span className="mt-2 inline-flex h-6 min-w-0 max-w-full items-center gap-1 self-start rounded-full bg-ink/[0.05] px-2.5 text-[11.5px] font-medium text-stone-700">
                            <MapPin size={11} strokeWidth={2.4} className="flex-shrink-0" />
                            <span className="truncate">{softCase(listing.location)}</span>
                          </span>
                        )}
                      </div>
                    </article>
                  </Link>
                );
              }}
            </ProgressiveList>
          </div>
        ) : (
          <EmptyState
            icon={Shapes}
            title={t('market.noListings')}
            hint={t('market.beFirst')}
            action={
              <button onClick={handleCreateListing} className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-lime text-ink text-sm font-medium hover:bg-lime-deep transition-colors active:scale-95">
                <Plus size={16} strokeWidth={1.75} />
                {t('market.createListing')}
              </button>
            }
          />
        )}
      </div>

    </div>
  );
};

export default Marketplace;
