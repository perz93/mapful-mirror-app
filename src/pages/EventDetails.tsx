import { useBackNavigation } from '@/hooks/useBackNavigation';
import { useState, useEffect, useCallback, useRef } from 'react';
import OrganizerCard from '@/components/OrganizerCard';
import { ArrowLeft, MapPin, Share2, Heart, Bell, BellRing, Users, Pencil, CalendarDays, Clock, Ticket } from 'lucide-react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import type { Tables } from '@/integrations/supabase/types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { enUS } from 'date-fns/locale';
import { useLanguage } from '@/contexts/LanguageContext';
import { toast } from '@/components/PillToast';
import ContactFab from '@/components/ContactFab';
import ImageLightbox from '@/components/ImageLightbox';
import { EventDetailsSkeleton } from '@/components/PageSkeleton';
import ShimmerImage from '@/components/ShimmerImage';
import { useFavorite } from '@/hooks/useFavorite';
import { useAuth } from '@/contexts/AuthContext';
import { getEventCategory } from '@/lib/eventCategories';
import { useSearch } from '@/contexts/SearchContext';
import { useNotifications } from '@/contexts/NotificationContext';
import { eventStatus, dateRangeLabel, timeRangeLabel, isMultiDay, isUpcomingOrLive } from '@/lib/eventStatus';
import { softCase } from '@/lib/softCase';
import { eventPriceText, ticketTypesOf } from '@/lib/ticketTypes';
import { usePageMeta } from '@/hooks/usePageMeta';


const EventDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const goBack = useBackNavigation();
  const returnHome = useBackNavigation({ destination: '/' });
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const { setRouteDestination } = useSearch();
  const [lightboxOpen, setLightboxOpen] = useState(false);
  // Encoches du billet : placées sur la ligne pointillée, quelle que soit la hauteur du titre
  const tearRef = useRef<HTMLDivElement>(null);
  const ticketObserver = useRef<ResizeObserver | null>(null);
  const ticketRef = useCallback((el: HTMLElement | null) => {
    ticketObserver.current?.disconnect();
    if (!el) return;
    const place = () => {
      if (tearRef.current) el.style.setProperty('--notch-y', `${tearRef.current.offsetTop + 1}px`);
    };
    ticketObserver.current = new ResizeObserver(place);
    ticketObserver.current.observe(el);
    place();
  }, []);
  const [reminderSet, setReminderSet] = useState(false);

  const queryClient = useQueryClient();
  const { data: event, isLoading, error } = useQuery({
    queryKey: ['event', id],
    placeholderData: () => {
      const lists = queryClient.getQueryCache().findAll({
        queryKey: ['events'],
        predicate: ({ queryKey, state }) => state.dataUpdatedAt > 0 &&
          (queryKey.length === 1 || queryKey[1] === 'category' || queryKey[1] === 'featured'),
      });
      for (const { state } of lists.sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)) {
        const events = state.data as Tables<'events'>[] | undefined;
        const cached = events?.find(item => item.id === id && item.is_published);
        if (cached) return cached;
      }
    },
    queryFn: async () => {
      if (!id) throw new Error('Event ID is required');

      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error('Event not found');

      return data;
    },
    enabled: !!id,
  });

  const { isFavorite, toggleFavorite, loading: favLoading } = useFavorite(id || '');
  usePageMeta(event ? `${softCase(event.title)} · ${event.venue}` : null, event?.description);
  const { isSupported: pushSupported, isSubscribed: pushSubscribed, subscribe: subscribePush } = useNotifications();


  // Check if reminder already set (from Supabase)
  useEffect(() => {
    if (!id || !user) return;
    const checkReminder = async () => {
      const { data } = await supabase
        .from('event_reminders' as any)
        .select('id')
        .eq('event_id', id)
        .eq('user_id', user.id)
        .maybeSingle();
      setReminderSet(!!data);
    };
    checkReminder();
  }, [id, user]);

  const toggleReminder = useCallback(async () => {
    if (!id || !event) return;
    if (!user) {
      toast.info(t('auth.loginRequired'));
      navigate('/auth');
      return;
    }

    if (reminderSet) {
      await supabase
        .from('event_reminders' as any)
        .delete()
        .eq('event_id', id)
        .eq('user_id', user.id);
      setReminderSet(false);
      toast.success(t('reminder.removed'));
      return;
    }

    // Un rappel n'arrive que si cet appareil est abonné aux notifications push
    if (pushSupported && !pushSubscribed) {
      const ok = await subscribePush();
      if (!ok) {
        toast.info(t('reminder.enableNotif'));
        return;
      }
    }

    const eventDateTime = new Date(`${event.date}T${event.time}`);
    const reminderTime = new Date(eventDateTime.getTime() - 60 * 60 * 1000);

    await supabase
      .from('event_reminders' as any)
      .upsert({
        user_id: user.id,
        event_id: id,
        remind_at: reminderTime.toISOString(),
      }, { onConflict: 'user_id,event_id' });

    setReminderSet(true);
    toast.success(t('reminder.set'));
  }, [id, event, reminderSet, user, pushSupported, pushSubscribed, subscribePush, t, navigate]);

  if (isLoading) {
    return <EventDetailsSkeleton />;
  }

  if (error || !event) {
    return (
      <div className="min-h-screen bg-background-light dark:bg-background-dark flex items-center justify-center p-4">
        <div className="text-center">
          <p className="text-stone-600 dark:text-stone-400 mb-4">{t('event.notFound')}</p>
          <Button onClick={returnHome}>{t('event.backHome')}</Button>
        </div>
      </div>
    );
  }

  const locale = lang === 'fr' ? fr : enUS;
  const eventDate = new Date(`${event.date}T00:00:00`);
  const formattedDate = isMultiDay(event) ? dateRangeLabel(event, lang) : format(eventDate, "EEEE d MMMM yyyy", { locale });
  const formattedTime = timeRangeLabel(event);
  const showAddress = !!event.address && event.address.trim().toLowerCase() !== event.venue.trim().toLowerCase();
  const keyPoints = event.key_points as string[] | null;
  const category = getEventCategory(event.category);
  const status = eventStatus(event);
  // Ma propre publication : pas de favori ni de « Contacter » (on me propose de la modifier)
  const isOwner = !!user && user.id === event.user_id;
  const isOver = !isUpcomingOrLive(event);
  const handleFavorite = () => {
    if (!user) {
      toast.info(t('auth.loginRequired'));
      navigate('/auth');
      return;
    }
    toggleFavorite();
  };
  // Itinéraire tracé dans l'app, sur la carte (même fonction que le bouton des popups)
  const showRoute = () => {
    setRouteDestination({ lat: Number(event.latitude), lng: Number(event.longitude), label: event.title });
    navigate('/');
  };
  const contactTiktok = event.contact_tiktok;
  const hasContacts = !!(event.contact_phone || event.contact_whatsapp || event.contact_instagram || event.contact_facebook || contactTiktok || event.contact_twitter || event.contact_email);
  const tickets = ticketTypesOf(event as { ticket_types?: unknown });
  const priceText = eventPriceText(event, lang);
  const priceLabel = priceText.endsWith(' FCFA')
    ? <>{priceText.slice(0, -5)} <span className="text-lime text-base tracking-tight">FCFA</span></>
    : priceText;

  const share = () => {
    if (navigator.share) {
      navigator.share({ title: event.title, text: `${event.title} — ${formattedDate} · ${event.venue}`, url: window.location.href }).catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast.success(t('event.share'));
    }
  };

  const roundBtn = 'flex size-12 btn-float items-center justify-center rounded-full transition-colors active:scale-95';

  const categoryLabel = category ? t(category.tKey) : event.category;
  const ticketCells = [
    { icon: CalendarDays, label: t('event.dateLabel'), value: dateRangeLabel(event, lang) },
    { icon: Clock, label: t('event.timeLabel'), value: formattedTime },
    { icon: MapPin, label: lang === 'fr' ? 'Lieu' : 'Venue', value: softCase(event.venue) },
    { icon: Ticket, label: t('event.price'), value: priceText },
  ];
  // Plusieurs places : toutes les places et leurs prix dans la case Prix, en plus petit
  const multiTickets = tickets.length > 1;

  return (
    <div className="min-h-screen bg-canvas dark:bg-background-dark page-enter">
      {/* Actions */}
      <div
        className="fixed inset-x-0 z-30 mx-auto flex max-w-md items-center justify-between px-4"
        style={{ top: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
      >
        <button onClick={goBack} aria-label="Retour" className={`${roundBtn} bg-parchment text-ink`}>
          <ArrowLeft size={20} strokeWidth={1.75} />
        </button>
        <div className="flex gap-2">
          {/* Pas de rappel pour un événement terminé */}
          {!isOver && (
            <button onClick={toggleReminder} aria-label={t('reminder.set')} className={`${roundBtn} ${reminderSet ? 'bg-lime text-ink' : 'bg-parchment text-ink'}`}>
              {reminderSet ? <BellRing size={18} strokeWidth={1.75} /> : <Bell size={18} strokeWidth={1.75} />}
            </button>
          )}
          {!isOwner && (
            <button onClick={handleFavorite} disabled={favLoading} aria-label="Favori" className={`${roundBtn} disabled:opacity-50 ${isFavorite ? 'bg-ink text-lime' : 'bg-parchment text-ink'}`}>
              <Heart size={18} strokeWidth={1.75} fill={isFavorite ? 'currentColor' : 'none'} />
            </button>
          )}
          <button onClick={share} aria-label={t('event.share')} className={`${roundBtn} bg-parchment text-ink`}>
            <Share2 size={18} strokeWidth={1.75} />
          </button>
        </div>
      </div>

      <div
        className="relative mx-auto max-w-md px-4 pb-32"
        style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 76px)' }}
      >
        {/* D3 : la page est un billet qui flotte, l'ombre douce suit les encoches */}
        <div style={{ filter: 'drop-shadow(0 26px 30px rgba(20,20,15,0.16)) drop-shadow(0 4px 6px rgba(20,20,15,0.06))' }}>
        <article ref={ticketRef} className="ticket-notches relative overflow-hidden rounded-[28px] bg-parchment dark:bg-stone-900">
          <div
            onClick={() => event.image_url && setLightboxOpen(true)}
            className="relative m-2 h-[240px] cursor-zoom-in overflow-hidden rounded-[22px] bg-[#e8e8e8]"
          >
            <ShimmerImage
              src={event.image_url || 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=640&q=75&fm=webp'}
              alt={event.title}
              className="absolute inset-0 h-full w-full"
              loading="eager"
            />
            {status && (
              <span className={`absolute left-3 top-3 inline-flex h-7 items-center gap-2 rounded-full px-3 text-[11px] font-semibold uppercase tracking-[0.08em] ${status.live ? 'bg-lime text-ink' : status.key === 'status.ended' ? 'bg-ink/85 text-white' : 'bg-parchment text-ink'}`}>
                {status.live && (
                  <span className="relative flex size-2">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-ink opacity-50" />
                    <span className="relative inline-flex size-2 rounded-full bg-ink" />
                  </span>
                )}
                {t(status.key).replace('{n}', String(status.n ?? ''))}
              </span>
            )}
          </div>

          <div className="px-5 pb-5 pt-2">
            {/* Catégorie (pastille noire) + places (pastille crème) */}
            <div className="flex flex-wrap gap-1.5">
              <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-canvas px-3 text-xs font-semibold text-ink">
                {category && <img src={category.icon} alt="" className="size-4 object-contain" />}
                {categoryLabel}
              </span>
              {event.capacity ? (
                <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-canvas px-3 text-xs font-semibold text-ink">
                  <Users size={13} strokeWidth={2} />
                  {event.capacity} {lang === 'fr' ? 'places' : 'spots'}
                </span>
              ) : null}
            </div>
            <h1 className="mt-3 text-[32px] leading-[0.98] tracking-tighter text-ink dark:text-white">{softCase(event.title)}</h1>
          </div>

          {/* Ligne détachable du billet */}
          <div ref={tearRef} className="relative mx-5 border-t-2 border-dashed border-stone-200 dark:border-stone-700" />

          <dl className="grid grid-cols-2 gap-x-4 gap-y-4 px-5 pb-5 pt-4">
            {ticketCells.map((cell) => {
              const isPrice = cell.icon === Ticket;
              return (
              <div key={cell.label} className="min-w-0 border-l border-stone-300 dark:border-stone-600 pl-3">
                <dt className="eyebrow flex items-center gap-2 text-stone-500">
                  <span className="flex size-6 flex-shrink-0 items-center justify-center rounded-full bg-canvas text-ink dark:bg-stone-800 dark:text-white">
                    <cell.icon size={13} strokeWidth={1.75} />
                  </span>
                  {cell.label}
                </dt>
                {isPrice && multiTickets ? (
                  <dd className="mt-1.5 space-y-1">
                    {tickets.map((tk, i) => (
                      <div key={i} className="flex items-baseline justify-between gap-2 text-[13px] leading-tight">
                        <span className="min-w-0 truncate text-stone-500 dark:text-stone-400">{tk.name}</span>
                        <span className="flex-shrink-0 font-semibold tracking-tight text-ink dark:text-white tabular">
                          {tk.price > 0 ? `${tk.price.toLocaleString('fr-FR')} FCFA` : t('event.free')}
                        </span>
                      </div>
                    ))}
                  </dd>
                ) : (
                <dd className="mt-1 line-clamp-2 text-[16px] leading-tight font-semibold tracking-tight text-ink dark:text-white tabular first-letter:uppercase">{cell.value}</dd>
                )}
              </div>
              );
            })}
          </dl>
          {showAddress && <p className="-mt-2 truncate px-5 pb-5 text-sm text-stone-500">{event.address}</p>}
        </article>
        </div>

        <div className="mt-6 space-y-6">

          {/* Points clés */}
          {keyPoints && keyPoints.length > 0 && (
            <section>
              <h2 className="eyebrow text-stone-500 mb-3">{t('event.keyPoints')}</h2>
              <ol className="card-shadow rounded-3xl bg-parchment dark:bg-stone-900 px-5 divide-y divide-stone-200 dark:divide-stone-800">
                {keyPoints.map((point, index) => (
                  <li key={index} className="flex items-center gap-4 py-4">
                    <span className="tabular flex size-8 flex-shrink-0 items-center justify-center rounded-full bg-canvas text-[13px] font-semibold text-ink dark:bg-stone-800 dark:text-stone-200">{index + 1}</span>
                    <p className="text-[15px] leading-relaxed text-ink dark:text-stone-200">{point}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* À propos : un seul style de texte, uniforme */}
          {event.description && (
            <section>
              <h2 className="eyebrow text-stone-500 mb-3">{t('event.about')}</h2>
              <p className="text-[17px] font-medium leading-[1.5] tracking-[-0.01em] text-ink dark:text-stone-300 whitespace-pre-line">{event.description}</p>
            </section>
          )}

          {/* Organisateur → profil public */}
          <OrganizerCard userId={event.user_id} kind="event" />
        </div>
      </div>

      {/* Barre d'action fixe : Itinéraire + Contacter */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md px-3"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}
      >
        <div className="flex h-16 items-center justify-between gap-2 rounded-full bg-ink pl-2 pr-2 shadow-2xl">
          {isOwner ? (
            <>
              <button type="button" onClick={showRoute} className="inline-flex h-12 items-center gap-2 rounded-full px-4 text-[15px] font-medium text-parchment active:scale-[0.97] transition-transform">
                <MapPin size={18} strokeWidth={1.75} />
                {t('event.directions')}
              </button>
              <Link to={`/edit-event/${event.id}`} className="inline-flex h-12 items-center gap-2 rounded-full bg-lime px-5 text-[15px] font-medium text-ink active:scale-[0.97] transition-transform">
                <Pencil size={17} strokeWidth={1.75} />
                {lang === 'fr' ? 'Modifier' : 'Edit'}
              </Link>
            </>
          ) : hasContacts ? (
            <>
              <button type="button" onClick={showRoute} className="inline-flex h-12 items-center gap-2 rounded-full px-4 text-[15px] font-medium text-parchment active:scale-[0.97] transition-transform">
                <MapPin size={18} strokeWidth={1.75} />
                {t('event.directions')}
              </button>
              <ContactFab
                variant="pill"
                label={t('event.contact')}
                closeLabel={t('close')}
                contactPhone={event.contact_phone}
                contactWhatsapp={event.contact_whatsapp}
                contactInstagram={event.contact_instagram}
                contactFacebook={event.contact_facebook}
                contactTiktok={contactTiktok}
                contactTwitter={event.contact_twitter}
                contactEmail={event.contact_email}
                emailSubject={event.title}
              />
            </>
          ) : (
            <>
              <p className="min-w-0 truncate pl-4 font-display text-[20px] leading-none tracking-tight text-parchment tabular">{priceLabel}</p>
              <button type="button" onClick={showRoute} className="inline-flex h-12 items-center rounded-full bg-lime px-5 text-[15px] font-medium text-ink active:scale-[0.97] transition-transform">
                {t('event.directions')}
              </button>
            </>
          )}
        </div>
      </div>

      {event.image_url && (
        <ImageLightbox
          src={event.image_url}
          alt={event.title}
          open={lightboxOpen}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </div>
  );
};

export default EventDetails;
