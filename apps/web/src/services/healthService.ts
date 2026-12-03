import type { DatabaseHealthData, HealthCheckData } from "@skillsphere/shared-types";
import type { DatabaseHealthApiResponse, HealthCheckApiResponse } from "@skillsphere/api-contracts";
import { apiClient } from "@/services/apiClient";

export async function fetchApiHealth(): Promise<HealthCheckData> {
  const response = await apiClient.get<HealthCheckApiResponse>("/health");
  if (!response.data.data) {
    throw new Error("Health endpoint returned an empty payload");
  }
  return response.data.data;
}

export async function fetchDatabaseHealth(): Promise<DatabaseHealthData> {
  const response = await apiClient.get<DatabaseHealthApiResponse>("/health/database");
  if (!response.data.data) {
    throw new Error("Database health endpoint returned an empty payload");
  }
  return response.data.data;
}
