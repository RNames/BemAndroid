import { useState, useCallback, useEffect } from 'react';
import {
  LetterCategoryFilter,
  LetterRequest,
  LetterService,
} from '../models/Letter.model';
import {
  getLetterRequestById,
  getLetterServiceById,
  getLetterServices,
  getMyLetterRequests,
} from '../services/letterApi.service';

// ─── Module-level cache & subscribers for Letter Services ────
let cachedServices: LetterService[] = [];
let isServicesLoaded = false;
const serviceSubscribers = new Set<() => void>();

function notifyServiceSubscribers() {
  serviceSubscribers.forEach(cb => cb());
}

export interface LetterServicesState {
  services: LetterService[];
  filtered: LetterService[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
}

export interface LetterServicesActions {
  fetchServices: () => Promise<void>;
  onRefresh: () => void;
  applyFilter: (search: string, category: LetterCategoryFilter) => void;
  fetchServiceById: (id: string) => Promise<LetterService>;
}

export const useLetterServicesController = (): [
  LetterServicesState,
  LetterServicesActions,
] => {
  const [services, setServices] = useState<LetterService[]>(cachedServices);
  const [filtered, setFiltered] = useState<LetterService[]>(cachedServices);
  const [loading, setLoading] = useState(!isServicesLoaded);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setServices([...cachedServices]);
    serviceSubscribers.add(sync);
    return () => {
      serviceSubscribers.delete(sync);
    };
  }, []);

  const fetchServices = useCallback(async () => {
    try {
      setError(null);
      if (!isServicesLoaded) {
        setLoading(true);
      }
      const data = await getLetterServices();
      const activeServices = data.filter(s => s.isActive !== false);
      cachedServices = activeServices;
      isServicesLoaded = true;
      setServices(activeServices);
      notifyServiceSubscribers();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal memuat layanan surat.';
      setError(message);
      console.error('[LetterController] fetchServices error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchServices();
  }, [fetchServices]);

  const applyFilter = useCallback(
    (search: string, category: LetterCategoryFilter) => {
      let result = [...services];

      if (category !== 'Semua') {
        result = result.filter(s => s.category === category);
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        result = result.filter(
          s =>
            s.title.toLowerCase().includes(q) ||
            s.description.toLowerCase().includes(q) ||
            s.category.toLowerCase().includes(q),
        );
      }

      setFiltered(result);
    },
    [services],
  );

  const fetchServiceById = useCallback(async (id: string) => {
    const fresh = await getLetterServiceById(id);
    const idx = cachedServices.findIndex(s => s.id === fresh.id);
    if (idx >= 0) {
      cachedServices[idx] = fresh;
      notifyServiceSubscribers();
    }
    return fresh;
  }, []);

  return [
    { services, filtered, loading, refreshing, error },
    { fetchServices, onRefresh, applyFilter, fetchServiceById },
  ];
};

// ─── Module-level cache & subscribers for My Letter Requests ─
let cachedMyRequests: LetterRequest[] = [];
let cachedRequestsUid: string | null = null;
const requestSubscribers = new Set<() => void>();

function notifyRequestSubscribers() {
  requestSubscribers.forEach(cb => cb());
}

export function clearMyLetterRequestsCache() {
  cachedMyRequests = [];
  cachedRequestsUid = null;
  notifyRequestSubscribers();
}

export interface MyLetterRequestsState {
  requests: LetterRequest[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
}

export interface MyLetterRequestsActions {
  fetchMyRequests: (userUid?: string | null) => Promise<void>;
  onRefresh: (userUid?: string | null) => void;
  fetchRequestById: (id: string) => Promise<LetterRequest>;
  prependRequest: (req: LetterRequest) => void;
}

export const useMyLetterRequestsController = (
  userUid?: string | null,
): [MyLetterRequestsState, MyLetterRequestsActions] => {
  const isSameUser = Boolean(userUid && cachedRequestsUid === userUid);
  const [requests, setRequests] = useState<LetterRequest[]>(
    isSameUser ? cachedMyRequests : [],
  );
  const [loading, setLoading] = useState(Boolean(userUid && !isSameUser));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      if (userUid && cachedRequestsUid === userUid) {
        setRequests([...cachedMyRequests]);
      } else if (!userUid) {
        setRequests([]);
      }
    };
    requestSubscribers.add(sync);
    return () => {
      requestSubscribers.delete(sync);
    };
  }, [userUid]);

  const fetchMyRequests = useCallback(
    async (uidParam?: string | null) => {
      const targetUid = uidParam ?? userUid;
      if (!targetUid) {
        cachedMyRequests = [];
        cachedRequestsUid = null;
        setRequests([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      try {
        setError(null);
        if (cachedRequestsUid !== targetUid) {
          setLoading(true);
        }
        const data = await getMyLetterRequests();
        cachedMyRequests = data;
        cachedRequestsUid = targetUid;
        setRequests(data);
        notifyRequestSubscribers();
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Gagal memuat riwayat pengajuan surat.';
        setError(message);
        console.error('[LetterController] fetchMyRequests error:', err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [userUid],
  );

  const onRefresh = useCallback(
    (uidParam?: string | null) => {
      setRefreshing(true);
      fetchMyRequests(uidParam);
    },
    [fetchMyRequests],
  );

  const fetchRequestById = useCallback(async (id: string) => {
    const fresh = await getLetterRequestById(id);
    const idx = cachedMyRequests.findIndex(r => r.id === fresh.id);
    if (idx >= 0) {
      cachedMyRequests[idx] = fresh;
      notifyRequestSubscribers();
    }
    return fresh;
  }, []);

  const prependRequest = useCallback((req: LetterRequest) => {
    cachedRequestsUid = req.userId;
    cachedMyRequests = [
      req,
      ...cachedMyRequests.filter(item => item.id !== req.id),
    ];
    setRequests([...cachedMyRequests]);
    notifyRequestSubscribers();
  }, []);

  return [
    { requests, loading, refreshing, error },
    { fetchMyRequests, onRefresh, fetchRequestById, prependRequest },
  ];
};

