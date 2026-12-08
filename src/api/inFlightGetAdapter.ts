import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";

const stableSerialize = (
  value: unknown,
  ancestors = new WeakSet<object>(),
): string | null => {
  if (value === undefined) return "undefined";
  if (
    value === null
    || typeof value === "string"
    || typeof value === "number"
    || typeof value === "boolean"
  ) {
    return JSON.stringify(value);
  }
  if (typeof value === "function" || typeof value === "symbol" || typeof value === "bigint") {
    return null;
  }
  if (value instanceof Date) return `date:${value.toISOString()}`;
  if (typeof URLSearchParams !== "undefined" && value instanceof URLSearchParams) {
    return JSON.stringify(Array.from(value.entries()));
  }
  if (typeof value !== "object" || ancestors.has(value)) return null;

  ancestors.add(value);
  let serialized: string | null;
  if (Array.isArray(value)) {
    const items = value.map((item) => stableSerialize(item, ancestors));
    serialized = items.some((item) => item === null)
      ? null
      : `[${items.join(",")}]`;
  } else {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right));
    const items = entries.map(([key, item]) => {
      const itemValue = stableSerialize(item, ancestors);
      return itemValue === null
        ? null
        : `${JSON.stringify(key)}:${itemValue}`;
    });
    serialized = items.some((item) => item === null)
      ? null
      : `{${items.join(",")}}`;
  }
  ancestors.delete(value);
  return serialized;
};

const getCoalescingKey = (
  config: InternalAxiosRequestConfig,
  defaultValidateStatus: InternalAxiosRequestConfig["validateStatus"],
) => {
  if (
    config.method?.toUpperCase() !== "GET"
    || config.signal
    || config.cancelToken
    || config.onDownloadProgress
    || config.onUploadProgress
    || config.paramsSerializer
    || config.data !== undefined
    || config.validateStatus !== defaultValidateStatus
  ) {
    return null;
  }

  const requestDetails = [
    config.baseURL,
    config.url,
    config.params ?? null,
    new AxiosHeaders(config.headers).toJSON(),
    config.auth ?? null,
    config.responseType ?? null,
    config.withCredentials ?? null,
    config.timeout ?? null,
    config.timeoutErrorMessage ?? null,
    config.responseEncoding ?? null,
    config.allowAbsoluteUrls ?? null,
    config.maxRedirects ?? null,
    config.maxContentLength ?? null,
    config.fetchOptions ?? null,
  ];
  return stableSerialize(requestDetails);
};

const copyResponseForRequest = (
  response: AxiosResponse,
  config: InternalAxiosRequestConfig,
): AxiosResponse => ({
  ...response,
  config,
});

const copyErrorForRequest = (
  error: unknown,
  config: InternalAxiosRequestConfig,
) => {
  if (!axios.isAxiosError(error)) return error;

  const response = error.response
    ? copyResponseForRequest(error.response, config)
    : undefined;
  const requestError = new AxiosError(
    error.message,
    error.code,
    config,
    error.request,
    response,
  );
  requestError.name = error.name;
  requestError.stack = error.stack;
  requestError.status = error.status;
  if (error.cause !== undefined) requestError.cause = error.cause;
  return requestError;
};

export const createInFlightGetAdapter = (
  defaultAdapter: AxiosAdapter,
  defaultValidateStatus: InternalAxiosRequestConfig["validateStatus"],
) => {
  const inFlightRequests = new Map<string, Promise<AxiosResponse>>();

  const adapter: AxiosAdapter = (config) => {
    const key = getCoalescingKey(config, defaultValidateStatus);
    if (key === null) return defaultAdapter(config);

    const existingRequest = inFlightRequests.get(key);
    if (existingRequest) {
      return existingRequest.then(
        (response) => copyResponseForRequest(response, config),
        (error: unknown) => Promise.reject(copyErrorForRequest(error, config)),
      );
    }

    const request = defaultAdapter(config);
    inFlightRequests.set(key, request);
    return request.finally(() => {
      if (inFlightRequests.get(key) === request) {
        inFlightRequests.delete(key);
      }
    });
  };

  return {
    adapter,
    clear: () => inFlightRequests.clear(),
  };
};
