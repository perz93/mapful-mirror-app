import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Event } from './useEvents';
import { eventCategoryKeys } from '@/lib/eventCategories';
import { eventEnd } from '@/lib/eventStatus';

function orderEvents(events: Event[]) {
  const now = Date.now();
  const upcoming: Event[] = [];
  const ended: { event: Event; end: number }[] = [];
  for (const event of events) {
    const end = eventEnd(event).getTime();
    if (end > now) upcoming.push(event);
    else ended.push({ event, end });
  }
  upcoming.sort((a, b) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id));
  ended.sort((a, b) => b.end - a.end || a.event.id.localeCompare(b.event.id));
  return [...upcoming, ...ended.map(item => item.event)];
}

export const useEventsByCategory = (category: string) => {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ['events', 'category', category],
    placeholderData: () => {
      const map = queryClient.getQueryState<Event[]>(['events']);
      if (!map?.dataUpdatedAt || !map.data) return;
      const keys = eventCategoryKeys(category);
      const matches = map.data.filter(event =>
        event.is_published && (category === 'all' || keys.includes(event.category))
      );
      // The map is capped, so an empty subset doesn't mean the category is empty.
      if (matches.length) return orderEvents(matches);
    },
    queryFn: async () => {
      let query = supabase
        .from('events')
        .select('*')
        .eq('is_published', true);
      if (category !== 'all') query = query.in('category', eventCategoryKeys(category));
      const { data, error } = await query.order('date', { ascending: true });

      if (error) throw error;
      return orderEvents(data);
    },
    staleTime: 3 * 60 * 1000,
  });
};
