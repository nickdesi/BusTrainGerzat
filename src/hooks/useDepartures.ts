import { useEffect, useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useBusData } from './useBusData';
import { useTrainData } from './useTrainData';
import { useDeparturesModel } from './useDeparturesModel';

interface TransportStreamPayload {
    bus?: unknown;
    train?: unknown;
}

/**
 * Main departures hook - composes data fetching, SSE, and transformation.
 * Refactored to follow separation of concerns principle.
 */
export function useDepartures() {
    const queryClient = useQueryClient();

    // Data fetching hooks
    const {
        data: busData,
        error: busError,
        isLoading: busLoading,
        dataUpdatedAt: busUpdatedAt,
        isFetching: busFetching
    } = useBusData();

    const {
        data: trainData,
        error: trainQueryError,
        isLoading: trainLoading,
        dataUpdatedAt: trainUpdatedAt,
        isFetching: trainFetching
    } = useTrainData();

    // SSE Subscription for real-time updates
    // useRef to securely track the timeout ID across renders
    const retryTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const eventSourceRef = useRef<EventSource | null>(null);

    useEffect(() => {
        let isDisposed = false;
        let reconnectAttempt = 0;

        const scheduleReconnect = () => {
            if (isDisposed) return;
            const delayMs = Math.min(30_000, 3_000 * Math.pow(2, reconnectAttempt));
            reconnectAttempt = Math.min(reconnectAttempt + 1, 5);
            if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current);
            retryTimeoutRef.current = setTimeout(connectSSE, delayMs);
        };

        const connectSSE = () => {
            if (isDisposed) return;

            eventSourceRef.current?.close();
            const eventSource = new EventSource('/api/stream');
            eventSourceRef.current = eventSource;

            eventSource.addEventListener('transport-error', () => {
                // Keep the stream open: regular queries still provide fallback data.
            });

            eventSource.onmessage = (event) => {
                reconnectAttempt = 0;
                try {
                    const payload = JSON.parse(event.data) as TransportStreamPayload;

                    if (payload.bus) {
                        queryClient.setQueryData(['bus-realtime'], payload.bus);
                    }
                    if (payload.train) {
                        queryClient.setQueryData(['train-realtime'], payload.train);
                    }
                } catch {
                    // Ignore malformed stream messages; regular queries remain the fallback.
                }
            };

            eventSource.onerror = () => {
                eventSource.close();
                if (eventSourceRef.current === eventSource) {
                    eventSourceRef.current = null;
                }

                scheduleReconnect();
            };

            return eventSource;
        };

        const handleResume = () => {
            if (isDisposed) return;
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
            reconnectAttempt = 0;
            if (!eventSourceRef.current || eventSourceRef.current.readyState === EventSource.CLOSED) {
                if (retryTimeoutRef.current) {
                    clearTimeout(retryTimeoutRef.current);
                    retryTimeoutRef.current = null;
                }
                connectSSE();
            }
            queryClient.invalidateQueries({ queryKey: ['bus-realtime'] });
            queryClient.invalidateQueries({ queryKey: ['train-realtime'] });
        };

        connectSSE();
        window.addEventListener('online', handleResume);
        document.addEventListener('visibilitychange', handleResume);

        return () => {
            isDisposed = true;
            window.removeEventListener('online', handleResume);
            document.removeEventListener('visibilitychange', handleResume);
            eventSourceRef.current?.close();
            eventSourceRef.current = null;
            if (retryTimeoutRef.current) {
                clearTimeout(retryTimeoutRef.current);
                retryTimeoutRef.current = null;
            }
        };
    }, [queryClient]);

    // Transformation logic (pure, testable)
    const { departures, arrivals } = useDeparturesModel(
        busData?.updates,
        trainData?.updates
    );

    // Memoized refetch function
    const refetch = useCallback(() => {
        queryClient.invalidateQueries({ queryKey: ['bus-realtime'] });
        queryClient.invalidateQueries({ queryKey: ['train-realtime'] });
    }, [queryClient]);

    // `/api/trains` answers 200 with an `error` field when SNCF is unreachable.
    // Surface it so the board warns instead of showing an empty, silent list.
    const trainFeedError = trainData?.error ? new Error(trainData.error) : null;
    const trainError = trainQueryError ?? trainFeedError;
    const trainStale = trainData?.stale === true;

    // Global connection error only when BOTH transport feeds fail
    const connectionError = (busError && trainError) ? (busError || trainError) : null;

    return {
        departures,
        arrivals,
        isLoading: busLoading || trainLoading,
        isFetching: busFetching || trainFetching,
        error: connectionError,
        busError,
        trainError,
        trainStale,
        lastUpdated: Math.max(
            (busData?.timestamp ? busData.timestamp * 1000 : busUpdatedAt) || 0,
            (trainData?.timestamp ? trainData.timestamp * 1000 : trainUpdatedAt) || 0
        ),
        refetch
    };
}
