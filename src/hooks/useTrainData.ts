import { useQuery } from '@tanstack/react-query';
import { fetchWithRetry } from '@/lib/api-client';
import type { TrainDataResponse } from '@/services/train.service';

async function fetchTrainData(): Promise<TrainDataResponse> {
    return fetchWithRetry<TrainDataResponse>('/api/trains', {
        retries: 2,
    });
}

/**
 * Pure data fetching hook for train realtime data.
 * Separated from transformation logic for better testability.
 */
export function useTrainData() {
    return useQuery<TrainDataResponse>({
        queryKey: ['train-realtime'],
        queryFn: fetchTrainData,
        // The SSE stream pushes fresh data but cannot clear a query error, so a
        // blocked stream would leave the warning banner up after SNCF recovers.
        // Poll once a minute only while the query is failed.
        refetchInterval: (query) => (query.state.status === 'error' ? 60_000 : false),
        refetchOnWindowFocus: false,
    });
}
