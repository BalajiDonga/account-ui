import { createBackendProxy, toNextResponse } from "@/lib/backend-proxy";

const { proxyRequest } = createBackendProxy({
  envKey: "PAYMENTS_API_BASE_URL",
  defaultBaseUrl: "http://localhost:8082/api/payments",
});

export { proxyRequest, toNextResponse };
